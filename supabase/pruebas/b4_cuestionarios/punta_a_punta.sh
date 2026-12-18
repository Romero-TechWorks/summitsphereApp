#!/usr/bin/env bash
# Prueba de punta a punta de B4 (resultados, informe del centro de trabajo,
# constancias y cuestionarios contestados) contra un Supabase LOCAL
# [TW-CESARROEL · B4]. Nunca contra la base real.
#
# Antes (desde summitApp/, como en B3):
#   1. `npx supabase start` en una carpeta de trabajo con las 23 migraciones
#      (`project_id = "cuestb4"`, `[auth.mfa.totp] enroll_enabled =
#      verify_enabled = true`).
#   2. `npm run dev` con las variables EN LA LÍNEA DE COMANDO: URL y llaves que
#      da `supabase status` + llaves de PRUEBA de Turnstile
#      (sitio 1x00000000000000000000AA, secreta 1x0000000000000000000000000000000AA).
#      ⚠️ No `npm run start`: el build inlinea NEXT_PUBLIC_* de `.env.local`.
# Luego:
#   API_URL=… ANON_KEY=… SERVICE_KEY=… [BASE=http://localhost:3000]
#   [BD=supabase_db_cuestb4] [MUESTRAS=<carpeta para los PDF>] [CHROME=chromium]
#   bash supabase/pruebas/b4_cuestionarios/punta_a_punta.sh
#
# Con MUESTRAS, imprime los 3 documentos a PDF con Chrome sin ventana,
# apretando el botón «Imprimir» de cada pantalla (`chrome.ts`).
set -euo pipefail
AQUI="$(cd "$(dirname "$0")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
: "${API_URL:?falta API_URL}" "${ANON_KEY:?falta ANON_KEY}" "${SERVICE_KEY:?falta SERVICE_KEY}"
export BASE="${BASE:-http://localhost:3000}" BD="${BD:-supabase_db_cuestb4}" AQUI MUESTRAS="${MUESTRAS:-}"
cd "$RAIZ"
node --no-warnings "$AQUI/punta_a_punta.ts"
