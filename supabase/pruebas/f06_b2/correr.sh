#!/usr/bin/env bash
# Prueba en Docker de 20261229110000_configuracion_de_la_firma.sql [F06·B2 · T46].
#
#   bash supabase/pruebas/f06_b2/correr.sh        (desde summitApp/)
#
# Levanta un Postgres de Supabase LOCAL y desechable, aplica todas las migraciones
# anteriores con las siembras de f06_b1 en medio, anota qué podía cambiar cada quien, aplica
# la nueva y corre las comprobaciones. Antes, con node, lo que hace la cola sin señal con el
# rechazo. Nunca toca la base real, no abre ningún puerto y no deja archivos. Sale con error
# si algo falla.
#
# Variables: CONTENEDOR (f06-b2-prueba); CONSERVAR=1 para no borrarlo al final.
# ROTURA=sin_candado | plantillas_libres | solo_nombre rompe el candado a propósito: tiene que
# salir con FALLA.
set -euo pipefail

AQUI="$(cd "$(dirname "$0")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
MIGS="$RAIZ/supabase/migrations"
B1="$RAIZ/supabase/pruebas/f06_b1"
NUEVA="20261229110000_configuracion_de_la_firma.sql"
IMAGEN="supabase/postgres:17.6.1.155"
CONTENEDOR="${CONTENEDOR:-f06-b2-prueba}"

psql_c() { docker exec -i "$CONTENEDOR" psql -U "${USUARIO:-postgres}" -d postgres -v ON_ERROR_STOP=1 -q "$@"; }

echo "== la cola sin señal"
COLA="$(node --test "$AQUI/cola.test.mjs" 2>&1)" && echo "OK    un cambio rechazado se ve, no bloquea la cola y hace releer la base" || { echo "$COLA"; echo "FALLA node --test $AQUI/cola.test.mjs"; exit 1; }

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

echo "== configuración sembrada ANTES, y la migración"
psql_c -1 < "$AQUI/10_siembra.sql" >/dev/null
psql_c -1 < "$MIGS/$NUEVA" || { echo "FALLA $NUEVA"; exit 1; }

FN="public.candado_configuracion_firma()"
rompe() { psql_c -c "do \$r\$ declare a text := pg_get_functiondef('$FN'::regprocedure); b text := replace(a, \$x\$$1\$x\$, \$x\$$2\$x\$); begin if a = b then raise exception 'la rotura no rompió nada'; end if; execute b; end \$r\$"; }
case "${ROTURA:-}" in
  "") ;;
  sin_candado) psql_c -c "drop trigger config_firma_candado_dev on public.config_firma" ;;
  plantillas_libres) rompe "#- '{plantillas,dev}'" "- 'plantillas'" ;;
  solo_nombre) rompe "- 'actualizado_en'" "- 'actualizado_en' - 'logotipo_url'" ;;
  *) echo "FALLA no conozco la rotura $ROTURA"; exit 1 ;;
esac
[ -z "${ROTURA:-}" ] || echo "== ROTO a propósito: $ROTURA"

# Lo que manda la app al guardar cada plantilla, con su propia función.
arma() { node --no-warnings --input-type=module -e '
  const { conPlantilla } = await import(process.argv[1])
  const [, , previo, quien] = process.argv
  const una = conPlantilla(JSON.parse(previo), quien === "dev", "tareas", { app: quien })
  process.stdout.write(JSON.stringify(conPlantilla(una, quien === "dev", "verificacion", { app: quien })))' "$RAIZ/src/lib/auth/particion.ts" "$1" "$2"; }
DE_DEV="$(arma "$(psql_c -Atc 'select plantillas from public.config_firma')" dev)"
DE_SOCIO="$(arma "$DE_DEV" socio)"

SALIDA="$(psql_c -v de_dev="$DE_DEV" -v de_socio="$DE_SOCIO" < "$AQUI/20_comprobaciones.sql")"
sed '/^$/d' <<<"$SALIDA"
OK=$(grep -c '^OK' <<<"$SALIDA" || true)
FALLA=$(grep -c '^FALLA' <<<"$SALIDA" || true)
echo "== Resultado: $OK OK · $FALLA FALLA"
[ "$FALLA" = 0 ] && [ "$OK" -ge 80 ]
