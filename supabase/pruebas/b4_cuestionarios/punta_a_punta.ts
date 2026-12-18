/**
 * Punta a punta de B4 contra el Supabase LOCAL y `npm run dev` [TW-CESARROEL · B4].
 * Se corre con `punta_a_punta.sh` (ver ahí las variables). Nunca contra la base real.
 *
 * Arma por HTTP, como el navegador (panel de B3 + envío de B2):
 *   - Guía III con 11 respuestas: 8 en «Litigio…» y 3 en «Corresponsalía»;
 *   - otra Guía III con sólo 4 respuestas;
 *   - Guía I con 4 personas, 1 que requiere valoración clínica.
 * Y revisa: el grupo de 3 no aparece en ningún lado; el informe del centro
 * sólo con la aplicación cerrada y ≥ 5; un consultor y un socio que no son
 * lectores no ven la Guía I ni por URL directa; los números de la pantalla
 * son los que calcula `informes/gr3.ts`. Al final imprime los 3 documentos a
 * PDF con Chrome apretando el botón «Imprimir» (`chrome.ts`).
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../../../src/types/database.ts'
import { definiciones } from '../../../src/lib/cuestionarios/definiciones/index.ts'
import { calificar } from '../../../src/lib/cuestionarios/calificador.ts'
import { informeGr3 } from '../../../src/lib/cuestionarios/informes/gr3.ts'
import { promedioTexto } from '../../../src/lib/cuestionarios/informes/formato.ts'
import { TEXTOS_INFORMES } from '../../../src/lib/cuestionarios/informes/textos.ts'
import { normalizarCodigo } from '../../../src/lib/cuestionarios/codigos.ts'
import { catalogosCesarRoel } from '../../../src/lib/cuestionarios/catalogos/cesar-roel.ts'
import type { PeticionPanel } from '../../../src/lib/cuestionarios/panel.ts'
import { conSegundoFactor, cookies, panelHttp } from '../b3_cuestionarios/sesionHttp.ts'
import type { RespuestaPanel } from '../b3_cuestionarios/sesionHttp.ts'
import { abrirChrome } from './chrome.ts'
import type { Chrome } from './chrome.ts'

type Cliente = SupabaseClient<Database>
const { API_URL, ANON_KEY, SERVICE_KEY, AQUI } = process.env as Record<string, string>
const BASE = process.env.BASE ?? 'http://localhost:3000'
const BD = process.env.BD ?? 'supabase_db_cuestb4'
const MUESTRAS = process.env.MUESTRAS ?? ''
const DEMO = '00000000-0000-0000-0000-0000000000b4'
const DUMMY = 'XXXX.DUMMY.TOKEN.XXXX' // lo acepta la secreta de prueba de Cloudflare
const CLAVE = 'Prueba-b4-local-2026'
const GR3 = definiciones['nom035-gr3@1']
const GR1 = definiciones['nom035-gr1@1']

let ok = 0
let falla = 0
const es = (t: string, real: unknown, esperado: unknown) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) { ok++; console.log(`OK    ${t}`) }
  else { falla++; console.log(`FALLA ${t} (esperaba ${JSON.stringify(esperado)}, salió ${JSON.stringify(real)})`) }
}

function sql(consulta: string, vars: Record<string, string> = {}): string {
  const args = ['exec', '-i', BD, 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-Atq']
  for (const [k, v] of Object.entries(vars)) args.push('-v', `${k}=${v}`)
  return execFileSync('docker', args, { input: consulta, encoding: 'utf8' }).trim()
}

const admin: Cliente = createClient<Database>(API_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })

async function cuenta(correo: string): Promise<string> {
  const { data, error } = await admin.auth.admin.createUser({ email: correo, password: CLAVE, email_confirm: true })
  if (error || !data.user) throw new Error(`No se creó ${correo}: ${error?.message}`)
  return data.user.id
}

async function sesion(correo: string): Promise<Cliente> {
  const c = createClient<Database>(API_URL, ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
  const { error } = await c.auth.signInWithPassword({ email: correo, password: CLAVE })
  if (error) throw new Error(`No entró ${correo}: ${error.message}`)
  return c
}

const panel = (c: Cliente, p: PeticionPanel): Promise<RespuestaPanel> => panelHttp(BASE, API_URL, c, p)
const idDe = (r: RespuestaPanel) => (r.cuerpo.ok && 'id' in r.cuerpo ? r.cuerpo.id! : '')

async function pagina(ruta: string, c: Cliente): Promise<{ status: number; texto: string }> {
  const r = await fetch(`${BASE}${ruta}`, { redirect: 'manual', headers: { cookie: await cookies(API_URL, c) } })
  return { status: r.status, texto: await r.text() }
}

async function enviar(cuerpo: unknown): Promise<number> {
  const r = await fetch(`${BASE}/api/cuestionarios/enviar`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) })
  return r.status
}

/** Guía III: la persona `k` contesta la opción `(k + j) % 5` en el ítem j (variedad de niveles). */
function respuestasGr3(k: number): Record<string, string> {
  const opciones = GR3.escalas.escala5!.opciones.map((o) => o.valor)
  const r: Record<string, string> = {}
  let j = 0
  for (const s of GR3.secciones) {
    if (s.filtro) r[s.filtro.id] = 'si'
    for (const p of s.preguntas) r[p.id] = opciones[(k * 2 + (j++ % 3)) % 5]
  }
  return r
}

/** Guía I: `requiere` = un «Sí» en I.1 y en II.1; si no, todo «No» en la Sección I. */
function respuestasGr1(requiere: boolean): Record<string, string> {
  const r: Record<string, string> = {}
  for (const s of GR1.secciones) {
    if (s.id === 'I') s.preguntas.forEach((p, i) => { r[p.id] = requiere && i === 0 ? 'si' : 'no' })
    else if (requiere) s.preguntas.forEach((p, i) => { r[p.id] = s.id === 'II' && i === 0 ? 'si' : 'no' })
  }
  return r
}

let chrome: Chrome | null = null
/** El texto VISIBLE de la página ya pintada en Chrome, con los espacios normalizados. */
async function ver(ruta: string, c: Cliente): Promise<string> {
  return (await chrome!.leer(ruta, await cookies(API_URL, c))).replace(/\s+/g, ' ')
}
/** `notFound()`: 404, o la pantalla de 404 si la respuesta ya iba en streaming (sale con 200). */
const es404 = (r: { status: number; texto: string }) => r.status === 404 || r.texto.includes('NEXT_HTTP_ERROR_FALLBACK;404')
/** El código HTTP real de esas respuestas 404 (se informa; ver la entrega de B4 it. 2, menor 1). */
const codigos404: number[] = []

async function principal() {
  console.log('== siembra (idempotente)')
  sql(`delete from public.cuest_respuestas where org_id = '${DEMO}';
       delete from public.cuest_aplicaciones where org_id = '${DEMO}';
       delete from public.cuest_lectores_gr1 where org_id = '${DEMO}';
       delete from public.usuarios_organizaciones where org_id = '${DEMO}';
       delete from auth.users where email like '%@b4.prueba';`)
  const ids = { manuel: await cuenta('manuel@b4.prueba'), socio2: await cuenta('socio2@b4.prueba'), consultor: await cuenta('consultor@b4.prueba') }
  sql(readFileSync(`${AQUI}/10_siembra.sql`, 'utf8'), ids)
  const manuel = await sesion('manuel@b4.prueba')
  await conSegundoFactor(manuel, admin)
  const socio2 = await sesion('socio2@b4.prueba')
  await conSegundoFactor(socio2, admin)
  const consultor = await sesion('consultor@b4.prueba')
  chrome = await abrirChrome(BASE)

  console.log('== Guía III: 11 respuestas (8 + 3)')
  const g3 = idDe(await panel(manuel, { accion: 'crear', org_id: DEMO, definicion_id: 'nom035-gr3@1', preajuste: 'cesar-roel', periodo_inicio: '2026-12-01', periodo_fin: '2026-12-12' }))
  const gen = await panel(manuel, { accion: 'generar_codigos', aplicacion_id: g3, cantidad: 12 })
  const codigos = (gen.cuerpo.ok && 'codigos' in gen.cuerpo ? gen.cuerpo.codigos : []).map((c) => normalizarCodigo(c)!)
  es('12 códigos y abrir con 12 convocados', [codigos.length, (await panel(manuel, { accion: 'abrir', aplicacion_id: g3, total_convocado: 12 })).status], [12, 200])
  // 8 en litigio (5 profesional + 3 operativo), 3 en corresponsalía (2 operativo + 1 supervisor); todos «más de 3 años».
  const personas3 = [
    ...Array.from({ length: 8 }, (_, k) => ({ grupo: 'litigio', tipo_puesto: k < 5 ? 'profesional' : 'operativo', antiguedad: 'mas_3', k })),
    ...Array.from({ length: 3 }, (_, k) => ({ grupo: 'corresponsalia', tipo_puesto: k < 2 ? 'operativo' : 'supervisor', antiguedad: 'mas_3', k: k + 8 })),
  ]
  const estados: number[] = []
  for (const [i, p] of personas3.entries()) {
    const { k, ...datosGenerales } = p
    estados.push(await enviar({ token: codigos[i], datosGenerales, respuestas: respuestasGr3(k), turnstile: DUMMY }))
  }
  es('las 11 respuestas entran', estados, Array(11).fill(200))

  // Lo esperado, calculado aparte con la lógica pura sobre lo que se mandó.
  const esperado = informeGr3(GR3, personas3.map(({ k, ...dg }) => {
    const c = calificar(GR3, { datosGenerales: dg, respuestas: respuestasGr3(k) }, catalogosCesarRoel)
    if (!c.ok) throw new Error('respuesta inválida en la prueba')
    return { datos_generales: dg, calificacion: c.resultado }
  }), catalogosCesarRoel)
  if (!esperado.publicable) throw new Error('el caso de prueba debía ser publicable')

  const r3 = await pagina(`/cumplimiento/cuestionarios/${g3}/resultados`, manuel)
  const t3 = await ver(`/cumplimiento/cuestionarios/${g3}/resultados`, manuel)
  es('resultados Guía III (socio, abierta): carga', r3.status, 200)
  // H1 (B4 it. 2): abierta, sólo la participación; el servidor ni lee las filas, así que la carga tampoco las trae.
  es('abierta: sólo participación, sin promedios ni distribución (pantalla y carga)',
    [t3.includes('se ven cuando la aplicación esté cerrada'), /Contestaron/i.test(t3), t3.includes('Calificación final promedio'), /promedio"|"distribucion"|"cortes"/.test(r3.texto)],
    [true, true, false, false])
  es('abierta: ningún nombre de categoría en la página', esperado.centro.categorias.some((c) => t3.includes(c.nombre) || r3.texto.includes(c.nombre)), false)
  es('el informe del centro aún no (abierta)', (await ver(`/cumplimiento/cuestionarios/${g3}/informe`, manuel)).includes('sólo se genera con la aplicación cerrada'), true)

  const c3 = await ver(`/cumplimiento/cuestionarios/${g3}/resultados`, consultor)
  es('el consultor no ve resultados de la Guía III (sólo socios)', [c3.includes('sólo los ven los socios'), c3.includes('Calificación final promedio')], [true, false])

  es('cerrar la Guía III', (await panel(manuel, { accion: 'cerrar', aplicacion_id: g3, confirmo: true })).status, 200)
  const r3c = await pagina(`/cumplimiento/cuestionarios/${g3}/resultados`, manuel)
  const t3c = await ver(`/cumplimiento/cuestionarios/${g3}/resultados`, manuel)
  es('cerrada: muestra la calificación final promedio que calcula gr3.ts', t3c.includes(`Calificación final promedio: ${promedioTexto(esperado.centro.final.promedio)}`), true)
  es('cerrada: muestra el promedio de cada categoría', esperado.centro.categorias.every((c) => t3c.includes(`${c.nombre} ${promedioTexto(c.promedio)} ${c.nivel.etiqueta}`)), true)
  es('el grupo de 3 (Corresponsalía) no aparece en ningún lado (ni en la carga ni en pantalla)', [/Corresponsal/i.test(r3c.texto), /Corresponsal/i.test(t3c)], [false, false])
  es('el grupo de 8 tampoco (con el total se deduciría el de 3)', t3c.includes('Litigio, Amparos y Asistentes'), false)
  // H2 (B4 it. 2): sólo el corte por grupo; ni tipo de puesto ni antigüedad, ni en pantalla ni en la carga.
  es('sin cortes por tipo de puesto ni por antigüedad (pantalla y carga)',
    ['Operativo / apoyo', 'Profesional o técnico', 'Supervisor, coordinador', 'Más de 3 años', 'mas_3', 'tipo_puesto', 'antiguedad'].some((x) => t3c.includes(x) || r3c.texto.includes(x)), false)
  es('ningún folio en la página', sql(`select folio from cuest_respuestas where aplicacion_id = '${g3}'`).split('\n').some((f) => r3c.texto.includes(f)), false)
  const inf = await pagina(`/cumplimiento/cuestionarios/${g3}/informe`, manuel)
  const ti = await ver(`/cumplimiento/cuestionarios/${g3}/informe`, manuel)
  es('informe del centro (cerrada): carga con la sección 4', [inf.status, ti.includes('4. RESULTADOS DEL CENTRO DE TRABAJO')], [200, true])
  es('informe: convocados 12, recibidos 11, 91.7 %, periodo', ti.includes('12 11 91.7 % 01/12/2026 al 12/12/2026'), true)
  es('informe: distribución por nivel igual a gr3.ts', ti.includes(`Número de trabajadores ${esperado.distribucion.map((d) => d.numero).join(' ')}`), true)
  es('informe: sin Corresponsalía ni folios', [/Corresponsal/i.test(inf.texto) || /Corresponsal/i.test(ti), sql(`select folio from cuest_respuestas where aplicacion_id = '${g3}'`).split('\n').some((f) => inf.texto.includes(f))], [false, false])
  es('informe: Elaboró prellenado con Manuel García', ti.includes('Nombre: Manuel García'), true)
  es('informe: nota del método bajo la tabla de categorías y dominios', ti.includes(TEXTOS_INFORMES.notaMetodo), true)
  es('informe como consultor: no hay datos', (await ver(`/cumplimiento/cuestionarios/${g3}/informe`, consultor)).includes('Personal convocado'), false)

  console.log('== Guía III con 4 respuestas')
  const g4 = idDe(await panel(manuel, { accion: 'crear', org_id: DEMO, definicion_id: 'nom035-gr3@1', preajuste: 'cesar-roel' }))
  const gen4 = await panel(manuel, { accion: 'generar_codigos', aplicacion_id: g4, cantidad: 4 })
  const cod4 = (gen4.cuerpo.ok && 'codigos' in gen4.cuerpo ? gen4.cuerpo.codigos : []).map((c) => normalizarCodigo(c)!)
  await panel(manuel, { accion: 'abrir', aplicacion_id: g4 })
  for (const [i, c] of cod4.entries()) await enviar({ token: c, datosGenerales: { grupo: 'litigio', tipo_puesto: 'profesional', antiguedad: 'mas_3' }, respuestas: respuestasGr3(i), turnstile: DUMMY })
  await panel(manuel, { accion: 'cerrar', aplicacion_id: g4, confirmo: true })
  const r4 = await ver(`/cumplimiento/cuestionarios/${g4}/resultados`, manuel)
  es('4 respuestas: «Menos de 5», sin resultados', [r4.includes('Menos de 5'), r4.includes('Calificación final promedio'), r4.includes('Hay menos de 5 respuestas')], [true, false, true])
  const i4 = await ver(`/cumplimiento/cuestionarios/${g4}/informe`, manuel)
  es('4 respuestas: el informe no se genera y lo dice', [i4.includes('no se puede generar'), i4.includes('Personal convocado')], [true, false])

  console.log('== Guía I: 4 personas, 1 requiere')
  const g1 = idDe(await panel(manuel, { accion: 'crear', org_id: DEMO, definicion_id: 'nom035-gr1@1', preajuste: 'cesar-roel', periodo_inicio: '2026-12-01', periodo_fin: '2026-12-12' }))
  const LISTA = 'Ana Canal, Abogada, litigio, a@b4.prueba\nBeto Bien, Pasante, litigio, b@b4.prueba\nCarla Bien, Asistente, corresponsalia, c@b4.prueba\nDaniel Bien, Gerente, gerencias, d@b4.prueba'
  const carga = await panel(manuel, { accion: 'cargar_personal', aplicacion_id: g1, lista: LISTA })
  const links = carga.cuerpo.ok && 'personas' in carga.cuerpo ? carga.cuerpo.personas : []
  await panel(manuel, { accion: 'abrir', aplicacion_id: g1 })
  const nombres = ['Ana Canal', 'Beto Bien', 'Carla Bien', 'Daniel Bien']
  const env1: number[] = []
  for (const [i, nombre] of nombres.entries()) {
    const l = links.find((x) => x.nombre === nombre)!
    const token = l.link.slice(`${BASE}/c/`.length)
    env1.push(await enviar({
      token, datosGenerales: { nombre, puesto: 'Puesto', grupo: 'litigio' }, respuestas: respuestasGr1(i === 0),
      consentimiento: { aceptado: true, nombre }, turnstile: DUMMY,
    }))
  }
  es('las 4 respuestas de la Guía I entran', env1, [200, 200, 200, 200])

  const tl1 = await ver(`/cumplimiento/cuestionarios/${g1}/resultados`, manuel)
  es('lector: ve a las 4 personas y quién requiere', [nombres.every((n) => tl1.includes(n)), tl1.includes('1 de 4 requieren valoración clínica'), tl1.includes('Ana Canal REQUIERE valoración clínica')], [true, true, true])
  const k1 = await pagina(`/cumplimiento/cuestionarios/${g1}/constancias`, manuel)
  const tk1 = await ver(`/cumplimiento/cuestionarios/${g1}/constancias`, manuel)
  es('lector: constancias sólo de Ana', [k1.status, tk1.includes('Nombre Ana Canal'), ['Beto Bien', 'Carla Bien', 'Daniel Bien'].some((n) => k1.texto.includes(n))], [200, true, false])
  es('constancia sin respuestas ni puntajes', [k1.texto.includes('Asaltos?'), / de [0-9]/.test(tk1), tk1.includes('REQUIERE valoración clínica')], [false, false, true])
  const q1 = await pagina(`/cumplimiento/cuestionarios/${g1}/contestados`, manuel)
  // Menor 3 (B4 it. 2): la carga de la página lleva los nombres, no las respuestas (ni folios ni consentimientos).
  const folios1 = sql(`select folio from cuest_respuestas where aplicacion_id = '${g1}'`).split('\n').filter(Boolean)
  es('lector: contestados manda sólo los nombres; ninguna respuesta viaja sin pedirla',
    [q1.status, nombres.every((n) => q1.texto.includes(n)), folios1.length, folios1.some((f) => q1.texto.includes(f)), q1.texto.includes('consentimiento_')],
    [200, true, 4, false, false])

  for (const [quien, c] of [['consultor', consultor], ['socio que no es lector', socio2]] as const) {
    const r = await pagina(`/cumplimiento/cuestionarios/${g1}/resultados`, c)
    const tr = await ver(`/cumplimiento/cuestionarios/${g1}/resultados`, c)
    es(`${quien}: resultados de la Guía I sin nombres ni resultado`, [r.status, nombres.some((n) => r.texto.includes(n) || tr.includes(n)), tr.includes('requieren valoración')], [200, false, false])
    for (const ruta of ['constancias', 'contestados']) {
      const d = await pagina(`/cumplimiento/cuestionarios/${g1}/${ruta}`, c)
      const td = await ver(`/cumplimiento/cuestionarios/${g1}/${ruta}`, c)
      es(`${quien}: /${ruta} por URL directa → pantalla 404 («Esta pantalla no existe») y sin nombres`, [es404(d), td.includes('Esta pantalla no existe'), nombres.some((n) => d.texto.includes(n))], [true, true, false])
      codigos404.push(d.status)
    }
    const directo = await c.from('cuest_respuestas').select('id').eq('aplicacion_id', g1)
    es(`${quien}: la base tampoco le da las respuestas de la Guía I`, directo.data?.length ?? -1, 0)
  }

  if (MUESTRAS) {
    console.log('== PDF con Chrome (botón «Imprimir»)')
    mkdirSync(MUESTRAS, { recursive: true })
    try {
      const galleta = await cookies(API_URL, manuel)
      // Lo que se teclea en el formulario antes de imprimir.
      const teclear = `(() => { const set = (i, v) => { const el = document.querySelectorAll('section input')[i]; const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; s.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }; set(0, 'SGI-INF-2026-01'); set(1, '17-Dic-2026'); set(2, '0');
        // Chrome sin ventana no tiene diálogo: \`print()\` de la ventana nueva se cambia por nada y el PDF lo
        // saca \`Page.printToPDF\` (chrome.ts). Todo lo demás es el código del botón, tal cual.
        const abrir = window.open; window.open = (...a) => { const w = abrir.apply(window, a); if (w) w.print = () => {}; return w }; return true })()`
      // Una sola persona: la vista previa trae sólo a Ana (la Server Function devuelve sólo a quien se elige).
      const elegir = (texto: string) => `(() => { const sel = document.querySelector('section select'); const o = [...sel.options].find((x) => x.text.startsWith(${JSON.stringify(texto)})); const s = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; s.call(sel, o.value); sel.dispatchEvent(new Event('change', { bubbles: true }))
        return new Promise((ok) => { const t = setInterval(() => { if (document.querySelectorAll('[data-vista-documento] .roel-doc').length > 0 && !document.querySelector('[data-imprimir] button').disabled) { clearInterval(t); ok(true) } }, 200) }) })()`
      const una = await chrome!.imprimir(`/cumplimiento/cuestionarios/${g1}/contestados`, galleta, `${MUESTRAS}/.una-persona.pdf`, `${teclear};${elegir('Ana Canal')}`)
      es('contestados: eligiendo a Ana, sólo su cuestionario (y ningún otro nombre)', [una.documentos, una.texto.includes('Ana Canal'), ['Beto Bien', 'Carla Bien', 'Daniel Bien'].some((n) => una.texto.includes(n))], [1, true, false])
      rmSync(`${MUESTRAS}/.una-persona.pdf`, { force: true })
      const docs = [
        ['informe-centro-de-trabajo.pdf', `/cumplimiento/cuestionarios/${g3}/informe`, 1],
        ['constancia-de-canalizacion.pdf', `/cumplimiento/cuestionarios/${g1}/constancias`, 1],
        ['cuestionario-contestado.pdf', `/cumplimiento/cuestionarios/${g1}/contestados`, 4],
      ] as const
      for (const [archivo, ruta, n] of docs) {
        const antes = archivo.startsWith('cuestionario') ? `${teclear};${elegir('Todas')}` : teclear
        const r = await chrome!.imprimir(ruta, galleta, `${MUESTRAS}/${archivo}`, antes)
        es(`${archivo}: ${n} documento(s), con TeX Gyre Schola cargada`, [r.documentos, r.fuente], [n, true])
      }
    } catch (e) {
      es('imprimir con Chrome', e instanceof Error ? e.message : String(e), 'sin error')
    }
  }
  await chrome?.cerrar()

  console.log(`-- código HTTP de las pantallas 404: ${[...new Set(codigos404)].join(', ')} (200 = 404 dentro del streaming)`)
  console.log(`== Resultado: ${ok} OK · ${falla} FALLA`)
  process.exit(falla === 0 ? 0 : 1)
}

principal().catch(async (e) => {
  console.error('Error de la prueba:', e instanceof Error ? e.message : e)
  await chrome?.cerrar()
  process.exit(2)
})
