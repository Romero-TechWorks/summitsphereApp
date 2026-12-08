#!/usr/bin/env bash
# Prueba de punta a punta de B2 (`/c/[token]` y `/api/cuestionarios/enviar`)
# contra un Supabase LOCAL [TW-CESARROEL · B2]. Nunca contra la base real.
#
# Antes (desde summitApp/, ver la entrega de B2 para los comandos exactos):
#   1. `npx supabase start` en una carpeta de trabajo con las 23 migraciones.
#   2. `npm run dev` con las variables EN LA LÍNEA DE COMANDO: URL y llaves que
#      da `supabase status` + llaves de PRUEBA de Turnstile
#      (sitio 1x00000000000000000000AA, secreta 1x0000000000000000000000000000000AA).
# Luego:
#   bash supabase/pruebas/b2_cuestionarios/punta_a_punta.sh
#
# Variables: BASE (http://localhost:3000), BD (contenedor supabase_db_cuestb2),
# LOG_DEV (archivo con la salida de `npm run dev`, para buscar fugas).
set -euo pipefail

AQUI="$(cd "$(dirname "$0")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
BASE="${BASE:-http://localhost:3000}"
BD="${BD:-supabase_db_cuestb2}"
DUMMY='XXXX.DUMMY.TOKEN.XXXX'   # token que acepta la secreta de prueba de Cloudflare

sql() { docker exec -i "$BD" psql -U postgres -d postgres -v ON_ERROR_STOP=1 -Atq "$@"; }
cuerpo() { node "$AQUI/cuerpos.ts" "$@" 2>/dev/null; }
enviar() { curl -s -o /tmp/b2_resp.json -w '%{http_code}' -X POST "$BASE/api/cuestionarios/enviar" -H 'content-type: application/json' --data-binary "$1"; }

OK=0; FALLA=0
ok()    { echo "OK    $1"; OK=$((OK + 1)); }
falla() { echo "FALLA $1"; FALLA=$((FALLA + 1)); }
es()    { if [ "$2" = "$3" ]; then ok "$1"; else falla "$1 (esperaba «$3», salió «$2»)"; fi; }

NO_DISP='Este link no está disponible'

echo "== siembra (idempotente: borra lo sembrado antes)"
sql -c "delete from cuest_respuestas where aplicacion_id::text like '00000000-0000-0000-0000-0000000b20%';
        delete from cuest_aplicaciones where id::text like '00000000-0000-0000-0000-0000000b20%';" 2>/dev/null || true
sql < "$AQUI/10_siembra.sql"

echo "== páginas"
HTML="$(curl -s "$BASE/c/gr1-ana-prueba-0001")"
grep -q 'Ana Prueba' <<<"$HTML" && ok "GR1: la página carga con el nombre del propio participante" || falla "GR1: no carga"
HASH="$(sql -c "select cuest_hash_credencial('gr1-ana-prueba-0001')")"
if grep -q "$HASH" <<<"$HTML" || grep -q '0000000b2001' <<<"$HTML" || grep -q 'Beto Prueba' <<<"$HTML"; then
  falla "GR1: al navegador llegó un hash, un id o el nombre de otra persona"
else ok "GR1: al navegador no llegan hashes, ids ni datos de otra persona"; fi
# La pantalla se pinta en el navegador: el marcador está en el JS de la página.
CHUNKS="$(grep -oE 'static/chunks/app/c/[^"\\]+\.js' <<<"$HTML" | sort -u || true)"
MARCA=0; for c in $CHUNKS; do JS="$(curl -s "$BASE/_next/$c")"; grep -q 'Aviso de privacidad pendiente de César Roel Abogados' <<<"$JS" && MARCA=1; done
es "GR1: el marcador del aviso de privacidad está en la pantalla" "$MARCA" 1
grep -q 'Guía de Referencia III' <<<"$(curl -s "$BASE/c/GR3-PRUEBA-0001")" && ok "GR3: la página carga" || falla "GR3: no carga"

CAB="$(curl -s -D - -o /dev/null "$BASE/c/GR3-PRUEBA-0001" | tr -d '\r')"
grep -qi '^referrer-policy: no-referrer' <<<"$CAB" && ok "/c/*: Referrer-Policy no-referrer" || falla "/c/*: falta Referrer-Policy"
grep -qi '^location: .*/login' <<<"$CAB" && falla "/c/* redirige a /login" || ok "/c/* no pide sesión"

for t in falso-0000 GR3-CERRADA-0001; do
  grep -q "$NO_DISP" <<<"$(curl -s "$BASE/c/$t")" && ok "token $t: mensaje único" || falla "token $t: otro mensaje"
done

echo "== envío"
es "sin Turnstile: 403" "$(enviar "$(cuerpo gr3 GR3-PRUEBA-0001)")" 403
# (Con la secreta de prueba «1x…AA» Cloudflare acepta CUALQUIER token, así que
# «token inválido» no se puede probar aquí: lo cubren las pruebas de node.)
es "aplicación cerrada: 404" "$(enviar "$(cuerpo gr3 GR3-CERRADA-0001 "$DUMMY")")" 404
es "token falso: 404" "$(enviar "$(cuerpo gr3 no-existe-123 "$DUMMY")")" 404
es "nada guardado tras los rechazos" "$(sql -c "select count(*) from cuest_respuestas where aplicacion_id::text like '00000000-0000-0000-0000-0000000b20%'")" 0

es "GR1 completa: 200" "$(enviar "$(cuerpo gr1 gr1-ana-prueba-0001 "$DUMMY")")" 200
grep -qE '^\{"folio":"[0-9A-F]{12}"\}$' /tmp/b2_resp.json && ok "GR1: sólo vuelve el folio ($(cat /tmp/b2_resp.json))" || falla "GR1: respuesta $(cat /tmp/b2_resp.json)"
es "GR3 completa: 200" "$(enviar "$(cuerpo gr3 GR3-PRUEBA-0001 "$DUMMY")")" 200
grep -qE '^\{"folio":"[0-9A-F]{12}"\}$' /tmp/b2_resp.json && ok "GR3: sólo vuelve el folio ($(cat /tmp/b2_resp.json))" || falla "GR3: respuesta $(cat /tmp/b2_resp.json)"

es "GR1 token usado: 404" "$(enviar "$(cuerpo gr1 gr1-ana-prueba-0001 "$DUMMY")")" 404
es "GR3 código usado: 404" "$(enviar "$(cuerpo gr3 GR3-PRUEBA-0001 "$DUMMY")")" 404
for t in gr1-ana-prueba-0001 GR3-PRUEBA-0001; do
  grep -q "$NO_DISP" <<<"$(curl -s "$BASE/c/$t")" && ok "usado $t: el mismo mensaje" || falla "usado $t: otro mensaje"
done

echo "== lo guardado"
es "GR1: calificada en el servidor (REQUIERE) con consentimiento y versión" \
  "$(sql -c "select calificacion->>'etiqueta', consentimiento_version, consentimiento_texto like '%Nombre escrito: Ana Prueba', participante_id is not null
             from cuest_respuestas where aplicacion_id = '00000000-0000-0000-0000-0000000b2001'")" \
  "REQUIERE valoración clínica|nom035-gr1@1/consent@1|t|t"
es "GR3: sin participante, sin consentimiento, calificación de suma, fecha = hoy" \
  "$(sql -c "select participante_id is null, consentimiento_texto is null, calificacion->>'tipo', fecha = (now() at time zone 'America/Mexico_City')::date
             from cuest_respuestas where aplicacion_id = '00000000-0000-0000-0000-0000000b2003'")" \
  "t|t|suma|t"
es "GR3: ninguna columna con hora ni referencia al código en cuest_respuestas" \
  "$(sql -c "select count(*) from information_schema.columns where table_name = 'cuest_respuestas'
             and (data_type like 'timestamp%' or data_type like 'time%' or column_name like '%codigo%')")" 0
es "GR3: las respuestas guardadas no llevan el código" \
  "$(sql -c "select count(*) from cuest_respuestas where aplicacion_id = '00000000-0000-0000-0000-0000000b2003'
             and (respuestas::text || datos_generales::text || calificacion::text) like '%GR3-PRUEBA%'")" 0
es "GR3: cuest_codigos sin columna de hora" \
  "$(sql -c "select count(*) from information_schema.columns where table_name = 'cuest_codigos' and data_type like 'time%'")" 0
es "audit_logs no registró nada de cuest_respuestas ni cuest_codigos" \
  "$(sql -c "select count(*) from audit_logs where tabla in ('cuest_respuestas','cuest_codigos','cuest_participantes')" 2>/dev/null || echo 0)" 0

if [ -n "${LOG_DEV:-}" ] && [ -f "$LOG_DEV" ]; then
  # Las líneas `GET /c/<token> 200 in …` son el registro de peticiones de
  # `next dev` (sólo en desarrollo), no código de la app: se excluyen.
  if grep -vE '^\s*(GET|POST) /c/' "$LOG_DEV" | grep -qE 'gr1-ana-prueba|GR3-PRUEBA|DUMMY\.TOKEN|algunas_veces'; then
    falla "el log del servidor contiene tokens o respuestas"
  else ok "el log del servidor no contiene tokens ni respuestas"; fi
fi

echo "== Resultado: $OK OK · $FALLA FALLA"
[ "$FALLA" = 0 ]
