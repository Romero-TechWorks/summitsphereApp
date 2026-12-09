/**
 * Llamar a `POST /api/cuestionarios/panel` desde el panel [TW-CESARROEL · B3].
 *
 * ⚠️ **Sin cola offline, y a propósito** (como las cuentas, la séptima
 * excepción de CLAUDE.md): generar links y códigos no tiene sentido sin red, y
 * encolarlos guardaría en el teléfono lo que sólo debe verse una vez. Sin
 * conexión, se dice y no se intenta.
 *
 * ⚠️ Lo que vuelve (links, códigos) vive sólo en el estado de React de quien lo
 * pidió: nunca en `localStorage`, la URL ni la caché de React Query.
 */
import type { CuerpoPanel, PeticionPanel } from '@/lib/cuestionarios/panel'

export type Respuesta = Extract<CuerpoPanel, { ok: true }>

export async function llamarPanel(peticion: PeticionPanel): Promise<{ ok: true; cuerpo: Respuesta } | { ok: false; motivo: string; errores?: { renglon: number; motivo: string }[] }> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, motivo: 'Sin conexión: esto se hace con señal. No se intentó nada.' }
  }
  let r: Response
  try {
    r = await fetch('/api/cuestionarios/panel', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(peticion),
      cache: 'no-store',
      credentials: 'same-origin',
    })
  } catch {
    return { ok: false, motivo: 'No se pudo conectar con el servidor. Revisa la señal e inténtalo de nuevo; no se guardó nada.' }
  }
  let cuerpo: CuerpoPanel | null = null
  try {
    cuerpo = (await r.json()) as CuerpoPanel
  } catch {
    cuerpo = null
  }
  if (!cuerpo) return { ok: false, motivo: `El servidor respondió ${r.status} sin explicación.` }
  if (!cuerpo.ok) return { ok: false, motivo: cuerpo.motivo, errores: cuerpo.errores }
  return { ok: true, cuerpo }
}
