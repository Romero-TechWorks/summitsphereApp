/**
 * Punta a punta de B3 contra el Supabase LOCAL y `npm run dev` [TW-CESARROEL · B3].
 * Se corre con `punta_a_punta.sh` (ver ahí las variables). Nunca contra la base real.
 *
 * Las acciones del panel van por HTTP a `POST /api/cuestionarios/panel`, con
 * las cookies de sesión de cada cuenta (el socio con segundo factor): pasan por
 * `src/proxy.ts`, la ruta y `panelServidor.ts`, con el `qrcode` real. Los QR de
 * la hoja se leen con `qr.ts` (sin dependencias) y se comparan con su link.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../../../src/types/database.ts'
import { hashCredencial } from '../../../src/lib/cuestionarios/credencial.ts'
import { normalizarCodigo } from '../../../src/lib/cuestionarios/codigos.ts'
import type { PeticionPanel } from '../../../src/lib/cuestionarios/panel.ts'
import { conSegundoFactor, panelHttp } from './sesionHttp.ts'
import type { RespuestaPanel } from './sesionHttp.ts'
import { qrsDeHtml } from './qr.ts'

type Cliente = SupabaseClient<Database>
const { API_URL, ANON_KEY, SERVICE_KEY, BASE, BD, AQUI, LOG_DEV } = process.env as Record<string, string>
const DEMO = '00000000-0000-0000-0000-0000000000d3'
const OTRA = '00000000-0000-0000-0000-0000000000d4'
const DUMMY = 'XXXX.DUMMY.TOKEN.XXXX' // lo acepta la secreta de prueba de Cloudflare
const NO_DISP = 'Este link no está disponible'
const CLAVE = 'Prueba-b3-local-2026'

let ok = 0
let falla = 0
const bien = (t: string) => { ok++; console.log(`OK    ${t}`) }
const mal = (t: string) => { falla++; console.log(`FALLA ${t}`) }
const es = (t: string, real: unknown, esperado: unknown) =>
  JSON.stringify(real) === JSON.stringify(esperado) ? bien(t) : mal(`${t} (esperaba ${JSON.stringify(esperado)}, salió ${JSON.stringify(real)})`)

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

const panel = (c: Cliente, p: PeticionPanel | Record<string, unknown>): Promise<RespuestaPanel> => panelHttp(BASE, API_URL, c, p)

async function http(ruta: string, init?: RequestInit): Promise<{ status: number; texto: string; cabeceras: Headers }> {
  const r = await fetch(`${BASE}${ruta}`, { redirect: 'manual', ...init })
  return { status: r.status, texto: await r.text(), cabeceras: r.headers }
}

function cuerpoEnvio(guia: 'gr1' | 'gr3', token: string, nombre = 'Ana Prueba'): string {
  return execFileSync('node', ['--no-warnings', `${AQUI}/../b2_cuestionarios/cuerpos.ts`, guia, token, DUMMY], { encoding: 'utf8' })
    .replace(/Ana Prueba/g, nombre)
}
const enviar = async (cuerpo: string) => (await http('/api/cuestionarios/enviar', {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: cuerpo,
})).status

/** ¿Aparece el texto en alguna fila de cuest_* o de audit_logs? */
function enLaBase(texto: string): number {
  const t = texto.replace(/'/g, "''")
  return Number(sql(`select count(*) from (
      select row_to_json(x)::text f from public.cuest_participantes x union all
      select row_to_json(x)::text from public.cuest_codigos x union all
      select row_to_json(x)::text from public.cuest_aplicaciones x union all
      select row_to_json(x)::text from public.cuest_respuestas x union all
      select row_to_json(x)::text from public.audit_logs x) z where f like '%${t}%'`))
}

async function principal() {
  console.log('== siembra (idempotente)')
  sql(`delete from public.cuest_respuestas where org_id in ('${DEMO}','${OTRA}');
       delete from public.cuest_aplicaciones where org_id in ('${DEMO}','${OTRA}');
       delete from public.cuest_lectores_gr1 where org_id in ('${DEMO}','${OTRA}');
       delete from public.usuarios_organizaciones where org_id in ('${DEMO}','${OTRA}');
       delete from auth.users where email like '%@b3.prueba';`)
  const ids = {
    manuel: await cuenta('manuel@b3.prueba'),
    consultor: await cuenta('consultor@b3.prueba'),
    inactivo: await cuenta('inactivo@b3.prueba'),
  }
  sql(readFileSync(`${AQUI}/10_siembra.sql`, 'utf8'), ids)
  const manuel = await sesion('manuel@b3.prueba')
  await conSegundoFactor(manuel, admin) // es socio: el guard le exige aal2
  const consultor = await sesion('consultor@b3.prueba')
  const inactivo = await sesion('inactivo@b3.prueba')

  console.log('== crear (borrador)')
  const c1 = await panel(manuel, { accion: 'crear', org_id: DEMO, definicion_id: 'nom035-gr1@1', preajuste: 'cesar-roel', periodo_inicio: '2026-12-10', periodo_fin: '2026-12-20' })
  const c3 = await panel(manuel, { accion: 'crear', org_id: DEMO, definicion_id: 'nom035-gr3@1', preajuste: 'cesar-roel' })
  const cOtra = await panel(manuel, { accion: 'crear', org_id: OTRA, definicion_id: 'nom035-gr3@1', preajuste: 'cesar-roel' })
  const gr1 = c1.cuerpo.ok && 'id' in c1.cuerpo ? c1.cuerpo.id! : ''
  const gr3 = c3.cuerpo.ok && 'id' in c3.cuerpo ? c3.cuerpo.id! : ''
  const otra = cOtra.cuerpo.ok && 'id' in cOtra.cuerpo ? cOtra.cuerpo.id! : ''
  es('crear Guía I, Guía III y una en otra organización', [c1.status, c3.status, cOtra.status], [200, 200, 200])
  es('identidad y catálogos requeridos salen de la definición',
    sql(`select string_agg(identidad || ':' || array_to_string(catalogos_requeridos, ',') || ':' || estado, ' ' order by identidad desc) from cuest_aplicaciones where id in ('${gr1}','${gr3}')`),
    'nominativo:grupos:borrador anonimo:grupos,tipos_puesto,antiguedad:borrador')
  es('el consultor no crea en una organización que no tiene asignada',
    (await panel(consultor, { accion: 'crear', org_id: OTRA, definicion_id: 'nom035-gr3@1', preajuste: 'cesar-roel' })).status, 403)

  console.log('== la ruta HTTP')
  es('la respuesta del panel va con Cache-Control: no-store', c1.cabeceras.get('cache-control'), 'no-store')
  es('sin JSON: 415', (await panelHttp(BASE, API_URL, manuel, { accion: 'borrar', aplicacion_id: otra }, { tipo: 'text/plain' })).status, 415)
  es('Origin de otro sitio: 403', (await panelHttp(BASE, API_URL, manuel, { accion: 'borrar', aplicacion_id: otra }, { origen: 'https://otro.ejemplo' })).status, 403)
  const socioSinFactor = await sesion('manuel@b3.prueba')
  const sinFactor = await panel(socioSinFactor, { accion: 'borrar', aplicacion_id: otra })
  es('socio sin segundo factor: el guard lo manda a /mfa', [sinFactor.status, (sinFactor.cabeceras.get('location') ?? '').includes('/mfa')], [307, true])
  es('nada se borró con esos rechazos', sql(`select count(*) from cuest_aplicaciones where id = '${otra}'`), '1')

  console.log('== permisos (antes de service_role)')
  const LISTA = 'Ana Prueba, Abogada, litigio, ana@b3.prueba\nBeto Prueba; Pasante; Corresponsalía; 5512345678\nCarla Prueba\tAsistente\tFinanzas, Recursos Humanos y TI\t'
  es('consultor sin lectura de la Guía I: no carga personal', (await panel(consultor, { accion: 'cargar_personal', aplicacion_id: gr1, lista: LISTA })).status, 403)
  es('usuario inactivo: rechazado', (await panel(inactivo, { accion: 'generar_codigos', aplicacion_id: gr3, cantidad: 2 })).status, 403)
  es('otra organización: no existe para el consultor', (await panel(consultor, { accion: 'generar_codigos', aplicacion_id: otra, cantidad: 2 })).status, 404)
  es('nada se escribió con los rechazos', sql(`select count(*) from cuest_participantes where org_id in ('${DEMO}','${OTRA}')`) + '/' + sql(`select count(*) from cuest_codigos where org_id in ('${DEMO}','${OTRA}')`), '0/0')
  const directo = await consultor.from('cuest_participantes').insert({ aplicacion_id: gr1, org_id: DEMO, nombre: 'X', token_hash: 'a'.repeat(64) })
  es('el consultor tampoco inserta personal directo contra la base', directo.error?.code ?? 'sin error', '42501')

  console.log('== Guía I: personal y links')
  const carga = await panel(manuel, { accion: 'cargar_personal', aplicacion_id: gr1, lista: LISTA })
  const links = carga.cuerpo.ok && 'personas' in carga.cuerpo ? carga.cuerpo.personas : []
  es('el lector carga 3 personas y recibe 3 links', [carga.status, links.length], [200, 3])
  const tokens = links.map((l) => l.link.slice(`${BASE}/c/`.length))
  es('los links son /c/<43 caracteres base64url>', tokens.every((t) => /^[A-Za-z0-9_-]{43}$/.test(t)), true)
  es('en la base sólo los hashes', tokens.map((t) => sql(`select count(*) from cuest_participantes where token_hash = '${hashCredencial(t)}'`)), ['1', '1', '1'])
  es('ningún token en claro en cuest_* ni audit_logs', tokens.map(enLaBase), [0, 0, 0])
  es('el consultor no ve al personal', (await consultor.from('cuest_participantes').select('id').eq('aplicacion_id', gr1)).data?.length ?? -1, 0)
  es('grupos guardados como valor del catálogo', sql(`select string_agg(grupo, ',' order by nombre) from cuest_participantes where aplicacion_id = '${gr1}'`), 'litigio,corresponsalia,finanzas')

  console.log('== Guía III: códigos y hoja')
  const gen = await panel(manuel, { accion: 'generar_codigos', aplicacion_id: gr3, cantidad: 6 })
  const hoja = gen.cuerpo.ok && 'html' in gen.cuerpo ? gen.cuerpo : null
  es('6 códigos XXXX-XXXX-XXXX', [gen.status, hoja?.codigos.length, hoja?.codigos.every((c) => /^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){2}$/.test(c))], [200, 6, true])
  const canon = (hoja?.codigos ?? []).map((c) => normalizarCodigo(c)!)
  es('en la base sólo el hash de la forma canónica', canon.map((c) => sql(`select count(*) from cuest_codigos where codigo_hash = '${hashCredencial(c)}'`)), Array(6).fill('1'))
  es('ningún código en claro (con o sin guiones) en la base', [...canon, ...(hoja?.codigos ?? [])].map(enLaBase).every((n) => n === 0), true)
  es('cuest_codigos sin columna de persona ni de hora',
    sql(`select string_agg(column_name, ',' order by column_name) from information_schema.columns where table_schema = 'public' and table_name = 'cuest_codigos'`),
    'aplicacion_id,codigo_hash,id,identidad,org_id,usado')
  es('la hoja: carta, 6 recortes, link /c/<canónico> de cada uno, 4 pasos',
    [/size: letter/.test(hoja?.html ?? ''), (hoja?.html.match(/class="recorte"/g) ?? []).length, canon.every((c) => hoja?.html.includes(`${BASE}/c/${c}`)), (hoja?.html.match(/<li>/g) ?? []).length],
    [true, 6, true, 24])
  const leidos = qrsDeHtml(hoja?.html ?? '')
  es('los 6 QR son reales y cada uno lleva a <origen>/c/<su código canónico>', leidos, canon.map((c) => `${BASE}/c/${c}`))

  console.log('== abrir')
  es('abrir Guía III sin decir total: total = 6', [(await panel(manuel, { accion: 'abrir', aplicacion_id: gr3 })).status, sql(`select total_convocado || estado from cuest_aplicaciones where id = '${gr3}'`)], [200, '6abierta'])
  es('abrir Guía I con total tecleado 3', [(await panel(consultor, { accion: 'abrir', aplicacion_id: gr1, total_convocado: 3 })).status, sql(`select total_convocado || estado from cuest_aplicaciones where id = '${gr1}'`)], [200, '3abierta'])
  const cambiaCat = await manuel.from('cuest_aplicaciones').update({ catalogos: {} }).eq('id', gr3).select('id')
  es('trigger: abierta no cambia catálogos', cambiaCat.error?.code ?? 'sin error', '42501')
  const cambiaTot = await manuel.from('cuest_aplicaciones').update({ total_convocado: 99 }).eq('id', gr3).select('id')
  es('trigger: abierta no cambia convocados', cambiaTot.error?.code ?? 'sin error', '42501')
  es('abierta: ya no se generan códigos ni se carga personal',
    [(await panel(manuel, { accion: 'generar_codigos', aplicacion_id: gr3, cantidad: 1 })).status, (await panel(manuel, { accion: 'cargar_personal', aplicacion_id: gr1, lista: 'Dora, X, litigio, y' })).status],
    [409, 409])

  console.log('== contestar (B2)')
  const pagina1 = await http(`/c/${tokens[0]}`)
  es('Guía I: el link abre con el nombre de la persona', [pagina1.status, pagina1.texto.includes('Ana Prueba')], [200, true])
  es('Guía I: se envía por su link', await enviar(cuerpoEnvio('gr1', tokens[0])), 200)
  const teclear = await http('/c')
  es('/c abre sin sesión, con el campo del código', [teclear.status, teclear.texto.includes('Escriba su código')], [200, true])
  es('/c lleva Referrer-Policy no-referrer', teclear.cabeceras.get('referrer-policy'), 'no-referrer')
  const tecleado = hoja!.codigos[0].toLowerCase().replace(/-/g, ' - ')
  const normal = normalizarCodigo(tecleado)
  es(`/c normaliza «${tecleado}»`, normal, canon[0])
  const pagina3 = await http(`/c/${normal}`)
  es('Guía III: /c/<código> abre el cuestionario', [pagina3.status, pagina3.texto.includes('Guía de Referencia III')], [200, true])
  es('Guía III: se envía con el código', await enviar(cuerpoEnvio('gr3', normal!)), 200)

  console.log('== avance')
  const av1 = (await consultor.rpc('cuest_avance', { p_aplicacion: gr1 })).data?.[0]
  const av3 = (await consultor.rpc('cuest_avance', { p_aplicacion: gr3 })).data?.[0]
  es('avance Guía I (consultor): 3 convocados, 1 contestó', [av1?.total_convocado, av1?.participantes, av1?.contestaron], [3, 3, 1])
  es('avance Guía III: 6 convocados, 1 contestó, 1 código usado', [av3?.total_convocado, av3?.contestaron, av3?.codigos, av3?.codigos_usados], [6, 1, 6, 1])
  es('el lector ve quién contestó (sin respuestas)', sql(`select string_agg(nombre || ':' || estado, ',' order by nombre) from cuest_participantes where aplicacion_id = '${gr1}'`), 'Ana Prueba:contesto,Beto Prueba:pendiente,Carla Prueba:pendiente')

  console.log('== regenerar link y reponer códigos')
  const idBeto = sql(`select id from cuest_participantes where aplicacion_id = '${gr1}' and nombre = 'Beto Prueba'`)
  const reg = await panel(manuel, { accion: 'regenerar_link', aplicacion_id: gr1, participante_id: idBeto })
  const nuevoBeto = reg.cuerpo.ok && 'link' in reg.cuerpo ? reg.cuerpo.link.slice(`${BASE}/c/`.length) : ''
  es('regenerar link de Beto', reg.status, 200)
  es('el link viejo de Beto ya no sirve', (await http(`/c/${tokens[1]}`)).texto.includes(NO_DISP), true)
  es('el nuevo sí', (await http(`/c/${nuevoBeto}`)).texto.includes('Beto Prueba'), true)
  const idAna = sql(`select id from cuest_participantes where aplicacion_id = '${gr1}' and nombre = 'Ana Prueba'`)
  es('no se regenera el link de quien ya contestó', (await panel(manuel, { accion: 'regenerar_link', aplicacion_id: gr1, participante_id: idAna })).status, 409)

  const rep = await panel(manuel, { accion: 'reponer_codigos', aplicacion_id: gr3 })
  const repuestos = rep.cuerpo.ok && 'codigos' in rep.cuerpo ? rep.cuerpo : null
  es('reponer: 5 nuevos, 5 invalidados, 0 por reponer, siguen 6 en total (1 usado)',
    [rep.status, repuestos?.codigos.length, repuestos?.invalidados, repuestos?.quedan, sql(`select count(*) || '/' || count(*) filter (where usado) from cuest_codigos where aplicacion_id = '${gr3}'`)],
    [200, 5, 5, 0, '6/1'])
  es('un código viejo no usado deja de servir (página)', (await http(`/c/${canon[1]}`)).texto.includes(NO_DISP), true)
  es('un código viejo no usado deja de servir (envío)', await enviar(cuerpoEnvio('gr3', canon[1])), 404)
  const nuevo = normalizarCodigo(repuestos!.codigos[0])!
  es('la hoja repuesta: 5 QR, cada uno con su código nuevo',
    qrsDeHtml(repuestos?.html ?? ''), (repuestos?.codigos ?? []).map((c) => `${BASE}/c/${normalizarCodigo(c)}`))
  es('un código nuevo sí abre', (await http(`/c/${nuevo}`)).texto.includes('Guía de Referencia III'), true)
  es('fuera de producción: links y hoja marcados de prueba',
    [carga.cuerpo.ok && 'prueba' in carga.cuerpo ? carga.cuerpo.prueba : null, reg.cuerpo.ok && 'prueba' in reg.cuerpo ? reg.cuerpo.prueba : null,
      repuestos?.prueba, (repuestos?.html.match(/Links de prueba: no repartir/g) ?? []).length],
    [true, true, true, 1])

  console.log('== reponer con 1200 códigos (tandas de 500, borrado por id en lotes de 100)')
  const cMasiva = await panel(manuel, { accion: 'crear', org_id: DEMO, definicion_id: 'nom035-gr3@1', preajuste: 'cesar-roel' })
  const masiva = cMasiva.cuerpo.ok && 'id' in cMasiva.cuerpo ? cMasiva.cuerpo.id! : ''
  const viejosMasiva: string[] = []
  for (const n of [500, 500, 200]) {
    const g = await panel(manuel, { accion: 'generar_codigos', aplicacion_id: masiva, cantidad: n })
    if (g.cuerpo.ok && 'codigos' in g.cuerpo) viejosMasiva.push(...g.cuerpo.codigos.map((c) => normalizarCodigo(c)!))
  }
  es('1200 códigos generados', [viejosMasiva.length, sql(`select count(*) from cuest_codigos where aplicacion_id = '${masiva}'`)], [1200, '1200'])
  es('se abre', (await panel(manuel, { accion: 'abrir', aplicacion_id: masiva })).status, 200)
  const idsViejos = sql(`select string_agg(id::text, ',' order by id) from cuest_codigos where aplicacion_id = '${masiva}'`)
  let excluir: string[] = []
  const tandas: unknown[] = []
  const nuevosMasiva: string[] = []
  for (let i = 0; i < 4; i++) {
    const r = await panel(manuel, { accion: 'reponer_codigos', aplicacion_id: masiva, excluir })
    if (r.status === 409) { tandas.push(409); break }
    const b = r.cuerpo.ok && 'codigos' in r.cuerpo ? r.cuerpo : null
    tandas.push([r.status, b?.codigos.length, b?.invalidados, b?.quedan, b?.aviso ?? null])
    excluir = [...excluir, ...(b?.nuevos_ids ?? [])]
    nuevosMasiva.push(...(b?.codigos ?? []).map((c) => normalizarCodigo(c)!))
  }
  es('tandas: 500/700, 500/200, 200/0 y luego ya no hay nada que reponer', tandas,
    [[200, 500, 500, 700, null], [200, 500, 500, 200, null], [200, 200, 200, 0, null], 409])
  es('siguen 1200, ninguno de los viejos vive y los nuevos son los de las hojas',
    [sql(`select count(*) from cuest_codigos where aplicacion_id = '${masiva}'`),
      Number(sql(`select count(*) from cuest_codigos where aplicacion_id = '${masiva}' and id::text = any(string_to_array('${idsViejos}', ','))`)),
      new Set(nuevosMasiva).size,
      nuevosMasiva.filter((_, i) => i % 97 === 0).map((c) => sql(`select count(*) from cuest_codigos where aplicacion_id = '${masiva}' and codigo_hash = '${hashCredencial(c)}'`)).every((n) => n === '1')],
    ['1200', 0, 1200, true])
  const viejosAbren = await Promise.all([viejosMasiva[0], viejosMasiva[700], viejosMasiva[1199]].map(async (c) => (await http(`/c/${c}`)).texto.includes(NO_DISP)))
  es('un código viejo de cada tanda de generación ya no abre (/c/<código>)', viejosAbren, [true, true, true])
  es('el último nuevo sí abre', (await http(`/c/${nuevosMasiva[1199]}`)).texto.includes('Guía de Referencia III'), true)

  console.log('== cerrar')
  const hoyMas5 = sql(`select ((now() at time zone 'America/Mexico_City')::date + interval '5 years')::date`)
  es('cerrar sin confirmar: rechazado', (await panel(manuel, { accion: 'cerrar', aplicacion_id: gr3 })).status, 400)
  es('cerrar Guía III y Guía I', [(await panel(manuel, { accion: 'cerrar', aplicacion_id: gr3, confirmo: true })).status, (await panel(manuel, { accion: 'cerrar', aplicacion_id: gr1, confirmo: true })).status], [200, 200])
  es('conservar_hasta = día del cierre + 5 años', sql(`select string_agg(estado || ':' || conservar_hasta, ',') from cuest_aplicaciones where id in ('${gr1}','${gr3}')`), `cerrada:${hoyMas5},cerrada:${hoyMas5}`)
  es('cerrada: un código nuevo ya no entra', await enviar(cuerpoEnvio('gr3', nuevo)), 404)
  es('cerrada: el link pendiente ya no entra', await enviar(cuerpoEnvio('gr1', nuevoBeto, 'Beto Prueba')), 404)
  const reabrir = await manuel.from('cuest_aplicaciones').update({ estado: 'abierta' }).eq('id', gr3).select('id')
  es('trigger: cerrada no se reabre', reabrir.error?.code ?? 'sin error', '42501')
  es('cerrada: no se repone ni se reabre por el panel',
    [(await panel(manuel, { accion: 'reponer_codigos', aplicacion_id: gr3 })).status, (await panel(manuel, { accion: 'abrir', aplicacion_id: gr3 })).status], [409, 409])
  es('respuestas guardadas: 1 y 1', sql(`select count(*) filter (where identidad='nominativo') || '/' || count(*) filter (where identidad='anonimo') from cuest_respuestas where aplicacion_id in ('${gr1}','${gr3}')`), '1/1')

  console.log('== borrar y bitácora')
  es('una cerrada no se borra', (await panel(manuel, { accion: 'borrar', aplicacion_id: gr3 })).status, 409)
  es('un borrador sí', (await panel(manuel, { accion: 'borrar', aplicacion_id: otra })).status, 200)
  es('audit_logs: renglones del panel con org_id nulo y sin nombres',
    sql(`select count(*) || '/' || count(*) filter (where org_id is null) || '/' || count(*) filter (where contexto like '%Prueba%') from audit_logs where tabla = 'cuest_aplicaciones' and contexto like 'Cuestionarios:%' and registro_id in ('${gr1}','${gr3}')`),
    '4/4/0')
  es('audit_logs: nada de participantes, códigos ni respuestas', sql(`select count(*) from audit_logs where tabla in ('cuest_respuestas','cuest_codigos','cuest_participantes')`), '0')

  console.log('== el guard')
  const panelSinSesion = await http('/cumplimiento/cuestionarios')
  es('/cumplimiento/cuestionarios sin sesión → /login', [panelSinSesion.status, (panelSinSesion.cabeceras.get('location') ?? '').includes('/login')], [307, true])
  const apiSinSesion = await http('/api/cuestionarios/panel', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"accion":"abrir"}' })
  es('POST /api/cuestionarios/panel sin sesión no pasa', [apiSinSesion.status, (apiSinSesion.cabeceras.get('location') ?? '').includes('/login')], [307, true])
  const cartera = await http('/cartera')
  es('/cartera sigue pidiendo sesión (c$ no la abrió)', [cartera.status, (cartera.cabeceras.get('location') ?? '').includes('/login')], [307, true])

  if (LOG_DEV) {
    const log = readFileSync(LOG_DEV, 'utf8').split('\n').filter((l) => !/^\s*(GET|POST) \/c\//.test(l)).join('\n')
    const secretos = [...tokens, nuevoBeto, ...canon, ...(hoja?.codigos ?? []), ...(repuestos?.codigos ?? []), ...viejosMasiva, ...nuevosMasiva]
    es('el log del servidor no contiene links ni códigos', secretos.filter((s) => log.includes(s)).length, 0)
  }

  console.log(`== Resultado: ${ok} OK · ${falla} FALLA`)
  process.exit(falla === 0 ? 0 : 1)
}

principal().catch((e) => { console.error('Error de la prueba:', e instanceof Error ? e.message : e); process.exit(2) })
