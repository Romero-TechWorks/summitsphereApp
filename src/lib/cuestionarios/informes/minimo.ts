/**
 * La regla del mínimo de 5 respuestas [TW-CESARROEL · B4, D12]. **Vive sólo
 * aquí**: el cálculo (`gr3.ts`), el panel y los documentos la consultan; nadie
 * compara contra 5 por su cuenta.
 *
 * Un conjunto con menos de 5 respuestas **no se muestra**: ni números, ni
 * nivel, ni «hay 3». Aplica al total del centro de trabajo y a cada grupo del
 * único corte que se publica (grupo de trabajo, `gr3.ts`).
 *
 * ⚠️ **Supresión complementaria.** Ocultar un grupo de 3 no basta si se
 * publican el total y los demás grupos: con total 11 y un grupo de 8 visible,
 * el resto (3) y su promedio salen por resta. Por eso, dentro de un corte, si
 * lo oculto suma entre 1 y 4 respuestas, se ocultan también los grupos
 * visibles más chicos hasta que lo oculto llegue a 5 o más (o no quede nada).
 *
 * Puro, sin dependencias: lo prueba `node --test`.
 */

/** Fijo en 5 (D12). También es el CHECK `minimo_grupo = 5` de la base. */
export const MINIMO_RESPUESTAS = 5

/** ¿Un conjunto de `n` respuestas se puede mostrar? */
export function alcanzaMinimo(n: number): boolean {
  return Number.isInteger(n) && n >= MINIMO_RESPUESTAS
}

/**
 * De las `partes` de un total (los grupos de un corte), las que se pueden
 * mostrar, en su orden original. Si el total no alcanza el mínimo, ninguna.
 * Aplica la supresión complementaria descrita arriba.
 */
export function partesPublicables<T extends { respuestas: number }>(total: number, partes: readonly T[]): T[] {
  if (!alcanzaMinimo(total)) return []
  const visibles = new Set(partes.filter((p) => alcanzaMinimo(p.respuestas)))
  const sumaVisibles = () => [...visibles].reduce((s, p) => s + p.respuestas, 0)
  let oculto = total - sumaVisibles()
  while (oculto > 0 && oculto < MINIMO_RESPUESTAS && visibles.size > 0) {
    // El visible más chico (en empate, el último en el orden original).
    let menor: T | null = null
    for (const p of partes) {
      if (!visibles.has(p)) continue
      if (menor === null || p.respuestas <= menor.respuestas) menor = p
    }
    if (menor === null) break
    visibles.delete(menor)
    oculto = total - sumaVisibles()
  }
  return partes.filter((p) => visibles.has(p))
}
