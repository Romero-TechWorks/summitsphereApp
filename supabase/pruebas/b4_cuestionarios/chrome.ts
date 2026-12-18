/**
 * Chrome (Chromium) sin ventana, manejado por el protocolo de DevTools, para
 * imprimir a PDF los documentos de B4 **apretando el botón «Imprimir» de la
 * pantalla** [TW-CESARROEL · B4]. Sin dependencias: `WebSocket` de node 22.
 *
 * Abre la página con las cookies de la sesión, aprieta el botón (gesto de
 * usuario), toma la ventana `about:blank` que abre la app, espera la fuente y
 * la imprime con `Page.printToPDF` (`preferCSSPageSize`: el tamaño carta, los
 * márgenes y el pie salen de la `@page` del documento, no de Chrome).
 *
 * Es código de PRUEBA: no lo importa la app. Sólo contra `npm run dev` local.
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

type Json = Record<string, unknown>
interface Mensaje { id?: number; method?: string; params?: Json; result?: Json; error?: { message: string }; sessionId?: string }

export interface Chrome {
  /**
   * El texto VISIBLE de `ruta` ya pintada (el armazón del dashboard pinta en el
   * navegador: por HTTP sólo llega la carga RSC). Espera el contenido de la
   * página o la pantalla de «no existe».
   */
  leer(ruta: string, cookies: string): Promise<string>
  /** Imprime `ruta` a `pdf`. Devuelve datos de la ventana impresa. */
  imprimir(ruta: string, cookies: string, pdf: string, antes?: string): Promise<{ documentos: number; fuente: boolean; texto: string }>
  cerrar(): Promise<void>
}

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function abrirChrome(base: string, binario = process.env.CHROME ?? 'chromium'): Promise<Chrome> {
  const perfil = mkdtempSync(join(tmpdir(), 'b4-chrome-'))
  const proceso = spawn(binario, [
    '--headless', '--no-sandbox', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--remote-debugging-port=0', `--user-data-dir=${perfil}`, 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] })
  const wsUrl = await new Promise<string>((resolver, rechazar) => {
    let buf = ''
    const t = setTimeout(() => rechazar(new Error('Chrome no arrancó')), 20000)
    proceso.stderr.on('data', (d: Buffer) => {
      buf += d.toString()
      const m = /DevTools listening on (ws:\/\/\S+)/.exec(buf)
      if (m) { clearTimeout(t); resolver(m[1]) }
    })
  })
  const ws = new WebSocket(wsUrl)
  await new Promise((r, e) => { ws.onopen = r; ws.onerror = e })
  let siguiente = 1
  const pendientes = new Map<number, { ok: (v: Json) => void; mal: (e: Error) => void }>()
  const oyentes: ((m: Mensaje) => void)[] = []
  ws.onmessage = (ev) => {
    const m = JSON.parse(String(ev.data)) as Mensaje
    if (m.id && pendientes.has(m.id)) {
      const p = pendientes.get(m.id)!
      pendientes.delete(m.id)
      if (m.error) p.mal(new Error(m.error.message)); else p.ok(m.result ?? {})
    } else for (const o of oyentes) o(m)
  }
  const enviar = (method: string, params: Json = {}, sessionId?: string): Promise<Json> => new Promise((ok, mal) => {
    const id = siguiente++
    pendientes.set(id, { ok, mal })
    ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }))
  })
  const evaluar = async (sessionId: string, expresion: string, gesto = false): Promise<unknown> => {
    const r = await enviar('Runtime.evaluate', { expression: expresion, awaitPromise: true, returnByValue: true, userGesture: gesto }, sessionId)
    return (r.result as { value?: unknown } | undefined)?.value
  }
  const hasta = async (sessionId: string, expresion: string, ms = 90000) => {
    const fin = Date.now() + ms
    while (Date.now() < fin) {
      try { if (await evaluar(sessionId, expresion)) return } catch { /* la página aún navega */ }
      await espera(500)
    }
    throw new Error(`No se cumplió a tiempo: ${expresion}`)
  }

  await enviar('Target.setDiscoverTargets', { discover: true })

  /** Pestaña nueva con SÓLO las cookies de esta sesión (se borran las de antes). */
  const pestana = async (ruta: string, cookies: string) => {
    const { targetId } = await enviar('Target.createTarget', { url: 'about:blank' }) as { targetId: string }
    const { sessionId } = await enviar('Target.attachToTarget', { targetId, flatten: true }) as { sessionId: string }
    await enviar('Network.enable', {}, sessionId)
    await enviar('Network.clearBrowserCookies', {}, sessionId)
    await enviar('Network.setCookies', {
      cookies: cookies.split('; ').map((c) => {
        const i = c.indexOf('=')
        return { name: c.slice(0, i), value: c.slice(i + 1), url: base }
      }),
    }, sessionId)
    await enviar('Page.enable', {}, sessionId)
    await enviar('Page.navigate', { url: `${base}${ruta}` }, sessionId)
    return { targetId, sessionId }
  }

  return {
    async leer(ruta, cookies) {
      const { targetId, sessionId } = await pestana(ruta, cookies)
      try {
        await hasta(sessionId, `!!document.querySelector('.contenido-pagina h1, .contenido-pagina h2') || document.body.innerText.includes('Esta pantalla no existe')`)
        await espera(300)
        return String(await evaluar(sessionId, 'document.body.innerText'))
      } finally {
        await enviar('Target.closeTarget', { targetId })
      }
    },
    async imprimir(ruta, cookies, pdf, antes) {
      const { targetId, sessionId } = await pestana(ruta, cookies)
      // Hidratado: el botón existe y React ya le puso su manejador.
      await hasta(sessionId, `(() => { const b = document.querySelector('[data-imprimir] button'); return !!b && Object.keys(b).some((k) => k.startsWith('__reactProps')) })()`)
      if (antes) await evaluar(sessionId, antes)

      const nueva = new Promise<string>((resolver) => {
        const o = (m: Mensaje) => {
          const info = m.params?.targetInfo as { targetId: string; type: string; openerId?: string } | undefined
          if (m.method === 'Target.targetCreated' && info?.type === 'page' && info.openerId === targetId) {
            oyentes.splice(oyentes.indexOf(o), 1)
            resolver(info.targetId)
          }
        }
        oyentes.push(o)
      })
      await evaluar(sessionId, `document.querySelector('[data-imprimir] button').click()`, true)
      const popupId = await Promise.race([nueva, espera(20000).then(() => { throw new Error('El botón no abrió la ventana de impresión') })])
      const { sessionId: s2 } = await enviar('Target.attachToTarget', { targetId: popupId, flatten: true }) as { sessionId: string }
      await hasta(s2, `document.readyState === 'complete' && document.querySelectorAll('.roel-doc').length > 0`)
      await evaluar(s2, 'document.fonts.ready.then(() => true)')
      await espera(500)
      const fuente = await evaluar(s2, `document.fonts.check('11pt "TeX Gyre Schola"') && [...document.fonts].some((f) => f.family.includes('TeX Gyre Schola') && f.status === 'loaded')`) === true
      const documentos = Number(await evaluar(s2, `document.querySelectorAll('.roel-doc').length`))
      const texto = String(await evaluar(s2, 'document.body.innerText'))
      const r = await enviar('Page.printToPDF', { preferCSSPageSize: true, printBackground: true, displayHeaderFooter: false }, s2) as { data: string }
      writeFileSync(pdf, Buffer.from(r.data, 'base64'))
      await enviar('Target.closeTarget', { targetId: popupId })
      await enviar('Target.closeTarget', { targetId })
      return { documentos, fuente, texto }
    },
    async cerrar() {
      ws.close()
      proceso.kill()
      await espera(300)
      rmSync(perfil, { recursive: true, force: true })
    },
  }
}
