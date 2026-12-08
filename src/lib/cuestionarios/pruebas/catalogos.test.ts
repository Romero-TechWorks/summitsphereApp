import { test } from 'node:test'
import assert from 'node:assert/strict'
import { calificar, catalogosRequeridos, validarCatalogos, validarRespuestas } from '../calificador.ts'
import type { Catalogos, Definicion, Respuestas } from '../esquema.ts'
import { nom035Gr1 } from '../definiciones/nom035-gr1.ts'
import { nom035Gr3 } from '../definiciones/nom035-gr3.ts'
import { catalogosCesarRoel } from './catalogos-cesar-roel.ts'

/* Datos de catálogo de un cliente: los valida el calificador [B1]. */

const gr1: Respuestas = {
  datosGenerales: { nombre: 'Persona de prueba', puesto: 'Abogado', grupo: 'litigio' },
  consentimiento: true,
  respuestas: { 'I.1': 'no', 'I.2': 'no', 'I.3': 'no', 'I.4': 'no', 'I.5': 'no', 'I.6': 'no' },
}

const codigos = (def: Definicion, resp: unknown, cat: Catalogos) =>
  validarRespuestas(def, resp, cat).map((e) => `${e.codigo}:${e.campo}`)

test('catalogosRequeridos: lo que va en cuest_aplicaciones.catalogos_requeridos', () => {
  assert.deepEqual(catalogosRequeridos(nom035Gr1), ['grupos'])
  assert.deepEqual(catalogosRequeridos(nom035Gr3), ['grupos', 'tipos_puesto', 'antiguedad'])
})

test('sin el catálogo que usa la definición: falta_catalogo y no califica', () => {
  assert.deepEqual(codigos(nom035Gr1, gr1, {}), ['falta_catalogo:grupos'])
  assert.deepEqual(codigos(nom035Gr1, gr1, { grupos: [] }), ['falta_catalogo:grupos'])
  const c = calificar(nom035Gr1, gr1, {})
  assert.equal(c.ok, false)
})

test('GR-III exige sus tres catálogos', () => {
  const { grupos } = catalogosCesarRoel
  assert.deepEqual(validarCatalogos(nom035Gr3, { grupos }).map((e) => e.campo), ['tipos_puesto', 'antiguedad'])
  assert.deepEqual(validarCatalogos(nom035Gr3, catalogosCesarRoel), [])
})

test('catálogos con forma inválida: error de formato, sin lanzar', () => {
  assert.deepEqual(validarCatalogos(nom035Gr1, null).map((e) => e.codigo), ['formato'])
  assert.deepEqual(validarCatalogos(nom035Gr1, { grupos: [{ valor: 'x' }] }).map((e) => e.codigo), ['formato'])
  assert.deepEqual(
    codigos(nom035Gr1, gr1, { grupos: 'litigio' } as unknown as Catalogos),
    ['formato:'],
  )
})

test('un nombre escrito en «grupo» se rechaza (valor fuera del catálogo)', () => {
  const r = structuredClone(gr1)
  r.datosGenerales.grupo = 'Persona de prueba'
  assert.deepEqual(codigos(nom035Gr1, r, catalogosCesarRoel), ['valor_invalido:grupo'])
})

test('el valor se compara contra el catálogo RECIBIDO, no contra otro', () => {
  const soloCorresponsalia: Catalogos = { grupos: [{ valor: 'corresponsalia', etiqueta: 'Corresponsalía' }] }
  assert.deepEqual(codigos(nom035Gr1, gr1, soloCorresponsalia), ['valor_invalido:grupo'])
  const r = structuredClone(gr1)
  r.datosGenerales.grupo = 'corresponsalia'
  assert.deepEqual(codigos(nom035Gr1, r, soloCorresponsalia), [])
})

test('la etiqueta no vale como valor', () => {
  const r = structuredClone(gr1)
  r.datosGenerales.grupo = 'Litigio, Amparos y Asistentes'
  assert.deepEqual(codigos(nom035Gr1, r, catalogosCesarRoel), ['valor_invalido:grupo'])
})
