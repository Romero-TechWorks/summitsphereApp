/**
 * Lo que Sentry NO debe ver de los cuestionarios [TW-CESARROEL · B2].
 *
 * El token de `/c/<token>` es la credencial de quien contesta: con él se envía
 * su cuestionario. Y Sentry lo vería por todos lados —la URL del evento, los
 * breadcrumbs de navegación, los atributos de las trazas (`url.full`,
 * `http.target`)—. Aquí se reemplaza en **cualquier** texto del evento por
 * `/c/[token]`, y de una petición a la API de envío se tira el cuerpo, la
 * query, las cabeceras y las cookies (respuestas, IP y user-agent).
 *
 * Y el código de la liga de «Olvidé mi contraseña» [F06·B2 · T48]: quien lo tenga puede entrar a esa
 * cuenta. `/restablecer` lo quita de la barra enseguida, pero un error anterior se lo llevaría.
 *
 * Lo usan `instrumentation-client.ts`, `sentry.server.config.ts` y
 * `sentry.edge.config.ts`, en `beforeSend`, `beforeSendTransaction` y
 * `beforeBreadcrumb`. Puro y sin dependencias: lo prueba `node --test`.
 */

/** `/c/<lo que sea>` hasta el siguiente separador de URL. */
const RUTA_CON_TOKEN = /\/c\/[^/?#\s"'<>]+/g
/** `token_hash=…` en una dirección, también codificada, y `"token_hash":"…"` en un JSON. */
const CODIGO_DE_LIGA = /(token_hash(?:=|%3D|\\*"\s*:\s*\\*"))[^&%#\s"'<>\\]+/gi
const API_ENVIO = '/api/cuestionarios/'

/** Reemplaza el token de cualquier `/c/<token>` y el código de una liga dentro de un texto. */
export function taparToken(texto: string): string {
  return texto.replace(RUTA_CON_TOKEN, '/c/[token]').replace(CODIGO_DE_LIGA, '$1[token]')
}

function limpiarValor(valor: unknown, profundidad: number): unknown {
  if (typeof valor === 'string') return taparToken(valor)
  if (profundidad > 12 || valor === null || typeof valor !== 'object') return valor
  if (Array.isArray(valor)) return valor.map((v) => limpiarValor(v, profundidad + 1))
  const salida: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(valor)) salida[taparToken(k)] = k === 'token_hash' ? '[token]' : limpiarValor(v, profundidad + 1)
  return salida
}

function tocaCuestionarios(texto: unknown): boolean {
  return typeof texto === 'string' && (texto.includes(API_ENVIO) || /\/c\//.test(texto))
}

/**
 * Devuelve el evento sin tokens. Si el evento es de una página `/c/…` o de la
 * API de envío, se queda sólo con el método y la URL tapada de su `request`.
 */
export function limpiarEventoSentry<T>(evento: T): T {
  const limpio = limpiarValor(evento, 0)
  if (limpio && typeof limpio === 'object' && 'request' in limpio) {
    const req = (limpio as { request?: unknown }).request
    if (req && typeof req === 'object' && 'url' in req && tocaCuestionarios((req as { url?: unknown }).url)) {
      const { url, method } = req as { url?: unknown; method?: unknown }
      ;(limpio as { request?: unknown }).request = { url, method }
    }
  }
  return limpio as T
}

/** Breadcrumbs: tapa el token y quita el cuerpo de las peticiones a la API de envío. */
export function limpiarBreadcrumb<T>(breadcrumb: T): T {
  const limpio = limpiarValor(breadcrumb, 0) as T
  if (limpio && typeof limpio === 'object' && 'data' in limpio) {
    const data = (limpio as { data?: unknown }).data
    if (data && typeof data === 'object' && 'url' in data && tocaCuestionarios((data as { url?: unknown }).url)) {
      const { url, method, status_code } = data as Record<string, unknown>
      ;(limpio as { data?: unknown }).data = { url, method, status_code }
    }
  }
  return limpio
}
