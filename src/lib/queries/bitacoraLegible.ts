/**
 * La bitácora de la firma, para leerla [F06·B5]: la RPC `bitacora_legible()`.
 *
 * ⚠️ No es `queries/bitacora.ts`, que es la línea de tiempo de un proyecto.
 *
 * ⚠️ **La seguridad no vive aquí**: la RPC exige un socio y corre con sus permisos.
 * Esto sólo la llama. Los filtros van a la base porque la bitácora no cabe en memoria.
 */

import { createClient } from '@/lib/supabase/client'
import { tablasDelGrupo } from '@/lib/bitacora/tablas'
import type { RenglonBitacora } from '@/lib/bitacora/traducir'

/** Los que devuelve la base por página. Menos que esto es que ya no hay más. */
export const RENGLONES_POR_PAGINA = 50

export type FiltrosBitacora = {
  cliente: string | null
  persona: string | null
  /** La clave de un grupo de `GRUPOS`. */
  que: string | null
  desde: string | null
  hasta: string | null
  /** Con mediciones e inicios de sesión. */
  todo: boolean
}

export async function leerBitacora(filtros: FiltrosBitacora, antesDe: number | null): Promise<RenglonBitacora[]> {
  const { data, error } = await createClient().rpc('bitacora_legible', {
    p_antes_de: antesDe ?? undefined,
    p_org: filtros.cliente ?? undefined,
    p_persona: filtros.persona ?? undefined,
    p_tablas: tablasDelGrupo(filtros.que) ?? undefined,
    p_desde: filtros.desde ?? undefined,
    p_hasta: filtros.hasta ?? undefined,
    p_con_ruido: filtros.todo,
  })
  if (error) throw error
  // Los tipos generados no saben qué columnas de una función pueden venir nulas.
  return (data ?? []) as RenglonBitacora[]
}
