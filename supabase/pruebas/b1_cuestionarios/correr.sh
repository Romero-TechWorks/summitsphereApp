#!/usr/bin/env bash
# Prueba de 20261208120000_cuestionarios_nom035.sql en Docker [TW-CESARROEL · B1].
#
#   bash supabase/pruebas/b1_cuestionarios/correr.sh        (desde summitApp/)
#
# Levanta un Postgres de Supabase LOCAL y desechable (misma versión que la base
# real), aplica las 22 migraciones anteriores en orden, siembra datos, aplica la
# nueva y corre las comprobaciones. Nunca toca la base real: no usa `supabase
# link`, ni `db push`, ni la URL del pooler.
#
# Variables: CONTENEDOR (cuest-b1-prueba), PUERTO (55433), CONSERVAR=1 para no
# borrar el contenedor al final (sirve para regenerar los tipos con --db-url).
set -euo pipefail

AQUI="$(cd "$(dirname "$0")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIGS="$RAIZ/supabase/migrations"
NUEVA="20261208120000_cuestionarios_nom035.sql"
IMAGEN="supabase/postgres:17.6.1.155"
CONTENEDOR="${CONTENEDOR:-cuest-b1-prueba}"
PUERTO="${PUERTO:-55433}"

psql_c() { docker exec -i "$CONTENEDOR" psql -U "${USUARIO:-postgres}" -d postgres -v ON_ERROR_STOP=1 -q "$@"; }

docker rm -f "$CONTENEDOR" >/dev/null 2>&1 || true
docker run -d --name "$CONTENEDOR" -e POSTGRES_PASSWORD=prueba -p "127.0.0.1:$PUERTO:5432" "$IMAGEN" >/dev/null
[ "${CONSERVAR:-0}" = 1 ] || trap 'docker rm -f "$CONTENEDOR" >/dev/null 2>&1 || true' EXIT

for _ in $(seq 1 60); do
  docker exec "$CONTENEDOR" psql -U postgres -d postgres -Atc 'select 1' >/dev/null 2>&1 && break
  sleep 2
done
sleep 3

echo "== storage mínimo (lo crea el servicio de Storage en la base real)"
USUARIO=supabase_admin psql_c < "$AQUI/00_storage_minimo.sql"

echo "== migraciones anteriores, en orden"
n=0
for m in "$MIGS"/*.sql; do
  [ "$(basename "$m")" = "$NUEVA" ] && continue
  psql_c -1 < "$m" >/dev/null
  n=$((n + 1))
done
echo "   $n aplicadas"

echo "== datos sembrados ANTES de la nueva"
psql_c < "$AQUI/10_siembra.sql"

echo "== $NUEVA"
psql_c -1 < "$MIGS/$NUEVA"

echo "== comprobaciones"
SALIDA="$(psql_c < "$AQUI/20_comprobaciones.sql" | grep -E '^(OK|FALLA|──)')"

echo "== doble envío SIMULTÁNEO con el mismo código (dos sesiones)"
TMPA="$(mktemp)"
ENV="select prueba.jwt('service_role', null); set role service_role;"
LLAMADA="select cuest_enviar('00000000-0000-0000-0000-00000000c003', 'cod-2', '{}', '{}', '{}');"
( printf '%s\nbegin;\n%s\nselect pg_sleep(3);\ncommit;\n' "$ENV" "$LLAMADA" \
    | docker exec -i "$CONTENEDOR" psql -U postgres -d postgres -Atq -v ON_ERROR_STOP=1 >/dev/null 2>&1 && echo A_OK || echo A_ERROR ) > "$TMPA" &
sleep 1
B="$( printf '%s\n%s\n' "$ENV" "$LLAMADA" | docker exec -i "$CONTENEDOR" psql -U postgres -d postgres -Atq -v ON_ERROR_STOP=1 >/dev/null 2>&1 && echo B_OK || echo B_ERROR )"
wait
A="$(cat "$TMPA")"; rm -f "$TMPA"
USADOS="$(psql_c -At -c "select count(*) from cuest_respuestas where aplicacion_id = '00000000-0000-0000-0000-00000000c003'")"
if [ "$A" = A_OK ] && [ "$B" = B_ERROR ] && [ "$USADOS" = 5 ]; then
  SALIDA="$SALIDA"$'\n'"OK    dos envíos simultáneos con cod-2: entra uno ($A, $B, 5 respuestas)"
else
  SALIDA="$SALIDA"$'\n'"FALLA dos envíos simultáneos con cod-2 ($A, $B, $USADOS respuestas)"
fi

echo "$SALIDA"
OK=$(grep -c '^OK' <<<"$SALIDA" || true)
FALLA=$(grep -c '^FALLA' <<<"$SALIDA" || true)
echo "== Resultado: $OK OK · $FALLA FALLA"
[ "$FALLA" = 0 ]
