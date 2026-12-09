/**
 * La lista del personal de la Guía I que se pega en el panel [B3].
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { leerListaPersonal } from '../personal.ts'
import { catalogosCesarRoel } from './catalogos-cesar-roel.ts'

const grupos = catalogosCesarRoel.grupos

test('comas, punto y coma y tabulador; grupo por valor o por etiqueta, sin acentos ni mayúsculas', () => {
  const r = leerListaPersonal([
    'Ana Pérez, Abogada, litigio, ana@ejemplo.com',
    'Beto Ruiz; Pasante; CORRESPONSALIA; 55 1234 5678',
    'Carla Díaz\tContadora\tFinanzas, Recursos Humanos y TI\t',
  ].join('\n'), grupos)
  assert.deepEqual(r.errores, [])
  assert.deepEqual(r.personas, [
    { nombre: 'Ana Pérez', puesto: 'Abogada', grupo: 'litigio', contacto: 'ana@ejemplo.com' },
    { nombre: 'Beto Ruiz', puesto: 'Pasante', grupo: 'corresponsalia', contacto: '55 1234 5678' },
    { nombre: 'Carla Díaz', puesto: 'Contadora', grupo: 'finanzas', contacto: null },
  ])
})

test('con comas, una etiqueta que lleva coma se reconoce entera', () => {
  const r = leerListaPersonal('Dora Luna, Litigante, Litigio, Amparos y Asistentes, dora@ejemplo.com', grupos)
  assert.deepEqual(r.errores, [])
  assert.deepEqual(r.personas[0], { nombre: 'Dora Luna', puesto: 'Litigante', grupo: 'litigio', contacto: 'dora@ejemplo.com' })
})

test('se salta el encabezado y los renglones vacíos', () => {
  const r = leerListaPersonal('Nombre\tPuesto\tGrupo\tContacto\n\nAna\t\tlitigio\t\n', grupos)
  assert.deepEqual(r.errores, [])
  assert.deepEqual(r.personas, [{ nombre: 'Ana', puesto: null, grupo: 'litigio', contacto: null }])
})

test('un grupo fuera del catálogo es error, y con un error no se carga nadie', () => {
  const r = leerListaPersonal('Ana, Abogada, litigio, a@x.mx\nBeto, Pasante, Ventas, b@x.mx', grupos)
  assert.deepEqual(r.personas, [])
  assert.equal(r.errores.length, 1)
  assert.equal(r.errores[0].renglon, 2)
  assert.match(r.errores[0].motivo, /Ventas.*no está en el catálogo/)
})

test('falta grupo, falta nombre, columnas de menos o de más', () => {
  const r = leerListaPersonal('Ana; Abogada; ; a@x.mx\n; Pasante; litigio; b\nSolo nombre\nA\tB\tlitigio\tD\tE', grupos)
  assert.deepEqual(r.errores.map((e) => e.renglon), [1, 2, 3, 4])
  assert.match(r.errores[0].motivo, /Falta el grupo/)
  assert.match(r.errores[1].motivo, /Falta el nombre/)
  assert.match(r.errores[2].motivo, /Faltan columnas/)
  assert.match(r.errores[3].motivo, /Sobran columnas/)
})

test('un nombre repetido (en la lista o ya cargado) es error', () => {
  const r1 = leerListaPersonal('Ana Pérez, A, litigio, x\nana perez, B, litigio, y', grupos)
  assert.equal(r1.errores.length, 1)
  assert.equal(r1.errores[0].renglon, 2)
  const r2 = leerListaPersonal('Ana Pérez, A, litigio, x', grupos, ['ANA PÉREZ'])
  assert.equal(r2.errores.length, 1)
  assert.match(r2.errores[0].motivo, /ya está en la lista/)
})

test('lista vacía o demasiado grande', () => {
  assert.match(leerListaPersonal('  \n ', grupos).errores[0].motivo, /vacía/)
  assert.match(leerListaPersonal('x'.repeat(200_001), grupos).errores[0].motivo, /demasiado larga/)
  const muchas = Array.from({ length: 501 }, (_, i) => `Persona ${i}, P, litigio, c`).join('\n')
  const r = leerListaPersonal(muchas, grupos)
  assert.deepEqual(r.personas, [])
  assert.match(r.errores[0].motivo, /máximo por carga es 500/)
})
