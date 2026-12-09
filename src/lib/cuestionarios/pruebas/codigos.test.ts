/**
 * Códigos de la Guía III y tokens de la Guía I [B3]: alfabeto, largo,
 * formato, normalización y entropía.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ALFABETO_CODIGO, LARGO_CODIGO, esCodigoCanonico, formatearCodigo, normalizarCodigo } from '../codigos.ts'
import { BYTES_TOKEN, generarCodigo, generarCodigos, generarToken } from '../generar.ts'
import { MAX_TOKEN } from '../credencial.ts'

test('el alfabeto es Crockford base32: 32 símbolos, sin I, L, O ni U', () => {
  assert.equal(ALFABETO_CODIGO.length, 32)
  assert.equal(new Set(ALFABETO_CODIGO).size, 32)
  for (const ambiguo of 'ILOU') assert.ok(!ALFABETO_CODIGO.includes(ambiguo), ambiguo)
})

test('un código tiene 12 símbolos del alfabeto: 60 bits', () => {
  assert.equal(LARGO_CODIGO * Math.log2(ALFABETO_CODIGO.length), 60)
  for (let i = 0; i < 300; i++) {
    const c = generarCodigo()
    assert.equal(c.length, 12)
    assert.ok(esCodigoCanonico(c), c)
  }
})

test('los códigos de una tanda no se repiten y usan todo el alfabeto', () => {
  const tanda = generarCodigos(400)
  assert.equal(tanda.length, 400)
  assert.equal(new Set(tanda).size, 400)
  const usados = new Set(tanda.join(''))
  assert.equal(usados.size, 32, 'en 4800 símbolos aparecen los 32')
})

test('se muestra XXXX-XXXX-XXXX', () => {
  assert.equal(formatearCodigo('ABCD2345EFGH'), 'ABCD-2345-EFGH')
  assert.equal(formatearCodigo('corto'), 'corto')
})

test('normalizar: mayúsculas, sin guiones ni espacios; O→0, I/L→1 (Crockford)', () => {
  assert.equal(normalizarCodigo('abcd-2345-efgh'), 'ABCD2345EFGH')
  assert.equal(normalizarCodigo('  ABCD 2345 EFGH  '), 'ABCD2345EFGH')
  assert.equal(normalizarCodigo('ABCD–2345—EFGH'), 'ABCD2345EFGH')
  assert.equal(normalizarCodigo('oiL0-2345-EFGH'), '0110' + '2345EFGH')
  const c = generarCodigo()
  assert.equal(normalizarCodigo(formatearCodigo(c).toLowerCase()), c)
})

test('normalizar rechaza lo que no puede ser un código', () => {
  for (const malo of ['', 'ABCD-2345', 'ABCD-2345-EFGH-J', 'ABCD-2345-EFGU', 'ABCD/2345/EFGH', '../../admin', 'x'.repeat(100)]) {
    assert.equal(normalizarCodigo(malo), null, malo)
  }
})

test('el token de la Guía I: 32 bytes aleatorios en base64url (43 caracteres)', () => {
  assert.equal(BYTES_TOKEN, 32)
  const vistos = new Set<string>()
  for (let i = 0; i < 200; i++) {
    const t = generarToken()
    assert.match(t, /^[A-Za-z0-9_-]{43}$/)
    assert.equal(Buffer.from(t, 'base64url').length, 32)
    assert.ok(t.length <= MAX_TOKEN)
    vistos.add(t)
  }
  assert.equal(vistos.size, 200)
})
