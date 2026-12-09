/**
 * Generar las credenciales en claro [TW-CESARROEL · B3]. Sólo servidor.
 *
 * - **Token de la Guía I**: 32 bytes de `randomBytes` (256 bits) en base64url,
 *   43 caracteres. Va en el link `/c/<token>`.
 * - **Código de la Guía III**: 12 símbolos Crockford (60 bits) con `randomInt`,
 *   que no tiene sesgo de módulo.
 *
 * ⚠️ Lo que sale de aquí en claro vive **sólo en la respuesta que lo muestra**:
 * a la base va `hashCredencial()` (el mismo sha256 que `cuest_hash_credencial`).
 * Nunca a la consola, ni a la URL, ni a `audit_logs`.
 */
import { randomBytes, randomInt } from 'node:crypto'
import { ALFABETO_CODIGO, LARGO_CODIGO } from './codigos.ts'

export const BYTES_TOKEN = 32

export function generarToken(): string {
  return randomBytes(BYTES_TOKEN).toString('base64url')
}

export function generarCodigo(): string {
  let codigo = ''
  for (let i = 0; i < LARGO_CODIGO; i++) codigo += ALFABETO_CODIGO[randomInt(ALFABETO_CODIGO.length)]
  return codigo
}

/** `n` códigos canónicos distintos entre sí. */
export function generarCodigos(n: number): string[] {
  const vistos = new Set<string>()
  while (vistos.size < n) vistos.add(generarCodigo())
  return [...vistos]
}
