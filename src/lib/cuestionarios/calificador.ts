/**
 * Calificador único de cuestionarios [TW-CESARROEL · B0].
 *
 * Funciones puras: sin I/O, sin fechas, sin excepciones. **Ninguna regla de la
 * NOM-035 vive aquí**: secciones, condiciones, valores, rangos y criterios salen
 * de la definición (`esquema.ts`). Si un cuestionario nuevo necesita código en
 * este archivo, lo que falta es expresividad en el esquema, no un `if`.
 */
import { Catalogos, Respuestas } from './esquema.ts'
import type { Definicion, Seccion } from './esquema.ts'

export type CodigoError =
  | 'formato'
  | 'falta_catalogo'
  | 'falta_consentimiento'
  | 'falta_obligatoria'
  | 'sobra_oculta'
  | 'valor_invalido'
  | 'desconocido'

export interface ErrorRespuesta {
  codigo: CodigoError
  /** Id de la pregunta, filtro o dato general; `''` si aplica a todo. */
  campo: string
  mensaje: string
}

type MapaRespuestas = Record<string, string>

/**
 * Si las preguntas de `seccion` se muestran con estas respuestas. Exportada
 * para la pantalla [B2]: el render salta lo mismo que el calificador ignora.
 */
export function preguntasVisibles(def: Definicion, r: MapaRespuestas, seccion: Seccion, vistas = new Set<string>()): boolean {
  const c = seccion.condicion
  if (!c) return true
  if (c.tipo === 'respuesta') return r[c.pregunta] === c.valor
  // Ciclos imposibles por diseño, pero una definición mal escrita no debe colgar.
  if (vistas.has(seccion.id)) return false
  vistas.add(seccion.id)
  const origen = def.secciones.find((s) => s.id === c.seccion)
  if (!origen || !preguntasVisibles(def, r, origen, vistas)) return false
  return origen.preguntas.some((p) => r[p.id] === c.valor)
}

function opcionesDe(def: Definicion, tipo: Seccion['tipoRespuesta']): string[] {
  return def.escalas[tipo]?.opciones.map((o) => o.valor) ?? []
}

/**
 * Los catálogos que usa una definición (`{ catalogo: 'grupos' }` en sus datos
 * generales), sin repetir y en orden de aparición. Es lo que va en
 * `cuest_aplicaciones.catalogos_requeridos` [B1].
 */
export function catalogosRequeridos(def: Definicion): string[] {
  const nombres: string[] = []
  for (const campo of def.datosGenerales) {
    if (campo.tipo !== 'opcion_unica' || !('catalogo' in campo.opciones)) continue
    if (!nombres.includes(campo.opciones.catalogo)) nombres.push(campo.opciones.catalogo)
  }
  return nombres
}

/**
 * Comprueba que `catalogos` tenga la forma esperada y traiga, con al menos una
 * opción, cada catálogo que la definición usa. Devuelve errores; nunca lanza.
 */
export function validarCatalogos(def: Definicion, catalogos: unknown): ErrorRespuesta[] {
  const leido = Catalogos.safeParse(catalogos)
  if (!leido.success) {
    return [{ codigo: 'formato', campo: '', mensaje: 'Los catálogos de la aplicación no tienen la forma esperada.' }]
  }
  return catalogosRequeridos(def)
    .filter((nombre) => (leido.data[nombre]?.length ?? 0) === 0)
    .map((nombre): ErrorRespuesta => ({ codigo: 'falta_catalogo', campo: nombre, mensaje: `Falta el catálogo «${nombre}» de la aplicación.` }))
}

/**
 * Comprueba unas respuestas contra su definición y los catálogos de su
 * aplicación. Devuelve la lista de errores (vacía si todo está bien); nunca
 * lanza.
 *
 * ⚠️ **`catalogos` es obligatorio** [B1]: si la definición usa un catálogo y no
 * llega, es error (`falta_catalogo`), y un dato general de catálogo con un valor
 * que no está en el catálogo se rechaza (`valor_invalido`). Sin esto, alguien
 * podría escribir su nombre en «grupo» de un cuestionario anónimo.
 */
export function validarRespuestas(def: Definicion, resp: unknown, catalogos: Catalogos): ErrorRespuesta[] {
  const erroresCatalogo = validarCatalogos(def, catalogos)
  if (erroresCatalogo.length > 0) return erroresCatalogo

  const leido = Respuestas.safeParse(resp)
  if (!leido.success) {
    return [{ codigo: 'formato', campo: '', mensaje: 'Las respuestas no tienen la forma esperada.' }]
  }
  const { datosGenerales, consentimiento, respuestas } = leido.data
  const errores: ErrorRespuesta[] = []

  if (def.textos.consentimiento && consentimiento !== true) {
    errores.push({ codigo: 'falta_consentimiento', campo: '', mensaje: 'Falta el consentimiento.' })
  }

  const campos = new Set<string>()
  for (const campo of def.datosGenerales) {
    campos.add(campo.id)
    const valor = datosGenerales[campo.id]?.trim() ?? ''
    if (valor === '') {
      if (campo.obligatorio) errores.push({ codigo: 'falta_obligatoria', campo: campo.id, mensaje: `Falta «${campo.etiqueta}».` })
      continue
    }
    if (campo.tipo !== 'opcion_unica') continue
    // `validarCatalogos` ya garantizó que el catálogo existe y no está vacío.
    const opciones = 'catalogo' in campo.opciones ? (catalogos[campo.opciones.catalogo] ?? []) : campo.opciones.opciones
    if (!opciones.some((o) => o.valor === valor)) {
      errores.push({ codigo: 'valor_invalido', campo: campo.id, mensaje: `«${campo.etiqueta}»: opción no válida.` })
    }
  }
  for (const id of Object.keys(datosGenerales)) {
    if (!campos.has(id)) errores.push({ codigo: 'desconocido', campo: id, mensaje: `Dato general desconocido: ${id}.` })
  }

  const conocidos = new Set<string>()
  const revisar = (id: string, visible: boolean, validos: string[]) => {
    conocidos.add(id)
    const valor = respuestas[id]
    if (valor === undefined) {
      if (visible) errores.push({ codigo: 'falta_obligatoria', campo: id, mensaje: `Falta la respuesta ${id}.` })
      return
    }
    if (!visible) {
      errores.push({ codigo: 'sobra_oculta', campo: id, mensaje: `La pregunta ${id} no se debía contestar.` })
      return
    }
    if (!validos.includes(valor)) {
      errores.push({ codigo: 'valor_invalido', campo: id, mensaje: `Respuesta no válida en ${id}.` })
    }
  }

  for (const s of def.secciones) {
    if (s.filtro) revisar(s.filtro.id, true, opcionesDe(def, 'si_no'))
    const visible = preguntasVisibles(def, respuestas, s)
    const validos = opcionesDe(def, s.tipoRespuesta)
    for (const p of s.preguntas) revisar(p.id, visible, validos)
  }
  for (const id of Object.keys(respuestas)) {
    if (!conocidos.has(id)) errores.push({ codigo: 'desconocido', campo: id, mensaje: `Pregunta desconocida: ${id}.` })
  }

  return errores
}

/* ─── Calificación ────────────────────────────────────────────────────────── */

export interface ConteoSeccion {
  seccion: string
  /** Respuestas iguales a `respuestaContada` («x»). */
  contadas: number
  /** Preguntas de la sección («de y»). */
  de: number
}

export interface ResultadoConteo {
  tipo: 'conteo'
  conteos: ConteoSeccion[]
  requiereValoracion: boolean
  /** La etiqueta del resultado, tal cual la trae la definición. */
  etiqueta: string
}

export interface Nivel { id: string; etiqueta: string }

export interface Puntaje {
  id: string
  nombre: string
  valor: number
  nivel: Nivel
}

export interface ResultadoSuma {
  tipo: 'suma'
  cfinal: { valor: number; nivel: Nivel }
  ccat: Puntaje[]
  cdom: (Puntaje & { categoria: string })[]
  /** El texto de acción del nivel de la calificación final. */
  accion: string
}

export type Calificado =
  | { ok: true; resultado: ResultadoConteo | ResultadoSuma }
  | { ok: false; errores: ErrorRespuesta[] }

/**
 * Nivel de `valor`: cuántos cortes alcanza (cada corte es límite inferior incluido).
 * Exportada en B4: los informes dan nivel al PROMEDIO con las mismas tablas.
 */
export function nivelDe(escala: Nivel[], cortes: number[], valor: number): Nivel {
  const i = cortes.filter((c) => valor >= c).length
  const n = escala[i]
  return { id: n.id, etiqueta: n.etiqueta }
}

/**
 * Califica unas respuestas con los catálogos de su aplicación. Primero las
 * valida (catálogos incluidos): si hay errores no califica y los devuelve. Las preguntas que no se muestran (sección condicionada, filtro
 * respondido «No») valen 0.
 */
export function calificar(def: Definicion, resp: unknown, catalogos: Catalogos): Calificado {
  const errores = validarRespuestas(def, resp, catalogos)
  if (errores.length > 0) return { ok: false, errores }
  const r = Respuestas.parse(resp).respuestas
  const cal = def.calificacion

  if (cal.tipo === 'conteo') {
    const reglas = cal.reglasResultado
    const conteos = def.secciones.map((s) => ({
      seccion: s.id,
      contadas: preguntasVisibles(def, r, s)
        ? s.preguntas.filter((p) => r[p.id] === reglas.respuestaContada).length
        : 0,
      de: s.preguntas.length,
    }))
    const cumple = (u: { seccion: string; minimo: number }) =>
      (conteos.find((c) => c.seccion === u.seccion)?.contadas ?? 0) >= u.minimo
    const requiereValoracion = cumple(reglas.puerta) && reglas.supuestos.some(cumple)
    return {
      ok: true,
      resultado: {
        tipo: 'conteo',
        conteos,
        requiereValoracion,
        etiqueta: requiereValoracion ? reglas.etiquetas.positivo : reglas.etiquetas.negativo,
      },
    }
  }

  // Suma: puntaje de cada ítem según su fila de valores y la opción elegida.
  const puntaje = new Map<string, number>()
  for (const s of def.secciones) {
    const visible = preguntasVisibles(def, r, s)
    const opciones = opcionesDe(def, s.tipoRespuesta)
    for (const p of s.preguntas) {
      const fila = cal.valores.find((f) => f.items.includes(p.id))
      const i = opciones.indexOf(r[p.id])
      puntaje.set(p.id, visible && fila && i >= 0 ? fila.puntajes[i] : 0)
    }
  }
  const sumar = (items: string[]) => items.reduce((t, id) => t + (puntaje.get(id) ?? 0), 0)
  const escala = cal.niveles.escala

  const ccat: Puntaje[] = []
  const cdom: (Puntaje & { categoria: string })[] = []
  for (const cat of cal.agrupacion) {
    let totalCat = 0
    for (const dom of cat.dominios) {
      const valor = sumar(dom.dimensiones.flatMap((d) => d.items))
      totalCat += valor
      cdom.push({ id: dom.id, nombre: dom.nombre, categoria: cat.id, valor, nivel: nivelDe(escala, cal.niveles.dominios[dom.id], valor) })
    }
    ccat.push({ id: cat.id, nombre: cat.nombre, valor: totalCat, nivel: nivelDe(escala, cal.niveles.categorias[cat.id], totalCat) })
  }

  const valorFinal = sumar([...puntaje.keys()])
  const nivelFinal = nivelDe(escala, cal.niveles.final, valorFinal)
  return {
    ok: true,
    resultado: {
      tipo: 'suma',
      cfinal: { valor: valorFinal, nivel: nivelFinal },
      ccat,
      cdom,
      accion: cal.acciones[nivelFinal.id],
    },
  }
}
