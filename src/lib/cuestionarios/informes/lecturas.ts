/**
 * Lo que LEEN el panel de resultados y los documentos [TW-CESARROEL · B4].
 * Sólo servidor (Server Components de `/cumplimiento/cuestionarios/[id]/…`).
 *
 * ⚠️ **Todo con el cliente de la sesión** (`lib/supabase/server.ts`): pasa por
 * RLS. **Nunca `service_role` para leer resultados.**
 *   - La aplicación se lee por RLS y de ella sale la `org_id` (D14): nada llega
 *     de la URL salvo el id de la aplicación.
 *   - Guía III: sólo con `cuest_respuestas_gr3()` (sin orden de llegada), y
 *     sólo `datos_generales` y `calificacion` llegan al cálculo: la fecha ni se
 *     pide y el folio sólo sirve para paginar (se descarta al leer).
 *     La función sólo devuelve filas a los socios; aquí se pregunta antes
 *     `es_socio()` para decirlo en vez de pintar «sin respuestas».
 *   - Guía I con nombre: se comprueba `cuest_soy_lector_gr1(org_id)` **aquí,
 *     en el servidor**, antes de leer; además la RLS de `cuest_respuestas` y
 *     `cuest_participantes` sólo se las da a su lector.
 *
 * Sin `console.*`: nada de resultados en logs. Por qué Server Components y no
 * `useQuery`: ver `../lecturasPanel.ts` (la caché de React Query se persiste en
 * el teléfono).
 */
import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { obtenerDefinicion } from '../definiciones/index.ts'
import { Catalogos } from '../esquema.ts'
import type { Definicion } from '../esquema.ts'
import type { AvanceLeido } from '../panel.ts'
import { informeGr3 } from './gr3.ts'
import type { FilaGr3, InformeGr3 } from './gr3.ts'
import { personasGr1 } from './gr1.ts'
import type { FilaGr1, PersonaGr1 } from './gr1.ts'

type Cliente = Awaited<ReturnType<typeof createClient>>

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
/** Lo que PostgREST devuelve a lo más por consulta (`max_rows`): se lee por páginas. */
const PAGINA = 1000

export interface AplicacionInforme {
  id: string
  org_id: string
  definicion_id: string
  identidad: 'nominativo' | 'anonimo'
  estado: 'borrador' | 'abierta' | 'cerrada'
  periodo_inicio: string | null
  periodo_fin: string | null
  total_convocado: number
  catalogos: Catalogos
}

export interface BaseInforme {
  aplicacion: AplicacionInforme
  organizacion: string
  definicion: Definicion
  avance: AvanceLeido | null
}

/**
 * `cerrada: false`: la aplicación sigue abierta y **no se lee ninguna fila**
 * [B4 it. 2, H1]. Con resultados en vivo, recargar entre dos respuestas da por
 * resta los puntajes de quien acaba de contestar.
 */
export type ResultadosGr3 =
  | { permitido: false }
  | { permitido: true; cerrada: false }
  | { permitido: true; cerrada: true; informe: InformeGr3 }
export type ResultadosGr1 = { permitido: false } | { permitido: true; personas: PersonaGr1[] }

function lanzar(error: { message: string } | null): void {
  if (error) throw new Error(error.message)
}

async function porPaginas<T>(pedir: (desde: number, hasta: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const filas: T[] = []
  for (;;) {
    const { data, error } = await pedir(filas.length, filas.length + PAGINA - 1)
    lanzar(error)
    const pagina = data ?? []
    filas.push(...pagina)
    if (pagina.length < PAGINA) return filas
  }
}

/**
 * La aplicación (por RLS), su organización, su definición y su avance. `null`
 * si el id no es válido, no existe o no es de una organización de quien pregunta.
 */
export async function leerBaseInforme(id: string): Promise<BaseInforme | null> {
  if (!UUID.test(id)) return null
  const supabase = await createClient()
  const { data: a, error } = await supabase
    .from('cuest_aplicaciones')
    .select('id, org_id, definicion_id, identidad, estado, periodo_inicio, periodo_fin, total_convocado, catalogos')
    .eq('id', id)
    .maybeSingle()
  lanzar(error)
  if (!a) return null
  if (a.identidad !== 'nominativo' && a.identidad !== 'anonimo') throw new Error('La aplicación tiene una identidad desconocida.')
  if (a.estado !== 'borrador' && a.estado !== 'abierta' && a.estado !== 'cerrada') throw new Error('La aplicación tiene un estado desconocido.')
  const arroba = a.definicion_id.lastIndexOf('@')
  const definicion = arroba > 0 ? obtenerDefinicion(a.definicion_id.slice(0, arroba), a.definicion_id.slice(arroba + 1)) : null
  if (!definicion) throw new Error(`La definición ${a.definicion_id} no está registrada en esta versión de la app.`)
  const catalogos = Catalogos.safeParse(a.catalogos)
  if (!catalogos.success) throw new Error('Los catálogos de la aplicación no tienen la forma esperada.')

  const [org, avance] = await Promise.all([
    supabase.from('organizaciones').select('razon_social').eq('id', a.org_id).maybeSingle(),
    supabase.rpc('cuest_avance', { p_aplicacion: a.id }),
  ])
  lanzar(org.error)
  lanzar(avance.error)
  return {
    aplicacion: { ...a, identidad: a.identidad, estado: a.estado, catalogos: catalogos.data },
    organizacion: org.data?.razon_social ?? '(organización)',
    definicion,
    avance: avance.data?.[0] ?? null,
  }
}

/** Guía III: los agregados. Sólo socios (es lo que deja `cuest_respuestas_gr3`) y sólo con la aplicación cerrada. */
export async function leerResultadosGr3(base: BaseInforme): Promise<ResultadosGr3> {
  if (base.aplicacion.identidad !== 'anonimo') return { permitido: false }
  const supabase: Cliente = await createClient()
  const socio = await supabase.rpc('es_socio')
  lanzar(socio.error)
  if (socio.data !== true) return { permitido: false }
  // Sólo con la aplicación CERRADA (estado leído de la base por RLS, no de la URL).
  if (base.aplicacion.estado !== 'cerrada') return { permitido: true, cerrada: false }
  // El folio se pide SÓLO para paginar de forma estable (PostgREST no ordena
  // por una columna que no se selecciona) y se tira aquí mismo: no sale de
  // esta función. La fecha ni se pide.
  const leidas = await porPaginas((desde, hasta) =>
    supabase
      .rpc('cuest_respuestas_gr3', { p_aplicacion: base.aplicacion.id })
      .select('folio, datos_generales, calificacion')
      .order('folio')
      .range(desde, hasta),
  )
  const filas: FilaGr3[] = leidas.map((f) => ({ datos_generales: f.datos_generales, calificacion: f.calificacion }))
  return { permitido: true, cerrada: true, informe: informeGr3(base.definicion, filas, base.aplicacion.catalogos) }
}

/**
 * Guía I con nombre: **sólo** si `cuest_soy_lector_gr1(org_id de la
 * aplicación)` es verdadero. Si no, ni se consulta la tabla.
 */
export async function leerResultadosGr1(base: BaseInforme): Promise<ResultadosGr1> {
  if (base.aplicacion.identidad !== 'nominativo') return { permitido: false }
  const supabase: Cliente = await createClient()
  const lector = await supabase.rpc('cuest_soy_lector_gr1', { p_org: base.aplicacion.org_id })
  lanzar(lector.error)
  if (lector.data !== true) return { permitido: false }

  const aplicacionId = base.aplicacion.id
  const [respuestas, participantes] = await Promise.all([
    porPaginas((desde, hasta) =>
      supabase
        .from('cuest_respuestas')
        .select('id, folio, fecha, participante_id, datos_generales, respuestas, calificacion, consentimiento_texto, consentimiento_version, consentimiento_fecha')
        .eq('aplicacion_id', aplicacionId)
        .eq('identidad', 'nominativo')
        .order('id')
        .range(desde, hasta),
    ),
    porPaginas((desde, hasta) =>
      supabase
        .from('cuest_participantes')
        .select('id, nombre')
        .eq('aplicacion_id', aplicacionId)
        .order('id')
        .range(desde, hasta),
    ),
  ])
  const nombres = new Map(participantes.map((p) => [p.id, p.nombre]))
  const filas: FilaGr1[] = respuestas.map((r) => ({
    id: r.id,
    folio: r.folio,
    fecha: r.fecha,
    nombreParticipante: r.participante_id ? (nombres.get(r.participante_id) ?? null) : null,
    datos_generales: r.datos_generales,
    respuestas: r.respuestas,
    calificacion: r.calificacion,
    consentimiento_texto: r.consentimiento_texto,
    consentimiento_version: r.consentimiento_version,
    consentimiento_fecha: r.consentimiento_fecha,
  }))
  return { permitido: true, personas: personasGr1(base.definicion, filas) }
}
