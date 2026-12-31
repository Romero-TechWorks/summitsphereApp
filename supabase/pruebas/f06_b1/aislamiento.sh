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
#   ROTURA=…     rompe a propósito un candado de F06·B2: tiene que salir con FALLA. Los nombres, más
#                abajo: los `correo_…` los ve SOLO=correo, los `rec_…`, SOLO=recuperar,
#                y los `gente_…`, SOLO=gente.
set -euo pipefail

AQUI="$(cd "$(dirname "$0")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIGS="$RAIZ/supabase/migrations"
N="${CONTENEDOR:-f06-b1-aislamiento}"
P_AUTH="${PUERTO:-15541}"; P_REST=$((P_AUTH + 1)); P_STORAGE=$((P_AUTH + 2))

# Las mismas en local y en GitHub. La de Postgres, la de correr.sh.
IMG_BD="supabase/postgres:17.6.1.155"
# Las otras tres, con su huella: es la misma en los dos registros, y sin ella no se usan.
# Al cambiar de versión se cambian las dos cosas (`docker buildx imagetools inspect`).
AUTH="gotrue:v2.195.0@sha256:362659ca70eaa75ba05bbaf963caa84c1c5afe5e8fbf0777e17b830dd5f0f60a"
REST="postgrest:v16.1@sha256:5922bde07147b82b1c9d8f749e48c1e5b99ebb233f3888bb7ab65f07cf4ac82d"
STORAGE="storage-api:v1.69.11@sha256:97ed68d33417d253a45fe0a70f84324d92250a3e239bf18aa6cf87269dbf6727"
REGISTROS="ghcr.io/supabase public.ecr.aws/supabase"   # en este orden [F06·B2 · T51]
TOPE_INTENTO=90; TOPE_BAJADAS=480   # segundos: cada intento, y las tres juntas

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

# Deja en REF la imagen pedida, ya comprobada: la de local o, si no está, la de un registro.
comprueba() {   # referencia local · huella
  REF="$(docker image inspect --format '{{range .RepoDigests}}{{println .}}{{end}}' "$1" | grep -m1 -F "@$2" || true)"
  [ -n "$REF" ] || muere "$1 no es la imagen esperada: su huella no es $2. No se usa"
}
consigue() {   # nombre:versión@huella
  local etiqueta="${1%@*}" huella="${1#*@}" r ref resta
  local digesto="${etiqueta%:*}@$huella"
  for r in $REGISTROS; do for ref in "$r/$etiqueta" "$r/$digesto"; do
    if docker image inspect "$ref" >/dev/null 2>&1; then comprueba "$ref" "$huella"; return 0; fi
  done; done
  # Se pide por huella, no por etiqueta: Docker rechaza cualquier otro contenido.
  for _ in 1 2; do for r in $REGISTROS; do
    resta=$((LIMITE - SECONDS))
    [ "$resta" -gt 0 ] || break 2
    echo "== bajando $etiqueta de $r"
    if timeout -k 5 "$((resta < TOPE_INTENTO ? resta : TOPE_INTENTO))" docker pull -q "$r/$digesto" >/dev/null; then
      comprueba "$r/$digesto" "$huella"; return 0
    fi
    echo "   no se pudo bajar de $r" >&2
  done; done
  echo "NO SE PROBÓ NADA: faltó la imagen $etiqueta y ningún registro la entregó ($REGISTROS)." >&2
  echo "No es una falla de aislamiento. Relanza la prueba; si se repite, el motivo está arriba." >&2
  exit 1
}
docker version >/dev/null || muere "Docker no responde"
LIMITE=$((SECONDS + TOPE_BAJADAS))
consigue "$AUTH"; IMG_AUTH="$REF"
consigue "$REST"; IMG_REST="$REF"
consigue "$STORAGE"; IMG_STORAGE="$REF"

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
docker run --pull never -d --name "$N-auth" --network "$N-red" -p "127.0.0.1:$P_AUTH:9999" \
  -e GOTRUE_DB_DATABASE_URL -e GOTRUE_JWT_SECRET -e GOTRUE_DB_DRIVER=postgres \
  -e GOTRUE_API_HOST=0.0.0.0 -e GOTRUE_API_PORT=9999 -e API_EXTERNAL_URL="http://127.0.0.1:$P_AUTH" -e GOTRUE_SITE_URL=http://127.0.0.1 \
  -e GOTRUE_JWT_EXP=7200 -e GOTRUE_JWT_AUD=authenticated -e GOTRUE_JWT_ADMIN_ROLES=service_role -e GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated \
  -e GOTRUE_EXTERNAL_EMAIL_ENABLED=true -e GOTRUE_MAILER_AUTOCONFIRM=false \
  -e GOTRUE_MFA_TOTP_ENROLL_ENABLED=true -e GOTRUE_MFA_TOTP_VERIFY_ENABLED=true \
  -e GOTRUE_HOOK_SEND_EMAIL_ENABLED=true -e GOTRUE_HOOK_SEND_EMAIL_URI=pg-functions://postgres/prueba/buzon \
  -e GOTRUE_RATE_LIMIT_EMAIL_SENT=100000 -e GOTRUE_SMTP_MAX_FREQUENCY=1us \
  -e GOTRUE_RATE_LIMIT_TOKEN_REFRESH=100000 -e GOTRUE_RATE_LIMIT_VERIFY=100000 "$IMG_AUTH" >/dev/null
DATABASE_URL="postgres://supabase_storage_admin:$POSTGRES_PASSWORD@$N:5432/postgres" \
ANON_KEY="$AISLA_ANON" SERVICE_KEY="$AISLA_SERVICIO" AUTH_JWT_SECRET="$AISLA_SECRETO" PGRST_JWT_SECRET="$AISLA_SECRETO" \
docker run --pull never -d --name "$N-storage" --network "$N-red" -p "127.0.0.1:$P_STORAGE:5000" \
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
    20261230120000_*) como supabase_admin -1 < "$AQUI/../f06_b2/40_antes_de_recuperar.sql" >/dev/null ;;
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
LEVANTA="public.levantar_corte(uuid,uuid,text)"; DEVUELVE="public.cliente_devolver_acceso(uuid,text)"; ASIGNA="public.proteger_asignacion_de_plataforma()"
NOMBRA="public.asignar_primer_administrador(uuid,uuid,text)"; MOTIVO="public.motivo_sin_nombrar(uuid)"
GENTE="public.empresa_para_manejar_gente(uuid,boolean)"; ALTA="public.cliente_dar_de_alta(text,text,text)"; CORREO_G="public.cliente_cambiar_correo(uuid,text)"
UNICO="public.impedir_quedarse_sin_administrador()"; PARTICION="public.impedir_cambio_de_particion_en_plataforma()"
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
  # Recuperar el acceso y nombrar administrador [F06·B2 · T48].
  rec_token) rompe "c.usuario_id = auth.uid() and c.levantado_en is not null" "false" "public.mi_acceso_cortado()" ;;
  rec_no_vacia) rompe "perform public.vaciar_accesos(array[p_usuario]);" "" "$LEVANTA" ;;
  rec_telefonos) rompe "delete from public.push_suscripciones where usuario_id = p_usuario;" "" "$LEVANTA" ;;
  rec_a_medias) rompe "insert into public.correos_cambiados (usuario_id, desde) values (p_usuario, null)
  on conflict (usuario_id) do update set desde = null;" "" "$LEVANTA" ;;
  rec_otra_vez_cortada) rompe ", levantado_en = null, levantado_por = null" "" "public.cortar_accesos_anteriores()" ;;
  rec_nombra_sin_mirar) rompe "v_motivo is not null" "false" "$ASIGNA" ;;
  rec_nombra_a_la_vez) rompe "order by o.id for no key update" "order by o.id" "$ASIGNA" ;;
  # El renglón de «se le devolvió el acceso» deja de contar: siempre, si está de baja, si ya no está, o si se volvió a cortar.
  rec_devuelto_no_cuenta) rompe "l.despues ->> 'levantado_en' is not null" "false" "$MOTIVO" ;;
  rec_de_baja_no_cuenta) rompe "l.despues ->> 'levantado_en' is not null" "l.despues ->> 'levantado_en' is not null and exists (select 1 from public.usuarios u where u.id::text = l.despues ->> 'usuario_id' and u.activo)" "$MOTIVO" ;;
  rec_quien_ya_no_esta) rompe "l.despues ->> 'levantado_en' is not null" "l.despues ->> 'levantado_en' is not null and exists (select 1 from public.usuarios_organizaciones uo where uo.org_id = p_org and uo.usuario_id::text = l.despues ->> 'usuario_id')" "$MOTIVO" ;;
  rec_reinicia_devueltos) rompe "l.despues ->> 'levantado_en' is not null" "l.despues ->> 'levantado_en' is not null and exists (select 1 from public.accesos_cortados c where c.org_id = p_org and c.levantado_en is not null)" "$MOTIVO" ;;
  # Desde cuándo cuenta quien quedó de administrador: desde siempre, nunca, o desde la última conversión.
  rec_de_antes_cuenta) rompe "coalesce(min(c.id), 0)" "0" "$MOTIVO" ;;
  rec_por_consola_no_cuenta) rompe "l.despues ->> 'rol_cliente' = 'administrador'" "false" "$MOTIVO" ;;
  rec_reinicia_la_cuenta) rompe "min(c.id)" "max(c.id)" "$MOTIVO" ;;
  # El administrador, sólo por su función.
  rec_alta_directa) pg -c "drop trigger usuarios_organizaciones_plataforma_directo on public.usuarios_organizaciones" ;;
  rec_alta_sin_espera) pg -c "drop trigger usuarios_organizaciones_plataforma_directo on public.usuarios_organizaciones"; rompe "order by o.id for no key update" "order by o.id" "$ASIGNA" ;;
  rec_nombra_sin_confirmar) rompe "v_correo is null or lower(btrim(coalesce(p_correo, ''))) <> lower(v_correo)" "false" "$NOMBRA" ;;
  rec_no_socio) rompe "not public.es_socio()" "false" "$NOMBRA" ;;
  rec_lista_a_cualquier_rol) rompe "and acc.rol_cliente = 'administrador'" "" "public.cliente_accesos_cortados()" ;;
  rec_lista_sin_factor) rompe "not acc.falta_segundo_factor" "true" "public.cliente_accesos_cortados()" ;;
  rec_socio_sin_factor) rompe "<> 'aal2'" "= 'nunca'" "$NOMBRA" ;;
  rec_socio_dev) rompe "o.es_demo = public.soy_dev() and" "" "$NOMBRA"; rompe "and u.es_dev = public.soy_dev()" "" "$NOMBRA" ;;
  rec_se_lo_dice_a_cualquiera) rompe "and public.es_socio()" "" "public.empresas_para_nombrar(uuid)" ;;
  rec_correo_de_la_ficha) rompe "a.email::text" "u.correo" "public.empresas_para_nombrar(uuid)" ;;
  rec_cuenta_al_cortado) rompe "and not public.acceso_cortado(u.id)" "" "public.tiene_administrador_activo(uuid)" ;;
  rec_cualquier_rol) rompe "acc.rol_cliente = 'administrador' and" "" "$DEVUELVE" ;;
  rec_admin_sin_factor) rompe "and not acc.falta_segundo_factor" "" "$DEVUELVE" ;;
  rec_otra_empresa) rompe "and c.org_id = v_org" "" "$DEVUELVE" ;;
  rec_sin_confirmar) rompe "v_correo is null or lower(btrim(coalesce(p_correo, ''))) <> lower(v_correo)" "false" "$DEVUELVE" ;;
  rec_de_baja) rompe "not v_activo" "false" "$DEVUELVE" ;;
  rec_primera_contrasena) rompe "tg_table_name = 'users' then
    if" "false then
    if" "public.impedir_acceso_cortado()" ;;
  rec_liga_vieja) pg -c "drop trigger correo_liga on auth.one_time_tokens" ;;
  rec_entra_con_la_borrada) rompe "new.authentication_method = 'password'" "false" "public.impedir_sesion_de_antes()" ;;
  rec_canje_viejo) rompe "new.authentication_method in ('recovery'," "new.authentication_method in ('x'," "public.impedir_sesion_de_antes()" ;;
  rec_trabados) rompe "select * into v_destino from public.usuarios u where u.id = p_usuario for no key update;
  select a.email into v_anterior from auth.users a where a.id = p_usuario for update;" "select a.email into v_anterior from auth.users a where a.id = p_usuario for update;
  select * into v_destino from public.usuarios u where u.id = p_usuario for no key update;" ;;
  # El administrador y su gente [F06·B2 · T41]. Los ve SOLO=gente.
  gente_cualquier_rol) rompe "acc.rol_cliente = 'administrador' and not" "not" "$GENTE" ;;
  gente_sin_factor) rompe "acc.rol_cliente = 'administrador' and not acc.falta_segundo_factor" "acc.rol_cliente = 'administrador'" "$GENTE" ;;
  gente_a_si_mismo) rompe "p_cuenta = auth.uid()" "false" "$GENTE" ;;
  gente_ajena) rompe "not public.es_gente_de(p_cuenta, v_org)" "false" "$GENTE" ;;
  gente_sin_espera) rompe "where o.id = v_org for no key update" "where o.id = v_org" "$GENTE" ;;
  gente_no_vuelve_a_mirar) rompe "if not exists (select 1 from public.acceso_de_cliente() acc" "if false and not exists (select 1 from public.acceso_de_cliente() acc" "$GENTE" ;;
  gente_personal) rompe "and u.rol = 'cliente'" "" "public.es_gente_de(uuid,uuid)" ;;
  gente_lista_cualquiera) rompe "acc.rol_cliente = 'administrador' and" "" "public.cliente_gente()" ;;
  gente_dice_que_existe) rompe "raise exception '%', c_no_sirve" "raise exception 'Ya existe una cuenta con %', v_correo" "$ALTA" ;;
  gente_primera_contrasena) rompe "v_tipo = 'plataforma'" "false" "$ALTA" ;;
  gente_rol_libre) rompe "p_rol is null or p_rol not in ('administrador','responsable','colaborador')" "false" "$ALTA" ;;
  gente_particion) rompe "if v_demo then" "if false then" "$ALTA" ;;
  gente_baja_sin_bloqueo) rompe "banned_until = now() + interval '100 years'" "banned_until = null" "public.cliente_dar_de_baja(uuid)" ;;
  gente_baja_sesiones) rompe "perform public.cerrar_sesiones(p_cuenta);" "" "public.cliente_dar_de_baja(uuid)" ;;
  gente_baja_telefonos) rompe "delete from public.push_suscripciones where usuario_id = p_cuenta;" "" "public.cliente_dar_de_baja(uuid)" ;;
  gente_revive_sesiones) rompe "perform public.cerrar_sesiones(p_cuenta);" "" "public.cliente_reactivar(uuid)" ;;
  gente_reactiva_summit) pg -c "drop trigger usuarios_reactivar on public.usuarios" ;;
  gente_correo_consultoria) rompe "and o.tipo_servicio = 'plataforma'" "" "$CORREO_G" ;;
  gente_correo_admin) rompe "public.ha_sido_administrador(p_cuenta, v_org)" "false" "$CORREO_G" ;;
  gente_correo_fue_admin) rompe "public.ha_sido_administrador(p_cuenta, v_org)" "exists (select 1 from public.usuarios_organizaciones x where x.usuario_id = p_cuenta and x.rol_cliente = 'administrador')" "$CORREO_G" ;;
  gente_correo_sesiones) rompe "perform public.cerrar_sesiones(p_cuenta);" "" "$CORREO_G" ;;
  gente_correo_ligas) rompe "delete from auth.one_time_tokens where user_id = p_cuenta;" "" "public.cerrar_sesiones(uuid)" ;;
  gente_correo_ficha) pg -c "drop trigger usuarios_sellar_correo on public.usuarios" ;;
  gente_la_ve_summit) rompe "tg_table_name in ('usuarios','push_suscripciones') and auth.uid() is not null" "false" "public.registrar_bitacora()" ;;
  gente_historia_ajena) rompe "and l.id > g.desde" "" "public.cliente_bitacora_gente()" ;;
  gente_bitacora_libre) pg -c "drop trigger bitacora_inventada on public.audit_logs" ;;
  gente_bitacora_con_empresa) rompe "new.org_id is not null or new.antes is not null or new.despues is not null
     or" "" "public.impedir_bitacora_inventada()" ;;
  gente_bitacora_cualquier_tabla) rompe "new.tabla = 'usuarios' and" "" "public.impedir_bitacora_inventada()" ;;
  gente_asigna_cualquiera) rompe "and exists (select 1 from public.acceso_de_cliente() acc" "or exists (select 1 from public.acceso_de_cliente() acc" "$ASIGNA" ;;
  gente_se_fue) rompe "and u.rol <> 'cliente'" "" "public.cuentas_de_plataforma()" ;;
  # Quién lo hizo, con la ficha de hoy en vez de la de entonces; y el teléfono de aviso, completo o sin su empresa.
  gente_autor_de_hoy) rompe "coalesce(entonces.nombre, 'Alguien que ya no está')" "hoy.nombre" "public.cliente_bitacora_gente()" ;;
  gente_autor_personal) rompe "coalesce(entonces.rol, hoy.rol)" "hoy.rol" "public.cliente_bitacora_gente()" ;;
  gente_telefono_completo) rompe "tg_table_name = 'push_suscripciones' and exists" "false and exists" "public.registrar_bitacora()" ;;
  gente_telefono_del_personal) rompe "and u.rol <> 'cliente'" "and false" "public.registrar_bitacora()" ;;
  gente_telefono_sin_empresa) rompe "tg_table_name in ('usuarios','push_suscripciones')" "tg_table_name = 'usuarios'" "public.registrar_bitacora()" ;;
  # El único administrador. El de T34 también bloquea a la empresa: para que nadie espere se quitan los dos.
  gente_unico) pg -c "drop trigger usuarios_unico_administrador on public.usuarios" ;;
  gente_unico_servicio) rompe "public.es_conexion_directa()" "current_setting('request.jwt.claims', true)::jsonb ->> 'role' = 'service_role'" "$UNICO" ;;
  gente_unico_sin_espera) rompe "order by o.id for no key update" "order by o.id" "$UNICO"; rompe "order by o.id for no key update" "order by o.id" "public.revocar_soporte_sin_administrador()" ;;
  gente_unico_a_pruebas) pg -c "drop trigger usuarios_unico_administrador on public.usuarios; create trigger usuarios_unico_administrador after update on public.usuarios for each row when (old.activo and old.rol = 'cliente' and not new.activo) execute function $UNICO" ;;
  gente_unico_bloqueado_cuenta) rompe "and (a.banned_until is null or a.banned_until <= now())" "" "public.tiene_administrador_activo(uuid)" ;;
  gente_unico_bloqueo_a_medias) rompe "order by a.id for share" "order by a.id" "$UNICO" ;;
  # La empresa entera a pruebas: directo, o convirtiéndola con su gente del otro lado, o las dos cosas en una petición.
  gente_empresa) rompe "old.tipo_servicio = 'plataforma' and new.es_demo is distinct from old.es_demo" "false" "$PARTICION" ;;
  gente_empresa_servicio) rompe "public.es_conexion_directa()" "current_setting('request.jwt.claims', true)::jsonb ->> 'role' = 'service_role'" "$PARTICION" ;;
  gente_empresa_al_convertir) rompe "and u.es_dev <> new.es_demo" "and false" "$PARTICION" ;;
  gente_empresa_misma_peticion) rompe "not public.es_socio()" "false" "public.proteger_tipo_de_empresa()" ;;
  gente_unico_en_auth) pg -c "drop trigger bloqueo_de_administrador on auth.users" ;;
  gente_correo_a_la_vez) rompe "where u.id = p_cuenta for no key update" "where u.id = p_cuenta" "$GENTE"; rompe "where o.id = v_org for no key update" "where o.id = v_org" "$GENTE" ;;
  *) muere "no conozco la rotura $ROTURA" ;;
esac
[ -z "${ROTURA:-}" ] || echo "== ROTO a propósito: $ROTURA"

export PGRST_DB_URI="postgres://authenticator:$POSTGRES_PASSWORD@$N:5432/postgres" PGRST_JWT_SECRET="$AISLA_SECRETO"
docker run --pull never -d --name "$N-rest" --network "$N-red" -p "127.0.0.1:$P_REST:3000" -e PGRST_DB_URI -e PGRST_JWT_SECRET \
  -e PGRST_DB_SCHEMAS=public -e PGRST_DB_ANON_ROLE=anon -e PGRST_DB_POOL=20 \
  -e PGRST_DB_TX_END=commit-allow-override "$IMG_REST" >/dev/null
espera rest "http://127.0.0.1:$P_REST/"

trap - ERR
echo "== ataques"
AISLA_AUTH="http://127.0.0.1:$P_AUTH" AISLA_REST="http://127.0.0.1:$P_REST" AISLA_STORAGE="http://127.0.0.1:$P_STORAGE" \
AISLA_BD="$N" node "$RAIZ/scripts/verificar_aislamiento.mjs"
