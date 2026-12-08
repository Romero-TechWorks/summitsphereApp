/**
 * El borrador guardado en el teléfono [TW-CESARROEL · B2].
 *
 * 72 preguntas son 10–15 minutos: si se cierra la pestaña, lo contestado sigue
 * ahí. La clave la calcula el servidor (`claveBorrador`): derivada del token,
 * nunca el token en claro.
 *
 * ⚠️ Sólo se guardan `datosGenerales` y `respuestas`: ni el token, ni el
 * consentimiento ni el nombre escrito como firma, ni fecha u hora. En la
 * Guía III los datos generales son sólo de catálogo (grupo, tipo de puesto,
 * antigüedad): nada que identifique a nadie. En la Guía I, nominativa, llevan
 * el nombre y el puesto de la propia persona, en su propio teléfono.
 *
 * El almacenamiento se inyecta para probarlo con node; en el navegador es
 * `window.localStorage`. Nunca lanza: modo privado o cuota llena no deben
 * tumbar el cuestionario.
 */
import { z } from 'zod'
import { BORRADOR_VACIO } from './flujo.ts'
import type { Borrador } from './flujo.ts'

export interface Almacen {
  getItem(clave: string): string | null
  setItem(clave: string, valor: string): void
  removeItem(clave: string): void
}

const Guardado = z.object({
  v: z.literal(1),
  datosGenerales: z.record(z.string(), z.string()),
  respuestas: z.record(z.string(), z.string()),
})

export function leerBorrador(almacen: Almacen | null, clave: string): Borrador {
  if (!almacen) return BORRADOR_VACIO
  try {
    const texto = almacen.getItem(clave)
    if (!texto) return BORRADOR_VACIO
    const leido = Guardado.safeParse(JSON.parse(texto))
    return leido.success ? { datosGenerales: leido.data.datosGenerales, respuestas: leido.data.respuestas } : BORRADOR_VACIO
  } catch {
    // Algo ilegible en el almacén: se empieza de cero, que es lo mismo que no tenerlo.
    return BORRADOR_VACIO
  }
}

/** `true` si se guardó. `false` le dice a la pantalla que avise que no hay guardado. */
export function guardarBorrador(almacen: Almacen | null, clave: string, borrador: Borrador): boolean {
  if (!almacen) return false
  try {
    almacen.setItem(clave, JSON.stringify({ v: 1, datosGenerales: borrador.datosGenerales, respuestas: borrador.respuestas }))
    return true
  } catch {
    return false
  }
}

export function borrarBorrador(almacen: Almacen | null, clave: string): void {
  if (!almacen) return
  try {
    almacen.removeItem(clave)
  } catch {
    // Si no se puede borrar es porque tampoco se pudo guardar: no hay nada que limpiar.
    return
  }
}
