/**
 * Las definiciones contra el texto de la norma [TW-CESARROEL · B1].
 *
 * Lee `docs/fuentes/guia-I-texto.md` y `guia-III-texto.md` de TW-CESARROEL (el
 * texto extraído tal cual de los .docx) y comprueba, carácter por carácter, que
 * cada texto de la definición esté en la fuente en su lugar (renglón de tabla o
 * línea propia), que no falte ninguna pregunta y que las tablas 3.1, 3.2, 3.3 y
 * 3.4 de la GR-III salgan iguales leídas de la fuente.
 *
 * ⚠️ **Sin la carpeta, FALLA (no se salta en silencio)** [B1 it. 2]: el CI
 * (`.github/workflows/ci.yml`) no corre `node --test`, así que estas pruebas sólo
 * corren a mano, en una máquina que debe tener las fuentes. En otra ruta:
 * `CUEST_FUENTES=/ruta/a/docs/fuentes/ node --test …`.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { nom035Gr1 } from '../definiciones/nom035-gr1.ts'
import { nom035Gr3 } from '../definiciones/nom035-gr3.ts'
import { catalogosCesarRoel } from './catalogos-cesar-roel.ts'

const DIR = (process.env.CUEST_FUENTES ?? '/srv/romero-corp/tech_works/cesarRoel/docs/fuentes/').replace(/\/?$/, '/')
const HAY = existsSync(`${DIR}guia-I-texto.md`) && existsSync(`${DIR}guia-III-texto.md`)
// Sin fuentes, la primera prueba falla con el motivo y las demás no se intentan.
const opciones = { skip: HAY ? false : 'sin docs/fuentes: ver la prueba que falla arriba' }

test('docs/fuentes está disponible (si no, estas pruebas no comprueban nada)', () => {
  assert.ok(
    HAY,
    `No están guia-I-texto.md y guia-III-texto.md en ${DIR}. ` +
      'Sin ellas no se comparan los textos con la norma. Define CUEST_FUENTES con la ruta correcta.',
  )
})

const leer = (archivo: string) => (HAY ? readFileSync(`${DIR}${archivo}`, 'utf8').split('\n') : [])
const FUENTE_I = leer('guia-I-texto.md')
const FUENTE_III = leer('guia-III-texto.md')

/** Hay una línea idéntica a `texto`. */
function linea(fuente: string[], texto: string, que: string) {
  assert.ok(fuente.includes(texto), `${que}: no está como línea en la fuente\n  «${texto}»`)
}

/** Hay un renglón de tabla que empieza con estas celdas, completas. */
function renglon(fuente: string[], celdas: string[], que: string) {
  const prefijo = `| ${celdas.join(' | ')} |`
  assert.ok(fuente.some((l) => l.startsWith(prefijo)), `${que}: no hay renglón «${prefijo}…» en la fuente`)
}

/** Celdas de un renglón de tabla `| a | b |`. */
const celdas = (l: string) => l.slice(2, -2).split(' | ')

/** Renglones de pregunta de la fuente: `| <número> | <texto> | ☐ …`. */
const preguntasDe = (fuente: string[]) =>
  fuente.filter((l) => /^\| [IV]*\.?\d+ \| .+ \| ☐/.test(l)).map((l) => celdas(l).slice(0, 2))

/** Opciones `☐ A   ☐ B` de un renglón de datos generales. */
const casillas = (fuente: string[], etiqueta: string) => {
  const l = fuente.find((x) => x.startsWith(`| ${etiqueta} | ☐`))
  return l ? celdas(l)[1].split('☐').map((s) => s.trim()).filter(Boolean) : []
}

/* ─── Guía I ────────────────────────────────────────────────────────────── */

test('GR-I: avisos, instrucciones, consentimiento y pie, idénticos a la fuente', opciones, () => {
  const t = nom035Gr1.textos
  assert.ok(FUENTE_I[0].includes(nom035Gr1.codigoFormato))
  linea(FUENTE_I, `ℹ ${t.aviso}`, 'aviso')
  linea(FUENTE_I, t.instrucciones, 'instrucciones')
  linea(FUENTE_I, t.consentimiento.texto, 'consentimiento')
  renglon(FUENTE_I, ['Consentimiento'], 'renglón de consentimiento')
  assert.ok(FUENTE_I.some((l) => l.startsWith(`| Consentimiento | ☐ ${t.consentimiento.aceptacion} `)), 'aceptación')
  linea(FUENTE_I, `⚠ ${t.pieConfidencialidad}`, 'pie')
})

test('GR-I: datos generales, secciones, escala y preguntas, idénticos y completos', opciones, () => {
  for (const c of nom035Gr1.datosGenerales) renglon(FUENTE_I, [c.etiqueta], `dato general ${c.id}`)
  const escala = nom035Gr1.escalas.si_no.opciones.map((o) => o.etiqueta)
  linea(FUENTE_I, `| No. | Pregunta | ${escala.join(' | ')} |`, 'encabezado de la escala')
  for (const s of nom035Gr1.secciones) {
    if (s.titulo) linea(FUENTE_I, s.titulo, `título ${s.id}`)
    if (s.introduccion) linea(FUENTE_I, `| ${s.introduccion} |`, `introducción ${s.id}`)
  }
  const definidas = nom035Gr1.secciones.flatMap((s) => s.preguntas.map((p) => [p.numero, p.texto]))
  assert.deepEqual(definidas, preguntasDe(FUENTE_I))
})

test('GR-I: criterios y etiquetas del resultado, idénticos a la fuente', opciones, () => {
  const r = nom035Gr1.calificacion.reglasResultado
  for (const c of r.criterios) linea(FUENTE_I, `| ${c.clave} | ${c.texto} |`, `criterio ${c.clave}`)
  const resultado = FUENTE_I.find((l) => l.startsWith('| Resultado |')) ?? ''
  assert.deepEqual(celdas(resultado)[1].split('☐').map((s) => s.trim()).filter(Boolean), [r.etiquetas.negativo, r.etiquetas.positivo])
})

test('GR-I: el catálogo de grupos de las pruebas es el del formato', opciones, () => {
  assert.deepEqual(catalogosCesarRoel.grupos.map((o) => o.etiqueta), casillas(FUENTE_I, 'Grupo de trabajo'))
})

/* ─── Guía III ──────────────────────────────────────────────────────────── */

test('GR-III: avisos, notas, instrucciones, cierre y pie, idénticos a la fuente', opciones, () => {
  const t = nom035Gr3.textos
  assert.ok(FUENTE_III[0].includes(nom035Gr3.codigoFormato))
  linea(FUENTE_III, `ℹ ${t.aviso}`, 'aviso')
  linea(FUENTE_III, t.notaDatosGenerales, 'nota de datos generales')
  linea(FUENTE_III, t.instrucciones, 'instrucciones')
  linea(FUENTE_III, t.cierre, 'cierre')
  linea(FUENTE_III, t.notaAcciones, 'nota de acciones')
  linea(FUENTE_III, `⚠ ${t.pieConfidencialidad}`, 'pie')
})

test('GR-III: datos generales, secciones, filtros, escala y preguntas, idénticos y completos', opciones, () => {
  for (const c of nom035Gr3.datosGenerales) renglon(FUENTE_III, [c.etiqueta], `dato general ${c.id}`)
  const escala = nom035Gr3.escalas.escala5.opciones.map((o) => o.etiqueta)
  linea(FUENTE_III, `| No. | Pregunta | ${escala.join(' | ')} |`, 'encabezado de la escala')
  const siNo = nom035Gr3.escalas.si_no.opciones.map((o) => `☐ ${o.etiqueta}`)
  for (const s of nom035Gr3.secciones) {
    if (s.titulo) linea(FUENTE_III, s.titulo, `título ${s.id}`)
    if (s.introduccion) linea(FUENTE_III, s.introduccion, `introducción ${s.id}`)
    if (s.filtro) {
      linea(FUENTE_III, `| ${s.filtro.texto} | ${siNo.join(' | ')} |`, `filtro ${s.filtro.id}`)
      linea(FUENTE_III, s.filtro.indicacion, `indicación ${s.filtro.id}`)
    }
  }
  const definidas = nom035Gr3.secciones.flatMap((s) => s.preguntas.map((p) => [p.numero, p.texto]))
  assert.deepEqual(definidas, preguntasDe(FUENTE_III))
})

test('GR-III: los catálogos de las pruebas son los del formato', opciones, () => {
  assert.deepEqual(catalogosCesarRoel.grupos.map((o) => o.etiqueta), casillas(FUENTE_III, 'Grupo de trabajo'))
  assert.deepEqual(catalogosCesarRoel.tipos_puesto.map((o) => o.etiqueta), casillas(FUENTE_III, 'Tipo de puesto'))
  assert.deepEqual(catalogosCesarRoel.antiguedad.map((o) => o.etiqueta), casillas(FUENTE_III, 'Antigüedad en el despacho'))
})

/** Renglones de la tabla que sigue al título `titulo`, sin el encabezado. */
function tabla(titulo: string): string[][] {
  const i = FUENTE_III.indexOf(titulo)
  assert.ok(i >= 0, `no está la sección «${titulo}»`)
  let j = i + 1
  while (!FUENTE_III[j].startsWith('|')) j++
  const filas: string[][] = []
  for (j = j + 1; FUENTE_III[j]?.startsWith('|'); j++) filas.push(celdas(FUENTE_III[j]))
  return filas
}

const cal = nom035Gr3.calificacion

test('GR-III 3.1 leída de la fuente: valores por ítem', opciones, () => {
  const filas = tabla('3.1 Valor de las opciones de respuesta')
  assert.deepEqual(
    filas.map((f) => [f[0].split(', '), f.slice(1).map(Number)]),
    cal.valores.map((v) => [v.items, v.puntajes]),
  )
})

test('GR-III 3.2 leída de la fuente: agrupación (celdas combinadas rellenas)', opciones, () => {
  let categoria = ''
  let dominio = ''
  const fuente = tabla('3.2 Agrupación de ítems').map(([c, d, dim, items]) => {
    categoria = c || categoria
    dominio = d || dominio
    return [categoria, dominio, dim, items.split(', ')]
  })
  const definida = cal.agrupacion.flatMap((c) =>
    c.dominios.flatMap((d) => d.dimensiones.map((x) => [c.nombre, d.nombre, x.nombre, x.items])),
  )
  assert.deepEqual(definida, fuente)
})

test('GR-III 3.3 leída de la fuente: niveles y cortes', opciones, () => {
  // Límite inferior de cada nivel: «50 ≤ C < 75» → 50; «C ≥ 140» → 140.
  const corte = (celda: string) => Number(/^(\d+) ≤ C/.exec(celda)?.[1] ?? /^C ≥ (\d+)$/.exec(celda)?.[1])
  const leerCortes = (fila: string[]) => fila.slice(2).map(corte)
  const final = tabla('3.3 Niveles de riesgo')
  assert.deepEqual(final.map((f) => f[0]), ['Calificación final'])
  assert.deepEqual(cal.niveles.final, leerCortes(final[0]))
  linea(FUENTE_III, `| Rango | ${cal.niveles.escala.map((n) => n.etiqueta).join(' | ')} |`, 'escala de niveles')

  const porNombre = (encabezado: string) => {
    // El de 3.3, no el de 3.2: el encabezado sigue con los niveles.
    const i = FUENTE_III.findIndex((l) => l.startsWith(`| ${encabezado} | ${cal.niveles.escala[0].etiqueta} |`))
    assert.ok(i >= 0, `no está la tabla de ${encabezado} de 3.3`)
    const filas: string[][] = []
    for (let j = i + 1; FUENTE_III[j]?.startsWith('|'); j++) filas.push(celdas(FUENTE_III[j]))
    return new Map(filas.map((f) => [f[0], leerCortes(f)]))
  }
  const categorias = porNombre('Categoría')
  const dominios = porNombre('Dominio')
  for (const c of cal.agrupacion) {
    assert.deepEqual(cal.niveles.categorias[c.id as keyof typeof cal.niveles.categorias], categorias.get(c.nombre), c.nombre)
    for (const d of c.dominios) {
      assert.deepEqual(cal.niveles.dominios[d.id as keyof typeof cal.niveles.dominios], dominios.get(d.nombre), d.nombre)
    }
  }
  assert.equal(categorias.size, cal.agrupacion.length)
  assert.equal(dominios.size, cal.agrupacion.flatMap((c) => c.dominios).length)
})

test('GR-III 3.4 leída de la fuente: acción de cada nivel', opciones, () => {
  const fuente = new Map(tabla('3.4 Criterios para la toma de acciones').map(([nivel, accion]) => [nivel, accion]))
  assert.equal(fuente.size, cal.niveles.escala.length)
  for (const n of cal.niveles.escala) {
    assert.equal(cal.acciones[n.id as keyof typeof cal.acciones], fuente.get(n.etiqueta), n.etiqueta)
  }
})
