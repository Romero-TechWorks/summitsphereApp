import { test } from 'node:test'
import assert from 'node:assert/strict'
import { calificar, validarRespuestas } from '../calificador.ts'
import type { ResultadoSuma } from '../calificador.ts'
import type { Respuestas } from '../esquema.ts'
import { nom035Gr3 as def } from '../definiciones/nom035-gr3.ts'
import { catalogosCesarRoel } from './catalogos-cesar-roel.ts'

const cal = def.calificacion
const TODOS = Array.from({ length: 72 }, (_, i) => String(i + 1))
const NIVELES = ['nulo', 'bajo', 'medio', 'alto', 'muy_alto']

/**
 * Tabla 3.3 copiada aparte de la definición (límite inferior de Bajo, Medio,
 * Alto y Muy alto), para que la prueba no se valide contra sí misma.
 */
const RANGO_FINAL = [50, 75, 99, 140]
const RANGOS_CATEGORIA: Record<string, number[]> = {
  'Ambiente de trabajo': [5, 9, 11, 14],
  'Factores propios de la actividad': [15, 30, 45, 60],
  'Organización del tiempo de trabajo': [5, 7, 10, 13],
  'Liderazgo y relaciones en el trabajo': [14, 29, 42, 58],
  'Entorno organizacional': [10, 14, 18, 23],
}
const RANGOS_DOMINIO: Record<string, number[]> = {
  'Condiciones en el ambiente de trabajo': [5, 9, 11, 14],
  'Carga de trabajo': [15, 21, 27, 37],
  'Falta de control sobre el trabajo': [11, 16, 21, 25],
  'Jornada de trabajo': [1, 2, 4, 6],
  'Interferencia en la relación trabajo-familia': [4, 6, 8, 10],
  'Liderazgo': [9, 12, 16, 20],
  'Relaciones en el trabajo': [10, 13, 17, 21],
  'Violencia': [7, 10, 13, 16],
  'Reconocimiento del desempeño': [6, 10, 14, 18],
  'Insuficiente sentido de pertenencia e inestabilidad': [4, 6, 8, 10],
}

/** Contesta todo con la opción que da `puntos[id]` (0 si no viene). Filtro en «No»: no contesta su sección. */
function respuestasGr3(puntos: Record<string, number>, filtros: Record<string, 'si' | 'no'> = {}): Respuestas {
  const opciones = def.escalas.escala5.opciones
  const respuestas: Record<string, string> = {}
  for (const s of def.secciones) {
    const filtro = 'filtro' in s ? s.filtro : undefined
    if (filtro) {
      const f = filtros[filtro.id] ?? 'si'
      respuestas[filtro.id] = f
      if (f === 'no') continue
    }
    for (const p of s.preguntas) {
      const fila = cal.valores.find((v) => v.items.includes(p.id))
      const i = fila ? fila.puntajes.indexOf(puntos[p.id] ?? 0) : -1
      assert.ok(i >= 0, `Puntaje imposible en ${p.id}`)
      respuestas[p.id] = opciones[i].valor
    }
  }
  return { datosGenerales: { grupo: 'litigio', tipo_puesto: 'profesional', antiguedad: '1_a_3' }, respuestas }
}

/** Reparte `total` puntos entre `items`, máximo 4 por ítem. */
function repartir(items: string[], total: number): Record<string, number> {
  const puntos: Record<string, number> = {}
  let resta = total
  for (const id of items) {
    puntos[id] = Math.min(4, resta)
    resta -= puntos[id]
  }
  assert.equal(resta, 0, `No caben ${total} puntos en ${items.length} ítems`)
  return puntos
}

function suma(resp: Respuestas): ResultadoSuma {
  const c = calificar(def, resp, catalogosCesarRoel)
  assert.ok(c.ok, c.ok ? '' : JSON.stringify(c.errores))
  assert.equal(c.resultado.tipo, 'suma')
  return c.resultado as ResultadoSuma
}

const itemsDe = (dominios: { dimensiones: { items: string[] }[] }[]) =>
  dominios.flatMap((d) => d.dimensiones.flatMap((x) => x.items))

/* ─── Cobertura ─────────────────────────────────────────────────────────── */

test('la tabla de valores cubre los 72 ítems, sin repetir ni faltar', () => {
  const items = cal.valores.flatMap((f) => f.items)
  assert.equal(items.length, 72)
  assert.deepEqual([...items].sort((a, b) => Number(a) - Number(b)), TODOS)
  assert.deepEqual(cal.valores.map((f) => [f.sentido, f.puntajes]), [
    ['directo', [0, 1, 2, 3, 4]],
    ['inverso', [4, 3, 2, 1, 0]],
  ])
})

test('la agrupación cubre los 72 ítems, sin repetir ni faltar', () => {
  const items = cal.agrupacion.flatMap((c) => itemsDe(c.dominios))
  assert.equal(items.length, 72)
  assert.deepEqual([...items].sort((a, b) => Number(a) - Number(b)), TODOS)
})

test('las preguntas son 1 a 72, en orden', () => {
  assert.deepEqual(def.secciones.flatMap((s) => s.preguntas.map((p) => p.numero)), TODOS)
})

test('los rangos de la definición son los de la tabla 3.3', () => {
  assert.deepEqual(cal.niveles.escala.map((n) => n.id), NIVELES)
  assert.deepEqual(cal.niveles.final, RANGO_FINAL)
  for (const c of cal.agrupacion) {
    assert.deepEqual(cal.niveles.categorias[c.id as keyof typeof cal.niveles.categorias], RANGOS_CATEGORIA[c.nombre], c.nombre)
    for (const d of c.dominios) {
      assert.deepEqual(cal.niveles.dominios[d.id as keyof typeof cal.niveles.dominios], RANGOS_DOMINIO[d.nombre], d.nombre)
    }
  }
})

/* ─── Bordes de nivel ───────────────────────────────────────────────────── */

test('calificación final: bordes 49/50, 74/75, 98/99, 139/140', () => {
  RANGO_FINAL.forEach((corte, i) => {
    const abajo = suma(respuestasGr3(repartir(TODOS, corte - 1)))
    const arriba = suma(respuestasGr3(repartir(TODOS, corte)))
    assert.equal(abajo.cfinal.valor, corte - 1)
    assert.equal(abajo.cfinal.nivel.id, NIVELES[i], `final ${corte - 1}`)
    assert.equal(arriba.cfinal.valor, corte)
    assert.equal(arriba.cfinal.nivel.id, NIVELES[i + 1], `final ${corte}`)
    assert.equal(arriba.accion, cal.acciones[NIVELES[i + 1] as keyof typeof cal.acciones])
  })
})

test('cada categoría: los cuatro bordes', () => {
  for (const c of cal.agrupacion) {
    const items = itemsDe(c.dominios)
    RANGOS_CATEGORIA[c.nombre].forEach((corte, i) => {
      for (const [valor, nivel] of [[corte - 1, i], [corte, i + 1]]) {
        const r = suma(respuestasGr3(repartir(items, valor)))
        const cat = r.ccat.find((x) => x.id === c.id)
        assert.equal(cat?.valor, valor)
        assert.equal(cat?.nivel.id, NIVELES[nivel], `${c.nombre} ${valor}`)
      }
    })
  }
})

test('cada dominio: los cuatro bordes', () => {
  for (const c of cal.agrupacion) {
    for (const d of c.dominios) {
      const items = itemsDe([d])
      RANGOS_DOMINIO[d.nombre].forEach((corte, i) => {
        for (const [valor, nivel] of [[corte - 1, i], [corte, i + 1]]) {
          const r = suma(respuestasGr3(repartir(items, valor)))
          const dom = r.cdom.find((x) => x.id === d.id)
          assert.equal(dom?.valor, valor)
          assert.equal(dom?.categoria, c.id)
          assert.equal(dom?.nivel.id, NIVELES[nivel], `${d.nombre} ${valor}`)
        }
      })
    }
  }
})

test('nulo: todo en 0 da nivel nulo y su acción', () => {
  const r = suma(respuestasGr3({}))
  assert.equal(r.cfinal.valor, 0)
  assert.equal(r.cfinal.nivel.etiqueta, 'Nulo o despreciable')
  assert.equal(r.accion, 'No requiere medidas adicionales.')
})

test('valores: «Siempre» vale 0 en un ítem directo y 4 en uno inverso', () => {
  const r = respuestasGr3({})
  r.respuestas['1'] = 'siempre'
  r.respuestas['2'] = 'siempre'
  assert.equal(suma(r).cfinal.valor, 4)
})

/* ─── Filtros ───────────────────────────────────────────────────────────── */

const MAXIMO = Object.fromEntries(TODOS.map((id) => [id, 4]))
const filtrosNo = { filtro_clientes: 'no', filtro_jefatura: 'no' } as const

test('filtros en «No»: 65–72 valen 0 y la validación no los exige', () => {
  const resp = respuestasGr3(MAXIMO, filtrosNo)
  for (let i = 65; i <= 72; i++) assert.equal(resp.respuestas[String(i)], undefined)
  assert.deepEqual(validarRespuestas(def, resp, catalogosCesarRoel), [])
  const r = suma(resp)
  assert.equal(r.cfinal.valor, 64 * 4)
  const carga = r.cdom.find((d) => d.id === 'carga_trabajo')
  const relaciones = r.cdom.find((d) => d.id === 'relaciones_trabajo')
  assert.equal(carga?.valor, (15 - 4) * 4)
  assert.equal(relaciones?.valor, (9 - 4) * 4)
})

test('filtros en «Sí»: 65–72 cuentan', () => {
  assert.equal(suma(respuestasGr3(MAXIMO)).cfinal.valor, 72 * 4)
})

test('cada filtro gobierna solo su sección', () => {
  const r = suma(respuestasGr3(MAXIMO, { filtro_clientes: 'no' }))
  assert.equal(r.cfinal.valor, 68 * 4)
})

/* ─── validarRespuestas ─────────────────────────────────────────────────── */

const codigos = (resp: unknown) => validarRespuestas(def, resp, catalogosCesarRoel).map((e) => `${e.codigo}:${e.campo}`)

test('validación: filtro en «No» y una de su sección contestada sobra', () => {
  const r = respuestasGr3({}, filtrosNo)
  r.respuestas['66'] = 'nunca'
  assert.deepEqual(codigos(r), ['sobra_oculta:66'])
})

test('validación: filtro en «Sí» y falta una de su sección', () => {
  const r = respuestasGr3({})
  delete r.respuestas['70']
  assert.deepEqual(codigos(r), ['falta_obligatoria:70'])
})

test('validación: el filtro es obligatorio', () => {
  const r = respuestasGr3({}, filtrosNo)
  delete r.respuestas.filtro_jefatura
  assert.deepEqual(codigos(r), ['falta_obligatoria:filtro_jefatura'])
})

test('validación: valor fuera de escala y dato general fuera de catálogo', () => {
  const r = respuestasGr3({})
  r.respuestas['10'] = 'si'
  r.respuestas.filtro_clientes = 'siempre'
  r.datosGenerales.antiguedad = '20_años'
  assert.deepEqual(codigos(r).sort(), ['valor_invalido:10', 'valor_invalido:antiguedad', 'valor_invalido:filtro_clientes', 'sobra_oculta:65', 'sobra_oculta:66', 'sobra_oculta:67', 'sobra_oculta:68'].sort())
})

test('calificar no califica respuestas inválidas', () => {
  const r = respuestasGr3({})
  delete r.respuestas['1']
  const c = calificar(def, r, catalogosCesarRoel)
  assert.equal(c.ok, false)
})

test('la nota de acciones es la del formato, carácter por carácter', () => {
  // Copiada aparte de docs/fuentes/guia-III-texto.md (L231), no de la definición.
  const NOTA = 'Resumen de los criterios de la Guía de Referencia III; ante cualquier duda prevalece el texto publicado en el DOF.'
  assert.equal(def.textos.notaAcciones, NOTA)
})

/* ─── Copias independientes de las tablas 3.1, 3.2 y 3.4 [B1] ─────────────
 * Escritas a mano desde docs/fuentes/guia-III-texto.md, sin leer la
 * definición: si alguien edita la definición, estas pruebas lo delatan.
 */

const DIRECTOS_31 = [1, 4, 23, 24, 25, 26, 27, 28, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 55, 56, 57]
const INVERSOS_31 = [2, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 29, 54, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72]

test('3.1: valor de cada opción por ítem, contra la copia independiente', () => {
  assert.deepEqual(def.escalas.escala5.opciones.map((o) => o.etiqueta), ['Siempre', 'Casi siempre', 'Algunas veces', 'Casi nunca', 'Nunca'])
  const esperado = new Map<string, number[]>()
  for (const i of DIRECTOS_31) esperado.set(String(i), [0, 1, 2, 3, 4])
  for (const i of INVERSOS_31) esperado.set(String(i), [4, 3, 2, 1, 0])
  assert.equal(esperado.size, 72)
  for (const [item, puntajes] of esperado) {
    const fila = cal.valores.filter((f) => f.items.includes(item))
    assert.equal(fila.length, 1, `ítem ${item}`)
    assert.deepEqual(fila[0].puntajes, puntajes, `ítem ${item}`)
  }
})

/** [categoría, dominio, dimensión, ítems], renglón por renglón (celdas combinadas ya rellenas). */
const AGRUPACION_32: [string, string, string, number[]][] = [
  ['Ambiente de trabajo', 'Condiciones en el ambiente de trabajo', 'Condiciones peligrosas e inseguras', [1, 3]],
  ['Ambiente de trabajo', 'Condiciones en el ambiente de trabajo', 'Condiciones deficientes e insalubres', [2, 4]],
  ['Ambiente de trabajo', 'Condiciones en el ambiente de trabajo', 'Trabajos peligrosos', [5]],
  ['Factores propios de la actividad', 'Carga de trabajo', 'Cargas cuantitativas', [6, 12]],
  ['Factores propios de la actividad', 'Carga de trabajo', 'Ritmos de trabajo acelerado', [7, 8]],
  ['Factores propios de la actividad', 'Carga de trabajo', 'Carga mental', [9, 10, 11]],
  ['Factores propios de la actividad', 'Carga de trabajo', 'Cargas psicológicas emocionales', [65, 66, 67, 68]],
  ['Factores propios de la actividad', 'Carga de trabajo', 'Cargas de alta responsabilidad', [13, 14]],
  ['Factores propios de la actividad', 'Carga de trabajo', 'Cargas contradictorias o inconsistentes', [15, 16]],
  ['Factores propios de la actividad', 'Falta de control sobre el trabajo', 'Falta de control y autonomía sobre el trabajo', [25, 26, 27, 28]],
  ['Factores propios de la actividad', 'Falta de control sobre el trabajo', 'Limitada o nula posibilidad de desarrollo', [23, 24]],
  ['Factores propios de la actividad', 'Falta de control sobre el trabajo', 'Insuficiente participación y manejo del cambio', [29, 30]],
  ['Factores propios de la actividad', 'Falta de control sobre el trabajo', 'Limitada o inexistente capacitación', [35, 36]],
  ['Organización del tiempo de trabajo', 'Jornada de trabajo', 'Jornadas de trabajo extensas', [17, 18]],
  ['Organización del tiempo de trabajo', 'Interferencia en la relación trabajo-familia', 'Influencia del trabajo fuera del centro laboral', [19, 20]],
  ['Organización del tiempo de trabajo', 'Interferencia en la relación trabajo-familia', 'Influencia de las responsabilidades familiares', [21, 22]],
  ['Liderazgo y relaciones en el trabajo', 'Liderazgo', 'Escasa claridad de funciones', [31, 32, 33, 34]],
  ['Liderazgo y relaciones en el trabajo', 'Liderazgo', 'Características del liderazgo', [37, 38, 39, 40, 41]],
  ['Liderazgo y relaciones en el trabajo', 'Relaciones en el trabajo', 'Relaciones sociales en el trabajo', [42, 43, 44, 45, 46]],
  ['Liderazgo y relaciones en el trabajo', 'Relaciones en el trabajo', 'Deficiente relación con los colaboradores que supervisa', [69, 70, 71, 72]],
  ['Liderazgo y relaciones en el trabajo', 'Violencia', 'Violencia laboral', [57, 58, 59, 60, 61, 62, 63, 64]],
  ['Entorno organizacional', 'Reconocimiento del desempeño', 'Escasa o nula retroalimentación del desempeño', [47, 48]],
  ['Entorno organizacional', 'Reconocimiento del desempeño', 'Escaso o nulo reconocimiento y compensación', [49, 50, 51, 52]],
  ['Entorno organizacional', 'Insuficiente sentido de pertenencia e inestabilidad', 'Limitado sentido de pertenencia', [55, 56]],
  ['Entorno organizacional', 'Insuficiente sentido de pertenencia e inestabilidad', 'Inestabilidad laboral', [53, 54]],
]

test('3.2: agrupación renglón por renglón, contra la copia independiente', () => {
  const renglones = cal.agrupacion.flatMap((c) =>
    c.dominios.flatMap((d) => d.dimensiones.map((x) => [c.nombre, d.nombre, x.nombre, x.items.map(Number)])),
  )
  assert.deepEqual(renglones, AGRUPACION_32)
})

/** 3.4, por etiqueta de nivel. */
const ACCIONES_34: Record<string, string> = {
  'Muy alto': 'Analizar cada categoría y dominio para establecer acciones de intervención mediante un Programa de intervención que incluya evaluaciones específicas y campañas de sensibilización; revisar la política de prevención de riesgos psicosociales y los programas de prevención, y reforzar su aplicación y difusión.',
  'Alto': 'Analizar cada categoría y dominio para establecer acciones de intervención mediante un Programa de intervención, que puede incluir una evaluación específica y campañas de sensibilización; revisar la política y los programas de prevención, y reforzar su aplicación y difusión.',
  'Medio': 'Revisar la política de prevención de riesgos psicosociales y los programas de prevención, y reforzar su aplicación y difusión mediante un Programa de intervención.',
  'Bajo': 'Dar mayor difusión a la política de prevención de riesgos psicosociales y a los programas de prevención de los factores de riesgo psicosocial, promoción del entorno organizacional favorable y prevención de la violencia laboral.',
  'Nulo o despreciable': 'No requiere medidas adicionales.',
}

test('3.4: acción de cada nivel, contra la copia independiente', () => {
  assert.deepEqual(cal.niveles.escala.map((n) => n.etiqueta), ['Nulo o despreciable', 'Bajo', 'Medio', 'Alto', 'Muy alto'])
  for (const n of cal.niveles.escala) {
    assert.equal(cal.acciones[n.id as keyof typeof cal.acciones], ACCIONES_34[n.etiqueta], n.etiqueta)
  }
})
