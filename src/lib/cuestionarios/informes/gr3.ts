/**
 * Resultados del centro de trabajo de la Guía III [TW-CESARROEL · B4].
 *
 * Lógica pura: recibe las filas ya leídas (sólo `datos_generales` y
 * `calificacion`; nunca folio ni fecha) y devuelve agregados:
 *   - total y distribución por nivel de la calificación final (número y %),
 *     con el nivel **guardado** de cada respuesta;
 *   - el resultado del centro por categoría y por dominio: **promedio** de los
 *     puntajes guardados, con su nivel según las tablas 3.3 de la definición y
 *     la acción de 3.4 de ese nivel;
 *   - lo mismo por grupo de trabajo (`CORTES_PUBLICADOS`; desde B4 it. 2 no
 *     se publican tipo de puesto ni antigüedad).
 *
 * ⚠️ **Mínimo de 5** (`minimo.ts`): con total < 5 no hay informe y el
 * resultado NO trae el total; un grupo con < 5 no aparece (ni su etiqueta).
 *
 * El nivel del promedio se toma del valor exacto; en pantalla y papel el
 * promedio se escribe truncado a un decimal (`formato.ts`), que con cortes
 * enteros nunca contradice al nivel.
 */
import { nivelDe } from '../calificador.ts'
import type { Nivel } from '../calificador.ts'
import type { Catalogos, Definicion } from '../esquema.ts'
import { leerSuma } from './guardadas.ts'
import type { SumaGuardada } from './guardadas.ts'
import { alcanzaMinimo, partesPublicables } from './minimo.ts'

export interface FilaGr3 {
  datos_generales: unknown
  calificacion: unknown
}

export interface ResultadoArea {
  id: string
  nombre: string
  promedio: number
  nivel: Nivel
  /** Texto de 3.4 para el nivel, tal cual la definición. */
  accion: string
}

export interface Agregado {
  respuestas: number
  final: { promedio: number; nivel: Nivel; accion: string }
  categorias: ResultadoArea[]
  dominios: (ResultadoArea & { categoria: string })[]
}

export interface Distribucion {
  nivel: Nivel
  numero: number
  /** Del total, con un decimal. */
  porcentaje: number
}

export interface GrupoCorte {
  valor: string
  etiqueta: string
  agregado: Agregado
}

export interface Corte {
  /** Id del dato general (hoy sólo `grupo`: `CORTES_PUBLICADOS`). */
  campo: string
  /** Su etiqueta en la definición («Grupo de trabajo»). */
  etiqueta: string
  /** Sólo los publicables (≥ 5, con supresión complementaria). */
  grupos: GrupoCorte[]
  /** Si algún grupo quedó fuera. No dice cuál ni cuántos. */
  hayOcultos: boolean
}

export type InformeGr3 =
  | { publicable: false }
  | {
      publicable: true
      total: number
      distribucion: Distribucion[]
      centro: Agregado
      cortes: Corte[]
    }

/**
 * Los únicos cortes que se publican [B4 it. 2, decisión de Charles]: **sólo el
 * grupo de trabajo**. Con dos cortes (grupo y antigüedad, p. ej.) un grupo de
 * un corte y uno de otro que difieren en 1–4 personas las delatan por resta, y
 * la supresión complementaria de `minimo.ts` sólo protege DENTRO de un corte.
 * Tipo de puesto y antigüedad se piden en el cuestionario, pero no se publican.
 */
export const CORTES_PUBLICADOS: readonly string[] = ['grupo']

/** Nivel a partir del cual una categoría o dominio va a la tabla del informe (formato §4). */
export const NIVEL_MINIMO_TABLA = 'medio'

const promedio = (valores: number[]): number => valores.reduce((s, v) => s + v, 0) / valores.length

function agregar(def: Definicion, sumas: SumaGuardada[]): Agregado {
  const cal = def.calificacion
  if (cal.tipo !== 'suma') throw new Error('agregar() sólo para definiciones de suma')
  const escala = cal.niveles.escala
  const conAccion = (nivel: Nivel) => ({ nivel, accion: cal.acciones[nivel.id] ?? '' })

  const pf = promedio(sumas.map((s) => s.cfinal.valor))
  const categorias: ResultadoArea[] = []
  const dominios: (ResultadoArea & { categoria: string })[] = []
  for (const cat of cal.agrupacion) {
    const pc = promedio(sumas.map((s) => s.ccat.find((c) => c.id === cat.id)!.valor))
    categorias.push({ id: cat.id, nombre: cat.nombre, promedio: pc, ...conAccion(nivelDe(escala, cal.niveles.categorias[cat.id], pc)) })
    for (const dom of cat.dominios) {
      const pd = promedio(sumas.map((s) => s.cdom.find((d) => d.id === dom.id)!.valor))
      dominios.push({ id: dom.id, nombre: dom.nombre, categoria: cat.id, promedio: pd, ...conAccion(nivelDe(escala, cal.niveles.dominios[dom.id], pd)) })
    }
  }
  return {
    respuestas: sumas.length,
    final: { promedio: pf, ...conAccion(nivelDe(escala, cal.niveles.final, pf)) },
    categorias,
    dominios,
  }
}

function datoGeneral(datos: unknown, campo: string): string {
  if (typeof datos !== 'object' || datos === null) return ''
  const v = (datos as Record<string, unknown>)[campo]
  return typeof v === 'string' ? v : ''
}

/**
 * El informe de la Guía III a partir de las respuestas guardadas. Lanza
 * `ErrorInforme` si una calificación guardada no cuadra con la definición.
 */
export function informeGr3(def: Definicion, filas: readonly FilaGr3[], catalogos: Catalogos): InformeGr3 {
  const cal = def.calificacion
  if (cal.tipo !== 'suma') throw new Error(`La definición ${def.clave}@${def.version} no es de suma.`)
  // Se valida TODO antes de decidir si se publica: un dato roto no se esconde.
  const leidas = filas.map((f) => ({ datos: f.datos_generales, suma: leerSuma(def, f.calificacion) }))
  const total = leidas.length
  if (!alcanzaMinimo(total)) return { publicable: false }

  const distribucion: Distribucion[] = cal.niveles.escala.map((n) => {
    const numero = leidas.filter((l) => l.suma.cfinal.nivel.id === n.id).length
    return { nivel: { id: n.id, etiqueta: n.etiqueta }, numero, porcentaje: Math.round((numero / total) * 1000) / 10 }
  })

  const cortes: Corte[] = []
  for (const campo of def.datosGenerales) {
    if (campo.tipo !== 'opcion_unica' || !CORTES_PUBLICADOS.includes(campo.id)) continue
    const opciones = 'catalogo' in campo.opciones ? (catalogos[campo.opciones.catalogo] ?? []) : campo.opciones.opciones
    // Las opciones del catálogo en su orden; un valor fuera de catálogo (no
    // debería existir: lo rechaza el calificador) se agrupa con su valor crudo.
    const valores = [...opciones.map((o) => o.valor)]
    for (const l of leidas) {
      const v = datoGeneral(l.datos, campo.id)
      if (!valores.includes(v)) valores.push(v)
    }
    const partes = valores.map((valor) => {
      const del = leidas.filter((l) => datoGeneral(l.datos, campo.id) === valor)
      return { valor, respuestas: del.length, sumas: del.map((l) => l.suma) }
    }).filter((p) => p.respuestas > 0)
    const publicables = partesPublicables(total, partes)
    cortes.push({
      campo: campo.id,
      etiqueta: campo.etiqueta,
      grupos: publicables.map((p) => ({
        valor: p.valor,
        etiqueta: opciones.find((o) => o.valor === p.valor)?.etiqueta ?? (p.valor || '(sin dato)'),
        agregado: agregar(def, p.sumas),
      })),
      hayOcultos: publicables.length < partes.length,
    })
  }

  return { publicable: true, total, distribucion, centro: agregar(def, leidas.map((l) => l.suma)), cortes }
}

/** ¿El nivel `id` es `NIVEL_MINIMO_TABLA` o superior en la escala de la definición? */
export function nivelDeTabla(def: Definicion, id: string): boolean {
  const cal = def.calificacion
  if (cal.tipo !== 'suma') return false
  const escala = cal.niveles.escala.map((n) => n.id)
  const corte = escala.indexOf(NIVEL_MINIMO_TABLA)
  const i = escala.indexOf(id)
  return corte >= 0 && i >= corte
}

export interface RenglonTabla {
  tipo: 'categoria' | 'dominio'
  nombre: string
  nivel: Nivel
  accion: string
}

/**
 * Renglones de la tabla «Categoría / dominio con nivel Medio o superior» del
 * formato §4: cada categoría y, debajo, sus dominios, en el orden de 3.2.
 */
export function renglonesMedioOMas(def: Definicion, centro: Agregado): RenglonTabla[] {
  const renglones: RenglonTabla[] = []
  for (const c of centro.categorias) {
    if (nivelDeTabla(def, c.nivel.id)) renglones.push({ tipo: 'categoria', nombre: c.nombre, nivel: c.nivel, accion: c.accion })
    for (const d of centro.dominios.filter((x) => x.categoria === c.id)) {
      if (nivelDeTabla(def, d.nivel.id)) renglones.push({ tipo: 'dominio', nombre: d.nombre, nivel: d.nivel, accion: d.accion })
    }
  }
  return renglones
}
