#!/usr/bin/env bash
# Prueba en Docker de las migraciones de F06·B1, una después de otra:
#   20261227120000_permisos_del_cliente.sql     [T33]
#   20261227130000_empresas_de_plataforma.sql   [T34]
#   20261227140000_bitacora_completa.sql        [T35]
#   20261227150000_sin_permiso_trigger.sql      [T36]
#   20261227160000_corte_al_convertir.sql       [T37]
#
#   bash supabase/pruebas/f06_b1/correr.sh        (desde summitApp/)
#
# Levanta un Postgres de Supabase LOCAL y desechable, aplica las migraciones
# anteriores, siembra tres empresas y 23 personas, toma una «foto» de lo que el
# personal ve y edita, aplica la nueva, compara la foto y corre las comprobaciones.
# Con la segunda repite lo mismo, con dos empresas y nueve personas más; con la
# tercera, sobre filas viejas cruzadas entre empresas; con la cuarta, otra vez la foto;
# con la quinta, sobre gente que ya usa su cuenta y una empresa ya convertida.
#
# ⚠️ Prueba ESA cadena y se detiene en T37: una migración posterior no entra aquí. Lo que
# toda migración tiene que conservar lo cuida aislamiento.sh, que las aplica todas.
#
# Nunca toca la base real, no abre ningún puerto y no deja archivos. Sale con
# error si algo falla.
#
# Variables: CONTENEDOR (f06-b1-prueba); CONSERVAR=1 para no borrarlo al final.
set -euo pipefail

AQUI="$(cd "$(dirname "$0")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIGS="$RAIZ/supabase/migrations"
NUEVA="20261227120000_permisos_del_cliente.sql"
IMAGEN="supabase/postgres:17.6.1.155"
CONTENEDOR="${CONTENEDOR:-f06-b1-prueba}"

psql_c() { docker exec -i "$CONTENEDOR" psql -U "${USUARIO:-postgres}" -d postgres -v ON_ERROR_STOP=1 -q "$@"; }

docker rm -f "$CONTENEDOR" >/dev/null 2>&1 || true
[ "${CONSERVAR:-0}" = 1 ] || trap 'docker rm -f "$CONTENEDOR" >/dev/null 2>&1 || true' EXIT
docker run -d --name "$CONTENEDOR" -e POSTGRES_PASSWORD=prueba "$IMAGEN" >/dev/null
for _ in $(seq 1 60); do
  docker exec "$CONTENEDOR" psql -U postgres -d postgres -Atc 'select 1' >/dev/null 2>&1 && break
  sleep 2
done
sleep 3

echo "== storage y auth mínimos, y migraciones anteriores, en orden"
USUARIO=supabase_admin psql_c < "$AQUI/../b1_cuestionarios/00_storage_minimo.sql"
USUARIO=supabase_admin psql_c < "$AQUI/05_auth_minimo.sql"
n=0
for m in "$MIGS"/*.sql; do
  # Sólo las anteriores: las de T34 a T37 van abajo.
  [[ "$(basename "$m")" < "$NUEVA" ]] || continue
  psql_c -1 < "$m" >/dev/null || { echo "FALLA $m"; exit 1; }
  n=$((n + 1))
done
echo "   $n aplicadas"
[ "$n" = 23 ] || { echo "FALLA se esperaban 23 migraciones anteriores"; exit 1; }

echo "== datos sembrados ANTES y foto del personal"
psql_c -1 < "$AQUI/10_siembra.sql" >/dev/null
psql_c -1 < "$AQUI/15_sondeo.sql" >/dev/null
ANTES="$(psql_c < "$AQUI/foto.sql")"
# La prueba tiene que ser capaz de ver el hueco que esta tarea cierra.
HUECO="$(psql_c -At -c "select prueba.ve('cli_apoyo', 'aal1', format('with x as (update hallazgos set descripcion = descripcion where id = %L returning 1) select count(*)::text from x', prueba.id('A:h:emitido')))" 2>&1 || true)"

echo "== $NUEVA"
psql_c -1 < "$MIGS/$NUEVA"
DESPUES="$(psql_c < "$AQUI/foto.sql")"

SALIDA="── 0 · Antes contra después"
if [ "$HUECO" = 1 ]; then
  SALIDA+=$'\nOK    antes de la migración, un cliente con papel `apoyo` SÍ editaba (el hueco existía)'
else
  SALIDA+=$'\n'"FALLA la prueba no reproduce el hueco: $HUECO"
fi
LINEAS=$(wc -l <<<"$ANTES")
if [ "$LINEAS" -gt 2000 ] && [ "$ANTES" = "$DESPUES" ]; then
  SALIDA+=$'\n'"OK    el personal activo ve y edita lo mismo ($LINEAS resultados idénticos)"
else
  SALIDA+=$'\n'"FALLA el personal activo NO ve o edita lo mismo ($LINEAS resultados)"
  SALIDA+=$'\n'"$(diff <(echo "$ANTES") <(echo "$DESPUES") | head -20 || true)"
fi

SALIDA+=$'\n'"$(psql_c < "$AQUI/20_comprobaciones.sql")"

# ═══ T34 ═══
PLATAFORMA="20261227130000_empresas_de_plataforma.sql"
echo "== más datos sembrados y otra foto"
psql_c -1 < "$AQUI/30_siembra_plataforma.sql" >/dev/null
CLIENTES="select prueba.consultas('cli%')"
ANTES="$(psql_c < "$AQUI/foto.sql")"
ANTES_CLI="$(psql_c -At -c "$CLIENTES")"

echo "== $PLATAFORMA"
psql_c -1 < "$MIGS/$PLATAFORMA"
DESPUES="$(psql_c < "$AQUI/foto.sql")"
DESPUES_CLI="$(psql_c -At -c "$CLIENTES")"

SALIDA+=$'\n\n── T34 · 0 · Antes contra después, con todas las empresas de consultoría'
LINEAS=$(wc -l <<<"$ANTES")
if [ "$LINEAS" -gt 2000 ] && [ "$ANTES" = "$DESPUES" ]; then
  SALIDA+=$'\n'"OK    el personal activo ve y edita lo mismo ($LINEAS resultados idénticos)"
else
  SALIDA+=$'\n'"FALLA el personal activo NO ve o edita lo mismo ($LINEAS resultados)"
  SALIDA+=$'\n'"$(diff <(echo "$ANTES") <(echo "$DESPUES") | head -20 || true)"
fi
LINEAS=$(wc -l <<<"$ANTES_CLI")
if [ "$LINEAS" -ge 400 ] && [ "$ANTES_CLI" = "$DESPUES_CLI" ]; then
  SALIDA+=$'\n'"OK    los clientes reciben lo mismo de sus diez consultas ($LINEAS resultados idénticos)"
else
  SALIDA+=$'\n'"FALLA los clientes NO reciben lo mismo ($LINEAS resultados)"
  SALIDA+=$'\n'"$(diff <(echo "$ANTES_CLI") <(echo "$DESPUES_CLI") | head -20 || true)"
fi
(echo 'create view prueba.cruzadas as'; cat "$AQUI/revisar_accion_origen.sql") | psql_c
SALIDA+=$'\n'"$(psql_c < "$AQUI/40_comprobaciones_plataforma.sql")"

# Dos socios nombran a la vez al primer administrador de R. La primera sesión se queda
# dentro de su transacción mientras entra la segunda.
nombra() { echo "select prueba.ve('$1', 'aal2', format('select asignar_primer_administrador(%L, %L)::text', prueba.id('R'), prueba.id('$2')))"; }
psql_c -At -c "begin; $(nombra socio cli_r_1); select pg_sleep(4); commit" >/dev/null &
sleep 1.5
SEGUNDA="$(psql_c -At -c "$(nombra socio_2 cli_r_2)")"
wait $!
QUEDO="$(psql_c -At -c "select string_agg(u.nombre, ',') from usuarios_organizaciones uo join usuarios u on u.id = uo.usuario_id where uo.org_id = prueba.id('R')")"
if [ "$QUEDO" = cli_r_1 ] && [[ "$SEGUNDA" == *"ya tuvo administrador"* ]]; then
  SALIDA+=$'\n'"OK    dos altas simultáneas del primer administrador: queda uno  [${SEGUNDA:0:70}]"
else
  SALIDA+=$'\n'"FALLA dos altas simultáneas del primer administrador: quedó «$QUEDO»  [$SEGUNDA]"
fi

# Dos bajas a la vez: con dos administradores, la primera sesión se queda dentro de su
# transacción mientras entra la segunda. Ninguna debe dar por vivo al otro.
psql_c -At >/dev/null <<'SQL'
insert into usuarios_organizaciones (usuario_id, org_id, rol_cliente) values (prueba.id('cli_p_otra'), prueba.id('P'), 'administrador');
select prueba.ve('socio', 'aal2', prueba.pedir('P', 'consultor_p'));
select prueba.ve('cli_p_admin', 'aal2', prueba.responder(prueba.pendiente('P', 'consultor_p'), true));
SQL
vigentes() { psql_c -At -c "select count(*) from soportes_autorizados where org_id = prueba.id('P') and (estado = 'pendiente' or estado = 'autorizado' and vence_en > now())"; }
baja() { echo "update usuarios set activo = false where id = prueba.id('$1')"; }
HABIA="$(vigentes)"
psql_c -At -c "begin; $(baja cli_p_admin); select pg_sleep(4); commit" >/dev/null &
sleep 1.5
psql_c -At -c "$(baja cli_p_otra)"
wait $!
QUEDAN="$(vigentes)"
if [ "$HABIA,$QUEDAN" = 1,0 ]; then
  SALIDA+=$'\n'"OK    dos administradores dados de baja a la vez: el soporte queda revocado"
else
  SALIDA+=$'\n'"FALLA dos administradores dados de baja a la vez: había $HABIA vigente, quedan $QUEDAN"
fi

# Mientras dan de baja al único administrador, él autoriza lo pendiente y un socio pide
# otro: las dos esperan a la baja y ninguna pasa.
psql_c -At -c "update usuarios set activo = true where id = prueba.id('cli_p_admin')"
psql_c -At -c "select prueba.ve('socio', 'aal2', prueba.pedir('P', 'socio_2'))" >/dev/null
HABIA="$(vigentes)"
psql_c -At -c "begin; $(baja cli_p_admin); select pg_sleep(4); commit" >/dev/null &
sleep 1.5
exec 3< <(psql_c -At -c "select prueba.ve('cli_p_admin', 'aal2', prueba.responder(prueba.pendiente('P', 'socio_2'), true))")
PIDE="$(psql_c -At -c "select prueba.ve('socio', 'aal2', prueba.pedir('P', 'consultor_p'))")"
AUTORIZA="$(cat <&3)"; exec 3<&-
wait
QUEDAN="$(vigentes)"
if [ "$HABIA,$QUEDAN" = 1,0 ] && [[ "$AUTORIZA" == *"ya se respondió"* && "$PIDE" == *"no tiene un administrador activo"* ]]; then
  SALIDA+=$'\n'"OK    autorizar y pedir durante la baja del único administrador: nada pasa  [${AUTORIZA:0:50}]"
else
  SALIDA+=$'\n'"FALLA autorizar y pedir durante la baja: había $HABIA, quedan $QUEDAN  [$AUTORIZA] [$PIDE]"
fi

# ═══ T35 ═══
BITACORA="20261227140000_bitacora_completa.sql"
echo "== filas viejas cruzadas y otra foto"
psql_c -1 < "$AQUI/50_siembra_bitacora.sql" >/dev/null
ANTES="$(psql_c < "$AQUI/foto.sql")"
ANTES_CLI="$(psql_c -At -c "$CLIENTES")"

echo "== $BITACORA"
psql_c -1 < "$MIGS/$BITACORA"
DESPUES="$(psql_c < "$AQUI/foto.sql")"
DESPUES_CLI="$(psql_c -At -c "$CLIENTES")"

SALIDA+=$'\n\n── T35 · 0 · Antes contra después'
LINEAS=$(wc -l <<<"$ANTES")
if [ "$LINEAS" -gt 2000 ] && [ "$ANTES" = "$DESPUES" ]; then
  SALIDA+=$'\n'"OK    el personal activo ve y edita lo mismo ($LINEAS resultados idénticos)"
else
  SALIDA+=$'\n'"FALLA el personal activo NO ve o edita lo mismo ($LINEAS resultados)"
  SALIDA+=$'\n'"$(diff <(echo "$ANTES") <(echo "$DESPUES") | head -20 || true)"
fi
LINEAS=$(wc -l <<<"$ANTES_CLI")
if [ "$LINEAS" -ge 400 ] && [ "$ANTES_CLI" = "$DESPUES_CLI" ]; then
  SALIDA+=$'\n'"OK    los clientes reciben lo mismo de sus diez consultas ($LINEAS resultados idénticos)"
else
  SALIDA+=$'\n'"FALLA los clientes NO reciben lo mismo ($LINEAS resultados)"
  SALIDA+=$'\n'"$(diff <(echo "$ANTES_CLI") <(echo "$DESPUES_CLI") | head -20 || true)"
fi
(echo 'create view prueba.mudanzas_viejas as'; cat "$AQUI/contar_mudanzas_bitacora.sql") | psql_c
SALIDA+=$'\n'"$(psql_c < "$AQUI/60_comprobaciones_bitacora.sql")"

# Carreras entre apuntar y mudar de empresa, en los dos órdenes: la primera sesión se
# queda dentro de su transacción mientras entra la segunda, que tiene que esperar y ser
# rechazada. Un enlace nuevo de T35 y uno que ya se comprobaba, pero sin bloquear.
SALIDA+=$'\n\n── T35 · 8 · Carreras entre apuntar y mudar de empresa'
carrera() {   # nombre · sql de la primera · sql de la segunda · motivo del rechazo
  local segunda
  psql_c -At -c "begin; $2; select pg_sleep(4); commit" >/dev/null &
  sleep 1.5
  segunda="$(psql_c -At -c "$3" 2>&1 || true)"
  wait $!
  if [[ "$segunda" == *"$4"* ]]; then
    SALIDA+=$'\n'"OK    carrera · $1"
  else
    SALIDA+=$'\n'"FALLA carrera · $1  [$segunda]"
  fi
}
psql_c >/dev/null <<'SQL'
insert into sitios (id, org_id, nombre) select prueba.id('carrera:sitio:' || n), prueba.id('A'), 'x' from generate_series(1, 2) n;
insert into contactos (id, org_id, nombre) select prueba.id('carrera:contacto:' || n), prueba.id('A'), 'x' from generate_series(1, 2) n;
SQL
muda()   { echo "update $1 set org_id = prueba.id('B') where id = prueba.id('$2')"; }
apunta() { echo "insert into $1 (org_id, nombre, $2) values (prueba.id('A'), 'carrera', prueba.id('$3'))"; }
carrera "apuntar a un sitio mientras se muda"       "$(muda sitios carrera:sitio:1)"                      "$(apunta contactos sitio_id carrera:sitio:1)"            "Ese sitio no pertenece"
carrera "mudar un sitio mientras lo apuntan"        "$(apunta contactos sitio_id carrera:sitio:2)"        "$(muda sitios carrera:sitio:2)"                          "no pasa a otra"
carrera "apuntar a un contacto mientras se muda"    "$(muda contactos carrera:contacto:1)"                "$(apunta procesos dueno_contacto_id carrera:contacto:1)" "no pertenece a esta organización"
carrera "mudar un contacto mientras lo apuntan"     "$(apunta procesos dueno_contacto_id carrera:contacto:2)" "$(muda contactos carrera:contacto:2)"               "no pasa a otra"
CRUZADAS="$(psql_c -At -c "select count(*) from prueba.cruzadas")"
if [ "$CRUZADAS" = 18 ]; then
  SALIDA+=$'\n'"OK    después de las carreras no hay más enlaces cruzados que los sembrados"
else
  SALIDA+=$'\n'"FALLA después de las carreras hay $CRUZADAS enlaces cruzados, y se sembraron 18"
fi

# ═══ T36 ═══
TRIGGERS="20261227150000_sin_permiso_trigger.sql"
echo "== otra foto"
psql_c -c "update prueba.corte set audit_id = (select max(id) from public.audit_logs)"
ANTES="$(psql_c < "$AQUI/foto.sql")"
ANTES_CLI="$(psql_c -At -c "$CLIENTES")"
# La prueba tiene que ser capaz de ver el hueco que esta tarea cierra.
HUECO="$(psql_c -At -c "select string_agg(r || ':' || has_table_privilege(r, 'audit_logs', 'TRIGGER'), ',') from unnest(array['anon','authenticated','service_role']) r")"

echo "== $TRIGGERS"
psql_c -1 < "$MIGS/$TRIGGERS"
DESPUES="$(psql_c < "$AQUI/foto.sql")"
DESPUES_CLI="$(psql_c -At -c "$CLIENTES")"

SALIDA+=$'\n\n── T36 · 0 · Antes contra después'
if [ "$HUECO" = "anon:true,authenticated:true,service_role:true" ]; then
  SALIDA+=$'\n'"OK    antes de la migración, los tres roles SÍ podían ponerle un trigger a la bitácora"
else
  SALIDA+=$'\n'"FALLA la prueba no reproduce el hueco: $HUECO"
fi
LINEAS=$(wc -l <<<"$ANTES")
if [ "$LINEAS" -gt 2000 ] && [ "$ANTES" = "$DESPUES" ]; then
  SALIDA+=$'\n'"OK    el personal activo ve y edita lo mismo ($LINEAS resultados idénticos)"
else
  SALIDA+=$'\n'"FALLA el personal activo NO ve o edita lo mismo ($LINEAS resultados)"
  SALIDA+=$'\n'"$(diff <(echo "$ANTES") <(echo "$DESPUES") | head -20 || true)"
fi
LINEAS=$(wc -l <<<"$ANTES_CLI")
if [ "$LINEAS" -ge 400 ] && [ "$ANTES_CLI" = "$DESPUES_CLI" ]; then
  SALIDA+=$'\n'"OK    los clientes reciben lo mismo de sus diez consultas ($LINEAS resultados idénticos)"
else
  SALIDA+=$'\n'"FALLA los clientes NO reciben lo mismo ($LINEAS resultados)"
  SALIDA+=$'\n'"$(diff <(echo "$ANTES_CLI") <(echo "$DESPUES_CLI") | head -20 || true)"
fi
SALIDA+=$'\n'"$(psql_c < "$AQUI/70_comprobaciones_trigger.sql")"

# ═══ T37 ═══
CORTE="20261227160000_corte_al_convertir.sql"
echo "== gente que ya usa su cuenta y otra foto"
psql_c -1 < "$AQUI/90_siembra_corte.sql" >/dev/null
# La prueba tiene que ser capaz de ver el hueco que esta tarea cierra: U se convierte antes.
psql_c -At -c "select prueba.ve('socio', 'aal2', format('update organizaciones set tipo_servicio = %L where id = %L returning %L', 'plataforma', prueba.id('U'), 'x'))" >/dev/null
HUECO="$(psql_c -At -c "select prueba.entradas('u_resp') || ' ' || prueba.ve('u_resp', 'aal1', 'select nombre from cliente_vencimientos()')")"
psql_c -c "update prueba.corte set audit_id = (select max(id) from public.audit_logs)"
ANTES="$(psql_c < "$AQUI/foto.sql")"
ANTES_CLI="$(psql_c -At -c "$CLIENTES")"

echo "== $CORTE"
psql_c -1 < "$MIGS/$CORTE"
DESPUES="$(psql_c < "$AQUI/foto.sql")"
DESPUES_CLI="$(psql_c -At -c "$CLIENTES")"

SALIDA+=$'\n\n── T37 · 0 · Antes contra después'
if [ "$HUECO" = "contraseña,teléfono,códigos,sesión,renovar,factor,liga,email,google Vence U" ]; then
  SALIDA+=$'\n'"OK    antes de la migración, convertir SÍ dejaba vivos los accesos anteriores"
else
  SALIDA+=$'\n'"FALLA la prueba no reproduce el hueco: $HUECO"
fi
LINEAS=$(wc -l <<<"$ANTES")
if [ "$LINEAS" -gt 2000 ] && [ "$ANTES" = "$DESPUES" ]; then
  SALIDA+=$'\n'"OK    el personal activo ve y edita lo mismo ($LINEAS resultados idénticos)"
else
  SALIDA+=$'\n'"FALLA el personal activo NO ve o edita lo mismo ($LINEAS resultados)"
  SALIDA+=$'\n'"$(diff <(echo "$ANTES") <(echo "$DESPUES") | head -20 || true)"
fi
LINEAS=$(wc -l <<<"$ANTES_CLI")
if [ "$LINEAS" -ge 400 ] && [ "$ANTES_CLI" = "$DESPUES_CLI" ]; then
  SALIDA+=$'\n'"OK    los clientes reciben lo mismo de sus diez consultas ($LINEAS resultados idénticos)"
else
  SALIDA+=$'\n'"FALLA los clientes NO reciben lo mismo ($LINEAS resultados)"
  SALIDA+=$'\n'"$(diff <(echo "$ANTES_CLI") <(echo "$DESPUES_CLI") | head -20 || true)"
fi
SALIDA+=$'\n'"$(psql_c < "$AQUI/95_comprobaciones_corte.sql")"

sed '/^$/d' <<<"$SALIDA"
OK=$(grep -c '^OK' <<<"$SALIDA" || true)
FALLA=$(grep -c '^FALLA' <<<"$SALIDA" || true)
echo "== Resultado: $OK OK · $FALLA FALLA"
[ "$FALLA" = 0 ] && [ "$OK" -ge 565 ]
