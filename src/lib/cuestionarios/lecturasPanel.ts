/**
 * Lo que LEE el panel de cuestionarios [TW-CESARROEL · B3]. Sólo servidor
 * (Server Components de `/cumplimiento/cuestionarios`).
 *
 * ⚠️ **Todo con el cliente de la sesión** (`lib/supabase/server.ts`): pasa por
 * RLS. Nunca `service_role` para leer. Lo que la base no deja ver, no llega:
 * los participantes de la Guía I sólo los devuelve a su lector, y de los
 * códigos sólo se ven números (`cuest_avance`).
 *
 * Por qué Server Components y no `useQuery`: el panel no tiene sentido sin red
 * (como las cuentas, la séptima excepción de CLAUDE.md) y la caché de React
 * Query **se persiste en el teléfono** (IndexedDB): ahí acabarían los nombres
 * del personal de la Guía I, que sólo debe ver Manuel García (D12).
 */
import 'server-only'
import { createClient } from '@/lib/supabase/server'
import type { Tables } from '@/types/database'
import type { AvanceLeido } from './panel.ts'

export type AplicacionFila = Pick<
  Tables<'cuest_aplicaciones'>,
  'id' | 'org_id' | 'definicion_id' | 'identidad' | 'estado' | 'periodo_inicio' | 'periodo_fin' | 'total_convocado' | 'conservar_hasta' | 'creado_en' | 'catalogos'
>

export type ParticipanteFila = Pick<Tables<'cuest_participantes'>, 'id' | 'nombre' | 'puesto' | 'grupo' | 'contacto' | 'estado'>

export interface Organizacion { id: string; razon_social: string }

const COLUMNAS = 'id, org_id, definicion_id, identidad, estado, periodo_inicio, periodo_fin, total_convocado, conservar_hasta, creado_en, catalogos'

async function avanceDe(supabase: Awaited<ReturnType<typeof createClient>>, id: string): Promise<AvanceLeido | null> {
  const { data, error } = await supabase.rpc('cuest_avance', { p_aplicacion: id })
  if (error) throw new Error(error.message)
  return data?.[0] ?? null
}

export interface ListaPanel {
  organizaciones: Organizacion[]
  aplicaciones: (AplicacionFila & { avance: AvanceLeido | null })[]
}

export async function leerListaPanel(): Promise<ListaPanel> {
  const supabase = await createClient()
  const [orgs, apls] = await Promise.all([
    supabase.from('organizaciones').select('id, razon_social').order('razon_social'),
    supabase.from('cuest_aplicaciones').select(COLUMNAS).order('creado_en', { ascending: false }),
  ])
  if (orgs.error) throw new Error(orgs.error.message)
  if (apls.error) throw new Error(apls.error.message)
  const aplicaciones = await Promise.all((apls.data ?? []).map(async (a) => ({ ...a, avance: await avanceDe(supabase, a.id) })))
  return { organizaciones: orgs.data ?? [], aplicaciones }
}

export interface DetallePanel {
  aplicacion: AplicacionFila
  organizacion: string
  avance: AvanceLeido | null
  puedoEditar: boolean
  /** `cuest_soy_lector_gr1` de la organización: sólo así se ve el personal. */
  esLector: boolean
  /** Sólo si es Guía I y quien pregunta es su lector; si no, `null`. */
  participantes: ParticipanteFila[] | null
}

export async function leerDetallePanel(id: string): Promise<DetallePanel | null> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null
  const supabase = await createClient()
  const { data: apl, error } = await supabase.from('cuest_aplicaciones').select(COLUMNAS).eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  if (!apl) return null

  const [org, editar, lector, avance] = await Promise.all([
    supabase.from('organizaciones').select('razon_social').eq('id', apl.org_id).maybeSingle(),
    supabase.rpc('puedo_editar_org', { p_org: apl.org_id }),
    supabase.rpc('cuest_soy_lector_gr1', { p_org: apl.org_id }),
    avanceDe(supabase, apl.id),
  ])
  if (org.error) throw new Error(org.error.message)
  if (editar.error) throw new Error(editar.error.message)
  if (lector.error) throw new Error(lector.error.message)
  const esLector = lector.data === true

  let participantes: ParticipanteFila[] | null = null
  if (apl.identidad === 'nominativo' && esLector) {
    const { data, error: e } = await supabase
      .from('cuest_participantes')
      .select('id, nombre, puesto, grupo, contacto, estado')
      .eq('aplicacion_id', apl.id)
      .order('nombre')
    if (e) throw new Error(e.message)
    participantes = data ?? []
  }

  return {
    aplicacion: apl,
    organizacion: org.data?.razon_social ?? '(organización)',
    avance,
    puedoEditar: editar.data === true,
    esLector,
    participantes,
  }
}
