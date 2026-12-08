/**
 * Registro de definiciones: `clave@version` → definición [TW-CESARROEL · B0, B1].
 *
 * Una aplicación guarda `clave@version` (`cuest_aplicaciones.definicion_id`);
 * con eso siempre se recupera la definición exacta con que se contestó. Una
 * versión publicada no se edita: se agrega otra.
 *
 * ⚠️ **Cada definición pasa por `Definicion.parse` al cargar el módulo** [B1]:
 * una definición mal escrita (un ítem sin valor, cortes que no crecen, una
 * condición que cita algo que no existe) revienta aquí, al arrancar, y nunca
 * llega a `calificar()`. Lo que se registra es la salida de `parse`, no el
 * objeto escrito a mano.
 */
import { Definicion } from '../esquema.ts'
import { nom035Gr1 } from './nom035-gr1.ts'
import { nom035Gr3 } from './nom035-gr3.ts'

/** Valida una definición; si no pasa, lanza con su clave y los motivos. */
export function cargarDefinicion(def: unknown): Definicion {
  const leido = Definicion.safeParse(def)
  if (!leido.success) {
    const clave = typeof def === 'object' && def !== null && 'clave' in def ? String(def.clave) : '(sin clave)'
    const motivos = leido.error.issues.map((i) => `${i.path.join('.') || '·'}: ${i.message}`).join('; ')
    throw new Error(`Definición de cuestionario inválida (${clave}): ${motivos}`)
  }
  return leido.data
}

const lista: Definicion[] = [nom035Gr1, nom035Gr3].map(cargarDefinicion)

export const definiciones: Readonly<Record<string, Definicion>> = Object.fromEntries(
  lista.map((d) => [`${d.clave}@${d.version}`, d]),
)

/** La definición de `clave@version`, o `null` si no está registrada. */
export function obtenerDefinicion(clave: string, version: string): Definicion | null {
  return definiciones[`${clave}@${version}`] ?? null
}
