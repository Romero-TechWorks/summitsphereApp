import { test } from 'node:test'
import assert from 'node:assert/strict'
import { calificar, validarRespuestas } from '../calificador.ts'
import type { ResultadoConteo } from '../calificador.ts'
import { nom035Gr1 as def } from '../definiciones/nom035-gr1.ts'
import { catalogosCesarRoel } from './catalogos-cesar-roel.ts'
import type { Respuestas } from '../esquema.ts'

const datos = { nombre: 'Persona de prueba', puesto: 'Abogado', grupo: 'litigio' }

/**
 * `si` dice cuántos «Sí» poner en cada sección (los primeros ítems); el resto va
 * en «No». Las secciones que no aparecen en `si` no se contestan.
 */
function respuestasGr1(si: Record<string, number>): Respuestas {
  const respuestas: Record<string, string> = {}
  for (const [seccion, n] of Object.entries(si)) {
    const s = def.secciones.find((x) => x.id === seccion)
    assert.ok(s, `No existe la sección ${seccion}`)
    s.preguntas.forEach((p, i) => { respuestas[p.id] = i < n ? 'si' : 'no' })
  }
  return { datosGenerales: { ...datos }, consentimiento: true, respuestas }
}

function conteo(si: Record<string, number>): ResultadoConteo {
  const c = calificar(def, respuestasGr1(si), catalogosCesarRoel)
  assert.ok(c.ok, c.ok ? '' : JSON.stringify(c.errores))
  assert.equal(c.resultado.tipo, 'conteo')
  return c.resultado as ResultadoConteo
}

test('a) todo «No» en la I: no requiere y no se contesta lo demás', () => {
  const r = conteo({ I: 0 })
  assert.equal(r.requiereValoracion, false)
  assert.equal(r.etiqueta, 'No requiere valoración clínica')
  assert.deepEqual(
    r.conteos.map((c) => [c.seccion, c.contadas, c.de]),
    [['I', 0, 6], ['II', 0, 2], ['III', 0, 7], ['IV', 0, 5]],
  )
})

test('b1) un «Sí» en la II: requiere', () => {
  const r = conteo({ I: 1, II: 1, III: 0, IV: 0 })
  assert.equal(r.requiereValoracion, true)
  assert.equal(r.etiqueta, 'REQUIERE valoración clínica')
})

test('b2) tres «Sí» en la III: requiere', () => {
  assert.equal(conteo({ I: 1, II: 0, III: 3, IV: 0 }).requiereValoracion, true)
})

test('b3) dos «Sí» en la IV: requiere', () => {
  assert.equal(conteo({ I: 2, II: 0, III: 0, IV: 2 }).requiereValoracion, true)
})

test('casi positivos no requieren: 0 en II, 2 en III, 1 en IV', () => {
  const r = conteo({ I: 6, II: 0, III: 2, IV: 1 })
  assert.equal(r.requiereValoracion, false)
  assert.deepEqual(
    r.conteos.map((c) => [c.seccion, c.contadas, c.de]),
    [['I', 6, 6], ['II', 0, 2], ['III', 2, 7], ['IV', 1, 5]],
  )
})

test('con «Sí» en la I, las secciones II a IV son obligatorias', () => {
  const c = calificar(def, respuestasGr1({ I: 1 }), catalogosCesarRoel)
  assert.equal(c.ok, false)
  if (!c.ok) {
    assert.equal(c.errores.filter((e) => e.codigo === 'falta_obligatoria').length, 2 + 7 + 5)
  }
})

/* ─── validarRespuestas ─────────────────────────────────────────────────── */

const codigos = (resp: unknown) => validarRespuestas(def, resp, catalogosCesarRoel).map((e) => `${e.codigo}:${e.campo}`)

test('validación: respuestas completas no dan errores', () => {
  assert.deepEqual(codigos(respuestasGr1({ I: 0 })), [])
  assert.deepEqual(codigos(respuestasGr1({ I: 1, II: 0, III: 0, IV: 0 })), [])
})

test('validación: falta una obligatoria', () => {
  const r = respuestasGr1({ I: 0 })
  delete r.respuestas['I.4']
  assert.deepEqual(codigos(r), ['falta_obligatoria:I.4'])
})

test('validación: sobra una de sección oculta', () => {
  const r = respuestasGr1({ I: 0 })
  r.respuestas['II.1'] = 'no'
  assert.deepEqual(codigos(r), ['sobra_oculta:II.1'])
})

test('validación: valor fuera de escala', () => {
  const r = respuestasGr1({ I: 0 })
  r.respuestas['I.2'] = 'siempre'
  assert.deepEqual(codigos(r), ['valor_invalido:I.2'])
})

test('validación: consentimiento, datos generales y catálogo', () => {
  const r = respuestasGr1({ I: 0 })
  r.consentimiento = false
  r.datosGenerales.nombre = '  '
  r.datosGenerales.grupo = 'no_existe'
  assert.deepEqual(codigos(r), ['falta_consentimiento:', 'falta_obligatoria:nombre', 'valor_invalido:grupo'])
})

test('validación: pregunta desconocida y forma inválida, sin lanzar', () => {
  const r = respuestasGr1({ I: 0 })
  r.respuestas['V.1'] = 'si'
  assert.deepEqual(codigos(r), ['desconocido:V.1'])
  assert.deepEqual(codigos(null), ['formato:'])
  assert.deepEqual(codigos({ respuestas: { 'I.1': 1 } }), ['formato:'])
})
