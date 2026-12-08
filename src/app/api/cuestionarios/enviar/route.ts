import { NextResponse } from 'next/server'
import { basesEnvio } from '@/lib/cuestionarios/servidor'
import { MAX_CUERPO, leerCuerpoConTope, procesarEnvio, verificarTurnstile } from '@/lib/cuestionarios/envio'
import type { DependenciasEnvio, ResultadoEnvio } from '@/lib/cuestionarios/envio'

/**
 * `POST /api/cuestionarios/enviar` [TW-CESARROEL · B2].
 *
 * Sin sesión (excluida del guard en `src/proxy.ts`): la llave es el token del
 * link o el código. La lógica completa —tamaño, zod, Turnstile, token,
 * calificación en el servidor y `cuest_enviar`— está en
 * `lib/cuestionarios/envio.ts`; aquí sólo se arman las dependencias reales.
 *
 * ⚠️ **Nada se registra**: ni token, ni respuestas, ni IP, ni user-agent. No hay
 * `console.*` aquí, y Sentry tapa el token y tira el cuerpo de esta ruta
 * (`lib/cuestionarios/privacidad.ts`). Tampoco se escribe en `audit_logs`
 * aunque se use `service_role`: con su hora se cruzaría código ↔ respuesta
 * en la Guía III (D12).
 */
export const runtime = 'nodejs'

const sinCache = { 'Cache-Control': 'no-store' }

const responder = (r: ResultadoEnvio) => NextResponse.json(r.cuerpo, { status: r.status, headers: sinCache })

export async function POST(request: Request) {
  // Se rechaza antes de leer si el cuerpo declara ser grande; y como
  // `content-length` puede faltar o mentir, se lee contando bytes y se corta en
  // cuanto pasa del tope, sin leer el resto.
  const declarado = Number(request.headers.get('content-length') ?? '0')
  if (declarado > MAX_CUERPO) return responder({ status: 413, cuerpo: { error: 'datos' } })

  const leido = await leerCuerpoConTope(request.body, MAX_CUERPO)
  if (!leido.ok) return responder({ status: leido.status, cuerpo: { error: 'datos' } })
  const texto = leido.texto

  // El sitio desde el que se pidió: el widget corre en la misma página, así que
  // el `hostname` que reporta Cloudflare tiene que ser éste.
  const hostname = new URL(request.url).hostname

  let deps: DependenciasEnvio
  try {
    deps = {
      ...basesEnvio(),
      verificarTurnstile: (token) => verificarTurnstile(token, {
        secreto: process.env.TURNSTILE_SECRET_KEY,
        produccion: process.env.NODE_ENV === 'production',
        fetch: (url, init) => fetch(url, init),
        hostname,
      }),
    }
  } catch {
    // Falta configuración del servidor (la llave de `service_role`).
    return responder({ status: 500, cuerpo: { error: 'error' } })
  }

  return responder(await procesarEnvio(deps, texto))
}
