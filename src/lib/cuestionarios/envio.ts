/**
 * El envío de un cuestionario contestado [TW-CESARROEL · B2].
 *
 * Toda la lógica de `POST /api/cuestionarios/enviar`, con sus dependencias
 * inyectadas (Turnstile, base) para probarla sin red. La ruta sólo arma las
 * dependencias reales y devuelve lo que sale de aquí.
 *
 * Orden: tamaño → forma (zod) → Turnstile → token → validar y **calificar en el
 * servidor** → `cuest_enviar`. El navegador recibe sólo el folio.
 *
 * ⚠️ **Nada de esto se registra**: ni el token, ni las respuestas, ni la IP, ni
 * el user-agent. No hay `console.*` en este archivo ni en la ruta, y los
 * errores salen con un mensaje genérico, sin detalle de SQL.
 */
import { z } from 'zod'
import { calificar } from './calificador.ts'
import { MAX_TOKEN, resolverCredencial } from './credencial.ts'
import type { ClienteBd } from './credencial.ts'
import { ACCION_TURNSTILE } from './turnstile.ts'

/** Tope del cuerpo. 72 respuestas y unos datos generales caben en ~4 KB. */
export const MAX_CUERPO = 32 * 1024

const Corto = z.string().max(64)

export const CuerpoEnvio = z.object({
  token: z.string().min(1).max(MAX_TOKEN),
  datosGenerales: z.record(Corto, z.string().max(200)).refine((r) => Object.keys(r).length <= 30),
  respuestas: z.record(Corto, Corto).refine((r) => Object.keys(r).length <= 300),
  consentimiento: z.object({ aceptado: z.literal(true), nombre: z.string().trim().min(1).max(200) }).optional(),
  turnstile: z.string().max(4096).optional(),
}).strict()
export type CuerpoEnvio = z.infer<typeof CuerpoEnvio>

/**
 * Versión del consentimiento que se guarda con la respuesta. Sube cuando cambie
 * el texto del consentimiento o el aviso de privacidad al que remite.
 */
export const VERSION_CONSENTIMIENTO = 'consent@1'

/* ─── Turnstile ───────────────────────────────────────────────────────────── */

export const URL_SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

const RespuestaSiteverify = z.object({
  success: z.boolean(),
  hostname: z.string().optional(),
  action: z.string().optional(),
  metadata: z.object({ result_with_testing_key: z.boolean().optional() }).passthrough().optional(),
}).passthrough()

type Fetch = (url: string, init: { method: string; body: URLSearchParams; signal?: AbortSignal }) => Promise<{ ok: boolean; json(): Promise<unknown> }>

/**
 * Comprueba un token de Turnstile **en el servidor**.
 *
 * ⚠️ En el login la comprobación la hace Supabase Auth (ver
 * `components/auth/Turnstile.tsx`). Aquí no hay Supabase Auth de por medio: la
 * API escribe con `service_role`, así que si esta ruta no verifica el token,
 * nadie lo hace.
 *
 * **Falla cerrada**: sin `secreto` en producción, rechaza. Fuera de producción,
 * sin secreto se deja pasar para poder desarrollar sin Cloudflare; con secreto
 * (las llaves de prueba) se verifica igual que en producción.
 *
 * No basta `success`: el widget es el mismo que el del login, así que se exige
 * además que el token se haya sacado **en este sitio** (`hostname`, el de la
 * petición) y **en esta pantalla** (`action` = `ACCION_TURNSTILE`). Un token
 * sacado en `/login` trae otra `action` y aquí no sirve.
 *
 * Las llaves de prueba de Cloudflare responden `hostname: example.com`, sin
 * `action` y con `metadata.result_with_testing_key`: esa respuesta sólo se
 * acepta **fuera de producción** (para el punta a punta local); en producción
 * se rechaza.
 */
export async function verificarTurnstile(
  token: string | undefined,
  opciones: { secreto: string | undefined; produccion: boolean; fetch: Fetch; hostname: string },
): Promise<boolean> {
  if (!opciones.secreto) return !opciones.produccion
  if (!token) return false
  try {
    const cuerpo = new URLSearchParams({ secret: opciones.secreto, response: token })
    // Sin `remoteip`: la IP de quien contesta no sale de aquí (D12).
    const r = await opciones.fetch(URL_SITEVERIFY, { method: 'POST', body: cuerpo, signal: AbortSignal.timeout(8000) })
    if (!r.ok) return false
    const datos = RespuestaSiteverify.safeParse(await r.json())
    if (!datos.success || datos.data.success !== true) return false
    if (datos.data.metadata?.result_with_testing_key === true) return !opciones.produccion
    return datos.data.hostname?.toLowerCase() === opciones.hostname.toLowerCase()
      && datos.data.action === ACCION_TURNSTILE
  } catch {
    // Cloudflare no respondió: se rechaza (falla cerrada), sin registrar nada.
    return false
  }
}

/* ─── El envío ────────────────────────────────────────────────────────────── */

export interface ErrorBdRpc { code?: string }

export interface DependenciasEnvio {
  cliente: ClienteBd
  verificarTurnstile(token: string | undefined): Promise<boolean>
  /** `cuest_enviar`: devuelve el folio o el error de PostgREST. */
  enviar(args: {
    p_aplicacion: string
    p_credencial: string
    p_datos_generales: Record<string, string>
    p_respuestas: Record<string, string>
    p_calificacion: unknown
    p_consentimiento_texto?: string
    p_consentimiento_version?: string
  }): PromiseLike<{ data: unknown; error: ErrorBdRpc | null }>
}

export type CodigoRespuesta = 'datos' | 'verificacion' | 'no_disponible' | 'error'

export type ResultadoEnvio =
  | { status: 200; cuerpo: { folio: string } }
  | { status: 400 | 403 | 404 | 413 | 500; cuerpo: { error: CodigoRespuesta } }

const falla = (status: 400 | 403 | 404 | 413 | 500, error: CodigoRespuesta): ResultadoEnvio => ({ status, cuerpo: { error } })

/** El largo en bytes (UTF-8), que es lo que viaja: «ñ» o «é» cuentan 2. */
export function bytesUtf8(texto: string): number {
  return new TextEncoder().encode(texto).length
}

/**
 * Lee el cuerpo de una petición **con tope en bytes**, venga o no
 * `content-length` (puede faltar o mentir). Corta en cuanto pasa de `max`, sin
 * leer el resto. Texto que no es UTF-8 válido → `datos` (400).
 */
export async function leerCuerpoConTope(
  cuerpo: ReadableStream<Uint8Array> | null,
  max: number,
): Promise<{ ok: true; texto: string } | { ok: false; status: 400 | 413 }> {
  if (!cuerpo) return { ok: true, texto: '' }
  const lector = cuerpo.getReader()
  const trozos: Uint8Array[] = []
  let total = 0
  try {
    for (;;) {
      const { done, value } = await lector.read()
      if (done) break
      total += value.byteLength
      if (total > max) {
        await lector.cancel().catch(() => {})
        return { ok: false, status: 413 }
      }
      trozos.push(value)
    }
  } catch {
    return { ok: false, status: 400 }
  }
  const todo = new Uint8Array(total)
  let i = 0
  for (const t of trozos) { todo.set(t, i); i += t.byteLength }
  try {
    return { ok: true, texto: new TextDecoder('utf-8', { fatal: true }).decode(todo) }
  } catch {
    return { ok: false, status: 400 }
  }
}

/** `cuest_enviar` avisa con P0001 que la aplicación cerró o la credencial ya se usó. */
const ERRCODE_NO_DISPONIBLE = 'P0001'

/**
 * Procesa el cuerpo crudo de un envío. Nunca lanza; nunca registra.
 * `textoCuerpo` llega ya leído y su largo se revisa antes de parsearlo.
 */
export async function procesarEnvio(deps: DependenciasEnvio, textoCuerpo: string): Promise<ResultadoEnvio> {
  try {
    if (bytesUtf8(textoCuerpo) > MAX_CUERPO) return falla(413, 'datos')

    let crudo: unknown
    try { crudo = JSON.parse(textoCuerpo) } catch { return falla(400, 'datos') }
    const leido = CuerpoEnvio.safeParse(crudo)
    if (!leido.success) return falla(400, 'datos')
    const cuerpo = leido.data

    if (!(await deps.verificarTurnstile(cuerpo.turnstile))) return falla(403, 'verificacion')

    const resuelto = await resolverCredencial(deps.cliente, cuerpo.token)
    if (!resuelto.ok) return resuelto.motivo === 'no_disponible' ? falla(404, 'no_disponible') : falla(500, 'error')
    const { definicion, catalogos } = resuelto.pantalla

    const pideConsentimiento = definicion.textos.consentimiento
    if (pideConsentimiento && !cuerpo.consentimiento) return falla(400, 'datos')
    if (!pideConsentimiento && cuerpo.consentimiento) return falla(400, 'datos')

    // Se califica lo que llegó, tal cual, sin confiar en nada calculado por el
    // navegador: `calificar` valida antes (preguntas ocultas contestadas, ids
    // desconocidos, valores fuera de catálogo) y si algo no cuadra no califica.
    const respuestas = { datosGenerales: cuerpo.datosGenerales, respuestas: cuerpo.respuestas }
    const calificado = calificar(
      definicion,
      { ...respuestas, ...(pideConsentimiento ? { consentimiento: true } : {}) },
      catalogos,
    )
    if (!calificado.ok) return falla(400, 'datos')

    const consentimiento = pideConsentimiento && cuerpo.consentimiento
      ? {
          p_consentimiento_texto: `${pideConsentimiento.texto}\n☑ ${pideConsentimiento.aceptacion}\nNombre escrito: ${cuerpo.consentimiento.nombre.trim()}`,
          p_consentimiento_version: `${definicion.clave}@${definicion.version}/${VERSION_CONSENTIMIENTO}`,
        }
      : {}

    const { data, error } = await deps.enviar({
      p_aplicacion: resuelto.aplicacionId,
      p_credencial: cuerpo.token,
      p_datos_generales: respuestas.datosGenerales,
      p_respuestas: respuestas.respuestas,
      p_calificacion: calificado.resultado,
      ...consentimiento,
    })
    if (error) return error.code === ERRCODE_NO_DISPONIBLE ? falla(404, 'no_disponible') : falla(500, 'error')
    if (typeof data !== 'string' || !/^[0-9A-F]{12}$/.test(data)) return falla(500, 'error')
    return { status: 200, cuerpo: { folio: data } }
  } catch {
    return falla(500, 'error')
  }
}
