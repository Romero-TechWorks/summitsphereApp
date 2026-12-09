import { NextResponse } from 'next/server'
import { procesarPanel } from '@/lib/cuestionarios/panel'
import type { ResultadoPanel } from '@/lib/cuestionarios/panel'
import { dependenciasPanel } from '@/lib/cuestionarios/panelServidor'
import { origenDeLinks } from '@/lib/cuestionarios/dominio'

/**
 * `POST /api/cuestionarios/panel` [TW-CESARROEL · B3]: las acciones del panel
 * de Summit (crear, borrar, cargar personal, regenerar link, generar y reponer
 * códigos, abrir, cerrar).
 *
 * **Con sesión**: pasa por el guard de `src/proxy.ts` (sólo `enviar` está
 * excluida). El candado completo —sesión, usuario activo, aplicación por RLS,
 * `puedo_editar_org`, lector de la Guía I— está en `lib/cuestionarios/panel.ts`,
 * antes de cualquier `service_role`.
 *
 * ⚠️ La respuesta lleva links y códigos en claro **una sola vez**: `no-store`,
 * y aquí no hay `console.*`. Sentry tira el cuerpo de todo `/api/cuestionarios/`
 * (`lib/cuestionarios/privacidad.ts`).
 *
 * Contra CSRF: sólo `application/json` (un formulario de otro sitio no puede
 * mandarlo sin preflight) y, si viene `Origin`, tiene que ser este sitio.
 */
export const runtime = 'nodejs'

const sinCache = { 'Cache-Control': 'no-store' }
const MAX_CUERPO = 256 * 1024

const responder = (r: ResultadoPanel) => NextResponse.json(r.cuerpo, { status: r.status, headers: sinCache })

/**
 * El origen con el que llegó la petición (el del navegador). `request.url` no
 * sirve: con `next dev -H 0.0.0.0` trae `http://0.0.0.0:3000`, y entonces el
 * `Origin` del navegador nunca coincidía y los links salían a `0.0.0.0`. Se
 * toma `x-forwarded-host`/`host` (en Vercel los pone su borde) y, si no tienen
 * forma de host, se cae a `request.url`.
 */
function origenDe(request: Request): string {
  const url = new URL(request.url)
  const host = (request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? '').split(',')[0].trim()
  const proto = (request.headers.get('x-forwarded-proto') ?? url.protocol.replace(/:$/, '')).split(',')[0].trim().toLowerCase()
  if (!/^(?:[a-z0-9-]+(?:\.[a-z0-9-]+)*|\[[0-9a-f:]+\])(?::\d{1,5})?$/i.test(host) || (proto !== 'http' && proto !== 'https')) {
    return url.origin
  }
  return `${proto}://${host.toLowerCase()}`
}

export async function POST(request: Request) {
  const origen = origenDe(request)

  const tipo = request.headers.get('content-type') ?? ''
  if (!tipo.toLowerCase().startsWith('application/json')) {
    return responder({ status: 415, cuerpo: { ok: false, motivo: 'Se espera JSON.' } })
  }
  const origenPeticion = request.headers.get('origin')
  if (origenPeticion !== null && origenPeticion !== origen) {
    return responder({ status: 403, cuerpo: { ok: false, motivo: 'Origen no permitido.' } })
  }
  if (Number(request.headers.get('content-length') ?? '0') > MAX_CUERPO) {
    return responder({ status: 413, cuerpo: { ok: false, motivo: 'La petición es demasiado grande.' } })
  }

  let texto: string
  try {
    texto = await request.text()
  } catch {
    return responder({ status: 400, cuerpo: { ok: false, motivo: 'No se pudo leer la petición.' } })
  }
  if (texto.length > MAX_CUERPO) {
    return responder({ status: 413, cuerpo: { ok: false, motivo: 'La petición es demasiado grande.' } })
  }

  let cuerpo: unknown
  try {
    cuerpo = JSON.parse(texto)
  } catch {
    return responder({ status: 400, cuerpo: { ok: false, motivo: 'La petición no es JSON válido.' } })
  }

  let deps
  try {
    // Links y QR: en producción, siempre el dominio de producción; en otro
    // entorno, el de la petición con aviso de prueba (`lib/cuestionarios/dominio.ts`).
    deps = await dependenciasPanel(origenDeLinks(process.env.VERCEL_ENV, origen))
  } catch {
    return responder({ status: 500, cuerpo: { ok: false, motivo: 'Falta configuración del servidor.' } })
  }
  return responder(await procesarPanel(deps, cuerpo))
}
