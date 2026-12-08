/**
 * Registro de definiciones: `clave@version` → definición [TW-CESARROEL · B0].
 *
 * Una aplicación guarda `clave` y `version`; con eso siempre se recupera la
 * definición exacta con que se contestó. Una versión publicada no se edita: se
 * agrega otra.
 */
import type { Definicion } from '../esquema.ts'
import { nom035Gr1 } from './nom035-gr1.ts'
import { nom035Gr3 } from './nom035-gr3.ts'

const lista: Definicion[] = [nom035Gr1, nom035Gr3]

export const definiciones: Readonly<Record<string, Definicion>> = Object.fromEntries(
  lista.map((d) => [`${d.clave}@${d.version}`, d]),
)

/** La definición de `clave@version`, o `null` si no está registrada. */
export function obtenerDefinicion(clave: string, version: string): Definicion | null {
  return definiciones[`${clave}@${version}`] ?? null
}
