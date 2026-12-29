#!/usr/bin/env bash
# Prueba en Docker de 20261228120000_bitacora_legible.sql [F06·B5 · T24].
#
#   bash supabase/pruebas/f06_b5/correr.sh        (desde summitApp/)
#
# Levanta un Postgres de Supabase LOCAL y desechable, aplica todas las migraciones
# anteriores con las siembras de f06_b1 en medio, siembra la bitácora, aplica la nueva y
# corre las comprobaciones. Nunca toca la base real, no abre ningún puerto y no deja
# archivos. Sale con error si algo falla.
#
# Variables: CONTENEDOR (f06-b5-prueba); CONSERVAR=1 para no borrarlo al final;
# EXPLICA=1 para medir además los planes con 200,000 renglones.
set -euo pipefail

AQUI="$(cd "$(dirname "$0")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIGS="$RAIZ/supabase/migrations"
B1="$RAIZ/supabase/pruebas/f06_b1"
NUEVA="20261228120000_bitacora_legible.sql"
IMAGEN="supabase/postgres:17.6.1.155"
CONTENEDOR="${CONTENEDOR:-f06-b5-prueba}"

psql_c() { docker exec -i "$CONTENEDOR" psql -U "${USUARIO:-postgres}" -d postgres -v ON_ERROR_STOP=1 -q "$@"; }

docker rm -f "$CONTENEDOR" >/dev/null 2>&1 || true
[ "${CONSERVAR:-0}" = 1 ] || trap 'docker rm -f "$CONTENEDOR" >/dev/null 2>&1 || true' EXIT
docker run -d --name "$CONTENEDOR" -e POSTGRES_PASSWORD=prueba "$IMAGEN" >/dev/null
for _ in $(seq 1 60); do
  docker exec "$CONTENEDOR" psql -h 127.0.0.1 -U postgres -d postgres -Atc 'select 1' >/dev/null 2>&1 && break
  sleep 1
done
sleep 2

echo "== storage y auth mínimos, y migraciones anteriores con datos en medio"
USUARIO=supabase_admin psql_c < "$B1/../b1_cuestionarios/00_storage_minimo.sql"
USUARIO=supabase_admin psql_c < "$B1/05_auth_minimo.sql"
n=0
for m in "$MIGS"/*.sql; do
  [[ "$(basename "$m")" < "$NUEVA" ]] || continue
  case "$(basename "$m")" in
    20261227120000_*) psql_c -1 < "$B1/10_siembra.sql" >/dev/null; psql_c -1 < "$B1/15_sondeo.sql" >/dev/null ;;
    20261227130000_*) psql_c < "$B1/20_comprobaciones.sql" >/dev/null; psql_c -1 < "$B1/30_siembra_plataforma.sql" >/dev/null ;;
    20261227140000_*) psql_c -c "update organizaciones set tipo_servicio = 'plataforma' where id in (prueba.id('P'), prueba.id('Q'))"
                      psql_c -1 < "$B1/50_siembra_bitacora.sql" >/dev/null ;;
  esac
  psql_c -1 < "$m" >/dev/null || { echo "FALLA $m"; exit 1; }
  n=$((n + 1))
done
echo "   $n aplicadas"

echo "== bitácora sembrada ANTES, y la migración"
psql_c -1 < "$AQUI/10_siembra.sql" >/dev/null
psql_c -1 < "$MIGS/$NUEVA" || { echo "FALLA $NUEVA"; exit 1; }

SALIDA="$(psql_c < "$AQUI/20_comprobaciones.sql")"

if [ "${EXPLICA:-0}" = 1 ]; then
  echo "== planes"
  USUARIO=supabase_admin psql_c < "$AQUI/explica.sql" 2>&1 | awk '
    /^── |renglones ·|^ERROR/ { print }
    /select array_agg\(x.id\)/ { mira = 1 }
    mira && /on audit_logs l / { sub(/^ *-> */, ""); print "   " $0; mira = 0 }'
fi

sed '/^$/d' <<<"$SALIDA"
OK=$(grep -c '^OK' <<<"$SALIDA" || true)
FALLA=$(grep -c '^FALLA' <<<"$SALIDA" || true)
echo "== Resultado: $OK OK · $FALLA FALLA"
[ "$FALLA" = 0 ] && [ "$OK" -ge 101 ]
