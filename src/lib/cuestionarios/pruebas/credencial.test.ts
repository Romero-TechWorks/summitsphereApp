/**
 * Resolver el token [B2] contra un cliente de Supabase simulado.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { claveBorrador, hashCredencial, resolverCredencial } from '../credencial.ts'
import type { ClienteBd } from '../credencial.ts'
import { APL_GR1, APL_GR3, baseSimulada, clienteSimulado } from './simulado.ts'

test('el hash es el de cuest_hash_credencial: sha256 hex del UTF-8', () => {
  // sha256('abc'), vector de prueba del estándar.
  assert.equal(hashCredencial('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  assert.match(hashCredencial('ñandú'), /^[0-9a-f]{64}$/)
})

test('la clave del borrador no es el token ni su hash de la base', () => {
  const clave = claveBorrador('tok-ana')
  assert.ok(!clave.includes('tok-ana'))
  assert.ok(!clave.includes(hashCredencial('tok-ana').slice(0, 32)))
  assert.equal(clave, claveBorrador('tok-ana'))
  assert.notEqual(clave, claveBorrador('tok-otro'))
})

test('Guía I: un token pendiente da la definición, sus catálogos y sólo el nombre propio', async () => {
  const r = await resolverCredencial(clienteSimulado(baseSimulada()), 'tok-ana')
  assert.ok(r.ok)
  assert.equal(r.aplicacionId, APL_GR1)
  assert.equal(r.pantalla.definicion.clave, 'nom035-gr1')
  assert.equal(r.pantalla.nombreParticipante, 'Ana Pérez')
  assert.deepEqual(Object.keys(r.pantalla.catalogos), ['grupos'])
  // Lo que va al navegador no lleva hashes ni ids.
  const json = JSON.stringify(r.pantalla)
  assert.ok(!json.includes(hashCredencial('tok-ana')))
  assert.ok(!json.includes(APL_GR1))
  assert.ok(!json.includes('"p1"'))
})

test('Guía III: un código libre da la definición sin nombre', async () => {
  const r = await resolverCredencial(clienteSimulado(baseSimulada()), 'COD-1')
  assert.ok(r.ok)
  assert.equal(r.aplicacionId, APL_GR3)
  assert.equal(r.pantalla.definicion.clave, 'nom035-gr3')
  assert.equal(r.pantalla.nombreParticipante, null)
})

test('falso, usado (I y III), cerrada, vacío o enorme: el mismo «no_disponible»', async () => {
  const cliente = clienteSimulado(baseSimulada())
  for (const token of ['no-existe', 'tok-beto', 'COD-2', 'COD-9', '', 'x'.repeat(201)]) {
    assert.deepEqual(await resolverCredencial(cliente, token), { ok: false, motivo: 'no_disponible' }, token)
  }
})

test('base caída: «error», que no es lo mismo que un link malo', async () => {
  const base = baseSimulada()
  base.fallar = true
  assert.deepEqual(await resolverCredencial(clienteSimulado(base), 'tok-ana'), { ok: false, motivo: 'error' })
})

test('aplicación con identidad cruzada, definición desconocida o catálogos rotos: «error»', async () => {
  const base = baseSimulada()
  base.tablas.cuest_aplicaciones[1].identidad = 'nominativo'
  assert.deepEqual(await resolverCredencial(clienteSimulado(base), 'COD-1'), { ok: false, motivo: 'error' })

  const base2 = baseSimulada()
  base2.tablas.cuest_aplicaciones[1].definicion_id = 'nom035-gr9@1'
  assert.deepEqual(await resolverCredencial(clienteSimulado(base2), 'COD-1'), { ok: false, motivo: 'error' })

  const base3 = baseSimulada()
  base3.tablas.cuest_aplicaciones[1].catalogos = { grupos: [] }
  assert.deepEqual(await resolverCredencial(clienteSimulado(base3), 'COD-1'), { ok: false, motivo: 'error' })
})

/** Envuelve el cliente simulado y cuenta las consultas por tabla. */
function contador(cliente: ClienteBd) {
  const consultas: string[] = []
  const envuelto: ClienteBd = {
    from(tabla) {
      const f = cliente.from(tabla)
      return {
        select(c) {
          const s = f.select(c)
          return { eq(col, v) { const e = s.eq(col, v); return { maybeSingle() { consultas.push(tabla); return e.maybeSingle() } } } }
        },
      }
    },
  }
  return { envuelto, consultas }
}

test('el mismo número de consultas (y las mismas tablas) en todos los casos: bueno, falso, usado o cerrado', async () => {
  const esperadas = ['cuest_aplicaciones', 'cuest_codigos', 'cuest_participantes']
  for (const token of ['tok-ana', 'COD-1', 'no-existe', 'tok-beto', 'COD-2', 'COD-9']) {
    const { envuelto, consultas } = contador(clienteSimulado(baseSimulada()))
    await resolverCredencial(envuelto, token)
    assert.deepEqual(consultas.sort(), esperadas, token)
  }
})
