/**
 * Los códigos de la Guía III: alfabeto, formato y normalización
 * [TW-CESARROEL · B3].
 *
 * 12 caracteres del alfabeto **Crockford base32** (sin I, L, O ni U): 60 bits.
 * Se muestran `XXXX-XXXX-XXXX` y en la base sólo vive el hash de la forma
 * **canónica** (mayúsculas, sin guiones). El link del QR lleva la canónica.
 *
 * Sin dependencias ni `node:crypto`: lo importa también la página pública `/c`
 * (en el navegador) para normalizar lo que se teclea. Generar códigos es de
 * servidor: `generar.ts`.
 */

/** Crockford base32: 32 símbolos, sin los que se confunden (I, L, O, U). */
export const ALFABETO_CODIGO = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

/** Largo de la forma canónica. 12 × 5 bits = 60 bits. */
export const LARGO_CODIGO = 12

const CANONICO = new RegExp(`^[${ALFABETO_CODIGO}]{${LARGO_CODIGO}}$`)

/** ¿Es un código canónico (12 símbolos del alfabeto, sin guiones)? */
export function esCodigoCanonico(texto: string): boolean {
  return CANONICO.test(texto)
}

/** `ABCDEFGHJKMN` → `ABCD-EFGH-JKMN`. Si no es canónico, lo devuelve igual. */
export function formatearCodigo(canonico: string): string {
  if (!esCodigoCanonico(canonico)) return canonico
  return `${canonico.slice(0, 4)}-${canonico.slice(4, 8)}-${canonico.slice(8, 12)}`
}

/**
 * Lo que alguien teclea → la forma canónica, o `null` si no puede ser un
 * código. Mayúsculas, sin guiones ni espacios (de cualquier tipo), y como manda
 * Crockford, la O se lee 0 y la I y la L se leen 1: son los errores típicos de
 * quien copia un código impreso.
 */
export function normalizarCodigo(texto: string): string | null {
  if (typeof texto !== 'string' || texto.length > 64) return null
  const limpio = texto
    .toUpperCase()
    .replace(/[\s\-‐‑‒–—_]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1')
  return esCodigoCanonico(limpio) ? limpio : null
}
