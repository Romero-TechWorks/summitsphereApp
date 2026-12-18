/**
 * Informes de B4 [TW-CESARROEL · B4]: promedios y niveles contra casos
 * calculados a mano con las tablas 3.3 (copiadas aquí aparte, para no validar
 * la definición contra sí misma), distribución por nivel, acciones de 3.4,
 * la regla del mínimo de 5 y la Guía I (requiere / no requiere).
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { calificar } from '../calificador.ts'
import type { Definicion, Respuestas } from '../esquema.ts'
import { nom035Gr1 } from '../definiciones/nom035-gr1.ts'
import { nom035Gr3 } from '../definiciones/nom035-gr3.ts'
import { catalogosCesarRoel } from './catalogos-cesar-roel.ts'
import { alcanzaMinimo, MINIMO_RESPUESTAS, partesPublicables } from '../informes/minimo.ts'
import { informeGr3, renglonesMedioOMas } from '../informes/gr3.ts'
import type { FilaGr3 } from '../informes/gr3.ts'
import { personasGr1, requierenValoracion } from '../informes/gr1.ts'
import type { FilaGr1 } from '../informes/gr1.ts'
import { datosConstancias, datosInformeCentro } from '../informes/documentos.ts'
import { cadenaCss, fechaDocumento, promedioTexto } from '../informes/formato.ts'
import { ErrorInforme } from '../informes/guardadas.ts'
import { FORMATO_GR1, FORMATO_GR3, TEXTOS_INFORMES } from '../informes/textos.ts'
import { CORTES_PUBLICADOS } from '../informes/gr3.ts'

const GR3 = nom035Gr3 as Definicion
const GR1 = nom035Gr1 as Definicion

/* ─── Tablas 3.3 y 3.4, copiadas a mano de guia-III-texto.md ────────────── */

const ACCION = {
  muy_alto: 'Analizar cada categoría y dominio para establecer acciones de intervención mediante un Programa de intervención que incluya evaluaciones específicas y campañas de sensibilización; revisar la política de prevención de riesgos psicosociales y los programas de prevención, y reforzar su aplicación y difusión.',
  alto: 'Analizar cada categoría y dominio para establecer acciones de intervención mediante un Programa de intervención, que puede incluir una evaluación específica y campañas de sensibilización; revisar la política y los programas de prevención, y reforzar su aplicación y difusión.',
  medio: 'Revisar la política de prevención de riesgos psicosociales y los programas de prevención, y reforzar su aplicación y difusión mediante un Programa de intervención.',
  bajo: 'Dar mayor difusión a la política de prevención de riesgos psicosociales y a los programas de prevención de los factores de riesgo psicosocial, promoción del entorno organizacional favorable y prevención de la violencia laboral.',
  nulo: 'No requiere medidas adicionales.',
} as const

/* ─── Calificaciones guardadas sintéticas (5 personas) ────────────────── */

const NOMBRE_NIVEL: Record<string, string> = { nulo: 'Nulo o despreciable', bajo: 'Bajo', medio: 'Medio', alto: 'Alto', muy_alto: 'Muy alto' }
const CATS = ['ambiente_trabajo', 'factores_actividad', 'organizacion_tiempo', 'liderazgo_relaciones', 'entorno_organizacional']
const DOMS: [string, string][] = [
  ['condiciones_ambiente', 'ambiente_trabajo'], ['carga_trabajo', 'factores_actividad'], ['falta_control', 'factores_actividad'],
  ['jornada_trabajo', 'organizacion_tiempo'], ['interferencia_trabajo_familia', 'organizacion_tiempo'], ['liderazgo', 'liderazgo_relaciones'],
  ['relaciones_trabajo', 'liderazgo_relaciones'], ['violencia', 'liderazgo_relaciones'], ['reconocimiento_desempeno', 'entorno_organizacional'],
  ['pertenencia_estabilidad', 'entorno_organizacional'],
]

/**
 * Los puntajes de cada persona (columna = persona). El nivel guardado de
 * `cfinal` es el que le dio el calificador a cada una (3.3, calificación final).
 */
const FINAL = [40, 60, 80, 100, 150] // nulo, bajo, medio, alto, muy alto
const NIVEL_FINAL = ['nulo', 'bajo', 'medio', 'alto', 'muy_alto']
const CAT_VAL: Record<string, number[]> = {
  ambiente_trabajo: [4, 5, 9, 11, 14], // 43/5 = 8.6 → Bajo (5 ≤ C < 9)
  factores_actividad: [10, 20, 30, 40, 50], // 30 → Medio (30 ≤ C < 45)
  organizacion_tiempo: [3, 4, 5, 6, 7], // 5 → Bajo (5 ≤ C < 7)
  liderazgo_relaciones: [50, 55, 60, 58, 57], // 56 → Alto (42 ≤ C < 58)
  entorno_organizacional: [23, 23, 24, 25, 30], // 25 → Muy alto (C ≥ 23)
}
const DOM_VAL: Record<string, number[]> = {
  condiciones_ambiente: [4, 5, 9, 11, 14], // 8.6 → Bajo (5 ≤ C < 9)
  carga_trabajo: [26, 27, 28, 27, 27], // 27 → Alto (27 ≤ C < 37)
  falta_control: [10, 11, 12, 13, 14], // 12 → Bajo (11 ≤ C < 16)
  jornada_trabajo: [1, 2, 1, 2, 1], // 1.4 → Bajo (1 ≤ C < 2)
  interferencia_trabajo_familia: [5, 6, 7, 8, 9], // 7 → Medio (6 ≤ C < 8)
  liderazgo: [20, 20, 21, 22, 22], // 21 → Muy alto (C ≥ 20)
  relaciones_trabajo: [16, 17, 17, 16, 17], // 16.6 → Medio (13 ≤ C < 17)
  violencia: [12, 13, 13, 13, 13], // 12.8 → Medio (10 ≤ C < 13)
  reconocimiento_desempeno: [14, 13, 14, 14, 14], // 13.8 → Medio (10 ≤ C < 14)
  pertenencia_estabilidad: [9, 9, 10, 9, 9], // 9.2 → Alto (8 ≤ C < 10)
}

const nivel = (id: string) => ({ id, etiqueta: NOMBRE_NIVEL[id] })

function guardada(i: number) {
  return {
    tipo: 'suma',
    cfinal: { valor: FINAL[i], nivel: nivel(NIVEL_FINAL[i]) },
    ccat: CATS.map((id) => ({ id, nombre: id, valor: CAT_VAL[id][i], nivel: nivel('nulo') })),
    cdom: DOMS.map(([id, categoria]) => ({ id, nombre: id, categoria, valor: DOM_VAL[id][i], nivel: nivel('nulo') })),
    accion: 'x',
  }
}

const fila = (i: number, grupo = 'litigio', tipo_puesto = 'profesional', antiguedad = '1_a_3'): FilaGr3 =>
  ({ datos_generales: { grupo, tipo_puesto, antiguedad }, calificacion: guardada(i % 5) })

const CINCO: FilaGr3[] = [0, 1, 2, 3, 4].map((i) => fila(i))

/* ─── Mínimo de 5 ─────────────────────────────────────────────────────── */

test('el mínimo es 5: 4 no alcanza, 5 sí', () => {
  assert.equal(MINIMO_RESPUESTAS, 5)
  assert.equal(alcanzaMinimo(4), false)
  assert.equal(alcanzaMinimo(5), true)
  assert.equal(alcanzaMinimo(0), false)
})

test('partes: 4 → oculto, 5 → visible; total < 5 → nada', () => {
  const p = (n: number, id: string) => ({ id, respuestas: n })
  assert.deepEqual(partesPublicables(9, [p(5, 'a'), p(4, 'b')]).map((x) => x.id), [])
  assert.deepEqual(partesPublicables(10, [p(5, 'a'), p(5, 'b')]).map((x) => x.id), ['a', 'b'])
  assert.deepEqual(partesPublicables(4, [p(4, 'a')]), [])
  assert.deepEqual(partesPublicables(5, [p(5, 'a')]).map((x) => x.id), ['a'])
})

test('supresión complementaria: lo oculto nunca suma entre 1 y 4', () => {
  const p = (n: number, id: string) => ({ id, respuestas: n })
  // 8 + 3: con el total y el 8 se deduce el 3 → se oculta también el 8.
  assert.deepEqual(partesPublicables(11, [p(8, 'a'), p(3, 'b')]), [])
  // 5 + 5 + 3: se oculta el 5 más chico (el último en empate) → oculto 8.
  assert.deepEqual(partesPublicables(13, [p(5, 'a'), p(5, 'b'), p(3, 'c')]).map((x) => x.id), ['a'])
  // 6 + 6 + 6 + 2 → se oculta un 6 → oculto 8.
  assert.deepEqual(partesPublicables(20, [p(6, 'a'), p(6, 'b'), p(6, 'c'), p(2, 'd')]).map((x) => x.id), ['a', 'b'])
  // 7 + 2 + 3: oculto 5 → el 7 queda.
  assert.deepEqual(partesPublicables(12, [p(7, 'a'), p(2, 'b'), p(3, 'c')]).map((x) => x.id), ['a'])
})

test('Guía III con 4 respuestas: no hay informe y no dice cuántas', () => {
  const r = informeGr3(GR3, CINCO.slice(0, 4), catalogosCesarRoel)
  assert.deepEqual(r, { publicable: false })
  const d = datosInformeCentro({ definicion: GR3, organizacion: 'X', estado: 'cerrada', totalConvocado: 10, periodoInicio: null, periodoFin: null, informe: r })
  assert.deepEqual(d, { ok: false, motivo: 'menos_de_5' })
})

/* ─── Promedios, niveles, distribución y acciones ─────────────────────── */

test('5 respuestas: promedios y niveles calculados a mano (3.3)', () => {
  const r = informeGr3(GR3, CINCO, catalogosCesarRoel)
  assert.ok(r.publicable)
  assert.equal(r.total, 5)
  const c = r.centro
  assert.equal(c.final.promedio, 86)
  assert.equal(c.final.nivel.id, 'medio') // 75 ≤ 86 < 99
  const cat = Object.fromEntries(c.categorias.map((x) => [x.id, [x.promedio, x.nivel.id]]))
  assert.deepEqual(cat, {
    ambiente_trabajo: [8.6, 'bajo'],
    factores_actividad: [30, 'medio'],
    organizacion_tiempo: [5, 'bajo'],
    liderazgo_relaciones: [56, 'alto'],
    entorno_organizacional: [25, 'muy_alto'],
  })
  const dom = Object.fromEntries(c.dominios.map((x) => [x.id, [Math.round(x.promedio * 100) / 100, x.nivel.id]]))
  assert.deepEqual(dom, {
    condiciones_ambiente: [8.6, 'bajo'],
    carga_trabajo: [27, 'alto'],
    falta_control: [12, 'bajo'],
    jornada_trabajo: [1.4, 'bajo'],
    interferencia_trabajo_familia: [7, 'medio'],
    liderazgo: [21, 'muy_alto'],
    relaciones_trabajo: [16.6, 'medio'],
    violencia: [12.8, 'medio'],
    reconocimiento_desempeno: [13.8, 'medio'],
    pertenencia_estabilidad: [9.2, 'alto'],
  })
  // Etiquetas de nivel tal cual 3.3.
  assert.equal(c.categorias.find((x) => x.id === 'entorno_organizacional')!.nivel.etiqueta, 'Muy alto')
})

test('acción de 3.4 por nivel, idéntica a la fuente', () => {
  const r = informeGr3(GR3, CINCO, catalogosCesarRoel)
  assert.ok(r.publicable)
  for (const x of [...r.centro.categorias, ...r.centro.dominios, r.centro.final]) {
    assert.equal(x.accion, ACCION[x.nivel.id as keyof typeof ACCION])
  }
})

test('distribución por nivel de la calificación final (número y %), con el nivel guardado', () => {
  const diez = [...CINCO, ...CINCO.slice(0, 2), ...CINCO.slice(4), fila(4), fila(4)] // nulo×2, bajo×2, medio, alto, muy alto×4
  const r = informeGr3(GR3, diez, catalogosCesarRoel)
  assert.ok(r.publicable)
  assert.deepEqual(r.distribucion.map((d) => [d.nivel.id, d.numero, d.porcentaje]), [
    ['nulo', 2, 20], ['bajo', 2, 20], ['medio', 1, 10], ['alto', 1, 10], ['muy_alto', 4, 40],
  ])
})

test('umbral exacto: un promedio igual al corte cae en el nivel de arriba (límite inferior incluido)', () => {
  // Final [74, 76, 75, 75, 75] → 75 → Medio (75 ≤ C).
  const filas = [74, 76, 75, 75, 75].map((v) => ({ datos_generales: { grupo: 'litigio', tipo_puesto: 'profesional', antiguedad: '1_a_3' }, calificacion: { ...guardada(0), cfinal: { valor: v, nivel: nivel('bajo') } } }))
  const r = informeGr3(GR3, filas, catalogosCesarRoel)
  assert.ok(r.publicable)
  assert.equal(r.centro.final.promedio, 75)
  assert.equal(r.centro.final.nivel.id, 'medio')
})

/**
 * Cortes de 3.3 copiados a mano de guia-III-texto.md (límite inferior de Bajo,
 * Medio, Alto y Muy alto). Para cada uno: un promedio igual al corte cae en el
 * nivel de arriba; uno 0.2 por debajo (cinco personas, una con 1 menos), en el de abajo.
 */
const BORDES_CAT: Record<string, number[]> = {
  ambiente_trabajo: [5, 9, 11, 14],
  factores_actividad: [15, 30, 45, 60],
  organizacion_tiempo: [5, 7, 10, 13],
  liderazgo_relaciones: [14, 29, 42, 58],
  entorno_organizacional: [10, 14, 18, 23],
}
const BORDES_DOM: Record<string, number[]> = {
  condiciones_ambiente: [5, 9, 11, 14],
  carga_trabajo: [15, 21, 27, 37],
  falta_control: [11, 16, 21, 25],
  jornada_trabajo: [1, 2, 4, 6],
  interferencia_trabajo_familia: [4, 6, 8, 10],
  liderazgo: [9, 12, 16, 20],
  relaciones_trabajo: [10, 13, 17, 21],
  violencia: [7, 10, 13, 16],
  reconocimiento_desempeno: [6, 10, 14, 18],
  pertenencia_estabilidad: [4, 6, 8, 10],
}

/** Cinco personas con el valor de un área fijado: `valores[i]` para la persona i. */
function cincoCon(tipo: 'cat' | 'dom', id: string, valores: number[]): FilaGr3[] {
  return valores.map((v, i) => {
    const g = guardada(i)
    if (tipo === 'cat') g.ccat = g.ccat.map((c) => (c.id === id ? { ...c, valor: v } : c))
    else g.cdom = g.cdom.map((d) => (d.id === id ? { ...d, valor: v } : d))
    return { datos_generales: { grupo: 'litigio' }, calificacion: g }
  })
}

test('bordes de 3.3 en cada categoría y dominio: n en el nivel de arriba, n − 0.2 en el de abajo', () => {
  const NIVELES = ['nulo', 'bajo', 'medio', 'alto', 'muy_alto']
  for (const [tipo, tabla] of [['cat', BORDES_CAT], ['dom', BORDES_DOM]] as const) {
    for (const [id, cortes] of Object.entries(tabla)) {
      cortes.forEach((n, k) => {
        for (const [valores, esperado] of [[[n, n, n, n, n], NIVELES[k + 1]], [[n - 1, n, n, n, n], NIVELES[k]]] as const) {
          const r = informeGr3(GR3, cincoCon(tipo, id, [...valores]), catalogosCesarRoel)
          assert.ok(r.publicable)
          const area = (tipo === 'cat' ? r.centro.categorias : r.centro.dominios).find((x) => x.id === id)!
          assert.equal(area.nivel.id, esperado, `${id}: promedio ${area.promedio} debía ser ${esperado}`)
        }
      })
    }
  }
})

test('tabla «Medio o superior»: categorías y sus dominios en el orden de 3.2', () => {
  const r = informeGr3(GR3, CINCO, catalogosCesarRoel)
  assert.ok(r.publicable)
  assert.deepEqual(renglonesMedioOMas(GR3, r.centro).map((x) => [x.tipo, x.nombre, x.nivel.etiqueta]), [
    ['categoria', 'Factores propios de la actividad', 'Medio'],
    ['dominio', 'Carga de trabajo', 'Alto'],
    ['dominio', 'Interferencia en la relación trabajo-familia', 'Medio'],
    ['categoria', 'Liderazgo y relaciones en el trabajo', 'Alto'],
    ['dominio', 'Liderazgo', 'Muy alto'],
    ['dominio', 'Relaciones en el trabajo', 'Medio'],
    ['dominio', 'Violencia', 'Medio'],
    ['categoria', 'Entorno organizacional', 'Muy alto'],
    ['dominio', 'Reconocimiento del desempeño', 'Medio'],
    ['dominio', 'Insuficiente sentido de pertenencia e inestabilidad', 'Alto'],
  ])
})

test('con calificaciones reales de calificar(): todo «Nunca» en directos / «Siempre» en inversos → todo Nulo', () => {
  const def = GR3
  const cal = nom035Gr3.calificacion
  const respuestas: Record<string, string> = {}
  for (const s of nom035Gr3.secciones) {
    if ('filtro' in s && s.filtro) respuestas[s.filtro.id] = 'si'
    for (const p of s.preguntas) {
      const directo = cal.valores[0].items.includes(p.id)
      respuestas[p.id] = directo ? 'siempre' : 'nunca' // puntaje 0 en ambos
    }
  }
  const resp: Respuestas = { datosGenerales: { grupo: 'litigio', tipo_puesto: 'profesional', antiguedad: '1_a_3' }, respuestas }
  const c = calificar(def, resp, catalogosCesarRoel)
  assert.ok(c.ok)
  const filas = Array.from({ length: 5 }, () => ({ datos_generales: resp.datosGenerales, calificacion: JSON.parse(JSON.stringify(c.resultado)) as unknown }))
  const r = informeGr3(def, filas, catalogosCesarRoel)
  assert.ok(r.publicable)
  assert.equal(r.centro.final.promedio, 0)
  assert.equal(r.centro.final.nivel.id, 'nulo')
  assert.ok(r.centro.categorias.every((x) => x.nivel.id === 'nulo' && x.accion === ACCION.nulo))
  assert.deepEqual(renglonesMedioOMas(def, r.centro), [])
})

/* ─── Cortes ─────────────────────────────────────────────────────────── */

test('cortes: 8 en un grupo y 3 en otro → el de 3 no aparece en ningún lado', () => {
  const filas = [
    ...Array.from({ length: 8 }, (_, i) => fila(i, 'litigio', i < 4 ? 'profesional' : 'operativo', 'mas_3')),
    ...Array.from({ length: 3 }, (_, i) => fila(i, 'corresponsalia', 'supervisor', 'mas_3')),
  ]
  const r = informeGr3(GR3, filas, catalogosCesarRoel)
  assert.ok(r.publicable)
  assert.equal(r.total, 11)
  const grupo = r.cortes.find((c) => c.campo === 'grupo')!
  // Con el total (11) y el grupo de 8 se deduciría el de 3: no se muestra ninguno.
  assert.deepEqual(grupo.grupos, [])
  assert.equal(grupo.hayOcultos, true)
  const texto = JSON.stringify(r)
  assert.ok(!texto.includes('corresponsalia') && !texto.includes('Corresponsalía'), 'el grupo de 3 aparece en el informe')
  // Tipo de puesto y antigüedad ya no se publican (B4 it. 2): sólo el corte por grupo.
  assert.deepEqual(r.cortes.map((c) => c.campo), ['grupo'])
})

test('caso del revisor (grupo A=5, B=6 cruzado con antigüedad 6/5): sólo hay corte por grupo, no hay qué restar', () => {
  // A = litigio (5): 4 con «más de 3 años» y 1 con «1 a 3». B = finanzas (6): 2 y 4.
  // Antigüedad: más de 3 = 6, 1 a 3 = 5. Con los dos cortes publicados, A (5) − «más de 3» dentro de A
  // se podía deducir por resta. Ahora la antigüedad no se publica.
  const filas = [
    ...Array.from({ length: 5 }, (_, i) => fila(i, 'litigio', 'profesional', i < 4 ? 'mas_3' : '1_a_3')),
    ...Array.from({ length: 6 }, (_, i) => fila(i, 'finanzas', 'operativo', i < 2 ? 'mas_3' : '1_a_3')),
  ]
  const r = informeGr3(GR3, filas, catalogosCesarRoel)
  assert.ok(r.publicable)
  assert.equal(r.total, 11)
  assert.deepEqual(CORTES_PUBLICADOS, ['grupo'])
  assert.deepEqual(r.cortes.map((c) => c.campo), ['grupo'])
  const g = r.cortes[0]
  assert.deepEqual(g.grupos.map((x) => [x.valor, x.agregado.respuestas]), [['litigio', 5], ['finanzas', 6]])
  assert.equal(g.hayOcultos, false)
  // Nada del informe menciona antigüedad ni tipo de puesto (ni ids ni etiquetas).
  const texto = JSON.stringify(r)
  for (const x of ['antiguedad', 'mas_3', '1_a_3', 'tipo_puesto', 'profesional', 'operativo', 'Más de 3 años', 'Antigüedad']) {
    assert.ok(!texto.includes(x), `el informe menciona «${x}»`)
  }
})

test('cortes: 8 y 5 → los dos grupos, con su promedio', () => {
  const filas = [...Array.from({ length: 8 }, (_, i) => fila(i, 'litigio')), ...CINCO.map((_, i) => fila(i, 'finanzas'))]
  const r = informeGr3(GR3, filas, catalogosCesarRoel)
  assert.ok(r.publicable)
  const g = r.cortes.find((c) => c.campo === 'grupo')!
  assert.deepEqual(g.grupos.map((x) => [x.etiqueta, x.agregado.respuestas]), [['Litigio, Amparos y Asistentes', 8], ['Finanzas, Recursos Humanos y TI', 5]])
  assert.equal(g.grupos[1].agregado.final.promedio, 86)
  assert.equal(g.hayOcultos, false)
})

test('una calificación guardada con forma rara hace fallar el informe (no se salta)', () => {
  assert.throws(() => informeGr3(GR3, [...CINCO, { datos_generales: {}, calificacion: { tipo: 'suma' } }], catalogosCesarRoel), ErrorInforme)
  const sinDominio = { ...guardada(0), cdom: guardada(0).cdom.slice(1) }
  assert.throws(() => informeGr3(GR3, [...CINCO, { datos_generales: {}, calificacion: sinDominio }], catalogosCesarRoel), ErrorInforme)
})

/* ─── Documento del centro de trabajo ───────────────────────────────── */

test('informe del centro: sólo cerrada; datos del formato §4 y nada individual', () => {
  const r = informeGr3(GR3, CINCO, catalogosCesarRoel)
  const base = { definicion: GR3, organizacion: 'César Roel', totalConvocado: 8, periodoInicio: '2026-12-01', periodoFin: '2026-12-12', informe: r }
  assert.deepEqual(datosInformeCentro({ ...base, estado: 'abierta' }), { ok: false, motivo: 'no_cerrada' })
  const d = datosInformeCentro({ ...base, estado: 'cerrada' })
  assert.ok(d.ok)
  assert.equal(d.datos.recibidos, 5)
  assert.equal(d.datos.participacion, 62.5)
  assert.deepEqual(d.datos.distribucion.map((x) => x.encabezado), ['Nulo', 'Bajo', 'Medio', 'Alto', 'Muy alto'])
  const texto = JSON.stringify(d)
  assert.ok(!/folio"|"fecha"|datos_generales/.test(texto), 'el informe lleva un dato individual')
})

/* ─── Guía I ────────────────────────────────────────────────────────── */

function conteo(si: Record<string, number>): unknown {
  const respuestas: Record<string, string> = {}
  for (const [seccion, n] of Object.entries(si)) {
    const s = nom035Gr1.secciones.find((x) => x.id === seccion)!
    s.preguntas.forEach((p, i) => { respuestas[p.id] = i < n ? 'si' : 'no' })
  }
  const c = calificar(GR1, { datosGenerales: { nombre: 'x', puesto: 'y', grupo: 'litigio' }, consentimiento: true, respuestas }, catalogosCesarRoel)
  assert.ok(c.ok)
  return JSON.parse(JSON.stringify(c.resultado))
}

const filaGr1 = (id: string, nombre: string, calificacion: unknown): FilaGr1 => ({
  id, folio: 'ABCDEF012345', fecha: '2026-12-05', nombreParticipante: nombre,
  datos_generales: { nombre, puesto: 'Abogado', grupo: 'litigio' }, respuestas: {}, calificacion,
  consentimiento_texto: 'texto', consentimiento_version: 'nom035-gr1@1/1', consentimiento_fecha: '2026-12-05',
})

test('Guía I: requiere / no requiere, y constancias sólo de quien requiere (nombre y resultado)', () => {
  const personas = personasGr1(GR1, [
    filaGr1('1', 'Zoe Pruebas', conteo({ I: 0 })), // a) no requiere
    filaGr1('2', 'Ana Pruebas', conteo({ I: 1, II: 1, III: 0, IV: 0 })), // b.1) requiere
    filaGr1('3', 'Beto Pruebas', conteo({ I: 2, II: 0, III: 2, IV: 1 })), // no alcanza ningún supuesto
    filaGr1('4', 'Ciro Pruebas', conteo({ I: 1, II: 0, III: 0, IV: 2 })), // b.3) requiere
  ])
  assert.deepEqual(personas.map((p) => [p.nombre, p.resultado.requiereValoracion]), [
    ['Ana Pruebas', true], ['Beto Pruebas', false], ['Ciro Pruebas', true], ['Zoe Pruebas', false],
  ])
  assert.deepEqual(requierenValoracion(personas).map((p) => p.nombre), ['Ana Pruebas', 'Ciro Pruebas'])
  const constancias = datosConstancias(GR1, personas)
  assert.deepEqual(constancias, [
    { id: '2', nombre: 'Ana Pruebas', resultado: 'REQUIERE valoración clínica' },
    { id: '4', nombre: 'Ciro Pruebas', resultado: 'REQUIERE valoración clínica' },
  ])
})

test('Guía I, supuesto b.2: con la Sección I, 2 «Sí» en la III no alcanza y 3 sí', () => {
  const personas = personasGr1(GR1, [
    filaGr1('1', 'Dos Pruebas', conteo({ I: 1, II: 0, III: 2, IV: 0 })),
    filaGr1('2', 'Tres Pruebas', conteo({ I: 1, II: 0, III: 3, IV: 0 })),
  ])
  assert.deepEqual(personas.map((p) => [p.nombre, p.resultado.requiereValoracion]), [
    ['Dos Pruebas', false], ['Tres Pruebas', true],
  ])
})

/* ─── Formato ──────────────────────────────────────────────────────── */

test('promedio truncado a un decimal: nunca contradice al nivel', () => {
  assert.equal(promedioTexto(49.96), '49.9')
  assert.equal(promedioTexto(50), '50.0')
  assert.equal(promedioTexto(8.6), '8.6')
  assert.equal(promedioTexto(16.6), '16.6')
  assert.equal(promedioTexto(0), '0.0')
  // En el borde de un nivel: redondeado diría «75.0» / «9.0» con nivel Bajo; truncado no.
  assert.equal(promedioTexto(74.99), '74.9')
  assert.equal(promedioTexto(98.99), '98.9')
})

test('truncado en el borde de un nivel con un informe real: 8.99 en Ambiente de trabajo → «8.9», Bajo', () => {
  // 100 personas: 99 con 9 y una con 8 → 8.99 (< 9 → Bajo).
  const filas = Array.from({ length: 100 }, (_, i) => cincoCon('cat', 'ambiente_trabajo', [i === 0 ? 8 : 9])[0])
  const r = informeGr3(GR3, filas, catalogosCesarRoel)
  assert.ok(r.publicable)
  const a = r.centro.categorias.find((x) => x.id === 'ambiente_trabajo')!
  assert.equal(a.nivel.id, 'bajo')
  assert.equal(promedioTexto(a.promedio), '8.9')
})

test('el informe dice que el nivel es de un promedio (nota de método, decisión de Charles)', () => {
  assert.equal(TEXTOS_INFORMES.notaMetodo, 'Nivel del centro de trabajo: promedio de las calificaciones individuales de la categoría o dominio, clasificado con los rangos de la Guía de Referencia III')
})

test('fechas DD/MM/AAAA sin Date y cadenas CSS escapadas', () => {
  assert.equal(fechaDocumento('2026-12-05'), '05/12/2026')
  assert.equal(fechaDocumento(null), '__/__/____')
  assert.equal(cadenaCss('SGI-INF-2026-01'), '"SGI-INF-2026-01"')
  assert.equal(cadenaCss('a"b\\c</style>'), '"a\\"b\\\\c\\3c /style>"')
  assert.equal(cadenaCss('a\nb'), '"a b"')
})

/* ─── Textos del formato contra la fuente ─────────────────────────────── */

const DIR = (process.env.CUEST_FUENTES ?? '/srv/romero-corp/tech_works/cesarRoel/docs/fuentes/').replace(/\/?$/, '/')
const HAY = existsSync(`${DIR}guia-I-texto.md`) && existsSync(`${DIR}guia-III-texto.md`)

test('los textos del formato en los documentos están tal cual en docs/fuentes', () => {
  assert.ok(HAY, `No están las fuentes en ${DIR} (define CUEST_FUENTES).`)
  const I = readFileSync(`${DIR}guia-I-texto.md`, 'utf8')
  const III = readFileSync(`${DIR}guia-III-texto.md`, 'utf8')
  const en = (fuente: string, t: string) => assert.ok(fuente.includes(t), `no está en la fuente: «${t}»`)
  en(III, FORMATO_GR3.seccion)
  en(III, `| ${FORMATO_GR3.participacion.join(' | ')} |`)
  en(III, `| ${FORMATO_GR3.distribucion} | ${Object.values(FORMATO_GR3.nivelesCortos).join(' | ')} |`)
  en(III, `| ${FORMATO_GR3.numero} |`)
  en(III, `| ${FORMATO_GR3.porcentaje} |`)
  en(III, `| ${FORMATO_GR3.tablaAcciones.join(' | ')} |`)
  en(III, `| ${FORMATO_GR3.firmas.map((f) => f.titulo).join(' | ')} |`)
  en(III, `| ${FORMATO_GR3.firmas.map((f) => f.area).join(' | ')} |`)
  for (const t of [FORMATO_GR1.seccionDatos, FORMATO_GR1.seccionInstrucciones, FORMATO_GR1.seccionEvaluacion, FORMATO_GR1.criteriosTitulo]) en(I, `\n${t}\n`)
  en(I, `| ${FORMATO_GR1.folio} |`)
  en(I, `| ${FORMATO_GR1.fechaAplicacion} |`)
  en(I, `| ${FORMATO_GR1.consentimiento} |`)
  en(I, `| ${FORMATO_GR1.numeroColumna} | ${FORMATO_GR1.preguntaColumna} | Sí | No |`)
  en(I, `|  | ${FORMATO_GR1.criterioColumna} |`)
  en(I, `| ${FORMATO_GR1.resultado} |`)
  en(I, `| ${FORMATO_GR1.canalizacion} | ${FORMATO_GR1.canalizacionTexto} |`)
  en(I, `| ${FORMATO_GR1.firmas.map((f) => f.titulo).join(' | ')} |`)
  en(I, `| ${FORMATO_GR1.firmas.map((f) => f.area).join(' | ')} |`)
  en(I, '| Respuestas «Sí» Sección I | Sección II | Sección III | Sección IV |')
  for (const a of Object.values(ACCION)) en(III, a)
})

test('el pie de @page lleva la leyenda completa, «Página N de M», lo tecleado y «Confidencial»', async () => {
  const { cssPagina } = await import('../../../components/cuestionarios/informes/estiloRoel.ts')
  const css = cssPagina({ codigo: 'SGI-INF-2026-01', emision: '17-Dic-2026', version: '0' })
  assert.ok(css.includes('Reglamento Interior de Trabajo.'), 'la leyenda se recortó')
  assert.ok(css.includes('"Página " counter(page) " de " counter(pages)'))
  assert.ok(css.includes('"SGI-INF-2026-01"') && css.includes('"Emisión: " "17-Dic-2026"') && css.includes('"Vers: " "0"'))
  assert.ok(css.includes('"Confidencial"'))
  assert.ok(css.includes('size:letter'))
})
