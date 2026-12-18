/**
 * Resultados de la Guía I por persona [TW-CESARROEL · B4, D8, D12].
 *
 * Lógica pura sobre las respuestas ya calificadas: quién requiere valoración
 * clínica. **Sólo la usa el lector de la Guía I** (`cuest_soy_lector_gr1`):
 * quien llama a esto ya pasó ese candado en el servidor (`lecturas.ts`).
 */
import type { Catalogos, Definicion } from '../esquema.ts'
import { leerConteo } from './guardadas.ts'
import type { ConteoGuardado } from './guardadas.ts'

export interface FilaGr1 {
  id: string
  folio: string
  fecha: string
  /** `cuest_participantes.nombre`; si no llega, el nombre que escribió la persona. */
  nombreParticipante: string | null
  datos_generales: unknown
  respuestas: unknown
  calificacion: unknown
  consentimiento_texto: string | null
  consentimiento_version: string | null
  consentimiento_fecha: string | null
}

export interface PersonaGr1 {
  id: string
  folio: string
  fecha: string
  nombre: string
  /** Datos generales como los escribió la persona (id → valor). */
  datosGenerales: Record<string, string>
  /** Respuestas (id → valor de la opción). */
  respuestas: Record<string, string>
  resultado: ConteoGuardado
  consentimiento: { texto: string; version: string; fecha: string } | null
}

function mapaDeTextos(valor: unknown): Record<string, string> {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) return {}
  return Object.fromEntries(Object.entries(valor).filter((e): e is [string, string] => typeof e[1] === 'string'))
}

/** Las personas que contestaron, por nombre. Lanza `ErrorInforme` si una calificación no cuadra. */
export function personasGr1(def: Definicion, filas: readonly FilaGr1[]): PersonaGr1[] {
  return filas
    .map((f) => {
      const datos = mapaDeTextos(f.datos_generales)
      const nombre = (f.nombreParticipante ?? '').trim() || (datos.nombre ?? '').trim() || '(sin nombre)'
      return {
        id: f.id,
        folio: f.folio,
        fecha: f.fecha,
        nombre,
        datosGenerales: datos,
        respuestas: mapaDeTextos(f.respuestas),
        resultado: leerConteo(def, f.calificacion),
        consentimiento: f.consentimiento_texto && f.consentimiento_version && f.consentimiento_fecha
          ? { texto: f.consentimiento_texto, version: f.consentimiento_version, fecha: f.consentimiento_fecha }
          : null,
      }
    })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
}

/** Sólo quienes requieren valoración clínica: a ellos va la constancia. */
export function requierenValoracion(personas: readonly PersonaGr1[]): PersonaGr1[] {
  return personas.filter((p) => p.resultado.requiereValoracion)
}

/** La etiqueta de una opción de catálogo de la aplicación, o el valor crudo. */
export function etiquetaDeCatalogo(catalogos: Catalogos, catalogo: string, valor: string): string {
  return (catalogos[catalogo] ?? []).find((o) => o.valor === valor)?.etiqueta ?? valor
}
