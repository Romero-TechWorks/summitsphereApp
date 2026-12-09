/**
 * El dominio de los links y QR que se reparten [TW-CESARROEL · B3].
 *
 * ⚠️ **El dominio de producción vive sólo aquí** (`DOMINIO_PRODUCCION`). Lo
 * impreso en papel no se puede corregir después: en producción los links y los
 * QR salen SIEMPRE con este dominio, entre Summit por donde entre. En cualquier
 * otro entorno (preview de Vercel, `next dev`) salen con el host de la petición
 * y el panel y la hoja muestran `AVISO_LINKS_PRUEBA`: un preview con Vercel
 * Authentication no lo abre el personal.
 *
 * Puro y sin dependencias: lo prueba `node --test`.
 */

/** Sin protocolo ni barra. */
export const DOMINIO_PRODUCCION = 'app.summit-sphere.com'

export const AVISO_LINKS_PRUEBA = 'Links de prueba: no repartir'

export interface OrigenLinks {
  /** `https://host`, sin barra final. */
  origen: string
  /** `true` fuera de producción: se avisa que no se repartan. */
  prueba: boolean
}

/**
 * `vercelEnv` es `process.env.VERCEL_ENV` (`production` | `preview` |
 * `development` | sin definir en local); `origenPeticion`, el origen con el que
 * llegó la petición.
 */
export function origenDeLinks(vercelEnv: string | undefined, origenPeticion: string): OrigenLinks {
  if (vercelEnv === 'production') return { origen: `https://${DOMINIO_PRODUCCION}`, prueba: false }
  return { origen: origenPeticion.replace(/\/+$/, ''), prueba: true }
}
