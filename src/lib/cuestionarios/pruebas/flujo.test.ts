/**
 * La lógica de la pantalla [B2]: saltos de los filtros, avance y cuándo se
 * activa «enviar». Lo que el botón deja enviar es lo que el servidor acepta.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { avance, limpiarBorrador, puedeEnviar, seccionesEnPantalla } from '../flujo.ts'
import type { Borrador } from '../flujo.ts'
import { validarRespuestas } from '../calificador.ts'
import { definiciones } from '../definiciones/index.ts'
import { catalogosCesarRoel } from './catalogos-cesar-roel.ts'

const gr1 = definiciones['nom035-gr1@1']
const gr3 = definiciones['nom035-gr3@1']

function todo(def: typeof gr1, seccion: string, valor: string): Record<string, string> {
  const s = def.secciones.find((x) => x.id === seccion)
  assert.ok(s)
  return Object.fromEntries(s.preguntas.map((p) => [p.id, valor]))
}

const datosGr1 = { nombre: 'Persona', puesto: 'Abogado', grupo: 'litigio' }
const datosGr3 = { grupo: 'litigio', tipo_puesto: 'operativo', antiguedad: '1_a_3' }

/* ─── Guía I ─────────────────────────────────────────────────────────────── */

test('GR1: con todo «No» en la Sección I sólo se pinta la Sección I y se puede enviar', () => {
  const b: Borrador = { datosGenerales: datosGr1, respuestas: todo(gr1, 'I', 'no') }
  assert.deepEqual(seccionesEnPantalla(gr1, b.respuestas).map((s) => s.seccion.id), ['I'])
  assert.equal(puedeEnviar(gr1, catalogosCesarRoel, b, true), true)
  assert.deepEqual(avance(gr1, b), { contestadas: 9, total: 9, porcentaje: 100 })
})

test('GR1: un «Sí» en la Sección I abre II, III y IV y el envío espera a contestarlas', () => {
  const b: Borrador = { datosGenerales: datosGr1, respuestas: { ...todo(gr1, 'I', 'no'), 'I.3': 'si' } }
  assert.deepEqual(seccionesEnPantalla(gr1, b.respuestas).map((s) => s.seccion.id), ['I', 'II', 'III', 'IV'])
  assert.equal(puedeEnviar(gr1, catalogosCesarRoel, b, true), false)
  assert.deepEqual(avance(gr1, b), { contestadas: 9, total: 23, porcentaje: 39 })

  const completo = { ...b, respuestas: { ...b.respuestas, ...todo(gr1, 'II', 'no'), ...todo(gr1, 'III', 'no'), ...todo(gr1, 'IV', 'si') } }
  assert.equal(puedeEnviar(gr1, catalogosCesarRoel, completo, true), true)
})

for (const unico of ['I.1', 'I.6']) {
  test(`GR1: el único «Sí» en ${unico} (primer y último ítem de la Sección I) también abre II, III y IV`, () => {
    const b: Borrador = { datosGenerales: datosGr1, respuestas: { ...todo(gr1, 'I', 'no'), [unico]: 'si' } }
    assert.deepEqual(seccionesEnPantalla(gr1, b.respuestas).map((s) => s.seccion.id), ['I', 'II', 'III', 'IV'])
    assert.equal(puedeEnviar(gr1, catalogosCesarRoel, b, true), false)
    const completo = { ...b, respuestas: { ...b.respuestas, ...todo(gr1, 'II', 'no'), ...todo(gr1, 'III', 'no'), ...todo(gr1, 'IV', 'no') } }
    assert.equal(puedeEnviar(gr1, catalogosCesarRoel, completo, true), true)
    // Y si ese único «Sí» vuelve a «No», la Guía I se acaba en la Sección I.
    const deVuelta = { ...completo, respuestas: { ...completo.respuestas, [unico]: 'no' } }
    assert.deepEqual(seccionesEnPantalla(gr1, deVuelta.respuestas).map((s) => s.seccion.id), ['I'])
  })
}

test('GR1: sin consentimiento no se activa «enviar»', () => {
  const b: Borrador = { datosGenerales: datosGr1, respuestas: todo(gr1, 'I', 'no') }
  assert.equal(puedeEnviar(gr1, catalogosCesarRoel, b, false), false)
})

test('GR1: si la Sección I vuelve a «No», lo de II-IV se conserva en pantalla pero no se envía', () => {
  const b: Borrador = {
    datosGenerales: datosGr1,
    respuestas: { ...todo(gr1, 'I', 'no'), ...todo(gr1, 'II', 'si'), ...todo(gr1, 'III', 'si'), ...todo(gr1, 'IV', 'si') },
  }
  const limpio = limpiarBorrador(gr1, b)
  assert.deepEqual(Object.keys(limpio.respuestas).sort(), Object.keys(todo(gr1, 'I', 'no')).sort())
  assert.equal(puedeEnviar(gr1, catalogosCesarRoel, b, true), true)
  assert.deepEqual(validarRespuestas(gr1, { ...limpio, consentimiento: true }, catalogosCesarRoel), [])
})

test('GR1: falta un dato general obligatorio o un grupo fuera de catálogo: no se envía', () => {
  const r = todo(gr1, 'I', 'no')
  assert.equal(puedeEnviar(gr1, catalogosCesarRoel, { datosGenerales: { ...datosGr1, puesto: '  ' }, respuestas: r }, true), false)
  assert.equal(puedeEnviar(gr1, catalogosCesarRoel, { datosGenerales: { ...datosGr1, grupo: 'inventado' }, respuestas: r }, true), false)
})

/* ─── Guía III ───────────────────────────────────────────────────────────── */

function gr3Completa(clientes: 'si' | 'no', jefe: 'si' | 'no'): Borrador {
  const respuestas: Record<string, string> = {}
  for (const s of gr3.secciones) {
    if (s.filtro) respuestas[s.filtro.id] = s.filtro.id === 'filtro_clientes' ? clientes : jefe
    const visible = !s.filtro || respuestas[s.filtro.id] === 'si'
    if (visible) for (const p of s.preguntas) respuestas[p.id] = 'algunas_veces'
  }
  return { datosGenerales: datosGr3, respuestas }
}

test('GR3: los filtros se ven siempre; con «No» sus preguntas se saltan', () => {
  const b = gr3Completa('no', 'no')
  const enPantalla = seccionesEnPantalla(gr3, b.respuestas)
  assert.equal(enPantalla.length, gr3.secciones.length)
  const conFiltro = enPantalla.filter((s) => s.seccion.filtro)
  assert.equal(conFiltro.length, 2)
  assert.ok(conFiltro.every((s) => !s.preguntasVisibles))
  assert.equal(puedeEnviar(gr3, catalogosCesarRoel, b, false), true)
  // 3 datos + 64 preguntas sin filtro + 2 filtros.
  assert.deepEqual(avance(gr3, b), { contestadas: 69, total: 69, porcentaje: 100 })
})

test('GR3: con los dos filtros en «Sí» se contestan las 72 y el avance cuenta 77', () => {
  const b = gr3Completa('si', 'si')
  assert.equal(puedeEnviar(gr3, catalogosCesarRoel, b, false), true)
  assert.deepEqual(avance(gr3, b), { contestadas: 77, total: 77, porcentaje: 100 })
})

test('GR3: se contesta completa — una sola pregunta sin contestar bloquea el envío', () => {
  const b = gr3Completa('si', 'no')
  delete b.respuestas['40']
  assert.equal(puedeEnviar(gr3, catalogosCesarRoel, b, false), false)
  const sinFiltro = gr3Completa('no', 'no')
  delete sinFiltro.respuestas.filtro_jefatura
  assert.equal(puedeEnviar(gr3, catalogosCesarRoel, sinFiltro, false), false)
})

test('GR3: sin datos generales no se envía, aunque las 72 estén', () => {
  const b = gr3Completa('si', 'si')
  assert.equal(puedeEnviar(gr3, catalogosCesarRoel, { ...b, datosGenerales: {} }, false), false)
})

test('GR3: el filtro de clientes pasa a «No» y sus respuestas no se envían', () => {
  const b = gr3Completa('si', 'si')
  b.respuestas.filtro_clientes = 'no'
  const limpio = limpiarBorrador(gr3, b)
  for (const id of ['65', '66', '67', '68']) assert.equal(limpio.respuestas[id], undefined)
  assert.equal(limpio.respuestas['69'], 'algunas_veces')
  assert.equal(puedeEnviar(gr3, catalogosCesarRoel, b, false), true)
})
