'use server'

import { leerBaseInforme, leerResultadosGr1 } from '@/lib/cuestionarios/informes/lecturas'
import type { PersonaGr1 } from '@/lib/cuestionarios/informes/gr1'

/**
 * Las respuestas de la Guía I que se van a imprimir [TW-CESARROEL · B4 it. 2,
 * menor 3 del revisor]: la página sólo manda al navegador la lista de nombres;
 * las respuestas viajan aquí, **sólo** de la persona elegida o de todas cuando
 * se pide «Todas». La persona va en el cuerpo de la petición, no en la URL.
 *
 * Una Server Function se puede llamar con un POST directo: por eso repite
 * aquí las mismas comprobaciones que la página (sesión, RLS y
 * `cuest_soy_lector_gr1`). Cualquier otro caso devuelve `null`, sin detalle.
 */
export async function cargarContestados(aplicacionId: string, personaId: string | null): Promise<PersonaGr1[] | null> {
  if (typeof aplicacionId !== 'string' || (personaId !== null && typeof personaId !== 'string')) return null
  try {
    const base = await leerBaseInforme(aplicacionId)
    if (!base || base.aplicacion.identidad !== 'nominativo') return null
    const gr1 = await leerResultadosGr1(base)
    if (!gr1.permitido) return null
    return personaId === null ? gr1.personas : gr1.personas.filter((p) => p.id === personaId)
  } catch {
    return null
  }
}
