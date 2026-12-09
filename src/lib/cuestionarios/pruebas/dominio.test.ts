/**
 * El dominio de links y QR [B3]: producción fija, lo demás es de prueba.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AVISO_LINKS_PRUEBA, DOMINIO_PRODUCCION, origenDeLinks } from '../dominio.ts'
import { armarHoja } from '../hoja.ts'

test('producción: siempre el dominio de producción, venga de donde venga la petición', () => {
  assert.equal(DOMINIO_PRODUCCION, 'app.summit-sphere.com')
  assert.deepEqual(origenDeLinks('production', 'https://summit-app.vercel.app'), { origen: 'https://app.summit-sphere.com', prueba: false })
})

test('preview, development o local: el host de la petición, marcado como prueba', () => {
  for (const env of ['preview', 'development', undefined, '', 'PRODUCTION']) {
    assert.deepEqual(origenDeLinks(env, 'http://localhost:3000/'), { origen: 'http://localhost:3000', prueba: true }, String(env))
  }
})

test('la hoja de prueba lleva el aviso en cada página (también al imprimir)', () => {
  const recortes = Array.from({ length: 7 }, (_, i) => ({ codigo: `ABCD2345EFG${i}`, qrSvg: '<svg></svg>' }))
  const prueba = armarHoja('http://localhost:3000', recortes, { prueba: true })
  assert.equal(prueba.split(AVISO_LINKS_PRUEBA).length - 1, 2)
  assert.ok(!/@media print \{[^}]*\.prueba/.test(prueba), 'no se oculta al imprimir')
  assert.ok(!armarHoja('https://app.summit-sphere.com', recortes).includes(AVISO_LINKS_PRUEBA))
})
