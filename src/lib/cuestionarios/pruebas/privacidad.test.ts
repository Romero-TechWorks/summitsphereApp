/**
 * Lo que sale hacia Sentry y lo que queda en el teléfono [B2].
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { limpiarBreadcrumb, limpiarEventoSentry, taparToken } from '../privacidad.ts'
import { borrarBorrador, guardarBorrador, leerBorrador } from '../borradorLocal.ts'
import type { Almacen } from '../borradorLocal.ts'

test('taparToken: cualquier /c/<token> queda como /c/[token]', () => {
  assert.equal(taparToken('https://app.x/c/AbC-123_x?y=1#z'), 'https://app.x/c/[token]?y=1#z')
  assert.equal(taparToken('/c/tok'), '/c/[token]')
  assert.equal(taparToken('/cartera?org=1'), '/cartera?org=1')
})

test('evento de Sentry: el token no aparece en ningún lado y la petición pierde cuerpo y cabeceras', () => {
  const evento = {
    transaction: '/c/SECRETO',
    request: { url: 'https://app.x/c/SECRETO', method: 'GET', headers: { 'user-agent': 'UA', referer: 'https://app.x/c/SECRETO' }, cookies: { a: 'b' } },
    breadcrumbs: [{ category: 'navigation', data: { from: '/c/SECRETO', to: '/c/SECRETO' } }],
    contexts: { trace: { data: { 'url.full': 'https://app.x/c/SECRETO' } } },
    spans: [{ description: 'GET /c/SECRETO' }],
  }
  const limpio = limpiarEventoSentry(evento)
  assert.ok(!JSON.stringify(limpio).includes('SECRETO'))
  assert.deepEqual(limpio.request, { url: 'https://app.x/c/[token]', method: 'GET' })
})

test('código de la liga de contraseña: no sale en la dirección, codificado, en un JSON ni como dato', () => {
  assert.equal(taparToken('https://app.x/restablecer#token_hash=SECRETO'), 'https://app.x/restablecer#token_hash=[token]')
  assert.equal(taparToken('/restablecer?a=1&token_hash=pkce_SECRETO&type=recovery'), '/restablecer?a=1&token_hash=[token]&type=recovery')
  assert.equal(taparToken('/login?ir=%2Frestablecer%23token_hash%3DSECRETO%26x%3D1'), '/login?ir=%2Frestablecer%23token_hash%3D[token]%26x%3D1')
  const evento = {
    message: 'falló {"token_hash":"SECRETO"}',
    request: { url: 'https://app.x/restablecer#token_hash=SECRETO', method: 'GET', headers: { referer: 'https://app.x/restablecer#token_hash=SECRETO' } },
    breadcrumbs: [{ category: 'navigation', data: { from: '/restablecer#token_hash=SECRETO', to: '/restablecer' } }],
    contexts: { trace: { data: { 'url.full': 'https://app.x/restablecer#token_hash=SECRETO' } } },
    extra: { token_hash: 'SECRETO', cuerpo: JSON.stringify({ x: JSON.stringify({ token_hash: 'SECRETO' }) }) },
  }
  const limpio = limpiarEventoSentry(evento)
  assert.ok(!JSON.stringify(limpio).includes('SECRETO'))
  assert.equal(limpio.request.method, 'GET')
  assert.ok(!JSON.stringify(limpiarBreadcrumb({ data: { to: '/restablecer#token_hash=SECRETO' } })).includes('SECRETO'))
  assert.equal(taparToken('falta token_hash'), 'falta token_hash')
})

test('evento de la API de envío: sin cuerpo, query, cabeceras ni cookies', () => {
  const evento = {
    request: { url: 'https://app.x/api/cuestionarios/enviar', method: 'POST', data: '{"token":"COD","respuestas":{}}', query_string: 'a=1', headers: { 'x-forwarded-for': '1.2.3.4' } },
  }
  assert.deepEqual(limpiarEventoSentry(evento).request, { url: 'https://app.x/api/cuestionarios/enviar', method: 'POST' })
})

test('un evento de otra ruta conserva su petición', () => {
  const evento = { request: { url: 'https://app.x/cartera', method: 'GET', headers: { a: 'b' } } }
  assert.deepEqual(limpiarEventoSentry(evento), evento)
})

test('breadcrumb de fetch a la API de envío: sólo url, método y estado', () => {
  const miga = { category: 'fetch', data: { url: '/api/cuestionarios/enviar', method: 'POST', status_code: 200, request_body_size: 900 } }
  assert.deepEqual(limpiarBreadcrumb(miga).data, { url: '/api/cuestionarios/enviar', method: 'POST', status_code: 200 })
  assert.ok(!JSON.stringify(limpiarBreadcrumb({ message: 'nav /c/SECRETO' })).includes('SECRETO'))
})

function almacenEnMemoria(): Almacen & { datos: Map<string, string> } {
  const datos = new Map<string, string>()
  return {
    datos,
    getItem: (k) => datos.get(k) ?? null,
    setItem: (k, v) => { datos.set(k, v) },
    removeItem: (k) => { datos.delete(k) },
  }
}

test('borrador local: guarda sólo datos generales y respuestas, y se borra', () => {
  const a = almacenEnMemoria()
  const b = { datosGenerales: { grupo: 'litigio' }, respuestas: { 1: 'nunca' } }
  assert.equal(guardarBorrador(a, 'cuest:k', b), true)
  assert.deepEqual(JSON.parse(a.datos.get('cuest:k') ?? ''), { v: 1, ...b })
  assert.deepEqual(leerBorrador(a, 'cuest:k'), b)
  borrarBorrador(a, 'cuest:k')
  assert.equal(a.datos.size, 0)
  assert.deepEqual(leerBorrador(a, 'cuest:k'), { datosGenerales: {}, respuestas: {} })
})

test('borrador local: basura, sin almacén o almacén que lanza no rompen nada', () => {
  const a = almacenEnMemoria()
  a.datos.set('cuest:k', '{roto')
  assert.deepEqual(leerBorrador(a, 'cuest:k'), { datosGenerales: {}, respuestas: {} })
  assert.deepEqual(leerBorrador(null, 'cuest:k'), { datosGenerales: {}, respuestas: {} })
  const lleno: Almacen = { getItem: () => null, setItem: () => { throw new Error('cuota') }, removeItem: () => { throw new Error('x') } }
  assert.equal(guardarBorrador(lleno, 'cuest:k', { datosGenerales: {}, respuestas: {} }), false)
  assert.doesNotThrow(() => borrarBorrador(lleno, 'cuest:k'))
})
