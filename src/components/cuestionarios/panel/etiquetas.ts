/**
 * Etiquetas del panel de cuestionarios [TW-CESARROEL · B3]. Todo valor que
 * viene de la base se lee con valor por defecto (CLAUDE.md, trampas heredadas:
 * un catálogo que devuelve `undefined` tumba la lista entera).
 */
type Tono = 'neutro' | 'exito' | 'info' | 'advertencia' | 'error'

const ESTADOS: Readonly<Record<string, { texto: string; tono: Tono }>> = {
  borrador: { texto: 'Borrador', tono: 'neutro' },
  abierta: { texto: 'Abierta', tono: 'info' },
  cerrada: { texto: 'Cerrada', tono: 'exito' },
}

export function etiquetaEstado(estado: string | null | undefined): { texto: string; tono: Tono } {
  return ESTADOS[estado ?? ''] ?? { texto: estado || '(sin estado)', tono: 'neutro' }
}

const CUESTIONARIOS: Readonly<Record<string, string>> = {
  'nom035-gr1': 'Guía I · Acontecimientos traumáticos severos',
  'nom035-gr3': 'Guía III · Factores de riesgo psicosocial',
}

/** `nom035-gr3@1` → «Guía III · Factores de riesgo psicosocial (v1)». */
export function nombreCuestionario(definicionId: string): string {
  const arroba = definicionId.lastIndexOf('@')
  const clave = arroba > 0 ? definicionId.slice(0, arroba) : definicionId
  const version = arroba > 0 ? definicionId.slice(arroba + 1) : ''
  const nombre = CUESTIONARIOS[clave] ?? clave
  return version ? `${nombre} (v${version})` : nombre
}

/** Participación en %, con un decimal; `null` sin convocados. */
export function participacion(contestaron: number, convocados: number): number | null {
  if (!convocados || convocados <= 0) return null
  return Math.round((contestaron / convocados) * 1000) / 10
}
