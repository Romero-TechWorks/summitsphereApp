/**
 * Sentry — runtime Edge.
 *
 * Lo carga `src/instrumentation.ts` cuando `NEXT_RUNTIME === 'edge'`. Aquí cae
 * `src/proxy.ts`, que es el guard de sesión: si falla, la app entera es
 * inaccesible. Es justo lo que hay que vigilar.
 */

import * as Sentry from '@sentry/nextjs'
import { limpiarBreadcrumb, limpiarEventoSentry } from '@/lib/cuestionarios/privacidad'

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN

Sentry.init({
  dsn,
  enabled: Boolean(dsn),
  tracesSampleRate: 1,
  sendDefaultPii: false,
  debug: false,

  // Cuestionarios [TW-CESARROEL · B2]: el token de `/c/<token>` es una
  // credencial y el cuerpo de `/api/cuestionarios/enviar` son respuestas de
  // salud y de riesgo psicosocial. Ninguno de los dos sale hacia Sentry.
  beforeSend: (evento) => limpiarEventoSentry(evento),
  beforeSendTransaction: (evento) => limpiarEventoSentry(evento),
  beforeBreadcrumb: (miga) => limpiarBreadcrumb(miga),
})
