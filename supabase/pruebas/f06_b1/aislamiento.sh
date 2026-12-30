#!/usr/bin/env bash
# Prueba de aislamiento con servicios de verdad [F06·B1 · T36].
#
#   bash supabase/pruebas/f06_b1/aislamiento.sh        (desde summitApp/)
#
# Levanta una pila LOCAL y desechable (Postgres, GoTrue, PostgREST y Storage), aplica
# TODAS las migraciones con las siembras de esta carpeta en medio, corre
# scripts/verificar_aislamiento.mjs contra ella y apaga todo, también si algo falla.
#
# Nunca toca la base real: no lee `.env*` ni secretos, y sólo abre puertos en 127.0.0.1.
# Las llaves se inventan en cada corrida: no se guardan ni se imprimen.
#
# Variables, para que dos personas la corran a la vez:
#   CONTENEDOR   prefijo de los contenedores y la red   (f06-b1-aislamiento)
#   PUERTO       primero de tres puertos seguidos       (15541). Menor que 32768: de ahí en
#                adelante el sistema los reparte a cualquier conexión y a veces chocan
#   CONSERVAR=1  no apaga la pila al final. Es para depurar: apágala tú.
#   SOLO=correo  corre sólo esa parte (varias, con comas). No sustituye a la corrida completa.
#   ROTURA=…     rompe a propósito un candado del correo de acceso [F06·B2]: tiene que salir
#                con FALLA. Los nombres, más abajo.
set -euo pipefail

AQUI="$(cd "$(dirname "$0")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIGS="$RAIZ/supabase/migrations"
N="${CONTENEDOR:-f06-b1-aislamiento}"
P_AUTH="${PUERTO:-15541}"; P_REST=$((P_AUTH + 1)); P_STORAGE=$((P_AUTH + 2))

# Las mismas en local y en GitHub. La de Postgres, la de correr.sh.
IMG_BD="supabase/postgres:17.6.1.155"
IMG_AUTH="public.ecr.aws/supabase/gotrue:v2.195.0"
IMG_REST="public.ecr.aws/supabase/postgrest:v16.1"
IMG_STORAGE="public.ecr.aws/supabase/storage-api:v1.69.11"

muere() { echo "FALLA preparar la pila: $*" >&2; exit 1; }

# Un Docker de otra máquina también respondería: sólo se acepta el de ésta.
DESTINO="${DOCKER_HOST:-$(docker context inspect --format '{{.Endpoints.docker.Host}}')}"
[[ "$DESTINO" == unix://* ]] || muere "Docker no es local ($DESTINO)"

apaga() {
  docker rm -fv "$N-rest" "$N-storage" "$N-auth" "$N" >/dev/null 2>&1 || true
  docker network rm "$N-red" >/dev/null 2>&1 || true
}
apaga
[ "${CONSERVAR:-0}" = 1 ] || trap apaga EXIT
trap 'exit 130' INT TERM
trap 'echo "FALLA preparar la pila: línea $LINENO" >&2' ERR   # lo que no pasa por `muere`

azar() { node -e 'process.stdout.write(require("crypto").randomBytes(32).toString("hex"))'; }
# Se pasan por el entorno, nunca en la línea de comandos: ahí las vería `ps`.
export AISLA_SECRETO AISLA_ANON AISLA_SERVICIO AISLA_CLAVE POSTGRES_PASSWORD
AISLA_SECRETO="$(azar)"; AISLA_CLAVE="$(azar)"; POSTGRES_PASSWORD="$(azar)"
firma() { node -e '
  const c = require("crypto"), b = (x) => Buffer.from(JSON.stringify(x)).toString("base64url")
  const ya = Math.floor(Date.now() / 1000)
  const p = b({ alg: "HS256", typ: "JWT" }) + "." + b({ role: process.argv[1], iss: "supabase", iat: ya, exp: ya + 7200 })
  process.stdout.write(p + "." + c.createHmac("sha256", process.env.AISLA_SECRETO).update(p).digest("base64url"))' "$1"; }
AISLA_ANON="$(firma anon)"; AISLA_SERVICIO="$(firma service_role)"

como() { local u="$1"; shift; docker exec -i "$N" psql -U "$u" -d postgres -v ON_ERROR_STOP=1 -q "$@"; }
pg() { como postgres "$@"; }
espera() {   # nombre · url
  for _ in $(seq 1 90); do curl -sf --noproxy "*" -o /dev/null --max-time 2 "$2" && return 0; sleep 1; done
  docker logs --tail 5 "$N-$1" >&2 2>&1 || true
  muere "no levanta $1"
}

echo "== pila local: $N, puertos $P_AUTH a $P_STORAGE de 127.0.0.1"
docker network create "$N-red" >/dev/null
JWT_SECRET="$AISLA_SECRETO" docker run -d --name "$N" --network "$N-red" -e POSTGRES_PASSWORD -e JWT_SECRET "$IMG_BD" >/dev/null
LISTA=0
for _ in $(seq 1 90); do
  docker exec "$N" psql -h 127.0.0.1 -U postgres -d postgres -Atc 'select 1' >/dev/null 2>&1 && { LISTA=1; break; }
  sleep 1
done
[ "$LISTA" = 1 ] || muere "no levanta Postgres"
sleep 2
como supabase_admin <<<"alter role authenticator password '$POSTGRES_PASSWORD'; alter role supabase_auth_admin password '$POSTGRES_PASSWORD'; alter role supabase_storage_admin password '$POSTGRES_PASSWORD';"

# GoTrue y Storage crean sus tablas antes que las migraciones, como en la base real.
export GOTRUE_DB_DATABASE_URL="postgres://supabase_auth_admin:$POSTGRES_PASSWORD@$N:5432/postgres" GOTRUE_JWT_SECRET="$AISLA_SECRETO"
docker run -d --name "$N-auth" --network "$N-red" -p "127.0.0.1:$P_AUTH:9999" \
  -e GOTRUE_DB_DATABASE_URL -e GOTRUE_JWT_SECRET -e GOTRUE_DB_DRIVER=postgres \
  -e GOTRUE_API_HOST=0.0.0.0 -e GOTRUE_API_PORT=9999 -e API_EXTERNAL_URL="http://127.0.0.1:$P_AUTH" -e GOTRUE_SITE_URL=http://127.0.0.1 \
  -e GOTRUE_JWT_EXP=7200 -e GOTRUE_JWT_AUD=authenticated -e GOTRUE_JWT_ADMIN_ROLES=service_role -e GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated \
  -e GOTRUE_EXTERNAL_EMAIL_ENABLED=true -e GOTRUE_MAILER_AUTOCONFIRM=false \
  -e GOTRUE_MFA_TOTP_ENROLL_ENABLED=true -e GOTRUE_MFA_TOTP_VERIFY_ENABLED=true \
  -e GOTRUE_HOOK_SEND_EMAIL_ENABLED=true -e GOTRUE_HOOK_SEND_EMAIL_URI=pg-functions://postgres/prueba/buzon \
  -e GOTRUE_RATE_LIMIT_EMAIL_SENT=100000 -e GOTRUE_SMTP_MAX_FREQUENCY=0s \
  -e GOTRUE_RATE_LIMIT_TOKEN_REFRESH=100000 -e GOTRUE_RATE_LIMIT_VERIFY=100000 "$IMG_AUTH" >/dev/null
DATABASE_URL="postgres://supabase_storage_admin:$POSTGRES_PASSWORD@$N:5432/postgres" \
ANON_KEY="$AISLA_ANON" SERVICE_KEY="$AISLA_SERVICIO" AUTH_JWT_SECRET="$AISLA_SECRETO" PGRST_JWT_SECRET="$AISLA_SECRETO" \
docker run -d --name "$N-storage" --network "$N-red" -p "127.0.0.1:$P_STORAGE:5000" \
  -e DATABASE_URL -e ANON_KEY -e SERVICE_KEY -e AUTH_JWT_SECRET -e PGRST_JWT_SECRET \
  -e FILE_SIZE_LIMIT=52428800 -e STORAGE_BACKEND=file -e FILE_STORAGE_BACKEND_PATH=/tmp/almacen \
  -e TENANT_ID=stub -e REGION=stub -e GLOBAL_S3_BUCKET=stub "$IMG_STORAGE" >/dev/null
espera auth "http://127.0.0.1:$P_AUTH/health"
espera storage "http://127.0.0.1:$P_STORAGE/status"

echo "== migraciones, con las siembras en medio"
n=0
for m in "$MIGS"/*.sql; do
  case "$(basename "$m")" in
    20261227120000_*) pg -1 < "$AQUI/10_siembra.sql" >/dev/null; pg -1 < "$AQUI/15_sondeo.sql" >/dev/null ;;
    # 20_ enciende los `rol_cliente` de A, B y D; lo que comprueba lo juzga correr.sh.
    20261227130000_*) pg < "$AQUI/20_comprobaciones.sql" >/dev/null; pg -1 < "$AQUI/30_siembra_plataforma.sql" >/dev/null ;;
    20261227140000_*) pg -c "update organizaciones set tipo_servicio = 'plataforma' where id in (prueba.id('P'), prueba.id('Q'))"
                      pg -1 < "$AQUI/50_siembra_bitacora.sql" >/dev/null ;;
    20261229120000_*) pg -1 < "$AQUI/../f06_b2/30_correos_de_auth.sql" >/dev/null
                      AISLA_AUTH="http://127.0.0.1:$P_AUTH" AISLA_BD="$N" node "$AQUI/../f06_b2/ligas_de_antes.mjs" || muere "las ligas de antes" ;;
  esac
  pg -1 < "$m" >/dev/null || muere "$(basename "$m")"
  n=$((n + 1))
done
echo "   $n aplicadas"
pg -1 < "$AQUI/75_rastro.sql" >/dev/null || muere "las ayudas 75"
pg -1 < "$AQUI/80_siembra_aislamiento.sql" >/dev/null || muere "la siembra 80"
# Cuentas de verdad para GoTrue: contraseña de esta corrida y ningún factor sembrado.
{ echo "\\set clave '$AISLA_CLAVE'"; cat "$AQUI/85_cuentas_reales.sql"; } | como supabase_admin >/dev/null || muere "las cuentas"

# Las roturas del correo de acceso [F06·B2 · T47]: cada una quita UN candado.
FN="public.cambiar_correo_de_acceso(uuid,uuid,text)"
# texto · por cuál · en qué función (la del cambio, si no se dice)
rompe() { pg -c "do \$r\$ declare a text := pg_get_functiondef('${3:-$FN}'::regprocedure); b text := replace(a, \$x\$$1\$x\$, \$x\$$2\$x\$); begin if a = b then raise exception 'la rotura no rompió nada'; end if; execute b; end \$r\$"; }
candado() { pg -c "drop trigger correo_de_acceso on auth.users; create trigger correo_de_acceso before update on auth.users for each row when (current_user <> 'postgres' and ($1)) execute function public.impedir_cambio_de_correo()"; }
case "${ROTURA:-}" in
  "") ;;
  correo_sin_candado) pg -c "drop trigger correo_de_acceso on auth.users" ;;
  correo_solo_pedir) candado "new.email_change is distinct from old.email_change and new.email_change <> ''" ;;
  correo_solo_confirmar) candado "new.email is distinct from old.email" ;;
  correo_para_todos) pg -c "grant execute on function $FN to authenticated" ;;
  correo_cualquiera) rompe "and u.rol = 'socio' and u.activo" "" ;;
  correo_socio_de_baja) rompe "and u.activo" "" ;;
  correo_el_propio) rompe "p_usuario = p_socio" "false" ;;
  correo_otra_particion) rompe "(v_socio.es_dev and not v_destino.es_dev)" "false" ;;
  correo_plataforma) rompe "o.tipo_servicio = 'plataforma'" "false" ;;
  correo_sin_espera) rompe "where a.id = p_usuario for update" "where a.id = p_usuario" ;;
  correo_repetido) rompe "or exists (select 1 from public.usuarios u where lower(u.correo) = v_nuevo and u.id <> p_usuario)" "" ;;
  correo_mayusculas) rompe "lower(btrim(coalesce(p_correo, '')))" "btrim(coalesce(p_correo, ''))" ;;
  correo_invalido) rompe "length(v_nuevo) > 254 or" "false and" ;;
  correo_sesiones) rompe "delete from auth.sessions        where user_id = p_usuario;" "" ;;
  correo_ligas) rompe "delete from auth.one_time_tokens where user_id = p_usuario;" "" ;;
  correo_sin_ficha) rompe "update public.usuarios set correo = v_nuevo where id = p_usuario returning * into v_destino;" "" ;;
  correo_sin_rastro) rompe "'UPDATE', p_socio," "'UPDATE', null," ;;
  correo_solo_columna) candado "new.email is distinct from old.email or (new.email_change is distinct from old.email_change and new.email_change <> '')" ;;
  correo_sin_codigo_nuevo) candado "new.email is distinct from old.email or (new.email_change is distinct from old.email_change and new.email_change <> '') or (new.email_change_token_current is distinct from old.email_change_token_current and new.email_change_token_current <> '')" ;;
  correo_sin_codigo_actual) candado "new.email is distinct from old.email or (new.email_change is distinct from old.email_change and new.email_change <> '') or (new.email_change_token_new is distinct from old.email_change_token_new and new.email_change_token_new <> '')" ;;
  correo_rodeo) rompe "o.tipo_servicio = 'plataforma'" "false" "public.impedir_ascenso_de_cliente()" ;;
  correo_rodeo_sin_espera) rompe "order by o.id for share" "order by o.id" "public.impedir_ascenso_de_cliente()" ;;
  correo_personal_en_plataforma) rompe "v_destino.rol = 'cliente' and exists" "exists" ;;
  correo_sesion_a_medias) pg -c "drop trigger correo_sesion on auth.sessions" ;;
  correo_sesion_sin_espera) rompe "where a.id = new.user_id for key share" "where a.id = new.user_id" "public.impedir_a_medias()" ;;
  correo_liga_a_medias) rompe "public.quedo_a_medias(new.id)" "false" "public.impedir_cambio_de_correo()" ;;
  correo_hora_de_escribir) rompe "values (p_usuario, null)" "values (p_usuario, clock_timestamp() + interval '1 second')" ;;
  correo_sin_segundo) rompe " + interval '1 second'" "" "public.sellar_correo_cambiado()" ;;
  correo_codigo_en_la_cuenta) pg -c "drop trigger correo_codigos on auth.users" ;;
  correo_codigo_en_ligas) pg -c "drop trigger correo_codigos on auth.one_time_tokens" ;;
  correo_codigo_en_flujo) pg -c "drop trigger correo_codigos on auth.flow_state" ;;
  correo_codigo_en_oauth) como supabase_admin -c "drop trigger correo_codigos on auth.oauth_authorizations" ;;
  # Los cuatro a la vez: es lo que deja servir una liga de verdad, pedida a medias.
  correo_liga_pedida) for t in users one_time_tokens flow_state oauth_authorizations; do como supabase_admin -c "drop trigger correo_codigos on auth.$t"; done ;;
  correo_codigo_sin_dueno) rompe "new.user_id is not distinct from old.user_id" "true" "public.impedir_a_medias()" ;;
  correo_abrazo) rompe "new.user_id is not distinct from old.user_id" "false" "public.impedir_a_medias()" ;;
  correo_flujo_de_antes) rompe "delete from auth.flow_state      where user_id = p_usuario;" "" ;;
  correo_oauth_de_antes) rompe "delete from auth.oauth_authorizations where user_id = p_usuario;" "" ;;
  correo_segundo_cambio) rompe "do update set desde = null" "do nothing" ;;
  *) muere "no conozco la rotura $ROTURA" ;;
esac
[ -z "${ROTURA:-}" ] || echo "== ROTO a propósito: $ROTURA"

export PGRST_DB_URI="postgres://authenticator:$POSTGRES_PASSWORD@$N:5432/postgres" PGRST_JWT_SECRET="$AISLA_SECRETO"
docker run -d --name "$N-rest" --network "$N-red" -p "127.0.0.1:$P_REST:3000" -e PGRST_DB_URI -e PGRST_JWT_SECRET \
  -e PGRST_DB_SCHEMAS=public -e PGRST_DB_ANON_ROLE=anon -e PGRST_DB_POOL=20 \
  -e PGRST_DB_TX_END=commit-allow-override "$IMG_REST" >/dev/null
espera rest "http://127.0.0.1:$P_REST/"

trap - ERR
echo "== ataques"
AISLA_AUTH="http://127.0.0.1:$P_AUTH" AISLA_REST="http://127.0.0.1:$P_REST" AISLA_STORAGE="http://127.0.0.1:$P_STORAGE" \
AISLA_BD="$N" node "$RAIZ/scripts/verificar_aislamiento.mjs"
