/**
 * La hoja imprimible de códigos [B3].
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { armarHoja, escHtml, linkDeCodigo, sitioDe } from '../hoja.ts'
import { textosCodigos } from '../textosCodigos.ts'

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 21 21"><path d="M0 0h7v7H0z"/></svg>'
const ORIGEN = 'https://app.ejemplo.com'

test('el link del QR lleva el código canónico', () => {
  assert.equal(linkDeCodigo(ORIGEN, 'ABCD2345EFGH'), 'https://app.ejemplo.com/c/ABCD2345EFGH')
  assert.equal(linkDeCodigo(`${ORIGEN}/`, 'ABCD2345EFGH'), 'https://app.ejemplo.com/c/ABCD2345EFGH')
  assert.equal(sitioDe(ORIGEN), 'app.ejemplo.com')
})

test('carta, un recorte por código con QR, código, link escrito, 4 pasos y logos', () => {
  const codigos = Array.from({ length: 7 }, (_, i) => `ABCD2345EF${'GH'[i % 2]}${i}`)
  const html = armarHoja(ORIGEN, codigos.map((codigo) => ({ codigo, qrSvg: SVG })))
  assert.match(html, /@page \{ size: letter;/)
  assert.equal(html.match(/class="recorte"/g)?.length, 7)
  assert.equal(html.match(/class="pagina"/g)?.length, 2, '6 por hoja: 7 códigos son 2 hojas')
  assert.equal(html.match(/<svg /g)?.length, 7)
  assert.ok(html.includes('ABCD-2345-EFG0'))
  assert.ok(html.includes('https://app.ejemplo.com/c/ABCD2345EFG0'))
  assert.equal(html.match(/<li>/g)?.length, 7 * 4)
  for (const paso of textosCodigos.hoja.pasos(sitioDe(ORIGEN))) assert.ok(html.includes(escHtml(paso)), paso)
  assert.ok(html.includes(`${ORIGEN}/cuestionarios/logo-cesar-roel.jpg`))
  assert.ok(html.includes(`${ORIGEN}/cuestionarios/logo-summit-sphere.jpeg`))
  assert.ok(html.includes('dashed'), 'línea de corte')
  assert.ok(html.includes(escHtml(textosCodigos.hoja.avisoPantalla)), 'aviso de que no se guarda (sólo en pantalla)')
})

test('se escapa el origen y no pasa un SVG con script', () => {
  const html = armarHoja('https://x.com/"><script>alert(1)</script>', [
    { codigo: 'ABCD2345EFGH', qrSvg: '<svg onload="alert(1)"></svg>' },
    { codigo: 'ABCD2345EFGJ', qrSvg: '<svg><script>alert(1)</script></svg>' },
  ])
  assert.ok(!html.includes('<script>alert(1)</script>'))
  assert.ok(!html.includes('onload='))
})
