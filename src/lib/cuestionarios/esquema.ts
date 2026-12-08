/**
 * Esquema de una definición de cuestionario y de sus respuestas [TW-CESARROEL · B0].
 *
 * Un cuestionario es **un archivo de datos**: preguntas, condiciones, valores y
 * reglas de resultado viven en la definición, y un solo calificador
 * (`calificador.ts`) califica cualquiera. Nada de la NOM-035 está escrito aquí:
 * la Guía II u otro instrumento se agregan con otra definición, sin código.
 *
 * ⚠️ **Los textos de una definición van idénticos a la fuente** (`docs/fuentes/`
 * de TW-CESARROEL), incluida la puntuación rara. No se corrigen.
 *
 * ⚠️ **Imports relativos con extensión `.ts`** en todo `lib/cuestionarios/`:
 * las pruebas corren con `node --test` sin dependencias, y node no resuelve `@/`.
 */
import { z } from 'zod'

const Id = z.string().min(1)
const Texto = z.string().min(1)

/** Tipos de respuesta que sabe pintar y calificar la plataforma. */
export const TipoRespuesta = z.enum(['si_no', 'escala5'])
export type TipoRespuesta = z.infer<typeof TipoRespuesta>

export const Opcion = z.object({ valor: Id, etiqueta: Texto })
export type Opcion = z.infer<typeof Opcion>

/** Opciones de una escala, en el orden en que aparecen en el formato. */
export const Escala = z.object({ opciones: z.array(Opcion).min(2) })

/* ─── Datos generales ─────────────────────────────────────────────────────── */

/**
 * Las opciones de un campo vienen escritas en la definición o de un **catálogo
 * de la aplicación** (`{ catalogo: 'grupos' }`): los grupos de un cliente no son
 * parte del cuestionario. Folio y fecha los pone la plataforma: no son campos.
 */
export const OrigenOpciones = z.union([
  z.object({ catalogo: Id }),
  z.object({ opciones: z.array(Opcion).min(1) }),
])

export const CampoGeneral = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('texto'), id: Id, etiqueta: Texto, obligatorio: z.boolean() }),
  z.object({
    tipo: z.literal('opcion_unica'),
    id: Id,
    etiqueta: Texto,
    obligatorio: z.boolean(),
    opciones: OrigenOpciones,
  }),
])
export type CampoGeneral = z.infer<typeof CampoGeneral>

/* ─── Secciones ───────────────────────────────────────────────────────────── */

export const Pregunta = z.object({
  id: Id,
  /** Como aparece en el formato: `'I.1'`, `'65'`. */
  numero: Id,
  texto: Texto,
})
export type Pregunta = z.infer<typeof Pregunta>

/**
 * Cuándo se muestran las preguntas de una sección.
 * - `alguna_en_seccion`: alguna respuesta de otra sección vale `valor`.
 * - `respuesta`: una pregunta o filtro concreto vale `valor`.
 */
export const Condicion = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('alguna_en_seccion'), seccion: Id, valor: Id }),
  z.object({ tipo: z.literal('respuesta'), pregunta: Id, valor: Id }),
])
export type Condicion = z.infer<typeof Condicion>

/**
 * Pregunta filtro: se contesta con `si_no`, se muestra siempre y va antes de las
 * preguntas de su sección. Su `indicacion` es el texto que la sigue en el formato.
 */
export const Filtro = z.object({ id: Id, texto: Texto, indicacion: Texto })

/**
 * Orden de pintado: `titulo`, `introduccion`, `filtro` (texto e indicación) y
 * preguntas. La `condicion` gobierna las preguntas (y el título y la
 * introducción si no hay filtro); el filtro, si lo hay, se pregunta siempre.
 */
export const Seccion = z.object({
  id: Id,
  titulo: Texto.optional(),
  introduccion: Texto.optional(),
  tipoRespuesta: TipoRespuesta,
  filtro: Filtro.optional(),
  condicion: Condicion.optional(),
  preguntas: z.array(Pregunta).min(1),
})
export type Seccion = z.infer<typeof Seccion>

/* ─── Calificación ────────────────────────────────────────────────────────── */

/**
 * Conteo de respuestas (tipo Guía I). Resultado positivo cuando se cumple la
 * `puerta` **y** al menos uno de los `supuestos`. `criterios` es el texto del
 * formato, para los informes; las reglas que se aplican son `puerta` y `supuestos`.
 */
export const UmbralSeccion = z.object({ seccion: Id, minimo: z.number().int().min(1) })

export const ReglasResultado = z.object({
  respuestaContada: Id,
  puerta: UmbralSeccion,
  supuestos: z.array(UmbralSeccion).min(1),
  criterios: z.array(z.object({ clave: Texto, texto: Texto })).min(1),
  etiquetas: z.object({ positivo: Texto, negativo: Texto }),
})
export type ReglasResultado = z.infer<typeof ReglasResultado>

/**
 * Valor de cada opción por ítem: cada fila trae los puntajes alineados con las
 * opciones de la escala (en su orden) y los ítems a los que aplica.
 */
export const FilaValores = z.object({
  sentido: Id,
  puntajes: z.array(z.number().int()).min(2),
  items: z.array(Id).min(1),
})

export const Dimension = z.object({ nombre: Texto, items: z.array(Id).min(1) })
export const Dominio = z.object({ id: Id, nombre: Texto, dimensiones: z.array(Dimension).min(1) })
export const Categoria = z.object({ id: Id, nombre: Texto, dominios: z.array(Dominio).min(1) })

/**
 * Rangos de nivel como **cortes**: con `escala` de 5 niveles y cortes
 * `[50, 75, 99, 140]`, C < 50 es el nivel 0, 50 ≤ C < 75 el 1… y C ≥ 140 el 4.
 * Cada corte es el límite inferior, incluido, del nivel siguiente.
 */
const Cortes = z.array(z.number()).min(1)

export const Niveles = z.object({
  escala: z.array(z.object({ id: Id, etiqueta: Texto })).min(2),
  final: Cortes,
  categorias: z.record(z.string(), Cortes),
  dominios: z.record(z.string(), Cortes),
})

export const Calificacion = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('conteo'), reglasResultado: ReglasResultado }),
  z.object({
    tipo: z.literal('suma'),
    valores: z.array(FilaValores).min(1),
    agrupacion: z.array(Categoria).min(1),
    niveles: Niveles,
    /** Texto de acción por id de nivel. */
    acciones: z.record(z.string(), Texto),
  }),
])

/* ─── Definición ──────────────────────────────────────────────────────────── */

const DefinicionBase = z.object({
  clave: Id,
  version: Id,
  titulo: Texto,
  codigoFormato: Texto,
  identidad: z.enum(['nominativo', 'anonimo']),
  textos: z.object({
    /** El aviso ℹ del inicio del formato (sin el símbolo). */
    aviso: Texto,
    instrucciones: Texto,
    /** Solo en cuestionarios que piden consentimiento expreso. */
    consentimiento: z.object({ texto: Texto, aceptacion: Texto }).optional(),
    /** Nota que sigue a los datos generales en el formato, si la hay. */
    notaDatosGenerales: Texto.optional(),
    cierre: Texto.optional(),
    /** Nota que sigue a la tabla de acciones por nivel en el formato, si la hay. */
    notaAcciones: Texto.optional(),
    /** El pie ⚠ de confidencialidad (sin el símbolo). */
    pieConfidencialidad: Texto,
  }),
  datosGenerales: z.array(CampoGeneral),
  escalas: z.object({ si_no: Escala.optional(), escala5: Escala.optional() }),
  secciones: z.array(Seccion).min(1),
  calificacion: Calificacion,
})

/** Comprobaciones cruzadas: referencias que existen, cobertura y orden de rangos. */
export const Definicion = DefinicionBase.superRefine((def, ctx) => {
  const error = (message: string) => ctx.addIssue({ code: 'custom', message })

  const ids = new Set<string>()
  const preguntaSeccion = new Map<string, Seccion>()
  const seccionIds = new Set<string>()
  for (const s of def.secciones) {
    if (seccionIds.has(s.id)) error(`Sección repetida: ${s.id}`)
    seccionIds.add(s.id)
    if (!def.escalas[s.tipoRespuesta]) error(`Sección ${s.id}: falta la escala ${s.tipoRespuesta}`)
    if (s.filtro) {
      if (!def.escalas.si_no) error(`Sección ${s.id}: un filtro necesita la escala si_no`)
      if (ids.has(s.filtro.id)) error(`Id repetido: ${s.filtro.id}`)
      ids.add(s.filtro.id)
    }
    for (const p of s.preguntas) {
      if (ids.has(p.id)) error(`Id repetido: ${p.id}`)
      ids.add(p.id)
      preguntaSeccion.set(p.id, s)
    }
  }

  for (const s of def.secciones) {
    const c = s.condicion
    if (c?.tipo === 'alguna_en_seccion' && !seccionIds.has(c.seccion)) {
      error(`Sección ${s.id}: la condición cita una sección que no existe (${c.seccion})`)
    }
    if (c?.tipo === 'respuesta' && !ids.has(c.pregunta)) {
      error(`Sección ${s.id}: la condición cita una pregunta que no existe (${c.pregunta})`)
    }
  }

  const camposIds = new Set<string>()
  for (const campo of def.datosGenerales) {
    if (camposIds.has(campo.id)) error(`Dato general repetido: ${campo.id}`)
    camposIds.add(campo.id)
  }

  const cal = def.calificacion
  if (cal.tipo === 'conteo') {
    const r = cal.reglasResultado
    for (const u of [r.puerta, ...r.supuestos]) {
      if (!seccionIds.has(u.seccion)) error(`Regla de resultado: no existe la sección ${u.seccion}`)
    }
    return
  }

  // Valores: cada pregunta en exactamente una fila, con un puntaje por opción.
  const valorados = new Set<string>()
  for (const fila of cal.valores) {
    for (const item of fila.items) {
      const s = preguntaSeccion.get(item)
      if (!s) { error(`Valores: el ítem ${item} no existe`); continue }
      if (valorados.has(item)) error(`Valores: el ítem ${item} está repetido`)
      valorados.add(item)
      const opciones = def.escalas[s.tipoRespuesta]?.opciones.length
      if (opciones !== fila.puntajes.length) {
        error(`Valores (${fila.sentido}): ${fila.puntajes.length} puntajes para ${opciones} opciones (ítem ${item})`)
      }
    }
  }
  for (const id of preguntaSeccion.keys()) {
    if (!valorados.has(id)) error(`Valores: falta el ítem ${id}`)
  }

  // Agrupación: cada pregunta en exactamente una dimensión.
  const agrupados = new Set<string>()
  const catIds = new Set<string>()
  const domIds = new Set<string>()
  for (const cat of cal.agrupacion) {
    if (catIds.has(cat.id)) error(`Agrupación: categoría repetida ${cat.id}`)
    catIds.add(cat.id)
    for (const dom of cat.dominios) {
      if (domIds.has(dom.id)) error(`Agrupación: dominio repetido ${dom.id}`)
      domIds.add(dom.id)
      for (const dim of dom.dimensiones) {
        for (const item of dim.items) {
          if (!preguntaSeccion.has(item)) error(`Agrupación: el ítem ${item} no existe`)
          if (agrupados.has(item)) error(`Agrupación: el ítem ${item} está repetido`)
          agrupados.add(item)
        }
      }
    }
  }
  for (const id of preguntaSeccion.keys()) {
    if (!agrupados.has(id)) error(`Agrupación: falta el ítem ${id}`)
  }

  // Niveles: cortes estrictamente crecientes, uno menos que niveles, para todo.
  const n = cal.niveles.escala.length
  const revisarCortes = (donde: string, cortes: number[] | undefined) => {
    if (!cortes) { error(`Niveles: faltan los rangos de ${donde}`); return }
    if (cortes.length !== n - 1) error(`Niveles (${donde}): ${cortes.length} cortes para ${n} niveles`)
    for (let i = 1; i < cortes.length; i++) {
      if (cortes[i] <= cortes[i - 1]) error(`Niveles (${donde}): los cortes no crecen`)
    }
  }
  revisarCortes('final', cal.niveles.final)
  for (const id of catIds) revisarCortes(`categoría ${id}`, cal.niveles.categorias[id])
  for (const id of domIds) revisarCortes(`dominio ${id}`, cal.niveles.dominios[id])
  for (const id of Object.keys(cal.niveles.categorias)) {
    if (!catIds.has(id)) error(`Niveles: la categoría ${id} no existe`)
  }
  for (const id of Object.keys(cal.niveles.dominios)) {
    if (!domIds.has(id)) error(`Niveles: el dominio ${id} no existe`)
  }
  for (const nivel of cal.niveles.escala) {
    if (!cal.acciones[nivel.id]) error(`Acciones: falta el texto del nivel ${nivel.id}`)
  }
})
export type Definicion = z.infer<typeof Definicion>

/* ─── Respuestas ──────────────────────────────────────────────────────────── */

/**
 * Lo que manda quien contesta. `respuestas` va por id de pregunta o de filtro y
 * guarda el `valor` de la opción elegida (no su puntaje).
 */
export const Respuestas = z.object({
  datosGenerales: z.record(z.string(), z.string()),
  consentimiento: z.boolean().optional(),
  respuestas: z.record(z.string(), z.string()),
})
export type Respuestas = z.infer<typeof Respuestas>

/**
 * Opciones de los catálogos de la aplicación, por nombre de catálogo. Es lo que
 * guarda `cuest_aplicaciones.catalogos` [B1]: al leerlo de la base se valida con
 * este esquema antes de usarlo.
 */
export const Catalogos = z.record(z.string(), z.array(Opcion))
export type Catalogos = z.infer<typeof Catalogos>
