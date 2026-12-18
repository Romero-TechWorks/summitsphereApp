/**
 * Punta a punta de B5 (el ensayo) contra el Supabase LOCAL y `npm run dev`
 * [TW-CESARROEL · B5]. Se corre con `punta_a_punta.sh` (ver ahí las
 * variables). Nunca contra la base real.
 *
 * Hace lo mismo que el guion `CR06`, en el mismo orden:
 *   1. Una cuenta de pruebas (socio, `es_dev`) que es también la lectora de la
 *      Guía I de la organización de demostración.
 *   2. Por el panel: Guía III con 14 códigos (14 convocados) y Guía I con la
 *      lista de `generar.ts --lista` (12 personas); se abren las dos.
 *   3. El archivo de credenciales con el formato que da el panel; `generar.ts`
 *      (el comando real) arma el `.sql`; se corre con psql como `postgres`,
 *      igual que el editor SQL de Supabase.
 *   4. Las 2 + 2 «a mano» por `POST /api/cuestionarios/enviar` (Turnstile de
 *      prueba): Guía III una en B y otra en C; Guía I Prueba Once y Prueba Doce.
 *   5. Panel abierto (sólo participación), se cierran, panel cerrado, informe,
 *      constancias y contestados; con MUESTRAS, los 3 PDF con Chrome.
 * Y los candados: correr el `.sql` dos veces aborta («ya tiene respuestas»),
 * y uno armado para una organización con `es_demo = false` aborta sin
 * escribir nada.
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { isDeepStrictEqual } from 'node:util'
import { join } from 'node:path'
import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../../../src/types/database.ts'
import { calificar } from '../../../src/lib/cuestionarios/calificador.ts'
import { hashCredencial } from '../../../src/lib/cuestionarios/credencial.ts'
import { normalizarCodigo } from '../../../src/lib/cuestionarios/codigos.ts'
import { promedioTexto } from '../../../src/lib/cuestionarios/informes/formato.ts'
import { TEXTOS_INFORMES } from '../../../src/lib/cuestionarios/informes/textos.ts'
import type { PeticionPanel } from '../../../src/lib/cuestionarios/panel.ts'
import { conSegundoFactor, cookies, panelHttp } from '../b3_cuestionarios/sesionHttp.ts'
import type { RespuestaPanel } from '../b3_cuestionarios/sesionHttp.ts'
import { abrirChrome } from '../b4_cuestionarios/chrome.ts'
import type { Chrome } from '../b4_cuestionarios/chrome.ts'
import {
  CATALOGOS_GR1, CATALOGOS_GR3, ENVIOS_GR1, ENVIOS_GR3, GR1, GR3, PERSONAS_MANUALES_GR1,
  informeDe, listaPersonal, respuestaGr1, respuestaManualGr3,
} from './ensayo.ts'

type Cliente = SupabaseClient<Database>
const { API_URL, ANON_KEY, SERVICE_KEY, AQUI } = process.env as Record<string, string>
const BASE = process.env.BASE ?? 'http://localhost:3000'
const BD = process.env.BD ?? 'supabase_db_cuestb5'
const MUESTRAS = process.env.MUESTRAS ?? ''
const DEMO = '00000000-0000-0000-0000-0000000000b5'
const REAL = '00000000-0000-0000-0000-0000000000f5'
const DUMMY = 'XXXX.DUMMY.TOKEN.XXXX' // lo acepta la secreta de prueba de Cloudflare
const CLAVE = 'Prueba-b5-local-2026'

let ok = 0
let falla = 0
const es = (t: string, real: unknown, esperado: unknown) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) { ok++; console.log(`OK    ${t}`) }
  else { falla++; console.log(`FALLA ${t} (esperaba ${JSON.stringify(esperado)}, salió ${JSON.stringify(real)})`) }
}

/** psql como `postgres` (lo mismo que el editor SQL de Supabase). Con `tolerar`, devuelve el error en vez de lanzar. */
function sql(consulta: string, tolerar = false): string {
  try {
    return execFileSync('docker', ['exec', '-i', BD, 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-Atq'],
      { input: consulta, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim()
  } catch (e) {
    if (!tolerar) throw e
    return `ERROR: ${String((e as { stderr?: string }).stderr ?? '')}`
  }
}

const admin: Cliente = createClient<Database>(API_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })

async function cuenta(correo: string): Promise<string> {
  const { data, error } = await admin.auth.admin.createUser({ email: correo, password: CLAVE, email_confirm: true })
  if (error || !data.user) throw new Error(`No se creó ${correo}: ${error?.message}`)
  return data.user.id
}

const panel = (c: Cliente, p: PeticionPanel): Promise<RespuestaPanel> => panelHttp(BASE, API_URL, c, p)
const idDe = (r: RespuestaPanel) => (r.cuerpo.ok && 'id' in r.cuerpo ? r.cuerpo.id! : '')

async function enviar(cuerpo: unknown): Promise<number> {
  const r = await fetch(`${BASE}/api/cuestionarios/enviar`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) })
  return r.status
}

/** `generar.ts`, el comando real. Devuelve lo que imprime. */
function generar(gr1: string, gr3: string, credenciales: string, salida: string): string {
  return execFileSync('node', ['--no-warnings', join(AQUI, 'generar.ts'), '--gr1', gr1, '--gr3', gr3, '--credenciales', credenciales, '--salida', salida], { encoding: 'utf8' })
}

let chrome: Chrome | null = null

async function principal() {
  const tmp = mkdtempSync(join(tmpdir(), 'b5-ensayo-'))
  console.log('== siembra (idempotente)')
  sql(`delete from public.cuest_respuestas where org_id in ('${DEMO}', '${REAL}');
       delete from public.cuest_aplicaciones where org_id in ('${DEMO}', '${REAL}');
       delete from public.cuest_lectores_gr1 where org_id = '${DEMO}';
       delete from auth.users where email like '%@b5.prueba';
       insert into public.organizaciones (id, razon_social, estado) values
         ('${DEMO}', 'Organización de demostración (B5)', 'activo'),
         ('${REAL}', 'Organización REAL (B5, prueba del candado)', 'activo')
       on conflict (id) do nothing;
       update public.organizaciones set es_demo = true  where id = '${DEMO}';
       update public.organizaciones set es_demo = false where id = '${REAL}';`)
  const charlesId = await cuenta('charles@b5.prueba')
  sql(`update public.usuarios set rol = 'socio', es_dev = true, activo = true, nombre = 'Charles (prueba B5)' where id = '${charlesId}';
       insert into public.cuest_lectores_gr1 (org_id, usuario_id) values ('${DEMO}', '${charlesId}');`)
  const charles = createClient<Database>(API_URL, ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
  const { error: eEntrar } = await charles.auth.signInWithPassword({ email: 'charles@b5.prueba', password: CLAVE })
  if (eEntrar) throw new Error(`No entró la cuenta de pruebas: ${eEntrar.message}`)
  await conSegundoFactor(charles, admin)
  chrome = await abrirChrome(BASE)
  const ver = async (ruta: string) => (await chrome!.leer(ruta, await cookies(API_URL, charles))).replace(/\s+/g, ' ')

  console.log('== CR06 paso 2: crear las dos aplicaciones y bajar las credenciales')
  const g3 = idDe(await panel(charles, { accion: 'crear', org_id: DEMO, definicion_id: 'nom035-gr3@1', preajuste: 'cesar-roel', periodo_inicio: '2026-12-01', periodo_fin: '2026-12-19' }))
  const gen = await panel(charles, { accion: 'generar_codigos', aplicacion_id: g3, cantidad: 14 })
  const codigos = gen.cuerpo.ok && 'codigos' in gen.cuerpo ? gen.cuerpo.codigos : []
  es('Guía III: 14 códigos y abierta con 14 convocados', [codigos.length, (await panel(charles, { accion: 'abrir', aplicacion_id: g3, total_convocado: 14 })).status], [14, 200])
  const g1 = idDe(await panel(charles, { accion: 'crear', org_id: DEMO, definicion_id: 'nom035-gr1@1', preajuste: 'cesar-roel', periodo_inicio: '2026-12-01', periodo_fin: '2026-12-19' }))
  const carga = await panel(charles, { accion: 'cargar_personal', aplicacion_id: g1, lista: listaPersonal() })
  const links = carga.cuerpo.ok && 'personas' in carga.cuerpo ? carga.cuerpo.personas : []
  es('Guía I: la lista de generar.ts --lista carga 12 personas y se abre', [links.length, (await panel(charles, { accion: 'abrir', aplicacion_id: g1 })).status], [12, 200])

  console.log('== CR06 paso 3: el archivo de credenciales, generar.ts y el .sql')
  // Tal como sale del panel: «Copiar todos (nombre y link)» y «Ver los códigos».
  const credenciales = join(tmp, 'credenciales.txt')
  writeFileSync(credenciales, `# Guía I\n${links.map((l) => `${l.nombre}\t${l.link}`).join('\n')}\n\n# Guía III\n${codigos.join(' · ')}\n`)
  const salida = join(tmp, 'ensayo.sql')
  const consola = generar(g1, g3, credenciales, salida)
  const ensayo = readFileSync(salida, 'utf8')
  const sobrantes = (consola.match(/Sin usar \(para \/c\): ([^.]+)\./)?.[1] ?? '').split(', ').map((c) => normalizarCodigo(c)!)
  es('generar.ts deja 2 códigos y 2 links para /c', [sobrantes.length, consola.includes('Para contestar por /c: Prueba Once, Prueba Doce.')], [2, true])
  es('el .sql sólo escribe con cuest_enviar (ningún insert/update/delete)', [/\b(insert|update|delete)\s+(into\s+)?public\./i.test(ensayo), (ensayo.match(/perform public\.cuest_enviar\(/g) ?? []).length, (ensayo.match(/cuest_enviar\(v_/g) ?? []).length], [false, 22, 22])
  const primerEnvio = ensayo.indexOf('perform public.cuest_enviar(')
  es('los candados van antes del primer envío y dentro del mismo bloque do', [ensayo.indexOf('es_demo') < primerEnvio, ensayo.lastIndexOf('ya tiene respuestas') < primerEnvio, ensayo.indexOf('do $ensayo$') < primerEnvio, (ensayo.match(/\$ensayo\$/g) ?? []).length], [true, true, true, 2])
  const corrida = sql(ensayo, true)
  es('el .sql corre sin error', corrida.startsWith('ERROR'), false)
  es('el resumen del .sql dice 10 y 12', corrida.split('\n').map((r) => r.split('|').slice(0, 1).concat(r.split('|').slice(-1)).join('=')).sort(), ['Guía III=12', 'Guía I=10'].sort())

  console.log('== las calificaciones guardadas son las del calificador')
  const filas = JSON.parse(sql(`select coalesce(json_agg(json_build_object('apl', aplicacion_id, 'dg', datos_generales, 'r', respuestas, 'c', calificacion, 'p', participante_id, 'ct', consentimiento_texto, 'f', folio)), '[]') from public.cuest_respuestas where aplicacion_id in ('${g1}', '${g3}')`)) as { apl: string; dg: Record<string, string>; r: Record<string, string>; c: unknown; p: string | null; ct: string | null; f: string }[]
  const recalculada = filas.map((f) => {
    const gr1 = f.apl === g1
    const c = calificar(gr1 ? GR1 : GR3, { datosGenerales: f.dg, respuestas: f.r, ...(gr1 ? { consentimiento: true } : {}) }, gr1 ? CATALOGOS_GR1 : CATALOGOS_GR3)
    return c.ok && isDeepStrictEqual(JSON.parse(JSON.stringify(c.resultado)), f.c)
  })
  es('22 filas y cada calificación guardada = calificar() sobre lo guardado', [filas.length, recalculada.every(Boolean)], [22, true])
  const g3filas = filas.filter((f) => f.apl === g3)
  es('Guía III: sin persona ni consentimiento; folio de 12 hex', [g3filas.every((f) => f.p === null && f.ct === null), g3filas.every((f) => /^[0-9A-F]{12}$/.test(f.f))], [true, true])
  es('Guía III: cuest_codigos sin columnas de hora; respuestas con sólo el día', sql(`select string_agg(column_name, ',' order by column_name) from information_schema.columns where table_schema = 'public' and table_name = 'cuest_codigos'`), 'aplicacion_id,codigo_hash,id,identidad,org_id,usado')
  const niveles = g3filas.map((f) => (f.c as { cfinal: { nivel: { id: string } } }).cfinal.nivel.id)
  es('Guía III: los 5 niveles en la calificación final (2·3·3·2·2)', ['nulo', 'bajo', 'medio', 'alto', 'muy_alto'].map((n) => niveles.filter((x) => x === n).length), [2, 3, 3, 2, 2])

  console.log('== candado: no se siembra dos veces')
  const otra = sql(ensayo, true)
  es('segunda corrida: aborta por «ya tiene respuestas»', [otra.startsWith('ERROR'), otra.includes('ya tiene respuestas')], [true, true])
  es('y no escribió nada', sql(`select count(*) from public.cuest_respuestas where aplicacion_id in ('${g1}', '${g3}')`), '22')

  console.log('== CR06 paso 4: las 2 + 2 a mano por /c (API real, Turnstile de prueba)')
  const manual3 = [respuestaManualGr3('B'), respuestaManualGr3('C')]
  const est3 = []
  for (const [i, m] of manual3.entries()) est3.push(await enviar({ token: sobrantes[i], datosGenerales: m.datosGenerales, respuestas: m.respuestas, turnstile: DUMMY }))
  const est1 = []
  for (const p of PERSONAS_MANUALES_GR1) {
    const l = links.find((x) => x.nombre === p.nombre)!
    const m = respuestaGr1(p)
    est1.push(await enviar({ token: l.link.slice(l.link.indexOf('/c/') + 3), datosGenerales: m.datosGenerales, respuestas: m.respuestas, consentimiento: { aceptado: true, nombre: p.nombre }, turnstile: DUMMY }))
  }
  es('las 2 de la Guía III y las 2 de la Guía I entran', [...est3, ...est1], [200, 200, 200, 200])

  console.log('== CR06 paso 5: panel con las aplicaciones abiertas')
  const esperado = informeDe([...ENVIOS_GR3, ...manual3])
  if (!esperado.publicable) throw new Error('el ensayo debía ser publicable')
  const t3a = await ver(`/cumplimiento/cuestionarios/${g3}/resultados`)
  es('Guía III abierta: sólo participación (14 de 14, 100 %), sin promedios ni grupos',
    [/Convocados 14/i.test(t3a), /Contestaron 14/i.test(t3a), /Participaci[oó]n 100/i.test(t3a), t3a.includes(TEXTOS_INFORMES.soloCerrada), t3a.includes('Calificación final promedio'), /Litigio|Consultor|Recepci/.test(t3a)],
    [true, true, true, true, false, false])
  const t1a = await ver(`/cumplimiento/cuestionarios/${g1}/resultados`)
  es('Guía I abierta (lectora): 5 de 12 requieren', t1a.includes('5 de 12 requieren valoración clínica'), true)

  es('se cierran las dos', [(await panel(charles, { accion: 'cerrar', aplicacion_id: g3, confirmo: true })).status, (await panel(charles, { accion: 'cerrar', aplicacion_id: g1, confirmo: true })).status], [200, 200])

  console.log('== panel con las aplicaciones cerradas')
  const t3c = await ver(`/cumplimiento/cuestionarios/${g3}/resultados`)
  es('cerrada: calificación final promedio de gr3.ts', t3c.includes(`Calificación final promedio: ${promedioTexto(esperado.centro.final.promedio)}`), true)
  es('cerrada: sólo «Litigio…» (A, 6) visible; B (5) oculto por complemento y C (3) oculto',
    [t3c.includes('Litigio, Amparos y Asistentes'), /Consultor[ií]a y Contact/.test(t3c), /Recepci[oó]n y Archivo/.test(t3c), t3c.includes(TEXTOS_INFORMES.gruposOcultos)],
    [true, false, false, true])
  const corte = esperado.cortes.find((c) => c.campo === 'grupo')!
  es('lo que calcula gr3.ts para el ensayo: un grupo visible con 6', corte.grupos.map((g) => [g.valor, g.agregado.respuestas]), [['litigio', 6]])
  const ti = await ver(`/cumplimiento/cuestionarios/${g3}/informe`)
  es('informe: 14 convocados, 14 recibidos, 100.0 %, periodo', ti.includes('14 14 100.0 % 01/12/2026 al 19/12/2026'), true)
  es('informe: distribución 2 · 3 · 3 · 4 · 2', [ti.includes(`Número de trabajadores ${esperado.distribucion.map((d) => d.numero).join(' ')}`), esperado.distribucion.map((d) => d.numero)], [true, [2, 3, 3, 4, 2]])
  es('informe: sin grupos B ni C', [/Consultor[ií]a y Contact/.test(ti), /Recepci[oó]n y Archivo/.test(ti)], [false, false])
  const t1c = await ver(`/cumplimiento/cuestionarios/${g1}/resultados`)
  const requieren = [...ENVIOS_GR1, respuestaGr1(PERSONAS_MANUALES_GR1[0]), respuestaGr1(PERSONAS_MANUALES_GR1[1])].filter((x) => x.calificacion.requiereValoracion).map((x) => x.nombre)
  es('Guía I cerrada: 5 de 12 y quiénes', [t1c.includes('5 de 12 requieren valoración clínica'), requieren], [true, ['Prueba Cuatro', 'Prueba Cinco', 'Prueba Seis', 'Prueba Siete', 'Prueba Once']])
  const tk = await ver(`/cumplimiento/cuestionarios/${g1}/constancias`)
  es('constancias: las 5 que requieren y nadie más', [requieren.every((n) => tk.includes(`Nombre ${n}`)), ['Prueba Uno', 'Prueba Ocho', 'Prueba Doce'].some((n) => tk.includes(`Nombre ${n}`))], [true, false])

  if (MUESTRAS) {
    console.log('== PDF con Chrome (botón «Imprimir»)')
    mkdirSync(MUESTRAS, { recursive: true })
    try {
      const galleta = await cookies(API_URL, charles)
      const teclear = `(() => { const set = (i, v) => { const el = document.querySelectorAll('section input')[i]; const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; s.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }; set(0, 'SGI-INF-2026-90'); set(1, '19-Dic-2026'); set(2, '0');
        const abrir = window.open; window.open = (...a) => { const w = abrir.apply(window, a); if (w) w.print = () => {}; return w }; return true })()`
      const todas = `(() => { const sel = document.querySelector('section select'); const o = [...sel.options].find((x) => x.text.startsWith('Todas')); const s = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; s.call(sel, o.value); sel.dispatchEvent(new Event('change', { bubbles: true }))
        return new Promise((ok) => { const t = setInterval(() => { if (document.querySelectorAll('[data-vista-documento] .roel-doc').length > 0 && !document.querySelector('[data-imprimir] button').disabled) { clearInterval(t); ok(true) } }, 200) }) })()`
      const docs = [
        ['informe-centro-de-trabajo.pdf', `/cumplimiento/cuestionarios/${g3}/informe`, 1, teclear],
        ['constancias-de-canalizacion.pdf', `/cumplimiento/cuestionarios/${g1}/constancias`, 5, teclear],
        ['cuestionarios-contestados.pdf', `/cumplimiento/cuestionarios/${g1}/contestados`, 12, `${teclear};${todas}`],
      ] as const
      for (const [archivo, ruta, n, antes] of docs) {
        const r = await chrome!.imprimir(ruta, galleta, join(MUESTRAS, archivo), antes)
        es(`${archivo}: ${n} documento(s), con TeX Gyre Schola`, [r.documentos, r.fuente], [n, true])
      }
    } catch (e) {
      es('imprimir con Chrome', e instanceof Error ? e.message : String(e), 'sin error')
    }
  }

  console.log('== candado negativo: organización con es_demo = false')
  // Aplicaciones de una organización REAL, armadas a mano en la base local con
  // credenciales válidas: sin el candado, el .sql SÍ podría escribir.
  const tokens = ENVIOS_GR1.map((_, i) => `token-real-b5-${i}`)
  const codReal = Array.from({ length: 12 }, (_, i) => `B5RE${String(i).padStart(8, '0')}`.replace(/[ILOU]/g, '0'))
  const r1 = sql(`insert into public.cuest_aplicaciones (org_id, definicion_id, catalogos) values ('${REAL}', 'nom035-gr1@1', '${JSON.stringify(CATALOGOS_GR1)}'::jsonb) returning id`)
  const r3 = sql(`insert into public.cuest_aplicaciones (org_id, definicion_id, catalogos) values ('${REAL}', 'nom035-gr3@1', '${JSON.stringify(CATALOGOS_GR3)}'::jsonb) returning id`)
  sql(`insert into public.cuest_participantes (aplicacion_id, nombre, grupo, token_hash) values
         ${ENVIOS_GR1.map((x, i) => `('${r1}', '${x.nombre}', '${x.datosGenerales.grupo}', '${hashCredencial(tokens[i])}')`).join(',\n')};
       insert into public.cuest_codigos (aplicacion_id, codigo_hash) values ${codReal.map((c) => `('${r3}', '${hashCredencial(c)}')`).join(', ')};
       update public.cuest_aplicaciones set estado = 'abierta' where id in ('${r1}', '${r3}');`)
  const credReal = join(tmp, 'credenciales-real.txt')
  writeFileSync(credReal, `${ENVIOS_GR1.map((x, i) => `${x.nombre}\thttps://app.ejemplo/c/${tokens[i]}`).join('\n')}\n${codReal.join(' · ')}\n`)
  const salidaReal = join(tmp, 'ensayo-real.sql')
  generar(r1, r3, credReal, salidaReal)
  const negativo = sql(readFileSync(salidaReal, 'utf8'), true)
  es('el .sql contra la organización real aborta por es_demo', [negativo.startsWith('ERROR'), negativo.includes('NO es de demostración')], [true, true])
  es('y no escribió nada: 0 respuestas, 0 códigos usados, 0 contestaron',
    sql(`select (select count(*) from public.cuest_respuestas where org_id = '${REAL}') || ',' || (select count(*) from public.cuest_codigos where aplicacion_id = '${r3}' and usado) || ',' || (select count(*) from public.cuest_participantes where aplicacion_id = '${r1}' and estado = 'contesto')`),
    '0,0,0')
  // Contraprueba: la misma organización marcada de demostración sí siembra (el candado era lo único que frenaba).
  sql(`update public.organizaciones set es_demo = true where id = '${REAL}'`)
  const contra = sql(readFileSync(salidaReal, 'utf8'), true)
  es('contraprueba: con es_demo = true el mismo .sql sí entra (22)', [contra.startsWith('ERROR'), sql(`select count(*) from public.cuest_respuestas where org_id = '${REAL}'`)], [false, '22'])

  console.log('== candado: aplicación cerrada')
  const cerrada = sql(ensayo, true)
  es('el .sql del ensayo con las aplicaciones ya cerradas aborta («no abierta»)', [cerrada.startsWith('ERROR'), cerrada.includes('no abierta')], [true, true])

  await chrome?.cerrar()
  rmSync(tmp, { recursive: true, force: true })
  console.log(`== Resultado: ${ok} OK · ${falla} FALLA`)
  process.exit(falla === 0 ? 0 : 1)
}

principal().catch(async (e) => {
  console.error('Error de la prueba:', e instanceof Error ? e.message : e)
  await chrome?.cerrar()
  process.exit(2)
})
