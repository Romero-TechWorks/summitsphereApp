/**
 * La API de envío [B2]: validación del cuerpo, Turnstile en el servidor y que
 * falla cerrado, calificación en el servidor, un solo uso y sólo el folio.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MAX_CUERPO, bytesUtf8, leerCuerpoConTope, procesarEnvio, verificarTurnstile, URL_SITEVERIFY } from '../envio.ts'
import { ACCION_TURNSTILE } from '../turnstile.ts'
import type { DependenciasEnvio } from '../envio.ts'
import { definiciones } from '../definiciones/index.ts'
import { APL_GR1, APL_GR3, baseSimulada, clienteSimulado, enviarSimulado } from './simulado.ts'
import type { BaseSimulada } from './simulado.ts'

const gr1 = definiciones['nom035-gr1@1']
const gr3 = definiciones['nom035-gr3@1']

function deps(base: BaseSimulada, turnstileOk = true): DependenciasEnvio {
  return { cliente: clienteSimulado(base), verificarTurnstile: async () => turnstileOk, enviar: enviarSimulado(base) }
}

function cuerpoGr1(extra: Record<string, unknown> = {}) {
  const respuestas = Object.fromEntries(gr1.secciones[0].preguntas.map((p) => [p.id, 'no']))
  return {
    token: 'tok-ana',
    datosGenerales: { nombre: 'Ana Pérez', puesto: 'Abogada', grupo: 'litigio' },
    respuestas,
    consentimiento: { aceptado: true, nombre: 'Ana Pérez' },
    turnstile: 'x',
    ...extra,
  }
}

function cuerpoGr3(extra: Record<string, unknown> = {}) {
  const respuestas: Record<string, string> = {}
  for (const s of gr3.secciones) {
    if (s.filtro) { respuestas[s.filtro.id] = 'no'; continue }
    for (const p of s.preguntas) respuestas[p.id] = 'nunca'
  }
  return { token: 'COD-1', datosGenerales: { grupo: 'litigio', tipo_puesto: 'operativo', antiguedad: 'mas_3' }, respuestas, turnstile: 'x', ...extra }
}

const json = (o: unknown) => JSON.stringify(o)

test('Guía I: se califica en el servidor, se guarda con consentimiento y sólo vuelve el folio', async () => {
  const base = baseSimulada()
  const r = await procesarEnvio(deps(base), json(cuerpoGr1()))
  assert.deepEqual(r, { status: 200, cuerpo: { folio: 'ABCDEF012345' } })
  const g = base.guardadas[0]
  assert.equal(g.p_aplicacion, APL_GR1)
  assert.deepEqual(g.p_calificacion, {
    tipo: 'conteo',
    conteos: [
      { seccion: 'I', contadas: 0, de: 6 }, { seccion: 'II', contadas: 0, de: 2 },
      { seccion: 'III', contadas: 0, de: 7 }, { seccion: 'IV', contadas: 0, de: 5 },
    ],
    requiereValoracion: false,
    etiqueta: 'No requiere valoración clínica',
  })
  assert.ok(String(g.p_consentimiento_texto).startsWith(gr1.textos.consentimiento!.texto))
  assert.ok(String(g.p_consentimiento_texto).endsWith('Nombre escrito: Ana Pérez'))
  assert.equal(g.p_consentimiento_version, 'nom035-gr1@1/consent@1')
})

test('Guía III: sin consentimiento, con calificación de suma y el mismo código no sirve dos veces', async () => {
  const base = baseSimulada()
  const r = await procesarEnvio(deps(base), json(cuerpoGr3()))
  assert.equal(r.status, 200)
  const g = base.guardadas[0]
  assert.equal(g.p_aplicacion, APL_GR3)
  assert.equal(g.p_consentimiento_texto, undefined)
  assert.equal((g.p_calificacion as { tipo: string }).tipo, 'suma')
  assert.deepEqual(await procesarEnvio(deps(base), json(cuerpoGr3())), { status: 404, cuerpo: { error: 'no_disponible' } })
  assert.equal(base.guardadas.length, 1)
})

test('token falso, usado o de aplicación cerrada: el mismo 404 y no se guarda nada', async () => {
  const base = baseSimulada()
  for (const token of ['nada', 'COD-2', 'COD-9', 'tok-beto']) {
    const cuerpo = token.startsWith('tok') ? cuerpoGr1({ token }) : cuerpoGr3({ token })
    assert.deepEqual(await procesarEnvio(deps(base), json(cuerpo)), { status: 404, cuerpo: { error: 'no_disponible' } }, token)
  }
  assert.equal(base.guardadas.length, 0)
})

test('la aplicación se cierra entre la carga y el envío: cuest_enviar lo dice y sale el mismo 404', async () => {
  const base = baseSimulada()
  const d = deps(base)
  // La consulta ve la aplicación abierta; la RPC, cerrada.
  const enviar = d.enviar
  d.enviar = async (args) => { base.tablas.cuest_aplicaciones[1].estado = 'cerrada'; return enviar(args) }
  assert.deepEqual(await procesarEnvio(d, json(cuerpoGr3())), { status: 404, cuerpo: { error: 'no_disponible' } })
})

test('sin Turnstile válido: 403 y ni se busca el token', async () => {
  const base = baseSimulada()
  base.fallar = true // si consultara la base, saldría 500
  assert.deepEqual(await procesarEnvio(deps(base, false), json(cuerpoGr3())), { status: 403, cuerpo: { error: 'verificacion' } })
})

test('cuerpo: JSON roto, campos de más, demasiado grande o tipos raros → 400/413', async () => {
  const base = baseSimulada()
  assert.equal((await procesarEnvio(deps(base), '{no es json')).status, 400)
  assert.equal((await procesarEnvio(deps(base), json({ ...cuerpoGr3(), calificacion: { tipo: 'suma' } }))).status, 400)
  assert.equal((await procesarEnvio(deps(base), json({ ...cuerpoGr3(), respuestas: { 1: 5 } }))).status, 400)
  assert.equal((await procesarEnvio(deps(base), json({ ...cuerpoGr3(), token: 'x'.repeat(201) }))).status, 400)
  assert.equal((await procesarEnvio(deps(base), 'x'.repeat(MAX_CUERPO + 1))).status, 413)
  assert.equal(base.guardadas.length, 0)
})

test('respuestas incompletas, ocultas contestadas o fuera de catálogo: 400 sin guardar', async () => {
  const base = baseSimulada()
  const incompleta = cuerpoGr3()
  delete (incompleta.respuestas as Record<string, string>)['40']
  assert.equal((await procesarEnvio(deps(base), json(incompleta))).status, 400)
  const oculta = cuerpoGr3()
  ;(oculta.respuestas as Record<string, string>)['65'] = 'nunca'
  assert.equal((await procesarEnvio(deps(base), json(oculta))).status, 400)
  assert.equal((await procesarEnvio(deps(base), json(cuerpoGr3({ datosGenerales: { grupo: 'Juan Pérez', tipo_puesto: 'operativo', antiguedad: 'mas_3' } })))).status, 400)
  assert.equal(base.guardadas.length, 0)
})

test('consentimiento: obligatorio en la Guía I y prohibido en la Guía III', async () => {
  const base = baseSimulada()
  const sin = cuerpoGr1()
  delete (sin as Record<string, unknown>).consentimiento
  assert.equal((await procesarEnvio(deps(base), json(sin))).status, 400)
  assert.equal((await procesarEnvio(deps(base), json(cuerpoGr1({ consentimiento: { aceptado: true, nombre: '   ' } })))).status, 400)
  assert.equal((await procesarEnvio(deps(base), json(cuerpoGr1({ consentimiento: { aceptado: false, nombre: 'Ana' } })))).status, 400)
  assert.equal((await procesarEnvio(deps(base), json(cuerpoGr3({ consentimiento: { aceptado: true, nombre: 'Ana' } })))).status, 400)
  assert.equal(base.guardadas.length, 0)
})

test('error de la base distinto de P0001: 500 genérico, sin detalle', async () => {
  const base = baseSimulada()
  const d = deps(base)
  d.enviar = async () => ({ data: null, error: { code: '23505' } })
  assert.deepEqual(await procesarEnvio(d, json(cuerpoGr3())), { status: 500, cuerpo: { error: 'error' } })
})

/* ─── Turnstile ──────────────────────────────────────────────────────────── */

const H = 'app.ejemplo.mx'

function fetchQueResponde(datos: unknown, ok = true) {
  const llamadas: { url: string; body: URLSearchParams }[] = []
  const fetch = async (url: string, init: { body: URLSearchParams }) => {
    llamadas.push({ url, body: init.body })
    return { ok, json: async () => datos }
  }
  return { fetch, llamadas }
}

test('Turnstile: sin secreto en producción, rechaza (falla cerrada)', async () => {
  const { fetch, llamadas } = fetchQueResponde({ success: true })
  assert.equal(await verificarTurnstile('t', { secreto: undefined, produccion: true, fetch, hostname: H }), false)
  assert.equal(llamadas.length, 0)
})

test('Turnstile: sin secreto fuera de producción, deja pasar (desarrollo)', async () => {
  const { fetch } = fetchQueResponde({ success: false })
  assert.equal(await verificarTurnstile(undefined, { secreto: undefined, produccion: false, fetch, hostname: H }), true)
})

test('Turnstile: con secreto, sin token rechaza; con token pregunta a siteverify sin IP', async () => {
  const ok = fetchQueResponde({ success: true, hostname: H, action: ACCION_TURNSTILE })
  assert.equal(await verificarTurnstile(undefined, { secreto: 's', produccion: true, fetch: ok.fetch, hostname: H }), false)
  assert.equal(await verificarTurnstile('tok', { secreto: 's', produccion: true, fetch: ok.fetch, hostname: H }), true)
  assert.equal(ok.llamadas[0].url, URL_SITEVERIFY)
  assert.equal(ok.llamadas[0].body.get('secret'), 's')
  assert.equal(ok.llamadas[0].body.get('response'), 'tok')
  assert.equal(ok.llamadas[0].body.get('remoteip'), null)

  const no = fetchQueResponde({ success: false })
  assert.equal(await verificarTurnstile('tok', { secreto: 's', produccion: true, fetch: no.fetch, hostname: H }), false)
  const caido = fetchQueResponde({ success: true }, false)
  assert.equal(await verificarTurnstile('tok', { secreto: 's', produccion: true, fetch: caido.fetch, hostname: H }), false)
  const lanza = async () => { throw new Error('red') }
  assert.equal(await verificarTurnstile('tok', { secreto: 's', produccion: true, fetch: lanza, hostname: H }), false)
})

test('Turnstile: exige el hostname de la petición y la action de esta pantalla (un token del login no sirve)', async () => {
  const v = (datos: unknown, produccion = true) =>
    verificarTurnstile('tok', { secreto: 's', produccion, fetch: fetchQueResponde(datos).fetch, hostname: H })
  assert.equal(await v({ success: true, hostname: 'APP.ejemplo.mx', action: ACCION_TURNSTILE }), true)
  assert.equal(await v({ success: true, hostname: H }), false, 'sin action: el widget del login')
  assert.equal(await v({ success: true, hostname: H, action: 'login' }), false, 'otra action')
  assert.equal(await v({ success: true, hostname: 'otro.sitio.mx', action: ACCION_TURNSTILE }), false, 'otro sitio')
  assert.equal(await v({ success: true, action: ACCION_TURNSTILE }), false, 'sin hostname')
  // Respuesta de las llaves de prueba de Cloudflare (tal cual la devuelve siteverify).
  const prueba = { success: true, hostname: 'example.com', 'error-codes': [], metadata: { result_with_testing_key: true } }
  assert.equal(await v(prueba, true), false, 'llave de prueba en producción')
  assert.equal(await v(prueba, false), true, 'llave de prueba en local')
})

/* ─── Tamaño del cuerpo ──────────────────────────────────────────────────── */

function flujo(trozos: Uint8Array[]) {
  let leidos = 0
  let cancelado = false
  const stream = new ReadableStream<Uint8Array>({
    pull(c) { if (leidos < trozos.length) c.enqueue(trozos[leidos++]); else c.close() },
    cancel() { cancelado = true },
  })
  return { stream, leidos: () => leidos, cancelado: () => cancelado }
}

test('el tope se mide en bytes, no en caracteres', async () => {
  assert.equal(bytesUtf8('ñ'), 2)
  const casi = 'ñ'.repeat(MAX_CUERPO / 2)
  assert.equal(bytesUtf8(casi), MAX_CUERPO)
  const pasado = 'ñ'.repeat(MAX_CUERPO / 2 + 1)
  assert.ok(pasado.length < MAX_CUERPO, 'en caracteres cabría')
  assert.equal((await procesarEnvio(deps(baseSimulada()), pasado)).status, 413)
})

test('lectura con tope: sin content-length corta al pasar el tope y no lee el resto', async () => {
  const kb = new Uint8Array(1024).fill(0x61)
  const f = flujo(Array.from({ length: 100 }, () => kb))
  assert.deepEqual(await leerCuerpoConTope(f.stream, MAX_CUERPO), { ok: false, status: 413 })
  assert.ok(f.leidos() <= MAX_CUERPO / 1024 + 2, `leyó ${f.leidos()} trozos`)
  assert.ok(f.cancelado())

  const enc = new TextEncoder()
  assert.deepEqual(await leerCuerpoConTope(flujo([enc.encode('{"a":'), enc.encode('"ñ"}')]).stream, MAX_CUERPO), { ok: true, texto: '{"a":"ñ"}' })
  assert.deepEqual(await leerCuerpoConTope(null, MAX_CUERPO), { ok: true, texto: '' })
  assert.deepEqual(await leerCuerpoConTope(flujo([new Uint8Array([0xff, 0xfe])]).stream, MAX_CUERPO), { ok: false, status: 400 })
  // Justo en el tope, pasa.
  assert.equal((await leerCuerpoConTope(flujo([new Uint8Array(MAX_CUERPO).fill(0x61)]).stream, MAX_CUERPO)).ok, true)
})
