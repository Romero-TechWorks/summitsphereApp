/**
 * Los datos que pinta cada documento, ya armados [TW-CESARROEL · B4]. Puro:
 * los componentes de `components/cuestionarios/informes/` sólo los pintan, y
 * aquí se prueba que lleven lo que deben y **nada más** (ni folios, ni fechas
 * de respuesta, ni datos de una persona de la Guía III).
 */
import type { Definicion } from '../esquema.ts'
import { participacionPct } from './formato.ts'
import { renglonesMedioOMas } from './gr3.ts'
import type { InformeGr3, RenglonTabla } from './gr3.ts'
import type { PersonaGr1 } from './gr1.ts'
import { FORMATO_GR3 } from './textos.ts'

export interface DatosCentro {
  organizacion: string
  convocados: number
  recibidos: number
  participacion: number | null
  periodoInicio: string | null
  periodoFin: string | null
  distribucion: { id: string; encabezado: string; numero: number; porcentaje: number }[]
  renglones: RenglonTabla[]
  /** El pie ⚠ del formato (sin el símbolo). */
  pieConfidencialidad: string
}

export type ResultadoDatosCentro =
  | { ok: true; datos: DatosCentro }
  | { ok: false; motivo: 'no_cerrada' | 'menos_de_5' | 'no_es_gr3' }

/**
 * El informe del centro de trabajo (SGI-F-RH-25 §4). Sólo con la aplicación
 * **cerrada** y con 5 respuestas o más.
 */
export function datosInformeCentro(opciones: {
  definicion: Definicion
  organizacion: string
  estado: string
  totalConvocado: number
  periodoInicio: string | null
  periodoFin: string | null
  informe: InformeGr3
}): ResultadoDatosCentro {
  const { definicion: def, informe } = opciones
  if (def.calificacion.tipo !== 'suma') return { ok: false, motivo: 'no_es_gr3' }
  if (opciones.estado !== 'cerrada') return { ok: false, motivo: 'no_cerrada' }
  if (!informe.publicable) return { ok: false, motivo: 'menos_de_5' }
  return {
    ok: true,
    datos: {
      organizacion: opciones.organizacion,
      convocados: opciones.totalConvocado,
      recibidos: informe.total,
      participacion: participacionPct(informe.total, opciones.totalConvocado),
      periodoInicio: opciones.periodoInicio,
      periodoFin: opciones.periodoFin,
      distribucion: informe.distribucion.map((d) => ({
        id: d.nivel.id,
        encabezado: FORMATO_GR3.nivelesCortos[d.nivel.id] ?? d.nivel.etiqueta,
        numero: d.numero,
        porcentaje: d.porcentaje,
      })),
      renglones: renglonesMedioOMas(def, informe.centro),
      pieConfidencialidad: def.textos.pieConfidencialidad,
    },
  }
}

export interface DatosConstancia {
  id: string
  nombre: string
  /** La etiqueta positiva de la definición («REQUIERE valoración clínica»). */
  resultado: string
}

/** Una constancia por persona que REQUIERE valoración: sólo nombre y resultado. */
export function datosConstancias(def: Definicion, personas: readonly PersonaGr1[]): DatosConstancia[] {
  const cal = def.calificacion
  if (cal.tipo !== 'conteo') return []
  return personas
    .filter((p) => p.resultado.requiereValoracion)
    .map((p) => ({ id: p.id, nombre: p.nombre, resultado: cal.reglasResultado.etiquetas.positivo }))
}
