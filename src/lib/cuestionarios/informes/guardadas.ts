/**
 * Lectura de las calificaciones GUARDADAS [TW-CESARROEL · B4].
 *
 * `cuest_respuestas.calificacion` la calculó el servidor con `calificar()` al
 * recibir la respuesta (B2). Los informes **no recalculan**: leen ese JSON,
 * comprueban que tenga la forma de `ResultadoSuma` / `ResultadoConteo` y que
 * sus ids existan en la definición con que se contestó. Una fila que no cuadra
 * no se salta en silencio (cambiaría los conteos): el informe falla y lo dice.
 */
import { z } from 'zod'
import type { Definicion } from '../esquema.ts'

const NivelGuardado = z.object({ id: z.string().min(1), etiqueta: z.string() })
const PuntajeGuardado = z.object({ id: z.string().min(1), nombre: z.string(), valor: z.number().finite(), nivel: NivelGuardado })

const SumaGuardada = z.object({
  tipo: z.literal('suma'),
  cfinal: z.object({ valor: z.number().finite(), nivel: NivelGuardado }),
  ccat: z.array(PuntajeGuardado),
  cdom: z.array(PuntajeGuardado.extend({ categoria: z.string() })),
  accion: z.string(),
})
export type SumaGuardada = z.infer<typeof SumaGuardada>

const ConteoGuardado = z.object({
  tipo: z.literal('conteo'),
  conteos: z.array(z.object({ seccion: z.string(), contadas: z.number().int().min(0), de: z.number().int().min(0) })),
  requiereValoracion: z.boolean(),
  etiqueta: z.string(),
})
export type ConteoGuardado = z.infer<typeof ConteoGuardado>

/** Error de datos del informe: el mensaje se puede pintar (no lleva respuestas). */
export class ErrorInforme extends Error {}

/** Lee una calificación de suma (Guía III) y la cuadra con la definición. */
export function leerSuma(def: Definicion, valor: unknown): SumaGuardada {
  const cal = def.calificacion
  if (cal.tipo !== 'suma') throw new ErrorInforme(`La definición ${def.clave}@${def.version} no es de suma.`)
  const leido = SumaGuardada.safeParse(valor)
  if (!leido.success) throw new ErrorInforme('Una respuesta tiene la calificación guardada con una forma inesperada.')
  const s = leido.data
  const escala = new Set(cal.niveles.escala.map((n) => n.id))
  if (!escala.has(s.cfinal.nivel.id)) throw new ErrorInforme(`Nivel desconocido en una calificación guardada: ${s.cfinal.nivel.id}.`)
  for (const cat of cal.agrupacion) {
    if (!s.ccat.some((c) => c.id === cat.id)) throw new ErrorInforme(`Falta la categoría ${cat.id} en una calificación guardada.`)
    for (const dom of cat.dominios) {
      if (!s.cdom.some((d) => d.id === dom.id)) throw new ErrorInforme(`Falta el dominio ${dom.id} en una calificación guardada.`)
    }
  }
  return s
}

/** Lee una calificación de conteo (Guía I). */
export function leerConteo(def: Definicion, valor: unknown): ConteoGuardado {
  if (def.calificacion.tipo !== 'conteo') throw new ErrorInforme(`La definición ${def.clave}@${def.version} no es de conteo.`)
  const leido = ConteoGuardado.safeParse(valor)
  if (!leido.success) throw new ErrorInforme('Una respuesta tiene la calificación guardada con una forma inesperada.')
  return leido.data
}
