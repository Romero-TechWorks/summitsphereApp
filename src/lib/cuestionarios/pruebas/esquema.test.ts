import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Definicion } from '../esquema.ts'
import { cargarDefinicion, definiciones, obtenerDefinicion } from '../definiciones/index.ts'
import { nom035Gr1 } from '../definiciones/nom035-gr1.ts'
import { nom035Gr3 } from '../definiciones/nom035-gr3.ts'

test('las dos definiciones pasan el esquema zod', () => {
  for (const def of [nom035Gr1, nom035Gr3]) {
    const r = Definicion.safeParse(def)
    assert.ok(r.success, r.success ? '' : JSON.stringify(r.error.issues, null, 2))
  }
})

test('el registro resuelve clave@version con la salida de Definicion.parse', () => {
  assert.equal(Object.keys(definiciones).length, 2)
  // Lo registrado es lo que devolvió `parse` (otro objeto), con el mismo contenido.
  assert.deepEqual(obtenerDefinicion('nom035-gr1', '1'), nom035Gr1)
  assert.deepEqual(obtenerDefinicion('nom035-gr3', '1'), nom035Gr3)
  assert.equal(obtenerDefinicion('nom035-gr3', '99'), null)
})

test('cargarDefinicion revienta con una definición inválida, con su clave y el motivo', () => {
  const roto = structuredClone(nom035Gr3)
  roto.calificacion.niveles.final = [50, 75, 75, 140]
  assert.throws(() => cargarDefinicion(roto), /nom035-gr3.*los cortes no crecen/)
  assert.throws(() => cargarDefinicion({ clave: 'x' }), /Definición de cuestionario inválida \(x\)/)
  assert.throws(() => cargarDefinicion(null), /\(sin clave\)/)
})

test('el esquema rechaza un ítem sin valor ni agrupación', () => {
  const roto = structuredClone(nom035Gr3)
  roto.calificacion.valores[0].items = roto.calificacion.valores[0].items.filter((i) => i !== '1')
  roto.calificacion.agrupacion[0].dominios[0].dimensiones[0].items = ['3', '3']
  const r = Definicion.safeParse(roto)
  assert.equal(r.success, false)
  const mensajes = r.success ? [] : r.error.issues.map((i) => i.message)
  assert.ok(mensajes.includes('Valores: falta el ítem 1'))
  assert.ok(mensajes.includes('Agrupación: el ítem 3 está repetido'))
  assert.ok(mensajes.includes('Agrupación: falta el ítem 1'))
})

test('el esquema rechaza cortes que no crecen y condiciones rotas', () => {
  const roto = structuredClone(nom035Gr3)
  roto.calificacion.niveles.final = [50, 75, 75, 140]
  roto.secciones[12].condicion = { tipo: 'respuesta', pregunta: 'no_existe', valor: 'si' }
  const r = Definicion.safeParse(roto)
  assert.equal(r.success, false)
})

test('GR-I: «Amenazas?, o» va tal cual la fuente', () => {
  const i5 = nom035Gr1.secciones[0].preguntas.find((p) => p.id === 'I.5')
  assert.equal(i5?.texto, 'Amenazas?, o')
})
