/**
 * Retención de 5 años (D9) [B3]: fecha de conservación y aviso.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { conservarHasta, estadoRetencion, hoyEnMexico } from '../retencion.ts'

test('conservar_hasta = día del cierre + 5 años', () => {
  assert.equal(conservarHasta('2026-12-08'), '2031-12-08')
  assert.equal(conservarHasta('2026-01-31'), '2031-01-31')
})

test('un 29 de febrero cae en 28 de febrero (como Postgres)', () => {
  assert.equal(conservarHasta('2028-02-29'), '2033-02-28')
  assert.equal(conservarHasta('2027-02-28'), '2032-02-28')
})

test('una fecha inválida no da fecha', () => {
  assert.equal(conservarHasta('2026-02-30'), null)
  assert.equal(conservarHasta('8/12/2026'), null)
})

test('hoy se toma en la Ciudad de México, no en UTC', () => {
  // 8 dic 2026 03:00 UTC = 7 dic 21:00 en México.
  assert.equal(hoyEnMexico(new Date('2026-12-08T03:00:00Z')), '2026-12-07')
  assert.equal(hoyEnMexico(new Date('2026-12-08T18:00:00Z')), '2026-12-08')
})

test('aviso: vencida, por vencer (≤ 30 días), vigente, sin fecha', () => {
  assert.deepEqual(estadoRetencion(null, '2031-12-08'), { tipo: 'sin_fecha' })
  assert.deepEqual(estadoRetencion('2031-12-08', '2031-12-09'), { tipo: 'vencida', dias: -1 })
  assert.deepEqual(estadoRetencion('2031-12-08', '2031-12-08'), { tipo: 'por_vencer', dias: 0 })
  assert.deepEqual(estadoRetencion('2031-12-08', '2031-11-08'), { tipo: 'por_vencer', dias: 30 })
  assert.deepEqual(estadoRetencion('2031-12-08', '2031-11-07'), { tipo: 'vigente', dias: 31 })
})
