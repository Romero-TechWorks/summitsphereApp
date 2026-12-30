/**
 * Un cambio de `dev` guardado sin señal y rechazado al sincronizar [F06·B2 · T46], y cuándo
 * se relee la base después de un rechazo [T50].
 *
 *   node --test supabase/pruebas/f06_b2/cola.test.mjs     (desde summitApp/)
 *
 * Corre `sync.ts`, `cola.ts` y `mutate.ts` de verdad. Sólo se fingen IndexedDB y la
 * respuesta del servidor, con el mensaje que está escrito en la migración.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'

const RAIZ = new URL('../../../', import.meta.url)
const falso = (codigo) => `data:text/javascript,${encodeURIComponent(codigo)}`
const FALSOS = {
  '@/lib/supabase/client': falso('export const createClient = () => globalThis.clienteFalso'),
  './idb': falso(`const m = new Map(), a = (n) => m.get(n) ?? m.set(n, new Map()).get(n)
    export const ALMACEN_COLA = 'outbox', ALMACEN_ADJUNTOS = 'adjuntos', ALMACEN_SUBIDAS = 'subidas'
    export const listarIdb = async (n) => [...a(n).values()]
    export const escribirIdb = async (n, f) => { a(n).set(f.id, f) }
    export const leerIdb = async (n, id) => a(n).get(id)
    export const borrarIdb = async (n, id) => { a(n).delete(id) }`),
}
registerHooks({
  resolve(que, contexto, sigue) {
    if (que in FALSOS) return { url: FALSOS[que], shortCircuit: true }
    const url = que.startsWith('@/') ? new URL(`src/${que.slice(2)}`, RAIZ)
      : que.startsWith('.') && contexto.parentURL?.startsWith('file:') ? new URL(que, contexto.parentURL) : null
    if (url && !existsSync(url) && existsSync(new URL(`${url.href}.ts`))) return sigue(`${url.href}.ts`, contexto)
    return sigue(que, contexto)
  },
})

const migracion = readFileSync(new URL('supabase/migrations/20261229110000_configuracion_de_la_firma.sql', RAIZ), 'utf8')
const MOTIVO = migracion.match(/raise exception '([^']+)'/)?.[1] ?? ''

test('se ve como rechazado, con su motivo, y lo que sigue en la cola sí sale', async () => {
  assert.match(MOTIVO, /cuenta de pruebas/)
  const mandado = []
  const responde = (tabla) => {
    const r = tabla === 'config_firma'
      ? { data: null, error: { code: '42501', message: MOTIVO, details: null, hint: null } }
      : { data: [{ id: 1 }], error: null }
    const paso = { match: () => paso, select: async () => { mandado.push(tabla); return r } }
    return { update: () => paso }
  }
  Object.assign(globalThis, {
    clienteFalso: { auth: { getSession: async () => ({ data: { session: {} } }) }, from: responde },
  })
  const señal = (onLine) => Object.defineProperty(globalThis, 'navigator', { value: { onLine }, configurable: true })

  const { offlineWrite } = await import(new URL('src/lib/offline/mutate.ts', RAIZ).href)
  const { leerCola, leerResumenCola } = await import(new URL('src/lib/offline/cola.ts', RAIZ).href)
  const { sincronizar } = await import(new URL('src/lib/offline/sync.ts', RAIZ).href)
  const guarda = (tabla, etiqueta) => offlineWrite({
    tabla, operacion: 'update', etiqueta, valores: { x: 1 }, filtro: { id: 1 }, online: async () => 'directo', offline: 'espera',
  })

  señal(false)
  assert.equal((await guarda('config_firma', 'Configuración de la firma')).encolado, true)
  await new Promise((r) => setTimeout(r, 5))
  assert.equal((await guarda('riesgos', 'Un riesgo')).encolado, true)

  señal(true)
  const r = await sincronizar({ invalidateQueries: async () => {} })
  assert.deepEqual([r.enviadas, r.fallidas], [1, 1])
  assert.deepEqual(mandado, ['config_firma', 'riesgos'])
  assert.deepEqual(leerResumenCola(), { pendientes: 0, fallidos: 1 })
  assert.deepEqual(leerCola().map((o) => [o.estado, o.etiqueta, o.motivo]),
    [['fallido', 'Configuración de la firma', MOTIVO]])

  // Y no se reintenta sola ni frena lo que se guarde después.
  await sincronizar({ invalidateQueries: async () => {} })
  assert.equal(mandado.length, 2)
  assert.deepEqual(await guarda('riesgos', 'Otro riesgo'), { fila: 'directo', encolado: false })
})

test('tras un rechazo se relee la base, pero no mientras quede algo por salir', async () => {
  const { offlineWrite } = await import(new URL('src/lib/offline/mutate.ts', RAIZ).href)
  const { leerCola, leerResumenCola, reintentarFallidos } = await import(new URL('src/lib/offline/cola.ts', RAIZ).href)
  const { sincronizar } = await import(new URL('src/lib/offline/sync.ts', RAIZ).href)
  const señal = (onLine) => Object.defineProperty(globalThis, 'navigator', { value: { onLine }, configurable: true })
  const espera = () => new Promise((r) => setTimeout(r, 5))
  const guarda = async (tabla) => {
    await offlineWrite({ tabla, operacion: 'update', etiqueta: tabla, valores: { x: 1 }, filtro: { id: 1 }, online: async () => 'directo', offline: 'espera' })
    await espera()
  }
  // Qué contesta el servidor a cada tabla: 'no' lo rechaza, 'corte' no llega.
  let contesta = {}
  globalThis.clienteFalso.from = (tabla) => {
    const paso = {
      match: () => paso,
      select: async () => {
        if (contesta[tabla] === 'corte') return { data: null, error: { code: '', message: 'TypeError: Failed to fetch' } }
        if (contesta[tabla] === 'no') return { data: null, error: { code: '42501', message: MOTIVO } }
        return { data: [{ id: 1 }], error: null }
      },
    }
    return { update: () => paso }
  }
  let lecturas = 0
  const cliente = { invalidateQueries: async () => { lecturas++ } }

  // Sólo un rechazo, sin nada enviado: antes no se releía. El de la prueba anterior sigue ahí.
  contesta = { config_firma: 'no' }
  await reintentarFallidos()
  const solo = await sincronizar(cliente)
  assert.deepEqual([solo.enviadas, solo.fallidas, lecturas], [0, 1, 1])
  assert.equal(leerCola()[0].motivo, MOTIVO)

  // Sin nada que mandar no se relee: corre cada vez que la app vuelve al frente.
  await sincronizar(cliente)
  assert.equal(lecturas, 1)

  // Un rechazo y un corte: lo que no salió sigue en la cola, y no se relee encima.
  señal(false)
  await guarda('riesgos')
  await guarda('procesos')
  señal(true)
  contesta = { riesgos: 'no', procesos: 'corte' }
  const corte = await sincronizar(cliente)
  assert.deepEqual([corte.enviadas, corte.fallidas, lecturas], [0, 1, 1])
  assert.deepEqual(leerResumenCola(), { pendientes: 1, fallidos: 2 })

  // Cuando por fin sale, se relee una vez; los rechazados siguen con su motivo.
  contesta = {}
  const fin = await sincronizar(cliente)
  assert.deepEqual([fin.enviadas, fin.fallidas, lecturas], [1, 0, 2])
  assert.deepEqual(leerCola().map((o) => [o.tabla, o.estado, o.motivo]),
    [['config_firma', 'fallido', MOTIVO], ['riesgos', 'fallido', MOTIVO]])
})
