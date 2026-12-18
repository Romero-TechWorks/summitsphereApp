#!/usr/bin/env bash
# Prueba de punta a punta de B5 (el ensayo: generar.ts, el .sql y sus candados,
# y el guion CR06) contra un Supabase LOCAL [TW-CESARROEL · B5]. Nunca contra
# la base real.
#
# Antes (desde summitApp/, como en B4):
#   1. `npx supabase start` en una carpeta de trabajo con las 23 migraciones
#      (`project_id = "cuestb5"`, `[auth.mfa.totp] enroll_enabled =
#      verify_enabled = true`).
#   2. `npm run dev` con las variables EN LA LÍNEA DE COMANDO: URL y llaves que
#      da `supabase status` + llaves de PRUEBA de Turnstile
#      (sitio 1x00000000000000000000AA, secreta 1x0000000000000000000000000000000AA).
# Luego:
#   API_URL=… ANON_KEY=… SERVICE_KEY=… [BASE=http://localhost:3000]
#   [BD=supabase_db_cuestb5] [MUESTRAS=<carpeta para los PDF>] [CHROME=chromium]
#   bash supabase/pruebas/b5_ensayo/punta_a_punta.sh
set -euo pipefail
AQUI="$(cd "$(dirname "$0")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
: "${API_URL:?falta API_URL}" "${ANON_KEY:?falta ANON_KEY}" "${SERVICE_KEY:?falta SERVICE_KEY}"
export BASE="${BASE:-http://localhost:3000}" BD="${BD:-supabase_db_cuestb5}" AQUI MUESTRAS="${MUESTRAS:-}"
cd "$RAIZ"
node --no-warnings "$AQUI/punta_a_punta.ts"
