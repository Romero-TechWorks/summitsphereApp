#!/usr/bin/env bash
# Prueba de punta a punta de B3 (panel de cuestionarios, `/c` y su enlace con
# `/c/[token]` y la API de envío de B2) contra un Supabase LOCAL
# [TW-CESARROEL · B3]. Nunca contra la base real.
#
# Antes (desde summitApp/, como en B2):
#   1. `npx supabase start` en una carpeta de trabajo con las 23 migraciones
#      (`project_id = "cuestb3"`).
#   2. `npm run dev` con las variables EN LA LÍNEA DE COMANDO: URL y llaves que
#      da `supabase status` + llaves de PRUEBA de Turnstile
#      (sitio 1x00000000000000000000AA, secreta 1x0000000000000000000000000000000AA).
# Luego:
#   API_URL=… ANON_KEY=… SERVICE_KEY=… [BASE=http://localhost:3000]
#   [BD=supabase_db_cuestb3] [LOG_DEV=<log de npm run dev>]
#   bash supabase/pruebas/b3_cuestionarios/punta_a_punta.sh
#
# Todo por HTTP contra `npm run dev`: las acciones del panel por
# `POST /api/cuestionarios/panel` con las cookies de cada cuenta (el socio con
# TOTP: el `config.toml` local necesita `[auth.mfa.totp] enroll_enabled =
# verify_enabled = true`), las páginas públicas y la API de envío. Los QR de la
# hoja se decodifican con `qr.ts` (comprobado con `qr_autoprueba.ts`).
set -euo pipefail
AQUI="$(cd "$(dirname "$0")" && pwd)"
RAIZ="$(cd "$AQUI/../../.." && pwd)"
: "${API_URL:?falta API_URL}" "${ANON_KEY:?falta ANON_KEY}" "${SERVICE_KEY:?falta SERVICE_KEY}"
export BASE="${BASE:-http://localhost:3000}" BD="${BD:-supabase_db_cuestb3}" AQUI
cd "$RAIZ"
node --no-warnings "$AQUI/qr_autoprueba.ts"
node --no-warnings "$AQUI/punta_a_punta.ts"
