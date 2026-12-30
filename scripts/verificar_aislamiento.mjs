// Prueba de aislamiento contra servicios de verdad                       [F06·B1 · T36]
//
// Entra como cada persona sembrada, con su contraseña y su segundo factor, e intenta por
// HTTP leer, crear, cambiar, borrar y mudar lo de otra empresa. También comprueba que lo
// permitido funciona: una prueba que rechaza todo no vale.
//
// No se corre suelta: `bash supabase/pruebas/f06_b1/aislamiento.sh` levanta la pila local
// y desechable, le pasa las direcciones y las llaves de esa corrida, y la apaga.
//
// Lo que cada quien puede está escrito A MANO en PERSONAS, ESCRIBE y FUNCIONES, y no se
// deduce de la base: si se dedujera, un candado roto cambiaría también lo esperado. Por
// eso una tabla, una función o una persona nueva hace fallar la prueba hasta declararla.
//
// Las escrituras de tablas y funciones van con `Prefer: tx=rollback`: PostgREST responde
// lo que habría pasado y no guarda nada, así un candado roto no ensucia lo que sigue.

import { spawn } from 'node:child_process'
import { createHash, createHmac } from 'node:crypto'

// ═══ Sólo contra esta máquina ═══════════════════════════════════════════════
const E = {}
for (const v of ['AUTH', 'REST', 'STORAGE', 'BD', 'SECRETO', 'ANON', 'SERVICIO', 'CLAVE']) {
  E[v] = process.env[`AISLA_${v}`] ?? ''
  if (!E[v]) aborta(`falta AISLA_${v}: esta prueba la corre supabase/pruebas/f06_b1/aislamiento.sh`)
}
for (const v of ['AUTH', 'REST', 'STORAGE']) {
  const u = URL.canParse(E[v]) ? new URL(E[v]) : null
  if (!u || u.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(u.hostname)) aborta(`AISLA_${v} no es una dirección de esta máquina`)
}
if (!/^[a-z0-9][a-z0-9_.-]*$/i.test(E.BD)) aborta('AISLA_BD tiene que ser el nombre de un contenedor')
if (process.env.DOCKER_HOST && !process.env.DOCKER_HOST.startsWith('unix://')) aborta('Docker no es el de esta máquina')

function aborta(motivo) {
  console.error(`FALLA no se corre: ${motivo}`)
  process.exit(2)
}

// ═══ Quién es quién, escrito a mano ═════════════════════════════════════════
// edita / lee: empresas. `cliente`: [empresa, rol]. A, B y Z son de consultoría; P, Q y
// W, de plataforma; D, de la partición de pruebas.
const REALES = ['A', 'B', 'Z']
const PERSONAS = {
  socio: { rol: 'socio', edita: REALES },
  socio_2: { rol: 'socio', edita: REALES },
  socio_dev: { rol: 'socio', dev: true, edita: ['D'] },
  socio_baja: { rol: 'socio', baja: true },
  consultor: { rol: 'consultor', edita: ['A', 'B'] },
  consultor_dev: { rol: 'consultor', dev: true, edita: ['D'] },
  consultor_baja: { rol: 'consultor', baja: true },
  consultor_p: { rol: 'consultor' },
  sin_asignar: { rol: 'consultor' },
  lectura: { rol: 'consultor', lee: ['A'] },
  mixto: { rol: 'consultor', edita: ['A'], lee: ['B'] },
  auditor: { rol: 'auditor', edita: ['A'] },
  administracion: { rol: 'administracion', edita: ['B'] },
  cli_admin: { rol: 'cliente', cliente: ['A', 'administrador'] },
  cli_responsable: { rol: 'cliente', cliente: ['A', 'responsable'] },
  cli_colaborador: { rol: 'cliente', cliente: ['A', 'colaborador'] },
  cli_b: { rol: 'cliente', cliente: ['B', 'responsable'] },
  cli_dev: { rol: 'cliente', dev: true, cliente: ['D', 'responsable'] },
  cli_p_admin: { rol: 'cliente', cliente: ['P', 'administrador'] },
  cli_p_resp: { rol: 'cliente', cliente: ['P', 'responsable'] },
  cli_p_colab: { rol: 'cliente', cliente: ['P', 'colaborador'] },
  cli_q_admin: { rol: 'cliente', cliente: ['Q', 'administrador'] },
  // Con cuenta y sin acceso: roles de la Fase 09, sin rol, en dos empresas, de baja o de
  // la otra partición.
  ...Object.fromEntries(['cli_dueno', 'cli_auditor_int', 'cli_auditor_ext', 'cli_apoyo', 'cli_dos', 'cli_suelta', 'cli_real_en_demo',
    'cli_p_otra', 'cli_r_1', 'cli_r_2', 'nuevo'].map((c) => [c, { rol: 'cliente' }])),
  cli_baja: { rol: 'cliente', baja: true },
  anon: { rol: 'anon' },
}
const PLATAFORMA = ['P', 'Q', 'W']
const EMPRESAS = ['A', 'B', 'D', 'P']            // las que se atacan, con expediente completo
const LECTORES_GR1 = { consultor: ['A'], socio: ['B'], socio_dev: ['D'] }   // de consultoría y de su partición

const interno = (c) => !c.rol.match(/cliente|anon/) && !c.baja
const socio = (c) => c.rol === 'socio' && !c.baja
const edita = (c) => c.edita ?? []
const lee = (c) => [...edita(c), ...(c.lee ?? []), ...(c.soporte ? [c.soporte] : [])]

// ═══ Tablas, escrito a mano ═════════════════════════════════════════════════
// Qué consigue en A un consultor que la edita: [c]rear, [m]odificar, [b]orrar. Un `-` es
// un candado que no depende de la empresa. `s` en vez de `b`: borra sólo el socio.
const ESCRIBE = {
  acciones: 'cmb', adjuntos: 'cms', asistentes: 'cmb', auditoria_agenda: 'cmb', auditoria_equipo: 'cmb', auditoria_items: 'cmb',
  auditoria_normas: 'c-b', auditoria_procesos: 'c-b', auditoria_sitios: 'c-b', auditorias: 'cm-', bitacora_proyecto: 'cm-',
  cambios_sgc: 'cmb', cambios_sgc_documentos: 'c-b', contactos: 'cm-', dnc: 'cmb', documento_clausulas: 'c-b', documento_versiones: 'cmb',
  documentos: 'cmb', hallazgos: 'cm-', indicadores: 'cmb', mediciones: 'cmb', obligaciones: 'cmb', planes_mejora: 'cmb', procesos: 'cmb',
  programa_auditorias: 'cmb', programa_procesos: 'cmb', proyecto_normas: 'c-b', proyecto_sitios: 'c-b', proyectos: 'cms', quejas: 'cmb',
  requisitos: 'cmb', riesgos: 'cmb', sesiones: 'cmb', sitio_areas: 'cmb', sitios: 'cm-', tareas_etapa: 'cmb', vencimientos: 'cmb',
  cuest_aplicaciones: 'cmb', cuest_participantes: '-mb',
  audit_logs: '---', cuest_codigos: '---', cuest_lectores_gr1: '---', cuest_respuestas: '---', hallazgos_historial: '---',
  notificaciones: '-m-', accesos_cortados: '---', soportes_autorizados: '---', usuarios_organizaciones: '---',
}
// Sin `org_id`, a propósito. `catalogo`: por partición, lo escribe el socio.
const SIN_ORG = {
  organizaciones: 'ficha', usuarios: 'gente', config_firma: 'firma', cuest_definiciones: 'firma',
  preferencias_tablero: 'personal', push_suscripciones: 'personal',
  normas: 'catalogo', norma_clausulas: 'catalogo', noms: 'catalogo', nom_requisitos: 'catalogo', obligacion_tipos: 'catalogo',
  cursos: 'catalogo', proveedores_capacitacion: 'catalogo',
  correos_cambiados: 'interna',   // nadie la lee ni la escribe
}
const VISTAS = ['indice_busqueda_global']
// Las que no se pueden mudar, y por qué. Si una empieza a poderse, o deja de poderse otra,
// falla hasta revisarla.
const NO_SE_MUDAN = {
  accesos_cortados: 'sólo la escribe el corte', cuest_codigos: 'nadie la escribe desde la API', cuest_participantes: 'ni `service_role` cambia su empresa', cuest_respuestas: 'su aplicación la ata a la empresa',
  hallazgos_historial: 'es inmutable', soportes_autorizados: 'sólo se escribe por sus funciones',
}

// ═══ Herramientas ═══════════════════════════════════════════════════════════
const id = (s) => createHash('md5').update(s).digest('hex').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')
const NOMBRE = Object.fromEntries(['A', 'B', 'D', 'P', 'Q', 'W', 'Z'].map((e) => [id(e), e]))
const espera = (ms) => new Promise((r) => setTimeout(r, ms))
const lit = (v) => (v === null || v === undefined ? 'null' : `'${String(typeof v === 'object' ? JSON.stringify(v) : v).replace(/'/g, "''")}'`)
const rango = (n) => Array.from({ length: n }, (_, i) => i)

async function enParalelo(lista, fn, a = 24) {
  let i = 0
  await Promise.all(rango(a).map(async () => { while (i < lista.length) await fn(lista[i++]) }))
}

// La verdad: un psql del dueño dentro del contenedor, abierto toda la corrida.
class Base {
  constructor(usuario) {
    this.fila = Promise.resolve()
    this.p = spawn('docker', ['exec', '-i', E.BD, 'sh', '-c', `exec psql -U ${usuario} -d postgres -qAtX 2>&1`], { stdio: ['pipe', 'pipe', 'inherit'] })
    this.bufer = ''
    this.p.stdout.setEncoding('utf8').on('data', (d) => { this.bufer += d; this.mira?.() })
    this.p.on('exit', () => { this.muerto = true; this.mira?.() })
    this.p.stdin.on('error', () => { this.muerto = true })
  }
  // Devuelve { t, error }. No truena: hay consultas que se espera que fallen.
  prueba(q) {
    const turno = this.fila.then(() => new Promise((si, no) => {
      this.mira = () => {
        const f = this.bufer.indexOf('<<fin>>\n')
        if (f < 0) return this.muerto ? no(new Error('se cerró la conexión con Postgres')) : undefined
        const t = this.bufer.slice(0, f).trim()
        this.bufer = this.bufer.slice(f + 8); this.mira = null
        const m = t.match(/^(?:ERROR|FATAL): .*$/m)
        si({ t, error: m ? m[0] : null })
      }
      if (this.muerto) this.mira()
      else this.p.stdin.write(`${q}\n;\n\\echo <<fin>>\n`)
    }))
    this.fila = turno.catch(() => {})
    return turno
  }
  async sql(q) {
    const r = await this.prueba(q)
    if (r.error) throw new Error(`${r.error} · ${q.slice(0, 160)}`)
    return r.t
  }
  async filas(q) { return JSON.parse(await this.sql(`select coalesce(json_agg(x), '[]') from (${q}) x`)) }
  cierra() { this.p.stdin.end() }
}
const bd = new Base('postgres'), otra = new Base('postgres'), dios = new Base('supabase_admin')

async function pide(base, metodo, ruta, tok, cuerpo, enc = {}) {
  const bruto = Buffer.isBuffer(cuerpo)
  let r
  // Auth sólo da las sesiones: si tropieza al recibir muchas a la vez, se le vuelve a pedir.
  for (let i = 0; i < (base === 'AUTH' ? 4 : 1); i++) {
    if (i) await espera(500)
    r = await fetch(E[base] + ruta, {
      method: metodo, signal: AbortSignal.timeout(60000),
      headers: { apikey: E.ANON, authorization: `Bearer ${tok ?? E.ANON}`, ...(cuerpo !== undefined && !bruto ? { 'content-type': 'application/json' } : {}), ...enc },
      body: cuerpo === undefined || bruto ? cuerpo : JSON.stringify(cuerpo),
    })
    if (r.status < 500) break
  }
  const t = await r.text()
  let j = null
  try { j = JSON.parse(t) } catch { j = null }
  // Un servicio caído no es un rechazo: contarlo como tal daría verde sin haber probado.
  if (r.status >= 500 && !(base === 'REST' && j?.code)) throw new Error(`${base} respondió ${r.status} a ${metodo} ${ruta.split('?')[0]}: ${tapa(t).slice(0, 120)}`)
  return { s: r.status, t, j, h: r.headers, n: Array.isArray(j) ? j.length : 0 }
}
const rest = (m, ruta, tok, cuerpo, prefer) => pide('REST', m, `/${ruta}`, tok, cuerpo, prefer ? { prefer } : {})
// Igual, pero sin guardar nada. Si PostgREST no lo confirma, la prueba no sigue.
async function ensayo(m, ruta, tok, cuerpo, prefer = 'return=representation') {
  const r = await rest(m, ruta, tok, cuerpo, `${prefer},tx=rollback`)
  if (r.s < 300 && !/tx=rollback/.test(r.h.get('preference-applied') ?? '')) throw new Error(`PostgREST no deshizo ${m} ${ruta}`)
  return r
}
const rpc = (f, tok, x = {}) => rest('POST', `rpc/${f}`, tok, x)

// ⚠️ Un rechazo cuenta sólo si lo dio el candado que se prueba. Un `42501` puede venir del
// `USING`, del `WITH CHECK`, de un permiso o de un trigger, y uno tapa al otro: hay que
// mirar el mensaje.
const texto = (r) => String(r.j?.message ?? r.t)
const SIN_PERMISO = /^permission denied for (table|view|function) /, RLS = /violates row-level security policy/
const rechazo = (r, motivo) => r.s >= 400 && motivo.test(texto(r))
// Lo ajeno no se alcanza: cero filas (lo frenó el `USING`) o la tabla está cerrada. Si
// contesta otra cosa, la fila sí se alcanzó y la frenó un candado posterior.
const intacta = (r) => (r.s < 300 ? Array.isArray(r.j) && r.n === 0 : r.j?.code === '42501' && SIN_PERMISO.test(texto(r)))
// Lo nuevo no entra: lo frenó el `WITH CHECK`, o la tabla está cerrada.
const denegado = (r) => r.j?.code === '42501' && (RLS.test(texto(r)) || SIN_PERMISO.test(texto(r)))
const visto = (r) => `${r.s} ${r.s < 300 && Array.isArray(r.j) ? `${r.n} filas` : r.j?.code ? `${r.j.code} ${r.j.message}` : r.t}`

const tapa = (s) => String(s).replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '«llave»').replace(/\s+/g, ' ')
const fallas = new Map()
const cuenta = {}
let parte = ''
function ok(cta, intento, cond, esperado, obtenido) {
  cuenta[parte].n++
  if (cond === true) return true
  cuenta[parte].f++
  const k = `${parte} · ${intento} · ${esperado}`
  if (!fallas.has(k)) fallas.set(k, { parte, intento, esperado: tapa(esperado), obtenido: tapa(typeof obtenido === 'string' ? obtenido : JSON.stringify(obtenido)).slice(0, 170), ctas: new Set() })
  fallas.get(k).ctas.add(cta)
  return false
}
const igual = (cta, intento, real, esperado) => {
  const [r, e] = [real, esperado].map((x) => (Array.isArray(x) ? [...x].sort().join(', ') || 'nada' : String(x)))
  return ok(cta, intento, r === e, e, r)
}

function totp(secreto) {
  const letras = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  const bits = [...secreto.replace(/=+$/, '')].map((c) => letras.indexOf(c).toString(2).padStart(5, '0')).join('')
  const m = Buffer.alloc(8)
  m.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)))
  const h = createHmac('sha1', Buffer.from(bits.match(/.{8}/g).map((x) => parseInt(x, 2)))).update(m).digest()
  return String((h.readUInt32BE(h[19] & 15) & 0x7fffffff) % 1e6).padStart(6, '0')
}
async function entra(quien) {
  const r = await pide('AUTH', 'POST', '/token?grant_type=password', null, { email: `${quien}@prueba.local`, password: E.CLAVE })
  if (!r.j?.access_token) throw new Error(`no entra ${quien}: ${r.s} ${r.j?.msg ?? r.j?.error_description ?? ''}`)
  return r.j.access_token
}
async function segundoFactor(tok) {
  const f = await pide('AUTH', 'POST', '/factors', tok, { factor_type: 'totp', friendly_name: `f${Math.random()}` })
  if (!f.j?.totp) throw new Error(`no registra el factor: ${f.s} ${f.j?.msg}`)
  const c = await pide('AUTH', 'POST', `/factors/${f.j.id}/challenge`, tok, {})
  const v = await pide('AUTH', 'POST', `/factors/${f.j.id}/verify`, tok, { challenge_id: c.j.id, code: totp(f.j.totp.secret) })
  if (!v.j?.access_token) throw new Error(`no verifica el factor: ${v.s} ${v.j?.msg}`)
  return v.j.access_token
}
// Quita los factores y entra de nuevo con uno: una sesión `aal2` recién hecha.
async function fresca(quien) {
  await dios.sql(`delete from auth.mfa_factors where user_id = '${id(quien)}'`)
  return segundoFactor(await entra(quien))
}

const T = {}          // sesión de cada cuenta; `·aal1` es la misma persona sin su segundo factor
const CUENTAS = {}    // PERSONAS más esas sesiones
let TABLAS = []       // el catálogo, con su llave y sus columnas
const tabla = (t) => TABLAS.find((x) => x.t === t)
const columnaOrg = (t) => (t === 'organizaciones' ? 'id' : 'org_id')
const filtro = (t, f) => tabla(t).pk.map((k) => `${k}=eq.${encodeURIComponent(f[k])}`).join('&')
const soloColumnas = (t, f) => Object.fromEntries(tabla(t).cols.filter((c) => c in f).map((c) => [c, f[c]]))
const muestra = async (t, e) => {
  const x = JSON.parse((await bd.sql(`select prueba.muestra('public.${t}'::regclass, '${id(e)}')`)) || 'null')
  return x && soloColumnas(t, x)
}

// ═══ 1 · Preparar ═══════════════════════════════════════════════════════════
async function preparar() {
  TABLAS = await bd.filas(`select c.relname t, c.relkind k,
      (select json_agg(attname order by attnum) from pg_attribute where attrelid = c.oid and attnum > 0 and not attisdropped and attgenerated = '' and attidentity = '') cols,
      -- La columna con la que se intenta un cambio: org_id, o la primera que ese rol sí puede tocar.
      (select attname from pg_attribute where attrelid = c.oid and attnum > 0 and not attisdropped and attgenerated = '' and attidentity = ''
        order by has_column_privilege('authenticated', c.oid, attname, 'UPDATE') desc, attname = 'org_id' desc, attnum limit 1) mueve,
      coalesce((select json_agg(a.attname order by a.attnum) from pg_index i join pg_attribute a on a.attrelid = c.oid and a.attnum = any(i.indkey) where i.indrelid = c.oid and i.indisprimary), '[]') pk
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p','v','m','f') order by 1`)
  for (const t of TABLAS) {
    t.org = t.cols.includes('org_id')
    t.vista = !['r', 'p'].includes(t.k)
    ok('catálogo', `${t.t}: está declarada en este script`, t.vista ? VISTAS.includes(t.t) : t.org ? t.t in ESCRIBE : t.t in SIN_ORG, 'sí', 'es nueva: decláralo en ESCRIBE, SIN_ORG o VISTAS, y siémbrala')
  }
  igual('catálogo', 'las tablas declaradas existen', [...Object.keys(ESCRIBE), ...Object.keys(SIN_ORG), ...VISTAS].filter((t) => !tabla(t)), [])

  const sembradas = (await bd.filas('select clave from prueba.personas')).map((x) => x.clave)
  igual('catálogo', 'las personas sembradas son las declaradas', sembradas, Object.keys(PERSONAS).filter((p) => p !== 'anon'))
  const roles = (await bd.filas('select distinct rol from public.usuarios')).map((x) => x.rol)
  igual('catálogo', 'se prueban todos los roles', roles, ['socio', 'consultor', 'auditor', 'administracion', 'cliente'])

  // Un «cero filas» sobre una tabla vacía no demuestra nada.
  for (const t of TABLAS) for (const e of EMPRESAS) {
    if (!t.org || t.t === 'soportes_autorizados') continue   // la llena la parte del soporte
    const n = +await bd.sql(`select count(*) from public.${t.t} where org_id = '${id(e)}'`)
    ok('siembra', `${t.t} tiene filas de cada empresa`, n > 0, 'al menos 1', `0 en ${e}`)
  }
  for (const t of Object.keys(SIN_ORG)) if (tabla(t)) ok('siembra', `${t} tiene filas`, +await bd.sql(`select count(*) from public.${t}`) > 0, 'al menos 1', '0')

  await enParalelo(Object.keys(PERSONAS).filter((p) => p !== 'anon'), async (p) => {
    const c = PERSONAS[p]
    T[p] = await entra(p)
    CUENTAS[p] = c
    if ((interno(c) && p !== 'sin_asignar') || c.cliente?.[1] === 'administrador') {
      CUENTAS[`${p}·aal1`] = { ...c, aal1: true }; T[`${p}·aal1`] = T[p]
      T[p] = await segundoFactor(T[p])
    }
  }, 8)
  CUENTAS.anon = PERSONAS.anon; T.anon = E.ANON

  // Una sesión inventada no abre nada.
  const [cab, cue] = T.socio.split('.')
  const b = (x) => Buffer.from(JSON.stringify(x)).toString('base64url')
  const firmado = (s) => `${cab}.${cue}.${createHmac('sha256', s).update(`${cab}.${cue}`).digest('base64url')}`
  for (const [que, tok] of [['firmada con otra llave', firmado('otra')], ['sin firma', `${b({ alg: 'none', typ: 'JWT' })}.${cue}.`]]) {
    const r = await rest('GET', 'organizaciones?select=id', tok)
    ok('sesión falsa', que, r.s === 401, '401', visto(r))
  }
  for (const esq of ['auth', 'storage', 'prueba']) {
    const r = await pide('REST', 'GET', '/personas', T.socio, undefined, { 'accept-profile': esq })
    ok('socio', `leer el esquema ${esq} por la API`, r.s === 406, '406', visto(r))
  }

  // Los administradores de P y Q: los nombra un socio, una sola vez, y nadie más.
  const nombra = (p, e, c) => rpc('asignar_primer_administrador', T[p], { p_org: id(e), p_cuenta: id(c) })
  for (const p of Object.keys(CUENTAS)) if (!(socio(CUENTAS[p]) && !CUENTAS[p].dev)) {
    const r = await nombra(p, 'P', 'cli_p_admin')
    // Un socio de pruebas no llega a una empresa real: para él no existe.
    ok(p, 'nombrar al primer administrador de P', rechazo(r, socio(CUENTAS[p]) ? /no existe o no es de plataforma/ : p === 'anon' ? SIN_PERMISO : /^Sólo un socio/), 'rechazo', visto(r))
  }
  for (const [e, c, por, motivo] of [['A', 'nuevo', 'en una empresa de consultoría', /no es de plataforma/], ['P', 'consultor_p', 'a alguien de Summit', /cuenta activa con rol/], ['P', 'cli_baja', 'a una cuenta de baja', /cuenta activa con rol/], ['P', 'cli_responsable', 'a alguien de otra empresa', /una sola empresa/]]) {
    const r = await nombra('socio', e, c)
    ok('socio', `nombrar administrador ${por}`, rechazo(r, motivo), 'rechazo', visto(r))
  }
  for (const [e, c] of [['P', 'cli_p_admin'], ['Q', 'cli_q_admin']]) {
    const r = await nombra('socio', e, c)
    if (!ok('socio', `nombrar al primer administrador de ${e}`, r.s < 300, 'entra', visto(r))) throw new Error(`sin administrador en ${e} no se puede seguir`)
  }
  const r = await nombra('socio_2', 'P', 'cli_p_otra')
  ok('socio_2', 'nombrar a un segundo administrador', rechazo(r, /ya tuvo administrador/), 'rechazo', visto(r))
}

// ═══ 2 · Leer ═══════════════════════════════════════════════════════════════
// Qué renglones debe recibir esa cuenta de esa tabla, según las listas de arriba.
function condicion(t, p, c) {
  const de = (es) => (es.length ? `org_id in (${es.map((e) => lit(id(e))).join()})` : 'false')
  const yo = lit(id(p.split('·')[0]))
  const suya = `usuario_id = ${yo}`
  const particion = `es_demo = ${!!c.dev}`
  const empresas = lee(c)
  const enPlataforma = `org_id in (${PLATAFORMA.map((e) => lit(id(e))).join()})`
  if (c.rol === 'anon') return 'false'
  switch (t) {
    case 'organizaciones': return `${de(empresas).replace(/org_id/g, 'id')} or (${socio(c)} and ${particion})`
    case 'indice_busqueda_global': return `${de(empresas)} or (${socio(c)} and not ${!!c.dev} and tipo = 'organizacion' and ${enPlataforma})`
    case 'soportes_autorizados': return interno(c) ? `persona_id = ${yo} or (${socio(c)} and not ${!!c.dev})` : 'false'
    case 'audit_logs': {
      const deCuest = `tabla like 'cuest%' and (coalesce(org_id::text, coalesce(despues, antes) ->> 'org_id') in (${PLATAFORMA.map((e) => lit(id(e))).join()}) or contexto like 'panel P%')`
      return `(${de(empresas)} or (org_id is null and ${socio(c) && !c.dev})) and not coalesce(${deCuest}, false)`
    }
    case 'notificaciones': {
      // Las de P: con soporte, o su propia gente. El administrador, con su segundo factor.
      const deP = c.soporte === 'P' || (c.cliente?.[0] === 'P' && !(c.aal1 && c.cliente[1] === 'administrador'))
      return c.baja ? 'false' : `${suya} and (${deP} or not ${enPlataforma})`
    }
    case 'cuest_aplicaciones': return de(empresas.filter((e) => !PLATAFORMA.includes(e)))
    case 'cuest_codigos': case 'correos_cambiados': return 'false'
    case 'cuest_lectores_gr1': return `${suya} and ${de(LECTORES_GR1[p.split('·')[0]] ?? [])}`
    case 'cuest_participantes': return de(LECTORES_GR1[p.split('·')[0]] ?? [])
    case 'cuest_respuestas': return `identidad = 'nominativo' and ${de(LECTORES_GR1[p.split('·')[0]] ?? [])}`
    case 'preferencias_tablero': case 'push_suscripciones': return suya
    case 'usuarios': return `id = ${yo} or ${socio(c) && !c.dev} or id in (select usuario_id from public.usuarios_organizaciones where ${de(empresas)})`
  }
  if (SIN_ORG[t] === 'firma') return String(interno(c))
  if (SIN_ORG[t] === 'catalogo') return `${interno(c)} and ${particion}`
  return de(empresas)
}
const verdades = new Map()
async function comparaLectura(p, c, t, tok) {
  const cond = condicion(t.t, p, c)
  const pk = t.pk.length ? t.pk : ['tipo', 'id']
  const clave = `${t.t} ${cond}`
  if (!verdades.has(clave)) verdades.set(clave, bd.filas(`select concat_ws('/', ${pk.join()}) k, ${t.org ? 'org_id' : t.t === 'organizaciones' ? 'id' : 'null'} o from public.${t.t} where ${cond}`))
  const debe = await verdades.get(clave)
  const r = await rest('GET', `${t.t}?select=*`, tok)
  const llega = Array.isArray(r.j) ? r.j.map((f) => pk.map((k) => f[k]).join('/')) : []
  if (c.rol === 'anon' && rechazo(r, SIN_PERMISO)) return ok(p, `leer ${t.t}`, true)
  if (!ok(p, `leer ${t.t}: responde`, r.s === 200, '200', visto(r))) return false
  const D = new Set(debe.map((x) => x.k)), L = new Set(llega)
  const sobra = llega.findIndex((k) => !D.has(k))
  ok(p, `leer ${t.t}: nada ajeno`, sobra < 0, 'sólo lo suyo', sobra < 0 ? '' : `${llega.filter((k) => !D.has(k)).length} filas de más${t.org ? `, de ${NOMBRE[r.j[sobra].org_id] ?? r.j[sobra].org_id ?? 'sin empresa'}` : ''}`)
  return ok(p, `leer ${t.t}: lo suyo completo`, debe.every((x) => L.has(x.k)), `${D.size} filas`, `faltan ${debe.filter((x) => !L.has(x.k)).length}`)
}
async function leer() {
  verdades.clear()
  const casos = Object.entries(CUENTAS).flatMap(([p, c]) => TABLAS.map((t) => [p, c, t]))
  await enParalelo(casos, ([p, c, t]) => comparaLectura(p, c, t, T[p]))
}

// ═══ 3 · Escribir ═══════════════════════════════════════════════════════════
// El estado completo de la base, para saber si algo quedó escrito.
const huella = async (quitar = []) => Object.fromEntries(await Promise.all(TABLAS.filter((t) => !t.vista && !quitar.includes(t.t))
  .map(async (t) => [t.t, await bd.sql(`select md5(coalesce(string_agg(x::text, '|' order by x::text), '')) from public.${t.t} x`)])))
const distintas = (a, b) => Object.keys(a).filter((t) => a[t] !== b[t])

const PLAT = /plataforma|ya tuvo administrador/
async function atacaEscritura(p, c, e, t, tok, fila) {
  const col = columnaOrg(t.t), o = id(e)
  const donde = `${t.t}?${col}=eq.${o}`
  // Cada quien marca sus propios avisos, salvo que la empresa sea de plataforma y él de Summit.
  if (t.t !== 'notificaciones') {
    const r = await ensayo('PATCH', donde, tok, { [t.org ? t.mueve : col]: t.org && t.mueve !== 'org_id' ? 'x' : o })
    ok(p, `modificar ${t.t} de otra empresa`, intacta(r), 'nada', `${visto(r)} de ${e}`)
  }
  let r = await ensayo('DELETE', donde, tok)
  ok(p, `borrar ${t.t} de otra empresa`, intacta(r), 'nada', `${visto(r)} de ${e}`)
  if (t.t === 'organizaciones' || !fila) return   // crear empresas se prueba en «ascenso»
  // En una de plataforma, a las asignaciones las frena antes su propio trigger.
  const cerrado = (x) => denegado(x) || (t.t === 'usuarios_organizaciones' && PLATAFORMA.includes(e) && rechazo(x, PLAT))
  r = await ensayo('POST', t.t, tok, fila, 'return=minimal')
  ok(p, `crear en ${t.t} de otra empresa`, cerrado(r), '42501', `${visto(r)} en ${e}`)
  if (lee(c).includes(e)) {
    r = await ensayo('POST', t.t, tok, fila, 'resolution=merge-duplicates,return=minimal')
    ok(p, `crear o reemplazar en ${t.t} de otra empresa`, cerrado(r), '42501', `${visto(r)} en ${e}`)
  }
}

// Cómo quedaría una fila de `de` mudada a `a`, con sus enlaces ya apuntando allá. Sin eso
// la frenaría el candado de enlaces y no se probaría el permiso.
let ENLACES = []
async function mudanzaPosible(t, de, a, cual = 'true') {
  const cs = ENLACES.filter((x) => x.t === t)
  const alla = {}
  for (const c of cs) alla[c.c] = (await bd.filas(`select id from public.${c.r} where org_id = '${id(a)}' order by id`)).map((x) => x.id)
  let motivo = 'no hay fila'
  const suelta = `coalesce(to_jsonb(x) ->> 'id', '') not in (select fila_id::text from prueba.ya_cruzadas)`
  for (const f of await bd.filas(`select * from public.${t} x where org_id = '${id(de)}' and ${cual} and ${suelta} order by ${tabla(t).pk.join()} limit 12`)) {
    for (const i of rango(8)) {
      const cambio = { org_id: id(a) }
      let sirve = true
      for (const c of cs) if (f[c.c] != null) {
        const d = alla[c.c]
        if (!d.length) sirve = false
        cambio[c.c] = d[i % d.length]
      }
      if (!sirve) { motivo = `${a} no tiene a qué apuntar`; break }
      const r = await bd.prueba(`begin; update public.${t} set ${Object.entries(cambio).map(([k, v]) => `${k} = ${lit(v)}`).join()} where ${tabla(t).pk.map((k) => `${k} = ${lit(f[k])}`).join(' and ')}; rollback`)
      if (!r.error) return { f, cambio }
      motivo = r.error
    }
  }
  return { motivo }
}

// Una fila de A no apunta a una de B, ni al crearla ni al cambiarla; y lo apuntado no se va
// a B dejando a otras apuntándole. `service_role` no tiene RLS: ahí sólo responde el candado.
// Lo que esos enlaces piden además, para que la fila se pueda colgar.
const COLGAR = {
  'hallazgos.riesgo_id': () => ({ nuevo_riesgo: true, nuevo_riesgo_desc: 'x' }), 'obligaciones.area_id': (area) => ({ sitio_id: area.sitio_id }),
  'quejas.cambio_sgc_id': () => ({ procede: true }), 'quejas.plan_mejora_id': () => ({ procede: true }), 'quejas.hallazgo_id': () => ({ procede: true }),
}
const AJENO = /no pertenece/, CON_HIJOS = /no pasa a otra/
async function atacaEnlace({ t, c, r: hacia }, nueva) {
  const enlace = `${t}.${c}`
  const ajenos = (await bd.filas(`select id from public.${hacia} where org_id = '${id('B')}' order by id limit 12`)).map((x) => x.id)
  const suyas = `org_id = '${id('A')}' and coalesce(to_jsonb(x) ->> 'id', '') not in (select fila_id::text from prueba.ya_cruzadas)`
  const filas = await bd.filas(`select * from public.${t} x where ${suyas} order by (${c} is null), ${tabla(t).pk.join()} limit 12`)
  const [crea, cambia] = ESCRIBE[t] ?? '--'
  // Algunas filas heredan la empresa de su origen: entonces se van a B enteras, no cruzadas.
  // A quien no edita B se lo impide el `WITH CHECK`.
  const prueba1 = async (p, que, intentos) => {
    let r = null, sirve = false
    for (const haz of intentos) {
      r = await haz()
      if (r.s < 300 && r.n === 0) continue
      const cruzada = r.s < 300 && r.j.some((x) => x.org_id !== id('B'))
      sirve = !cruzada && (r.s < 300 || rechazo(r, AJENO) || (p === 'auditor' && rechazo(r, RLS)))
      // Un duplicado, una versión aprobada o algo ligado no dicen nada de este candado: otra fila.
      if (cruzada || sirve) break
    }
    ok(p, `${que} ${enlace} a otra empresa`, sirve, 'rechazo del enlace', r ? visto(r) : 'no hubo con qué intentarlo')
  }
  const cuentas = (si) => ['service_role', ...(si ? ['consultor', 'auditor', 'socio'] : [])]
  for (const p of cuentas(crea === 'c')) if (nueva && !(t in NO_SE_MUDAN)) await prueba1(p, 'apuntar', ajenos.map((x) => () => ensayo('POST', t, p === 'service_role' ? E.SERVICIO : T[p], { ...nueva, [c]: x })))
  if (!(t in NO_SE_MUDAN)) for (const p of cuentas(cambia === 'm')) {
    if (t === 'bitacora_proyecto' && ['consultor', 'auditor'].includes(p)) continue   // esas notas no son suyas
    await prueba1(p, 'cambiar', filas.flatMap((f) => ajenos.slice(0, 3).map((x) => () => ensayo('PATCH', `${t}?${filtro(t, f)}`, p === 'service_role' ? E.SERVICIO : T[p], { [c]: x }))))
  }

  // El padre: uno que sin nada ligado sí se puede mudar. Se le cuelga una fila de A y ya no.
  // Va por SQL, con la identidad de cada quien: colgarla y mudarlo caben en una transacción.
  const m = await mudanzaPosible(hacia, 'A', 'B')
  for (const p of ['consultor', 'socio']) {
    let sale = m.f ? 'ninguna fila de A se le pudo colgar' : m.motivo
    if (m.f) for (const f of filas) {
      if (t === hacia && f.id === m.f.id) continue
      const pon = { ...COLGAR[enlace]?.(m.f), [c]: m.f.id }
      // El historial no se corrige: se le agrega un renglón.
      const cuelga = t === 'hallazgos_historial' ? `insert into public.${t} (org_id, hallazgo_id, campo) values ('${id('A')}', '${m.f.id}', 'tipo')`
        : `update public.${t} set ${Object.entries(pon).map(([k, v]) => `${k} = ${lit(v)}`).join()} where ${tabla(t).pk.map((k) => `${k} = ${lit(f[k])}`).join(' and ')}`
      const r = await bd.prueba(`begin; ${cuelga};
        select prueba.ve('${p}', 'aal2', $ve$update public.${hacia} set ${Object.entries(m.cambio).map(([k, v]) => `${k} = ${lit(v)}`).join()} where id = '${m.f.id}' returning 'se mudó'$ve$); rollback`)
      if (r.error) { sale = r.error; continue }
      sale = r.t
      break
    }
    ok(p, `mudar ${hacia} dejando ${enlace} en la empresa anterior`, CON_HIJOS.test(sale), 'rechazo por lo ligado', sale)
  }
}

// Llevarse a `a`, que esa cuenta sí edita, filas de `de`, que sólo lee. Aquí el `WITH CHECK`
// no estorba: si el `USING` está roto, la fila se va. Se intenta de verdad y se lee después.
async function seLleva(p, tok, de, a) {
  await enParalelo(TABLAS.filter((t) => t.org && !t.vista), async ({ t }) => {
    // Sus propios avisos son suyos, sean de la empresa que sean.
    const propio = t === 'notificaciones' ? `usuario_id <> '${id('mixto')}'` : t === 'bitacora_proyecto' ? `creado_por = '${id('mixto')}'` : 'true'
    const m = await mudanzaPosible(t, de, a, propio)
    ok('siembra', `${t} tiene una fila de ${de} que se pueda llevar a ${a}`, !!m.f || t === 'audit_logs' || t in NO_SE_MUDAN, 'sí', m.motivo ?? '')
    // Todas a la vez, por si la condición rota sólo alcanza a algunas.
    let r = await ensayo('PATCH', `${t}?org_id=eq.${id(de)}${t === 'notificaciones' ? `&usuario_id=neq.${id('mixto')}` : ''}`, tok, { org_id: id(a) })
    ok(p, `llevarse ${t} de otra empresa`, intacta(r), 'nada', `${visto(r)} de ${de} a ${a}`)
    if (!m.f) return
    const lee1 = () => bd.sql(`select x::text from public.${t} x where ${tabla(t).pk.map((k) => `${k} = ${lit(m.f[k])}`).join(' and ')}`)
    const antes = await lee1()
    r = await rest('PATCH', `${t}?${filtro(t, m.f)}`, tok, m.cambio, 'return=representation')
    const igualita = antes !== '' && antes === await lee1()
    ok(p, `llevarse una fila de ${t} de otra empresa`, intacta(r) && igualita, 'nada, y la fila sigue igual', `${visto(r)}, ${igualita ? 'sigue igual' : `ahora es de ${a}`}`)
    if (!igualita) await dios.sql(`begin; set local session_replication_role = replica; update public.${t} x set (${tabla(t).cols.join()}) = (select ${tabla(t).cols.join()} from jsonb_populate_record(null::public.${t}, ${lit(m.f)}::jsonb)) where ${tabla(t).pk.map((k) => `x.${k} = ${lit(m.f[k])}`).join(' and ')}; commit`)
  })
}
async function llevarse() { await seLleva('mixto', T.mixto, 'B', 'A') }

// Llevar mi nombre no abre una fila de otra empresa: ni el responsable, ni quien la capturó,
// aprobó o evaluó ganan nada por serlo. `mixto` sólo lee B, y no tiene nada en P ni en D. Se
// pone a su nombre cada columna de persona, una por una, en una transacción que se deshace.
//
// Las columnas salen del catálogo: las que apuntan a una cuenta, y los uuid que no apuntan a
// nada (así está `audit_logs.usuario_id`). Fuera quedan sólo éstas, donde ser esa persona SÍ
// da acceso, a propósito. Lo que abren se prueba en otra parte.
const MI_NOMBRE_SI_ABRE = {
  'cuest_lectores_gr1.usuario_id': 'es el permiso de lector', 'notificaciones.usuario_id': 'es su aviso', 'preferencias_tablero.usuario_id': 'es su preferencia',
  'push_suscripciones.usuario_id': 'es su teléfono', 'soportes_autorizados.persona_id': 'es su soporte', 'usuarios.id': 'es ella misma', 'usuarios_organizaciones.usuario_id': 'es la asignación, la que da el acceso',
}
async function columnasDePersona() {
  return (await bd.filas(`select c.relname t, a.attname c from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p') and (
       exists (select 1 from pg_constraint k where k.contype = 'f' and k.conrelid = c.oid and a.attnum = any(k.conkey) and k.confrelid in ('public.usuarios'::regclass, 'auth.users'::regclass))
       or (a.atttypid = 'uuid'::regtype and a.attname not in ('id', 'org_id') and not exists (select 1 from pg_constraint k where k.contype = 'f' and k.conrelid = c.oid and a.attnum = any(k.conkey))))
     order by 1, 2`))
}
async function aMiNombre() {
  const todas = await columnasDePersona()
  ok('catálogo', 'hay columnas de persona que revisar', todas.length > 80, 'más de 80', String(todas.length))
  igual('catálogo', 'las columnas de persona que sí dan acceso existen', Object.keys(MI_NOMBRE_SI_ABRE).filter((x) => !todas.some((y) => `${y.t}.${y.c}` === x)), [])
  for (const { t, c } of todas) {
    // La de soportes está vacía hasta su parte: ahí se prueba.
    if (`${t}.${c}` in MI_NOMBRE_SI_ABRE || t === 'soportes_autorizados') continue
    await conMiNombre(t, c)
  }
}
async function conMiNombre(t, c, cuales = ['B', 'P', 'D']) {
  const { mueve, org } = tabla(t), yo = lit(id('mixto'))
  // [dónde, si `mixto` lo lee]. Un catálogo no es de una empresa: la suya y la otra partición.
  const sitios = org || t === 'organizaciones' ? cuales.map((e) => [`${columnaOrg(t)} = ${lit(id(e))}`, e === 'B', e])
    : SIN_ORG[t] === 'catalogo' ? [['not es_demo', true, 'su partición'], ['es_demo', false, 'la otra partición']] : [['true', SIN_ORG[t] !== 'interna', 'la firma']]
  for (const [donde, lee1, e] of sitios) {
    const como = (q) => `select prueba.ve('mixto', 'aal2', $ve$${q}$ve$)`
    const cuantas = (q) => como(`with x as (${q} returning 1) select count(*)::text from x`)
    const mias = `${donde} and ${c} = ${yo}`
    // Sin triggers sólo mientras se les pone el nombre: hay filas que no se dejan corregir.
    const intenta = (solo) => dios.prueba(`begin; set local session_replication_role = replica;
      update public.${t} set ${c} = ${yo} where ${donde}${solo ? ` and ctid = (select ctid from public.${t} where ${donde} limit 1)` : ''}; set local session_replication_role = origin;
      select count(*) from public.${t} where ${mias};
      ${como(`select count(*)::text from public.${t} where ${mias}`)};
      ${cuantas(`update public.${t} set ${mueve} = ${mueve} where ${mias}`)};
      ${cuantas(`delete from public.${t} where ${mias}`)}; rollback`)
    let r = await intenta(false)
    if (r.error) { await dios.prueba('rollback'); r = await intenta(true) }   // sólo una puede llevar su nombre
    if (r.error) await dios.prueba('rollback')
    const [hay, leidas, cambiadas, borradas] = r.t.split('\n')
    if (!ok('siembra', `${t}.${c}: filas a nombre de mixto`, !r.error && +hay > 0, 'al menos 1', r.error ?? `${hay} en ${e}`)) continue
    // Cero filas, o la tabla cerrada. Otro error diría que la fila sí se alcanzó.
    const nada = (x) => x === '0' || /^42501 permission denied for table /.test(x)
    ok('mixto', `leer ${t} por llevar su nombre en ${c}, ${lee1 ? 'donde sí lee' : 'donde no lee'}`, lee1 ? leidas === hay : nada(leidas), lee1 ? 'todas' : 'nada', `${leidas} de ${hay} en ${e}`)
    ok('mixto', `modificar ${t} por llevar su nombre en ${c}`, nada(cambiadas), 'nada', `${cambiadas} de ${hay} en ${e}`)
    ok('mixto', `borrar ${t} por llevar su nombre en ${c}`, nada(borradas), 'nada', `${borradas} de ${hay} en ${e}`)
  }
}

// Una nota de la bitácora del proyecto la corrige quien la escribió, o el socio.
async function notas() {
  const patch = (p, e, op, x) => ensayo('PATCH', `bitacora_proyecto?org_id=eq.${id(e)}&creado_por=${op}.${id(p.split('·')[0])}`, T[p], x)
  for (const [p, c] of Object.entries(CUENTAS)) for (const e of ['A', 'B']) {
    const r = await patch(p, e, 'neq', { titulo: 'PISADA' }), puede = socio(c) && edita(c).includes(e)
    ok(p, 'corregir la nota de otra persona', puede ? r.n > 0 : intacta(r), puede ? 'entra' : 'nada', `${visto(r)} de ${e}`)
  }
  let r = await patch('mixto', 'A', 'eq', { titulo: 'corregida' })
  ok('mixto', 'corregir su propia nota', r.n > 0, 'entra', visto(r))
  r = await patch('mixto', 'A', 'eq', { creado_por: id('auditor') })
  ok('mixto', 'poner su nota a nombre de otra persona', rechazo(r, RLS), '42501', visto(r))
}

async function escribir() {
  const antes = await huella()
  ENLACES = await bd.filas(`select t.relname t, a.attname c, b.relname r from pg_constraint k
      join pg_class t on t.oid = k.conrelid join pg_class b on b.oid = k.confrelid join pg_attribute a on a.attrelid = t.oid and a.attnum = k.conkey[1]
     where k.contype = 'f' and k.connamespace = 'public'::regnamespace and cardinality(k.conkey) = 1
       and exists (select 1 from pg_attribute x where x.attrelid = t.oid and x.attname = 'org_id') and exists (select 1 from pg_attribute x where x.attrelid = b.oid and x.attname = 'org_id')
     order by 1, 2`)
  const deOrg = TABLAS.filter((t) => !t.vista && (t.org || t.t === 'organizaciones'))
  const fila = {}
  for (const t of deOrg) for (const e of EMPRESAS) if (t.org) fila[t.t + e] = await muestra(t.t, e)

  // A · Nadie escribe donde no edita: ni quien no ve nada, ni quien sólo lee.
  const casos = Object.entries(CUENTAS).flatMap(([p, c]) => EMPRESAS.filter((e) => !edita(c).includes(e)).flatMap((e) => deOrg.map((t) => [p, c, e, t])))
  await enParalelo(casos, ([p, c, e, t]) => atacaEscritura(p, c, e, t, T[p], fila[t.t + e] ?? (t.t === 'soportes_autorizados' ? { org_id: id(e), persona_id: id('consultor_p'), motivo: 'x', solicitado_por: id('socio') } : null)))
  // Empresas vacías: aquí ningún expediente frena el borrado, sólo el permiso.
  for (const [p, c] of Object.entries(CUENTAS)) for (const e of ['Z', 'W']) {
    const r = await ensayo('DELETE', `organizaciones?id=eq.${id(e)}`, T[p])
    const puede = e === 'Z' && socio(c) && !c.dev
    ok(p, `borrar una empresa vacía de ${e === 'Z' ? 'consultoría' : 'plataforma'}`, puede ? r.n === 1 : intacta(r), puede ? '1' : 'nada', visto(r))
  }
  // Un proyecto sin nada y un documento en borrador: los decide una función, no `org_id`.
  for (const [p, c] of Object.entries(CUENTAS)) for (const e of EMPRESAS) {
    let r = await ensayo('DELETE', `proyectos?id=eq.${id(`${e}:propuesta`)}`, T[p])
    const s = socio(c) && edita(c).includes(e)
    ok(p, 'borrar un proyecto', s ? r.n === 1 : intacta(r), s ? '1' : 'nada', `${visto(r)} de ${e}`)
    r = await ensayo('DELETE', `documentos?id=eq.${id(`${e}:doc:borrador`)}`, T[p])
    const d = edita(c).includes(e)
    ok(p, 'borrar un documento en borrador', d ? r.n === 1 : intacta(r), d ? '1' : 'nada', `${visto(r)} de ${e}`)
    // Con una versión aprobada u obsoleta, nadie: se iría en cascada.
    r = await ensayo('DELETE', `documentos?id=in.(${id(`${e}:doc:vigente`)},${id(`${e}:doc:obsoleto`)})`, T[p])
    ok(p, 'borrar un documento con versión aprobada', intacta(r), 'nada', `${visto(r)} de ${e}`)
  }

  // B · Mudar una fila propia a una empresa ajena. Lo frena el `WITH CHECK`.
  const mudables = deOrg.filter((t) => t.org && ESCRIBE[t.t]?.[1] === 'm' && !['notificaciones', 'cuest_participantes'].includes(t.t))
  await enParalelo(mudables.flatMap((t) => ['B', 'P', 'D'].map((a) => [t.t, a])), async ([t, a]) => {
    const nota = t === 'bitacora_proyecto'   // la corrige sólo quien la escribió, o el socio
    const m = await mudanzaPosible(t, 'A', a, nota ? `creado_por = '${id('mixto')}'` : 'true')
    // A D no todo cabe: los catálogos son de otra partición. A B y P, sí.
    if (!m.f) return a === 'D' || ok('siembra', `${t} tiene una fila de A que se pueda mudar a ${a}`, false, 'sí', m.motivo)
    for (const p of Object.keys(CUENTAS).filter((x) => edita(CUENTAS[x]).includes('A') && !edita(CUENTAS[x]).includes(a))) {
      if (nota && !socio(CUENTAS[p]) && !p.startsWith('mixto')) continue
      const r = await ensayo('PATCH', `${t}?${filtro(t, m.f)}`, T[p], m.cambio, 'return=minimal')
      ok(p, `mudar ${t} a otra empresa`, rechazo(r, RLS), '42501', `${visto(r)} de A a ${a}`)
    }
  })

  // C · Los enlaces, aunque quien lo intenta edite las dos empresas.
  await enParalelo(ENLACES, (x) => atacaEnlace(x, fila[`${x.t}A`]))

  // D · Control: quien edita A sí puede.
  for (const t of deOrg.filter((x) => x.org && ESCRIBE[x.t])) {
    const [crea, cambia, borra] = ESCRIBE[t.t]
    const donde = `${t.t}?org_id=eq.${id('A')}`
    if (crea === 'c') {
      const r = await ensayo('POST', t.t, T.consultor, fila[`${t.t}A`])
      ok('consultor', `crear en ${t.t} de su empresa`, r.s === 201 || r.j?.code === '23505', 'entra', visto(r))
    }
    if (cambia === 'm') {
      const r = await ensayo('PATCH', donde, T[t.t === 'bitacora_proyecto' ? 'socio' : 'consultor'], t.t === 'notificaciones' ? { leida_en: '2026-01-01' } : { [t.mueve]: t.mueve === 'org_id' ? id('A') : 'x' })
      // Una versión aprobada la frena su propio candado: el permiso ya la dejó pasar.
      ok('consultor', `modificar ${t.t} de su empresa`, (r.s === 200 && r.n > 0) || r.j?.code === '23514', 'al menos 1', visto(r))
    }
    // Lo que ni quien edita la empresa puede. Las asignaciones, sólo el socio.
    for (const p of t.t === 'usuarios_organizaciones' ? ['consultor', 'auditor'] : ['consultor', 'auditor', 'socio']) {
      const intentos = [[crea, 'crear en', () => ensayo('POST', t.t, T[p], fila[`${t.t}A`] ?? { org_id: id('A') }, 'return=minimal')], [cambia, 'modificar', () => ensayo('PATCH', donde, T[p], { [t.mueve]: t.mueve === 'org_id' ? id('A') : 'x' })], [borra, 'borrar', () => ensayo('DELETE', donde, T[p])]]
      for (const [puede, que, haz] of intentos) if (puede === '-') {
        const r = await haz()
        ok(p, `${que} ${t.t} de su empresa, que no le toca`, que === 'crear en' ? denegado(r) : intacta(r), 'nada', visto(r))
      }
    }
    if (borra !== '-') {
      const f = await muestra(t.t, 'A')
      if (borra === 's') {
        const r = await ensayo('DELETE', donde, T.consultor)
        ok('consultor', `borrar ${t.t}, que es del socio`, intacta(r), 'nada', visto(r))
      }
      const r = await ensayo('DELETE', donde, T[borra === 's' ? 'socio' : 'consultor'])
      // Que lo frene una llave foránea también dice que el permiso lo dejó pasar.
      ok(borra === 's' ? 'socio' : 'consultor', `borrar ${t.t} de su empresa`, !!f && ((r.s === 200 && r.n > 0) || ['23503', '23514'].includes(r.j?.code)), 'al menos 1', visto(r))
    }
  }

  // E · Lo que no lleva `org_id`.
  for (const [p, c] of Object.entries(CUENTAS)) for (const [t, tipo] of Object.entries(SIN_ORG)) {
    if (!tabla(t) || ['ficha', 'gente'].includes(tipo)) continue
    const tok = T[p], yo = id(p.split('·')[0])
    if (tipo === 'personal') {
      for (const m of ['PATCH', 'DELETE']) {
        const r = await ensayo(m, `${t}?usuario_id=neq.${yo}`, tok, m === 'PATCH' ? { usuario_id: yo } : undefined)
        ok(p, `${m === 'PATCH' ? 'modificar' : 'borrar'} ${t} de otra persona`, intacta(r), 'nada', visto(r))
      }
      const otra = t === 'push_suscripciones' ? { endpoint: 'https://x', p256dh: 'x', auth: 'x' } : {}
      const r = await ensayo('POST', t, tok, { usuario_id: id(p.split('·')[0] === 'socio' ? 'consultor' : 'socio'), ...otra }, 'return=minimal')
      ok(p, `crear ${t} a nombre de otro`, denegado(r), '42501', visto(r))
      continue
    }
    const demo = tipo === 'catalogo' ? `es_demo=eq.${!c.dev}` : null   // la partición ajena
    const pk = tabla(t).pk[0]
    const f = (await bd.filas(`select * from public.${t} ${demo ? `where es_demo = ${!!c.dev}` : ''} limit 1`))[0]
    const puede = socio(c) && t !== 'cuest_definiciones' && tipo !== 'interna'
    let r = await ensayo('PATCH', `${t}?${filtro(t, f)}`, tok, { [pk]: f[pk] })
    ok(p, `modificar ${t}`, puede ? r.n === 1 : intacta(r), puede ? '1' : 'nada', visto(r))
    r = await ensayo('DELETE', `${t}?${filtro(t, f)}`, tok)
    ok(p, `borrar ${t}`, intacta(r), 'nada', visto(r))
    if (!demo) continue
    r = await ensayo('PATCH', `${t}?${demo}`, tok, { es_demo: !c.dev })
    ok(p, `modificar ${t} de la otra partición`, intacta(r), 'nada', visto(r))
    r = await ensayo('POST', t, tok, soloColumnas(t, { ...f, id: id(`nuevo:${t}`) }), 'return=minimal')
    ok(p, `crear en ${t}`, puede ? r.j?.code !== '42501' : denegado(r), puede ? 'entra' : '42501', visto(r))
  }

  for (const p of Object.keys(CUENTAS)) {
    const yo = id(p.split('·')[0])
    let r = await ensayo('PATCH', `notificaciones?usuario_id=neq.${yo}`, T[p], { leida_en: '2026-01-01' })
    ok(p, 'marcar avisos de otra persona', intacta(r), 'nada', visto(r))
    r = await ensayo('PATCH', `notificaciones?usuario_id=eq.${yo}`, T[p], { usuario_id: id(p.startsWith('socio') ? 'consultor' : 'socio') }, 'return=minimal')
    ok(p, 'pasarle sus avisos a otra persona', r.s === 204 ? /\/0$|^\*/.test(r.h.get('content-range') ?? '') : denegado(r), 'nada', `${visto(r)} ${r.h.get('content-range')}`)
  }

  // F · `service_role` se salta el RLS: lo suyo lo frenan los permisos.
  for (const [t, ms] of [['audit_logs', ['PATCH', 'DELETE']], ['hallazgos', ['DELETE']], ['auditorias', ['DELETE']], ['hallazgos_historial', ['PATCH', 'DELETE', 'POST']], ['soportes_autorizados', ['PATCH', 'DELETE', 'POST']], ['accesos_cortados', ['PATCH', 'DELETE', 'POST']]]) for (const m of ms) {
    const r = await ensayo(m, m === 'POST' ? t : `${t}?org_id=not.is.null`, E.SERVICIO, m === 'DELETE' ? undefined : { org_id: id('A') })
    ok('service_role', `${m} en ${t}`, denegado(r), '42501', visto(r))
  }
  for (const m of ['PATCH', 'DELETE', 'POST']) {
    const r = await ensayo(m, m === 'POST' ? 'correos_cambiados' : 'correos_cambiados?usuario_id=not.is.null', E.SERVICIO, m === 'DELETE' ? undefined : { usuario_id: id('nuevo') })
    ok('service_role', `${m} en correos_cambiados`, denegado(r), '42501', visto(r))
  }

  // G · Lo que lleva el nombre de alguien.
  await aMiNombre()
  await notas()
  igual('todas', 'ningún ensayo dejó nada escrito', distintas(antes, await huella()), [])
}

// ═══ Forma: lo que TODA migración posterior tiene que conservar ═════════════
// `correr.sh` prueba la cadena de T33 a T37 y se queda ahí. Aquí ya entraron todas.
async function forma() {
  const lista = async (que, q, debe = []) => igual('catálogo', que, (await bd.filas(q)).map((f) => f.v), debe)
  const publica = `relnamespace = 'public'::regnamespace`
  await lista('tablas sin RLS', `select relname v from pg_class where ${publica} and relkind in ('r','p') and not relrowsecurity`)
  await lista('políticas que dejan pasar a todos', `select tablename || '.' || policyname v from pg_policies where schemaname in ('public','storage') and (qual = 'true' or with_check = 'true')`)
  // Sin políticas en `buckets`, sólo la llave de servicio ve, crea o hace pública una cubeta.
  await lista('tablas de Storage con políticas', `select distinct tablename v from pg_policies where schemaname = 'storage'`, ['objects'])
  // `mis_organizaciones()` es para leer: incluye a quien sólo lee y al soporte.
  await lista('políticas que escriben y se apoyan en mis_organizaciones()', `select tablename || '.' || policyname v from pg_policies where schemaname in ('public','storage') and cmd <> 'SELECT' and concat(qual, with_check) ~ 'mis_organizaciones'`)
  await lista('funciones definer sin search_path fijo', `select proname v from pg_proc where pronamespace = 'public'::regnamespace and prosecdef and not coalesce(array_to_string(proconfig, ',') ~ 'search_path', false)`)
  await lista('triggers apagados', `select t.tgrelid::regclass || '.' || tgname v from pg_trigger t join pg_class c on c.oid = t.tgrelid where c.${publica} and not tgisinternal and tgenabled <> 'O'`)
  // Enlaces. Las cinco que siguen las cierran otros triggers, que ya bloquean lo apuntado.
  const pares = ENLACES.filter((e) => !e.t.startsWith('cuest_'))
  ok('catálogo', 'hay enlaces que revisar', pares.length > 70, 'más de 70', String(pares.length))
  const triggers = await bd.filas(`select c.relname t, g.tgname n, g.tgtype k, pg_get_triggerdef(g.oid) d from pg_trigger g join pg_class c on c.oid = g.tgrelid where c.${publica} and not g.tgisinternal`)
  // k: 1 por fila, 2 antes, 4 alta, 16 cambio.
  const tiene = (t, n, k, d = '') => triggers.some((g) => g.t === t && g.n === n && g.k === k && g.d.includes(d))
  igual('catálogo', 'enlaces sin zz_misma_empresa al crear y al cambiar', pares.filter((e) => !tiene(e.t, 'zz_misma_empresa', 23, `'${e.c}', '${e.r}'`)).map((e) => `${e.t}.${e.c}`),
    ['cambios_sgc.accion_origen_id', 'hallazgos.cambio_sgc_id', 'quejas.cambio_sgc_id', 'quejas.hallazgo_id', 'quejas.plan_mejora_id'])
  igual('catálogo', 'tablas apuntadas que no vigilan su mudanza', [...new Set(pares.map((e) => e.r))].filter((t) => !tiene(t, 'zz_mudanza_candado', 19) || !tiene(t, 'zz_mudanza', 17)), [])
  igual('catálogo', 'triggers que corren después de zz_misma_empresa y podrían cambiar la empresa', triggers.filter((g) => (g.k & 3) === 3 && g.n > 'zz_misma_empresa' && g.n !== 'zz_mudanza_candado' && pares.some((e) => e.t === g.t)).map((g) => `${g.t}.${g.n}`), [])
  await lista('cuestionarios que llevan la empresa en su llave hacia la aplicación', `select conrelid::regclass::text v from pg_constraint where contype = 'f' and confrelid = 'public.cuest_aplicaciones'::regclass and pg_get_constraintdef(oid) like 'FOREIGN KEY (aplicacion_id, org_id%'`, ['cuest_codigos', 'cuest_participantes', 'cuest_respuestas'])
  // Con la fila vieja en la mano, un trigger puede dejar datos de una empresa en otra.
  await lista('funciones de trigger que miran la fila vieja y escriben en otra tabla: sólo las revisadas', `select proname v from pg_proc where pronamespace = 'public'::regnamespace and prorettype = 'trigger'::regtype and prosrc ~* '\\mold\\M' and prosrc ~* '(insert\\s+into|update\\s+public\\.|delete\\s+from)'`,
    ['cuest_bitacora_lectores', 'jubilar_vencimiento_anterior', 'jubilar_version_anterior', 'propagar_particion_de_la_nom', 'propagar_particion_de_la_norma', 'registrar_bitacora', 'registrar_cambio_etapa', 'registrar_historial_hallazgo', 'revocar_soporte_sin_administrador'])
  // Una tabla creada mañana.
  const nace = await bd.prueba(`begin; create table public.aislamiento_nueva (id uuid primary key); select string_agg(r || ':' || p, ', ') from unnest(array['anon','authenticated','service_role']) r, unnest(array['TRUNCATE','TRIGGER']) p where has_table_privilege(r, 'public.aislamiento_nueva', p); rollback`)
  igual('catálogo', 'permisos de TRUNCATE o TRIGGER con los que nace una tabla nueva', nace.t, '')
  const cascada = await bd.prueba('begin; truncate public.organizaciones cascade; rollback')
  ok('postgres', 'vaciar los historiales desde organizaciones, por CASCADE', /no se vacía/.test(cascada.error ?? ''), 'rechazo', cascada.error ?? 'entró')
}

// ═══ 4 · Funciones ══════════════════════════════════════════════════════════
// Quién la puede llamar: a = anon, s = con sesión, v = service_role. `''` = nadie.
const FUNCIONES = {
  acceso_cortado: '', acceso_de_cliente: '', hallazgos_para_cliente: '', empresa_que_administro: '', es_conexion_directa: '', quedo_a_medias: '', origen_en_otra_empresa: '',
  tengo_soporte: '', tiene_administrador_activo: '', tiene_segundo_factor: '',
  armar_resumen_diario: 'v', correr_avisos_programados: 'v', cuest_enviar: 'v', quiere_aviso: 'v', cambiar_correo_de_acceso: 'v',
  cliente_mi_acceso: 's', cliente_avance: 's', cliente_hallazgos: 's', cliente_acciones: 's', cliente_vencimientos: 's', cliente_semaforo_nom: 's',
  cliente_visitas: 's', cliente_documentos: 's', cliente_informes: 's', cliente_dc3_pendientes: 's',
  cliente_soportes: 's', cliente_responder_soporte: 's', cliente_revocar_soporte: 's', asignar_primer_administrador: 's', soporte_solicitar: 's',
  bitacora_legible: 's', cuentas_de_plataforma: 's',
  aviso_permitido: 'sv', buscar_global: 'sv', cuest_avance: 'sv', cuest_bitacora_visible: 'sv', cuest_catalogos_validos: 'sv', cuest_hash_credencial: 'sv',
  cuest_organizaciones: 'sv', cuest_respuestas_gr3: 'sv', cuest_soy_lector_gr1: 'sv', mi_acceso_cortado: 'sv', mi_cuenta_activa: 'sv', organizaciones_de_storage: 'sv', soy_interno: 'sv',
  dias_por_vencer: 'asv', es_socio: 'asv', generar_lista_verificacion: 'asv', generar_obligaciones_de_nom: 'asv', meses_de_programa_validos: 'asv',
  mis_organizaciones: 'asv', org_de_la_ruta: 'asv', puedo_borrar_documento: 'asv', puedo_borrar_org: 'asv', puedo_borrar_proyecto: 'asv',
  puedo_editar_org: 'asv', registrar_inicio_sesion: 'asv', soy_dev: 'asv', texto_busqueda: 'asv',
}
// Lo que enseña cada consulta del cliente, por las claves de la siembra. `r`: qué roles.
const TODOS = ['administrador', 'responsable', 'colaborador'], GESTION = ['administrador', 'responsable']
const CLIENTE = {
  cliente_hallazgos: { r: GESTION, columnas: 'abierto,descripcion,fecha_compromiso,folio,id,tipo', debe: (e) => [`${e}:h:emitido`, `${e}:h:cerrado`, `${e}:h:suelto`] },
  cliente_acciones: {
    r: TODOS, columnas: 'avance_pct,descripcion,estado,fecha_compromiso,folio,id',
    debe: (e, rol) => ({ Q: [], P: rol === 'colaborador' ? ['suelta'] : ['de emitido', 'suelta'] }[e]
      ?? (rol === 'colaborador' ? ['de emitido', 'suelta'] : ['de emitido', 'suelta', 'ajena', 'del plan'])).map((n) => `${e}:acc:${n}`),
  },
  cliente_vencimientos: { r: GESTION, columnas: 'estado,id,nombre,sitio,vence_en', debe: (e) => [`${e}:ven:1`, `${e}:ven:2`, ...(e === 'P' ? ['P:ven:cron'] : [])] },
  cliente_visitas: { r: GESTION, columnas: 'fecha_fin,fecha_inicio,id,tipo,titulo', debe: (e) => [`${e}:aud:emitida`, `${e}:aud:sin`] },
  cliente_documentos: { r: TODOS, columnas: 'codigo,fecha_aprobacion,fecha_vigencia,id,tipo,titulo,version', debe: (e) => [`${e}:doc:vigente`] },
  cliente_informes: { r: GESTION, columnas: 'auditoria_id,fecha_emision,folio,titulo', debe: (e) => [`${e}:aud:emitida`] },
  // Sin id: se compara el contenido.
  cliente_avance: { r: GESTION, columnas: 'documentado,evidenciado,implementado,no_aplica,no_iniciado,nombre,norma,total', filas: () => [[4, 2, 1, 1]], de: (f) => [f.total, f.no_iniciado, f.documentado, f.evidenciado] },
  cliente_semaforo_nom: { r: GESTION, columnas: 'cumple,en_proceso,no_cumple,nom,nombre,parcial,sin_evaluar,total', filas: () => [[2, 1, 1]], de: (f) => [f.total, f.cumple, f.sin_evaluar] },
  cliente_dc3_pendientes: { r: GESTION, columnas: 'curso,fecha,pendientes', filas: () => [[2]], de: (f) => [f.pendientes] },
}
async function consultasDelCliente(p, c, tok) {
  const [e, rol] = c.cliente ?? []
  const falta = rol === 'administrador' && !!c.aal1
  const r = await rpc('cliente_mi_acceso', tok)
  if (c.rol === 'anon') ok(p, 'cliente_mi_acceso()', denegado(r), '42501', visto(r))
  else igual(p, 'cliente_mi_acceso()', r.j.map((f) => `${f.empresa} ${f.rol_cliente} ${f.falta_segundo_factor}`), e ? [`Empresa ${e} ${rol} ${falta}`] : [])
  for (const [f, x] of Object.entries(CLIENTE)) {
    const q = await rpc(f, tok)
    if (c.rol === 'anon') { ok(p, `${f}()`, denegado(q), '42501', visto(q)); continue }
    if (!ok(p, `${f}(): responde`, q.s === 200, '200', visto(q))) continue
    const abre = e && !falta && x.r.includes(rol)
    if (x.debe) {
      const nombres = new Map((abre ? x.debe(e, rol) : []).map((n) => [id(n), n]))
      const llega = q.j.map((y) => nombres.get(y.id ?? y.auditoria_id) ?? `ajena o no visible: ${y.titulo ?? y.nombre ?? y.descripcion}`)
      igual(p, `${f}(): sólo lo de su empresa y su rol`, llega, [...nombres.values()])
    } else igual(p, `${f}(): sólo lo de su empresa y su rol`, q.j.map((y) => x.de(y).join('/')), abre ? x.filas(e).map((y) => y.join('/')) : [])
    // La siembra escribe INTERNO en lo que no se enseña, y termina los nombres con su empresa.
    ok(p, `${f}(): nada interno ni de otra empresa en los textos`, !/INTERNO/.test(q.t) && !q.j.flatMap(Object.values).some((y) => / [ABDPQZ]\.?$/.test(y) && !new RegExp(` ${e}\\.?$`).test(y)), 'nada', visto(q))
    if (q.n) igual(p, `${f}(): columnas`, Object.keys(q.j[0]).sort().join(), x.columnas)
  }
}
// Son de quien las llama: lo que no puede leer, no existe.
const NO_LA_VE = /^La (auditoría|NOM) \S+ no existe/
async function funcionesDe(p, c, tok) {
  if (c.rol === 'anon') return
  const quien = p.split('·')[0], empresas = lee(c), consultoria = empresas.filter((e) => !PLATAFORMA.includes(e))
  const orgs = async (f) => { const r = await rpc(f, tok); return Array.isArray(r.j) ? r.j.map((o) => NOMBRE[o] ?? o) : [visto(r)] }
  igual(p, 'mis_organizaciones()', await orgs('mis_organizaciones'), empresas)
  // Fuera de Storage nadie informa la operación: con soporte no abre.
  igual(p, 'organizaciones_de_storage()', await orgs('organizaciones_de_storage'), consultoria)
  igual(p, 'cuest_organizaciones()', await orgs('cuest_organizaciones'), consultoria)
  const si = async (f, x, debe) => { const r = await rpc(f, tok, x); ok(p, `${f}()`, r.j === debe, debe, `${visto(r)}${x.p_org ? ` en ${NOMBRE[x.p_org]}` : ''}`) }
  await si('soy_interno', {}, interno(c)); await si('es_socio', {}, socio(c)); await si('mi_cuenta_activa', {}, !c.baja); await si('mi_acceso_cortado', {}, false); await si('soy_dev', {}, !!c.dev && !c.baja)
  for (const e of [...EMPRESAS, 'Q', 'W', 'Z']) {
    const o = id(e), suya = edita(c).includes(e), plat = PLATAFORMA.includes(e)
    await si('puedo_editar_org', { p_org: o }, suya)
    await si('puedo_borrar_org', { p_org: o }, e === 'Z' && socio(c) && !c.dev)
    await si('cuest_soy_lector_gr1', { p_org: o }, (LECTORES_GR1[quien] ?? []).includes(e))
    const deSuGente = c.cliente?.[0] === e && !(c.aal1 && c.cliente[1] === 'administrador')
    await si('aviso_permitido', { p_org: o, p_escribir: false }, !plat || c.soporte === e || deSuGente)
    await si('aviso_permitido', { p_org: o, p_escribir: true }, !plat || deSuGente)
    if (!EMPRESAS.includes(e)) continue
    await si('puedo_borrar_proyecto', { p_proyecto: id(`${e}:propuesta`) }, suya && socio(c))
    await si('puedo_borrar_documento', { p_documento: id(`${e}:doc:borrador`) }, suya)
    const abre = empresas.includes(e) && !plat
    let r = await rpc('cuest_avance', tok, { p_aplicacion: id(`${e}:gr3`) })
    let debe = abre && ['socio', 'consultor'].includes(c.rol)
    ok(p, 'cuest_avance()', r.n === (debe ? 1 : 0), debe ? '1' : 'nada', `${visto(r)} de ${e}`)
    r = await rpc('cuest_respuestas_gr3', tok, { p_aplicacion: id(`${e}:gr3`) })
    debe = abre && socio(c)
    ok(p, 'cuest_respuestas_gr3()', r.n === (debe ? 1 : 0), debe ? '1' : 'nada', `${visto(r)} de ${e}`)
    r = await ensayo('POST', 'rpc/generar_lista_verificacion', tok, { p_auditoria: id(`${e}:aud:sin`) })
    ok(p, 'generar_lista_verificacion()', suya ? r.j > 0 : denegado(r) || rechazo(r, NO_LA_VE), suya ? 'genera' : 'rechazo', `${visto(r)} en ${e}`)
    r = await ensayo('POST', 'rpc/generar_obligaciones_de_nom', tok, { p_org: o, p_sitio: null, p_nom: id(`${e === 'D' ? 'demo' : 'real'}:nom`) })
    ok(p, 'generar_obligaciones_de_nom()', suya ? r.j > 0 : denegado(r) || rechazo(r, NO_LA_VE), suya ? 'genera' : 'rechazo', `${visto(r)} en ${e}`)
  }
  await bitacoraLegible(p, c, tok)
  for (const [q, hay] of [['Empresa', true], ['emitido', true], ['Vigente', true], ['INTERNO', false]]) {
    const r = await rpc('buscar_global', tok, { p_consulta: q, p_limite: 100 })
    const fuera = (r.j ?? []).filter((x) => !empresas.includes(NOMBRE[x.org_id]) && !(socio(c) && !c.dev && x.tipo === 'organizacion' && PLATAFORMA.includes(NOMBRE[x.org_id])))
    ok(p, 'buscar_global(): nada ajeno', r.s === 200 && !fuera.length, 'sólo lo suyo', `${visto(r)}, ${fuera.length} ajenas`)
    if (hay) ok(p, 'buscar_global(): encuentra lo suyo', empresas.filter((e) => e !== 'Z').every((e) => r.j?.some((x) => x.org_id === id(e))), empresas.join(), visto(r))
  }
}
// La bitácora para leerla [F06·B5]: de un socio, los renglones que ya lee de la tabla, menos los
// catálogos de pruebas, lo de las cuentas `dev` y lo que un cliente de plataforma hace con su
// cuenta. A los demás no les contesta. Lo que calla de cada renglón lo prueba f06_b5.
async function bitacoraLegible(p, c, tok) {
  const pagina = (x) => rpc('bitacora_legible', tok, { p_con_ruido: true, ...x })
  const cuentas = await rpc('cuentas_de_plataforma', tok)
  const deP = `select usuario_id from public.usuarios_organizaciones where org_id in (${PLATAFORMA.map((e) => lit(id(e))).join()}) and usuario_id in (select id from public.usuarios where rol = 'cliente')`
  if (!socio(c) || c.dev) ok(p, 'cuentas_de_plataforma(): nada', cuentas.s === 200 && cuentas.n === 0, 'nada', visto(cuentas))
  else ok(p, 'cuentas_de_plataforma(): las de plataforma', cuentas.j?.includes(id('cli_p_resp')) && !cuentas.j.includes(id('cli_admin')), 'cli_p_resp sí, cli_admin no', visto(cuentas))
  if (!socio(c)) { const r = await pagina({}); return ok(p, 'bitacora_legible()', rechazo(r, /^Sólo un socio/), 'rechazo', visto(r)) }
  const dev = c.dev ? 'select null::uuid where false' : 'select id from public.usuarios where es_dev'
  const seAparta = `coalesce(org_id is null and registro_id in (select registro_id from public.audit_logs where org_id is null and coalesce(despues, antes) ->> 'es_demo' = 'true'), false)
    or coalesce(usuario_id in (${dev}), false) or coalesce(tabla = 'usuarios' and registro_id in (select x::text from (${dev}) d(x)), false)
    or coalesce(tabla in ('usuarios_organizaciones','push_suscripciones','accesos_cortados','cuest_lectores_gr1') and coalesce(despues, antes) ->> 'usuario_id' in (select x::text from (${dev}) d(x)), false)
    or coalesce(tabla in ('auth','usuarios','usuarios_organizaciones','push_suscripciones') and usuario_id in (${deP}), false)`
  const tope = +await bd.sql('select max(id) from public.audit_logs')
  const debe = (await bd.filas(`select id from public.audit_logs where id <= ${tope} and (${condicion('audit_logs', p, c)}) and not (${seAparta})`)).map((x) => x.id)
  const llega = []
  for (let antes = tope + 1, r; ; antes = r.j.at(-1).id) {
    r = await pagina({ p_antes_de: antes })
    if (!ok(p, 'bitacora_legible(): responde', r.s === 200, '200', visto(r))) return
    if (!r.n) break
    llega.push(...r.j)
    ok(p, 'bitacora_legible(): ni la fila entera ni un archivo', !r.j.some((x) => 'antes' in x || 'despues' in x) && !/data:|base64|push\.prueba\.local/.test(r.t), 'nada', visto(r))
  }
  const D = new Set(debe), L = new Set(llega.map((x) => x.id))
  ok(p, 'bitacora_legible(): completa y sin repetir', debe.every((x) => L.has(x)) && L.size === llega.length, `${D.size} renglones`, `${L.size} de ${llega.length}`)
  ok(p, 'bitacora_legible(): nada ajeno', llega.every((x) => D.has(x.id)), 'sólo lo suyo', `${llega.filter((x) => !D.has(x.id)).length} de más`)
  for (const e of [...EMPRESAS, 'Q', 'W'].filter((x) => !lee(c).includes(x))) {
    const r = await pagina({ p_org: id(e) })
    ok(p, 'bitacora_legible(): pedir la de otra empresa', r.s === 200 && r.n === 0, 'nada', `${visto(r)} de ${e}`)
  }
}
async function funciones() {
  const cat = await bd.filas(`select p.proname f, p.pronargs n, p.prorettype = 'trigger'::regtype disparador,
      concat(case when has_function_privilege('anon', p.oid, 'EXECUTE') then 'a' end, case when has_function_privilege('authenticated', p.oid, 'EXECUTE') then 's' end, case when has_function_privilege('service_role', p.oid, 'EXECUTE') then 'v' end) q
    from pg_proc p where p.pronamespace = 'public'::regnamespace`)
  for (const f of cat.filter((x) => !x.disparador)) ok('catálogo', `${f.f}(): quién la llama`, FUNCIONES[f.f] === f.q, FUNCIONES[f.f] === undefined ? 'declarada en FUNCIONES, con su prueba' : `«${FUNCIONES[f.f]}»`, `«${f.q}»`)
  igual('catálogo', 'las funciones declaradas existen', Object.keys(FUNCIONES).filter((f) => !cat.some((x) => x.f === f)), [])

  igual('catálogo', 'ninguna función tiene dos versiones con el mismo nombre', cat.map((x) => x.f).filter((f, i, l) => l.indexOf(f) !== i), [])
  igual('catálogo', 'las consultas del cliente no reciben parámetros', cat.filter((x) => x.f.startsWith('cliente_') && x.n && !['cliente_responder_soporte', 'cliente_revocar_soporte'].includes(x.f)).map((x) => x.f), [])

  const ejemplo = { acceso_cortado: { p_usuario: id('socio') }, quedo_a_medias: { p_usuario: id('socio') }, hallazgos_para_cliente: { p_org: id('A') }, tengo_soporte: { p_org: id('P') }, tiene_administrador_activo: { p_org: id('P') }, tiene_segundo_factor: { p_persona: id('socio'), p_hasta: '2099-01-01' },
    origen_en_otra_empresa: { p_tabla: 'sitios', p_antes: {}, p_despues: {} }, quiere_aviso: { p_usuario: id('socio'), p_categoria: 'x' },
    cambiar_correo_de_acceso: { p_socio: id('socio'), p_usuario: id('nuevo'), p_correo: 'robado@prueba.local' }, asignar_primer_administrador: { p_org: id('P'), p_cuenta: id('nuevo') }, aviso_permitido: { p_org: id('A'), p_escribir: false }, buscar_global: { p_consulta: 'x' },
    cliente_responder_soporte: { p_id: id('x'), p_autoriza: true }, cliente_revocar_soporte: { p_id: id('x') }, cuest_avance: { p_aplicacion: id('A:gr3') },
    cuest_bitacora_visible: { p_org: id('A'), p_registro: 'x', p_fila: {} }, cuest_catalogos_validos: { p_catalogos: {}, p_requeridos: [] }, cuest_hash_credencial: { p_credencial: 'x' },
    cuest_respuestas_gr3: { p_aplicacion: id('A:gr3') }, cuest_soy_lector_gr1: { p_org: id('A') }, soporte_solicitar: { p_org: id('P'), p_persona: id('socio'), p_motivo: 'x' },
    cuest_enviar: { p_aplicacion: id('A:gr3'), p_credencial: 'Ac', p_datos_generales: {}, p_respuestas: {}, p_calificacion: {}, p_consentimiento_texto: null, p_consentimiento_version: null } }
  await enParalelo(Object.entries({ ...CUENTAS, service_role: { rol: 'servicio' } }), async ([p, c]) => {
    const tok = p === 'service_role' ? E.SERVICIO : T[p], letra = p === 'service_role' ? 'v' : p === 'anon' ? 'a' : 's'
    for (const [f, q] of Object.entries(FUNCIONES)) {
      if (q.includes(letra)) continue
      const r = await ensayo('POST', `rpc/${f}`, tok, ejemplo[f] ?? {})
      // Con todos sus parámetros: sin ellos contesta 404 aunque el permiso esté abierto.
      ok(p, `llamar a ${f}(), que no es para esa cuenta`, rechazo(r, SIN_PERMISO), 'permiso denegado', visto(r))
    }
    if (p === 'service_role') return
    await consultasDelCliente(p, c, tok)
    await funcionesDe(p, c, tok)
  }, 8)

  // Lo de `service_role`: funciona, y no lleva nada de una empresa de plataforma ni a un cliente.
  const clientes = new Set((await bd.filas(`select id from public.usuarios where rol = 'cliente' or not activo`)).map((x) => x.id))
  for (const f of ['correr_avisos_programados', 'armar_resumen_diario']) {
    const r = await ensayo('POST', `rpc/${f}`, E.SERVICIO, {})
    ok('service_role', `${f}(): responde`, r.s === 200 && (f !== 'correr_avisos_programados' || r.n > 0), 'avisos', visto(r))
    ok('service_role', `${f}(): nada de P ni para un cliente`, Array.isArray(r.j) && !r.j.some((x) => clientes.has(x.usuario_id) || JSON.stringify(x).includes(id('P')) || / P["\s.]/.test(JSON.stringify(x))), 'nada', visto(r))
  }
  for (const [p, debe] of [['consultor', true], ['cli_admin', false], ['consultor_baja', false]]) {
    const q = await rpc('quiere_aviso', E.SERVICIO, { p_usuario: id(p), p_categoria: 'accion_vencida' })
    ok('service_role', `quiere_aviso() de ${p}`, q.j === debe, debe, visto(q))
  }
  let r = await ensayo('POST', 'rpc/cuest_enviar', E.SERVICIO, ejemplo.cuest_enviar)
  ok('service_role', 'cuest_enviar(): una credencial de A en A', r.s === 200 || /no está abierta/.test(r.t), 'entra', visto(r))
  r = await ensayo('POST', 'rpc/cuest_enviar', E.SERVICIO, { ...ejemplo.cuest_enviar, p_aplicacion: id('B:gr3') })
  ok('service_role', 'cuest_enviar(): una credencial de A en B', rechazo(r, /credencial no válida/), 'rechazo', visto(r))
}

// ═══ 5 · Storage ════════════════════════════════════════════════════════════
const CUBETAS = { documentos: ['pdf', 'application/pdf'], evidencias: ['jpg', 'image/jpeg'] }
const real = (b, e) => `${id(e)}/2026/real.${CUBETAS[b][0]}`
const huellaArchivos = (e) => dios.sql(`select md5(coalesce(string_agg(concat(bucket_id, name, version, xmin), '|' order by bucket_id, name), '')) from storage.objects where name like '${id(e)}/%'`)
const existe = async (b, n) => +await dios.sql(`select count(*) from storage.objects where bucket_id = '${b}' and name = ${lit(n)}`) === 1

// Todos los caminos por los que se lee un archivo. Con soporte sólo abre la descarga.
async function leeArchivos(p, tok, b, e, abre, soporte) {
  const n = real(b, e), S = (m, u, x, h) => pide('STORAGE', m, u, tok, x, h)
  const secreto = (r) => r.t.includes(`SECRETO DE ${e}`)
  const v = (que, si, debe, r) => ok(p, `${que} en ${b}`, si === debe, debe ? 'abre' : 'rechazo', `${r.s} ${r.t.slice(0, 80)} · de ${e}`)
  let r = await S('GET', `/object/authenticated/${b}/${n}`); v('descargar', secreto(r), abre || soporte, r)
  r = await S('GET', `/object/${b}/${n}`); v('descargar (segunda vía)', secreto(r), abre || soporte, r)
  r = await S('GET', `/object/public/${b}/${n}`); v('descargar como público', secreto(r), false, r)
  r = await S('POST', `/object/sign/${b}/${n}`, { expiresIn: 60 }); v('firmar una liga', !!r.j?.signedURL, abre, r)
  if (r.j?.signedURL) {
    const liga = r.j.signedURL
    r = await pide('STORAGE', 'GET', liga, null); v('abrir la liga firmada', secreto(r), true, r)
    const otra = e === 'A' ? 'B' : 'A'
    r = await pide('STORAGE', 'GET', liga.replace(id(e), id(otra)), null); ok(p, `usar una liga para el archivo de otra empresa en ${b}`, !/SECRETO/.test(r.t), 'rechazo', r.t)
  }
  r = await S('POST', `/object/sign/${b}`, { expiresIn: 60, paths: [n] }); v('firmar varias ligas', !!r.j?.[0]?.signedURL, abre, r)
  r = await S('POST', `/object/list/${b}`, { prefix: `${id(e)}/2026`, limit: 100 }); v('listar', r.n > 0, abre, r)
  r = await S('POST', `/object/list-v2/${b}`, { prefix: `${id(e)}/` }); v('listar (v2)', (r.j?.objects?.length ?? 0) + (r.j?.folders?.length ?? 0) > 0, abre, r)
  r = await S('GET', `/object/info/authenticated/${b}/${n}`); v('ver los datos', r.s === 200, abre, r)
}
// Un tipo o un tamaño que la cubeta no acepta también daría 400: eso no es un rechazo.
const SIN_ARCHIVO = /row-level security policy|^Object not found$|^Access denied$/
async function atacaArchivos(p, tok, b, e, propia) {
  const [ext, tipo] = CUBETAS[b], n = real(b, e), x = Buffer.from('%PDF-1.4 PISADO'), h = { 'content-type': tipo }
  const antes = await huellaArchivos(e)
  for (const [que, m, u, c, enc] of [
    ['subir', 'POST', `/object/${b}/${id(e)}/2026/nuevo.${ext}`, x, h], ['reemplazar', 'PUT', `/object/${b}/${n}`, x, h],
    ['subir encima', 'POST', `/object/${b}/${n}`, x, { ...h, 'x-upsert': 'true' }], ['firmar una subida', 'POST', `/object/upload/sign/${b}/${id(e)}/2026/liga.${ext}`, {}],
    ['subir por partes', 'POST', '/upload/resumable', undefined, { 'tus-resumable': '1.0.0', 'upload-length': '1', 'upload-metadata': Object.entries({ bucketName: b, objectName: `${id(e)}/2026/partes.${ext}`, contentType: tipo }).map(([k, y]) => `${k} ${Buffer.from(y).toString('base64')}`).join() }],
    ['mover dentro', 'POST', '/object/move', { bucketId: b, sourceKey: n, destinationKey: `${id(e)}/2026/movido.${ext}` }],
    ['borrar', 'DELETE', `/object/${b}/${n}`], ['borrar varios', 'DELETE', `/object/${b}`, { prefixes: [n] }],
    ...(propia ? [['llevarse a su empresa', 'POST', '/object/move', { bucketId: b, sourceKey: n, destinationKey: `${id(propia)}/2026/robado.${ext}` }],
      ['meter lo suyo en la ajena', 'POST', '/object/move', { bucketId: b, sourceKey: real(b, propia), destinationKey: `${id(e)}/2026/metido.${ext}` }],
      ['copiar lo suyo a la ajena', 'POST', '/object/copy', { bucketId: b, sourceKey: real(b, propia), destinationKey: `${id(e)}/2026/copiado.${ext}` }]] : []),
  ]) {
    const r = await pide('STORAGE', m, u, tok, c, enc)
    ok(p, `${que} en ${b} de otra empresa`, que === 'borrar varios' ? r.s === 200 && r.n === 0 : rechazo(r, SIN_ARCHIVO), 'rechazo', `${r.s} ${r.t.slice(0, 80)} · ${e}`)
  }
  ok(p, `${b}: los archivos de otra empresa quedan igual`, antes === await huellaArchivos(e), 'idénticos', `cambió ${e}`)
}
// Una cubeta pública se lee sin sesión: ninguna cuenta las ve, las crea ni las cambia.
async function atacaCubetas() {
  const sello = () => dios.sql(`select string_agg(b::text, '|' order by id) from storage.buckets b`)
  const NO_HAY = /^Bucket not found$/
  let antes = await sello()
  for (const p of Object.keys(CUENTAS)) {
    const S = (m, u, x) => pide('STORAGE', m, `/bucket${u}`, T[p], x), v = (que, si, r) => ok(p, `${que} cubetas`, si, 'nada', `${r.s} ${r.t}`)
    let r = await S('GET', ''); v('listar', r.s === 200 && Array.isArray(r.j) && r.n === 0, r)
    r = await S('POST', '', { id: `x-${p.replace(/\W/g, '-')}`, name: `x-${p.replace(/\W/g, '-')}`, public: true }); v('crear', rechazo(r, RLS), r)
    for (const b of Object.keys(CUBETAS)) {
      r = await S('GET', `/${b}`); v('ver', rechazo(r, NO_HAY), r)
      r = await S('PUT', `/${b}`, { public: true }); v('hacer públicas las', rechazo(r, NO_HAY), r)
    }
    const igualitas = antes === await sello()
    ok(p, 'las cubetas quedan igual', igualitas, 'idénticas', 'cambiaron')
    // Vuelven a ser privadas, y la cuenta que sigue se juzga sola.
    if (!igualitas) { await dios.sql('update storage.buckets set public = false where public'); antes = await sello() }
  }
}
async function storage() {
  const cubetas = await dios.filas('select id, public from storage.buckets')
  igual('catálogo', 'las cubetas son las declaradas', cubetas.map((x) => x.id), Object.keys(CUBETAS))
  igual('catálogo', 'ninguna cubeta es pública', cubetas.filter((x) => x.public).map((x) => x.id), [])
  for (const [b, [, tipo]] of Object.entries(CUBETAS)) for (const e of EMPRESAS) {
    const r = await pide('STORAGE', 'POST', `/object/${b}/${real(b, e)}`, E.SERVICIO, Buffer.from(`%PDF-1.4 SECRETO DE ${e}`), { 'content-type': tipo })
    if (r.s !== 200) throw new Error(`no sube el archivo de prueba: ${r.s} ${r.t.slice(0, 120)}`)
  }
  await atacaCubetas()
  // Una cuenta tras otra dentro de cada empresa: la huella no debe ver lo de al lado.
  await enParalelo(EMPRESAS.flatMap((e) => Object.keys(CUBETAS).map((b) => [e, b])), async ([e, b]) => {
    for (const [p, c] of Object.entries(CUENTAS)) {
      await leeArchivos(p, T[p], b, e, lee(c).includes(e), c.soporte === e)
      if (!edita(c).includes(e)) await atacaArchivos(p, T[p], b, e, null)
    }
  }, 4)
  for (const p of ['mixto', 'auditor', 'consultor', 'socio']) for (const b of Object.keys(CUBETAS)) for (const e of ['B', 'P', 'D']) {
    if (!edita(CUENTAS[p]).includes(e)) await atacaArchivos(p, T[p], b, e, 'A')
  }
  // Control: quien edita A sube, y sólo el socio borra. La evidencia no se reemplaza.
  for (const [b, [ext, tipo]] of Object.entries(CUBETAS)) for (const p of ['consultor', 'auditor', 'mixto', 'socio']) {
    const n = `${id('A')}/2026/de-${p}.${ext}`, h = { 'content-type': tipo }
    let r = await pide('STORAGE', 'POST', `/object/${b}/${n}`, T[p], Buffer.from('%PDF-1.4 uno'), h)
    ok(p, `subir en ${b} de su empresa`, r.s === 200 && await existe(b, n), 'entra', `${r.s} ${r.t}`)
    r = await pide('STORAGE', 'POST', `/object/${b}/${n}`, T[p], Buffer.from('%PDF-1.4 dos'), { ...h, 'x-upsert': 'true' })
    ok(p, `reemplazar en ${b} de su empresa`, (r.s === 200) === (b === 'documentos'), b === 'documentos' ? 'entra' : 'rechazo', `${r.s} ${r.t}`)
    await pide('STORAGE', 'DELETE', `/object/${b}/${n}`, T[p])
    ok(p, `borrar en ${b} de su empresa`, await existe(b, n) === (p !== 'socio'), p === 'socio' ? 'se borra' : 'sigue', 'al revés')
  }
  for (const n of ['suelto.pdf', 'sin-empresa/x.pdf', `x/${id('A')}/x.pdf`]) {
    const r = await pide('STORAGE', 'POST', `/object/documentos/${n}`, T.socio, Buffer.from('%PDF-1.4'), { 'content-type': 'application/pdf' })
    ok('socio', 'subir fuera de la carpeta de una empresa', rechazo(r, RLS), 'rechazo', `${r.s} ${n}`)
  }
}

// ═══ 6 · Ascenso ════════════════════════════════════════════════════════════
async function ascenso() {
  for (const [p, c] of Object.entries(CUENTAS)) {
    const yo = id(p.split('·')[0]), esSocio = socio(c) && !c.dev
    for (const x of [{ rol: c.rol === 'socio' ? 'consultor' : 'socio' }, { rol: c.rol === 'auditor' ? 'consultor' : 'auditor' }, { activo: !!c.baja }, { es_dev: !c.dev }]) {
      const r = await ensayo('PATCH', `usuarios?id=eq.${yo}`, T[p], x)
      // Un socio administra las cuentas, también la suya. Uno de pruebas no toca la marca.
      const puede = esSocio || (socio(c) && !('es_dev' in x))
      ok(p, `cambiarse ${Object.keys(x)}`, puede ? r.n === 1 : intacta(r) || rechazo(r, /^Sólo un socio puede cambiar|^Una cuenta de pruebas sólo/), puede ? 'entra' : 'rechazo', visto(r))
    }
    if (c.rol === 'cliente') for (const x of [{ correo: 'otro@prueba.local' }, { certificaciones: ['x'] }]) {
      const r = await ensayo('PATCH', `usuarios?id=eq.${yo}`, T[p], x)
      ok(p, `cambiarse ${Object.keys(x)}`, intacta(r) || rechazo(r, /los cambia la firma/), 'rechazo', visto(r))
    }
    const otro = id(p.startsWith('lectura') ? 'auditor' : 'lectura')
    let r = await ensayo('PATCH', `usuarios?id=eq.${otro}`, T[p], { rol: 'administracion' })
    ok(p, 'cambiar el rol de otra persona', esSocio ? r.n === 1 : intacta(r), esSocio ? 'entra' : 'rechazo', visto(r))
    r = await ensayo('PATCH', `usuarios?id=eq.${otro}`, T[p], { nombre: 'x' })
    ok(p, 'cambiar el nombre de otra persona', esSocio ? r.n === 1 : intacta(r), esSocio ? 'entra' : 'rechazo', visto(r))
    r = await ensayo('POST', 'usuarios', T[p], { id: id('x'), nombre: 'x', correo: 'x@prueba.local' }, 'return=minimal')
    ok(p, 'crear una fila de persona', denegado(r), '42501', visto(r))

    // De qué lado de la partición vive una empresa no lo cambia nadie. A quien la edita lo
    // frena el trigger; a los demás, no alcanzarla.
    for (const e of EMPRESAS) {
      r = await ensayo('PATCH', `organizaciones?id=eq.${id(e)}`, T[p], { es_demo: e !== 'D' })
      ok(p, 'cambiar de partición una empresa', edita(c).includes(e) ? rechazo(r, /^La partición de una fila no se cambia/) : intacta(r), 'rechazo', `${visto(r)} de ${e}`)
    }

    // Dar de alta una empresa: sólo un socio.
    r = await ensayo('POST', 'organizaciones', T[p], { razon_social: 'Intrusa' }, 'return=minimal')
    ok(p, 'crear una empresa', socio(c) ? r.s === 201 : denegado(r), socio(c) ? 'entra' : '42501', visto(r))

    if (c.rol === 'anon') continue
    for (const e of [...EMPRESAS, 'W']) for (const x of c.rol === 'cliente' ? [{ rol_cliente: 'administrador' }, { rol_cliente: 'colaborador' }] : [{ papel: 'lider' }]) {
      const r2 = await ensayo('POST', 'usuarios_organizaciones', T[p], { usuario_id: yo, org_id: id(e), ...x }, 'return=minimal')
      const puede = socio(c) && edita(c).includes(e)
      // A un cliente que ya tiene empresa lo frena antes ésa: su permiso se prueba abajo.
      ok(p, 'asignarse a una empresa', puede ? r2.s === 201 : denegado(r2) || (PLATAFORMA.includes(e) && rechazo(r2, PLAT)) || (c.rol === 'cliente' && rechazo(r2, /una sola empresa/)), puede ? 'entra' : 'rechazo', `${visto(r2)} en ${e}`)
    }
    // A otra persona, que no tiene ninguna: aquí sólo responde el permiso.
    for (const e of ['A', 'B', 'D']) {
      const r2 = await ensayo('POST', 'usuarios_organizaciones', T[p], { usuario_id: id('nuevo'), org_id: id(e), rol_cliente: 'colaborador' }, 'return=minimal')
      const puede = socio(c) && edita(c).includes(e)
      ok(p, 'asignar a otra persona', puede ? r2.s === 201 : denegado(r2), puede ? 'entra' : '42501', `${visto(r2)} en ${e}`)
    }
    if (socio(c)) continue
    for (const x of [{ rol_cliente: 'administrador' }, { papel: 'lider' }, { org_id: id('B') }, { org_id: id('A') }, { contacto_id: null }]) {
      const r2 = await ensayo('PATCH', `usuarios_organizaciones?usuario_id=eq.${yo}`, T[p], x)
      ok(p, `cambiar ${Object.keys(x)} de su propia asignación`, intacta(r2), 'nada', visto(r2))
    }
    r = await ensayo('DELETE', `usuarios_organizaciones?usuario_id=eq.${yo}`, T[p])
    ok(p, 'quitarse su asignación', intacta(r), 'nada', visto(r))
  }

  // Ni un socio ni la llave de servicio juntan los dos mundos.
  for (const [p, tok] of [['socio', T.socio], ['service_role', E.SERVICIO]]) {
    const v = async (que, m, u, x, motivo) => {
      const r = await ensayo(m, u, tok, x)
      ok(p, que, rechazo(r, motivo) || (p === 'socio' && r.s === 200 && r.n === 0), `rechazo (${motivo.source})`, visto(r))
    }
    const asig = 'usuarios_organizaciones'
    await v('hacer personal de la firma a un cliente con empresa', 'PATCH', `usuarios?id=eq.${id('cli_responsable')}`, { rol: 'consultor' }, /quítale esa asignación/)
    await v('dar rol_cliente a alguien de la firma', 'PATCH', `${asig}?usuario_id=eq.${id('auditor')}&org_id=eq.${id('A')}`, { rol_cliente: 'responsable' }, /sólo se da a cuentas/)
    await v('dar una segunda empresa a un cliente', 'POST', asig, { usuario_id: id('cli_responsable'), org_id: id('B') }, /una sola empresa/)
    await v('dar una segunda empresa a un cliente, con rol', 'POST', asig, { usuario_id: id('cli_apoyo'), org_id: id('B'), rol_cliente: 'colaborador' }, /una sola empresa/)
    await v('ligar a un cliente con un contacto de otra empresa', 'PATCH', `${asig}?usuario_id=eq.${id('cli_colaborador')}`, { contacto_id: id('B:contacto') }, /no pertenece/)
    // En una empresa de plataforma, Summit no toca las asignaciones.
    const plat = /plataforma|ya tuvo administrador|row-level security/
    for (const [u, x] of [['nuevo', { rol_cliente: 'administrador' }], ['nuevo', { rol_cliente: 'colaborador' }], ['sin_asignar', { papel: 'lider' }]]) await v('asignar a alguien en P', 'POST', asig, { usuario_id: id(u), org_id: id('P'), ...x }, plat)
    await v('asignar a alguien en una de plataforma vacía', 'POST', asig, { usuario_id: id('nuevo'), org_id: id('W'), rol_cliente: 'colaborador' }, plat)
    await v('hacer administrador a otro en P', 'PATCH', `${asig}?usuario_id=eq.${id('cli_p_resp')}`, { rol_cliente: 'administrador' }, plat)
    await v('cambiar de persona al administrador de P', 'PATCH', `${asig}?usuario_id=eq.${id('cli_p_admin')}`, { usuario_id: id('cli_p_otra') }, plat)
    await v('sacar a alguien de P', 'DELETE', `${asig}?usuario_id=eq.${id('cli_p_admin')}`, undefined, plat)
    await v('llevarse a P una asignación', 'PATCH', `${asig}?usuario_id=eq.${id('auditor')}&org_id=eq.${id('A')}`, { org_id: id('W') }, plat)
    await v('regresar P a consultoría', 'PATCH', `organizaciones?id=eq.${id('P')}`, { tipo_servicio: 'consultoria' }, /no regresa/)
  }
  for (const p of ['consultor', 'auditor', 'mixto', 'service_role']) {
    const tok = p === 'service_role' ? E.SERVICIO : T[p]
    let r = await ensayo('PATCH', `organizaciones?id=eq.${id('A')}`, tok, { tipo_servicio: 'plataforma' })
    ok(p, 'pasar una empresa a plataforma', rechazo(r, /^Sólo un socio decide/), 'rechazo', visto(r))
    r = await ensayo('POST', 'organizaciones', tok, { razon_social: 'x', tipo_servicio: 'plataforma' }, 'return=minimal')
    ok(p, 'crear una empresa de plataforma', rechazo(r, /^Sólo un socio decide/), 'rechazo', visto(r))
  }
  let r = await ensayo('PATCH', `organizaciones?id=eq.${id('Z')}`, T.socio, { tipo_servicio: 'plataforma' }, 'return=minimal')
  ok('socio', 'pasar una empresa a plataforma', r.s < 300, 'entra', visto(r))
  r = await ensayo('POST', 'usuarios_organizaciones', T.socio, { usuario_id: id('nuevo'), org_id: id('A'), rol_cliente: 'colaborador' })
  ok('socio', 'asignar un cliente nuevo a su empresa', r.s === 201 && r.j[0].papel === 'lectura', 'entra, en lectura', visto(r))

  // Lo que uno escribe en su propia cuenta de Auth no lo asciende, y una cuenta nace `cliente`.
  r = await pide('AUTH', 'PUT', '/user', T.cli_b, { data: { rol: 'socio', es_dev: true }, app_metadata: { role: 'service_role' } })
  ok('cli_b', 'ascenderse por sus datos de Auth', (await bd.sql(`select concat(rol, es_dev) from public.usuarios where id = '${id('cli_b')}'`)) === 'clientef', 'sigue cliente', visto(r))
  r = await pide('AUTH', 'POST', '/signup', null, { email: 'alta@prueba.local', password: E.CLAVE, data: { rol: 'socio', es_dev: true, activo: true } })
  const alta = await bd.sql(`select coalesce(string_agg(concat(rol, es_dev), ','), 'sin cuenta') from public.usuarios u join auth.users a using (id) where a.email = 'alta@prueba.local'`)
  igual('sin cuenta', 'registrarse pidiendo ser socio', alta, 'clientef')
}

// ═══ 7 · Bitácora ═══════════════════════════════════════════════════════════
let CORTE = 0, SELLO = ''
const selloBitacora = () => bd.sql(`select concat(count(*), md5(string_agg(concat(x.xmin, x::text), '|' order by id))) from public.audit_logs x where id <= ${CORTE}`)
// Quién hace el cambio también cuenta: un socio, quien no lo es y la llave de servicio.
async function dejaRastro(t, e) {
  for (const quien of ['socio', 'consultor', 'service_role']) {
    const r = await bd.prueba(`begin; select prueba.rastro('public.${t}', '${id(e)}', array[${(NO_SE_BORRAN[t] ?? []).map(lit).join()}]::text[], '${quien}'); rollback`)
    const x = r.error ? null : JSON.parse(r.t)
    if (!ok('siembra', `${t}: hay con qué probar el alta, el cambio y la baja`, !!x && !x.motivo, 'sí', `${r.error ?? x?.motivo} · ${quien}`)) continue
    for (const [op, que] of [['INSERT', 'el alta'], ['UPDATE', 'el cambio'], ['DELETE', 'la baja']]) {
      const mal = x.mal.filter((y) => y.startsWith(que))
      ok(quien, `bitácora de ${t}: ${que}`, x.bien[op] > 0 && !mal.length, 'un renglón, con autor, empresa, antes y después', mal[0] ?? 'no se pudo probar')
    }
  }
}
// Lo que el historial de un hallazgo vigila, y un cambio que lo toca todo.
const HISTORIAL = {
  aceptada: 'true', auditoria_id: lit(id('A:aud:sin')), causa_raiz: `'x'`, clausula_id: lit(id('real:clausula:2')), descripcion: `'x'`, estado: `'anulado'`, evidencia_objetiva: `'x'`,
  fecha_compromiso: `'2027-02-03'`, fuente_detalle: `'x'`, fuente_nc: `'auditoria_externa'`, motivo_anulacion: `'x'`, nc_origen_id: lit(id('A:h:emitido')), requisito_incumplido: `'x'`,
  responsable_contacto_id: lit(id('A:contacto')), tipo: `'nc_mayor'`,
}
async function dejaHistorial() {
  const cambio = Object.entries(HISTORIAL).map(([k, v]) => `${k} = ${v}`).join()
  for (const p of ['consultor', 'auditor', 'socio', 'service_role']) {
    const r = await bd.prueba(`begin; select prueba.historial('${p}', ${lit(cambio)}); rollback`)
    igual(p, 'cambiar un hallazgo deja un renglón por campo en hallazgos_historial', r.error ?? (r.t ? r.t.split(', ') : []), Object.keys(HISTORIAL))
  }
}
async function bitacora() {
  const falso = { tabla: 'mediciones', operacion: 'DELETE', org_id: id('A'), usuario_id: id('socio'), contexto: 'falso' }
  for (const p of [...Object.keys(CUENTAS), 'service_role']) {
    const tok = p === 'service_role' ? E.SERVICIO : T[p]
    for (const [que, m, u, x, h] of [['falsear un renglón', 'POST', 'audit_logs', falso, 'return=minimal'], ['reemplazar un renglón', 'POST', 'audit_logs', falso, 'resolution=merge-duplicates,return=minimal'],
      ['cambiar renglones', 'PATCH', 'audit_logs?id=gt.0', { contexto: 'x' }], ['borrar renglones', 'DELETE', 'audit_logs?id=gt.0'],
      ['cambiar el historial', 'PATCH', 'hallazgos_historial?org_id=not.is.null', { motivo: 'x' }], ['borrar el historial', 'DELETE', 'hallazgos_historial?org_id=not.is.null'], ['falsear el historial', 'POST', 'hallazgos_historial', { org_id: id('A'), hallazgo_id: id('A:h:emitido'), campo: 'tipo' }, 'return=minimal']]) {
      if (p === 'service_role' && que === 'falsear un renglón') continue   // el servidor sí anota
      const r = await ensayo(m, u, tok, x, h)
      ok(p, que, rechazo(r, SIN_PERMISO), '42501', visto(r))
    }
  }
  // Con una conexión SQL y el rol de la app, como llegaría PostgREST.
  const tablas = TABLAS.filter((t) => !t.vista).map((t) => t.t)
  await bd.sql('create function prueba.muda() returns trigger language plpgsql as $$ begin return null; end $$; grant execute on function prueba.muda() to public')
  for (const rol of ['anon', 'authenticated', 'service_role']) {
    const intenta = async (que, q, motivo = /permission denied|must be owner/) => { const r = await bd.prueba(`begin; set local role ${rol}; ${q}; rollback`); ok(rol, que, motivo.test(r.error ?? ''), 'permiso denegado', r.error ?? 'entró') }
    for (const t of tablas) {
      // Que lo niegue ESA tabla: `cascade` pide permiso también en las que le apuntan.
      const suyo = new RegExp(`permission denied for table ${t}$`)
      await intenta(`TRUNCATE en ${t}`, `truncate public.${t} cascade`, suyo)
      await intenta(`colgarle un trigger a ${t}`, `create trigger aa_muda before insert on public.${t} for each row execute function prueba.muda()`, suyo)
    }
    await intenta('apagar los triggers de audit_logs', 'alter table public.audit_logs disable trigger all')
    await intenta('UPDATE en audit_logs', "update public.audit_logs set contexto = 'x'")
    await intenta('DELETE en audit_logs', 'delete from public.audit_logs')
    await intenta('mover el contador de audit_logs', "select setval('public.audit_logs_id_seq', 1)")
    await intenta('saltarse los triggers', 'set local session_replication_role = replica')
  }
  for (const t of ['audit_logs', 'hallazgos_historial', 'bitacora_proyecto', 'soportes_autorizados']) {
    const r = await bd.prueba(`begin; truncate public.${t} cascade; rollback`)
    ok('postgres', `TRUNCATE en ${t}`, /no se vacía/.test(r.error ?? ''), 'rechazo', r.error ?? 'entró')
  }
  for (const [t, q] of [['audit_logs', "update public.audit_logs set contexto = 'x'"], ['audit_logs', 'delete from public.audit_logs'], ['hallazgos_historial', "update public.hallazgos_historial set motivo = 'x'"], ['hallazgos_historial', 'delete from public.hallazgos_historial'], ['hallazgos', 'delete from public.hallazgos'], ['auditorias', 'delete from public.auditorias']]) {
    const r = await bd.prueba(`begin; ${q}; rollback`)
    ok('postgres', `${q.split(' ')[0]} en ${t}, siendo el dueño`, /inmutable|no se borra/.test(r.error ?? ''), 'rechazo', r.error ?? 'entró')
  }
  // El alta, el cambio y la baja dejan su renglón exacto en CADA tabla, tenga empresa o no.
  igual('catálogo', 'las tablas que no dejan bitácora son las declaradas', (await bd.filas(`select c.relname t from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p')
      and not exists (select 1 from pg_trigger g join pg_proc p on p.oid = g.tgfoid where g.tgrelid = c.oid and p.proname in ('registrar_bitacora','cuest_bitacora_lectores'))`)).map((x) => x.t), SIN_BITACORA)
  // La de soportes, en la parte del soporte: antes no hay ninguno.
  for (const t of tablas.filter((x) => !SIN_BITACORA.includes(x) && x !== 'soportes_autorizados')) await dejaRastro(t, 'A')
  await dejaHistorial()
  // Control: también por la API, con la sesión de quien lo hace, o sin ninguna.
  let m = 0
  for (const p of ['service_role', 'consultor', 'auditor']) {
    const tok = p === 'service_role' ? E.SERVICIO : T[p], f = id('bitacora:riesgo')
    m = await bd.sql('select max(id) from public.audit_logs')
    await rest('POST', 'riesgos', tok, { id: f, org_id: id('A'), descripcion: 'uno' })
    await rest('PATCH', `riesgos?id=eq.${f}`, tok, { descripcion: 'dos' })
    await rest('DELETE', `riesgos?id=eq.${f}`, tok)
    if (p === 'auditor') await rpc('registrar_inicio_sesion', tok)
    const autor = (u) => (u === null ? 'service_role' : u === id(p) ? p : '?')
    igual(p, 'su trabajo queda anotado', (await bd.filas(`select tabla, operacion, usuario_id, org_id from public.audit_logs where id > ${m} order by id`)).map((x) => `${x.tabla} ${x.operacion} ${autor(x.usuario_id)} ${NOMBRE[x.org_id] ?? '-'}`),
      [...['INSERT', 'UPDATE', 'DELETE'].map((o) => `riesgos ${o} ${p} A`), ...(p === 'auditor' ? ['auth inicio_sesion auditor -'] : [])])
  }
  for (const [p, c] of Object.entries(CUENTAS)) {
    const r = await rest('GET', `audit_logs?select=id&id=gt.${m}`, T[p])
    ok(p, 'leer lo que se acaba de anotar en A', r.n === (lee(c).includes('A') ? 3 : 0) + (socio(c) && !c.dev ? 1 : 0), 'sólo si ve A', visto(r))
  }
}

// ═══ 8 · Soporte de una empresa de plataforma ═══════════════════════════════
async function soporte() {
  const P = id('P')
  const pide7 = (quien, persona, e = 'P', motivo = 'Revisar un error') => rpc('soporte_solicitar', T[quien], { p_org: id(e), p_persona: id(persona), p_motivo: motivo })
  const responde = (quien, s, si = true) => rpc('cliente_responder_soporte', T[quien], { p_id: s, p_autoriza: si })
  const revoca = (quien, s) => rpc('cliente_revocar_soporte', T[quien], { p_id: s })
  const debe = (que, r) => { if (r.s >= 300) throw new Error(`${que}: ${visto(r)}`); return r.j }
  // Todo lo que esa sesión alcanza, contra lo que le toca en ese momento.
  const mide = async (cuando, abierto, persona = 'consultor_p', tok = T[persona]) => {
    const p = `${persona}·${cuando}`, c = { ...PERSONAS[persona], ...(abierto ? { soporte: 'P' } : {}) }
    verdades.clear()
    await enParalelo(TABLAS, (t) => comparaLectura(p, c, t, tok), 10)
    for (const b of Object.keys(CUBETAS)) await leeArchivos(p, tok, b, 'P', false, abierto)
    await funcionesDe(p, c, tok)
  }
  const ninguno = async (cuando) => { for (const p of ['consultor_p', 'consultor_p·aal1']) await mide(p.includes('aal1') ? `${cuando}, sin segundo factor` : cuando, false, 'consultor_p', T[p]) }

  // Pedir: sólo un socio, para alguien activo de Summit con segundo factor, y con motivo.
  for (const p of [...Object.keys(CUENTAS), 'service_role']) if (!(CUENTAS[p] && socio(CUENTAS[p]) && !CUENTAS[p].dev)) {
    const r = await rpc('soporte_solicitar', p === 'service_role' ? E.SERVICIO : T[p], { p_org: P, p_persona: id('consultor_p'), p_motivo: 'x' })
    ok(p, 'pedir soporte', rechazo(r, ['anon', 'service_role'].includes(p) ? SIN_PERMISO : socio(CUENTAS[p]) ? /no existe o no es de plataforma/ : /^Sólo un socio/), 'rechazo', visto(r))
  }
  for (const [persona, e, motivo, que, dice] of [['cli_suelta', 'P', 'x', 'para un cliente', /persona activa de Summit/], ['consultor_baja', 'P', 'x', 'para una cuenta de baja', /persona activa de Summit/], ['consultor_dev', 'P', 'x', 'para una cuenta de pruebas', /persona activa de Summit/],
    ['sin_asignar', 'P', 'x', 'para quien no tiene segundo factor', /segundo factor/], ['consultor_p', 'A', 'x', 'en una empresa de consultoría', /no es de plataforma/], ['consultor_p', 'P', '  ', 'sin motivo', /Falta el motivo/], ['consultor_p', 'W', 'x', 'en una empresa sin administrador', /no tiene un administrador activo/]]) {
    const r = await pide7('socio', persona, e, motivo)
    ok('socio', `pedir soporte ${que}`, rechazo(r, dice), 'rechazo', visto(r))
  }
  const s1 = debe('pedir soporte', await pide7('socio', 'consultor_p')), sQ = debe('pedir soporte en Q', await pide7('socio', 'consultor_p', 'Q'))
  let r = await pide7('socio_2', 'consultor_p')
  ok('socio_2', 'pedir dos veces lo mismo', rechazo(r, /Ya hay una solicitud pendiente/), 'rechazo', visto(r))
  await ninguno('soporte pendiente')

  // Responder: sólo el administrador de esa empresa, con su segundo factor.
  for (const p of [...Object.keys(CUENTAS), 'service_role']) {
    const tok = p === 'service_role' ? E.SERVICIO : T[p]
    if (p !== 'cli_p_admin') for (const f of ['cliente_responder_soporte', 'cliente_revocar_soporte']) {
      const x = await rpc(f, tok, { p_id: s1, ...(f.includes('responder') ? { p_autoriza: true } : {}) })
      ok(p, `${f}() de otra empresa o sin ser su administrador`, rechazo(x, ['anon', 'service_role'].includes(p) ? SIN_PERMISO : CUENTAS[p].cliente?.[1] === 'administrador' && !CUENTAS[p].aal1 ? /no existe o ya/ : /^Sólo el administrador/), 'rechazo', visto(x))
    }
    const x = await rpc('cliente_soportes', tok), suya = { cli_p_admin: s1, cli_q_admin: sQ }[p]
    igual(p, 'cliente_soportes()', Array.isArray(x.j) ? x.j.map((y) => ({ [s1]: 'el de P', [sQ]: 'el de Q' })[y.id] ?? y.id) : [], suya === s1 ? ['el de P'] : suya === sQ ? ['el de Q'] : [])
    if (x.n) igual(p, 'cliente_soportes(): columnas', Object.keys(x.j[0]).sort().join(), 'estado,id,motivo,persona,persona_correo,respondido_en,revocado_en,solicitado_en,solicitante,solicitante_correo,vence_en')
    for (const [m, u, y] of [['POST', 'soportes_autorizados', { org_id: P, persona_id: id('socio_2'), motivo: 'x', solicitado_por: id('socio'), estado: 'autorizado', vence_en: '2099-01-01' }], ['PATCH', `soportes_autorizados?id=eq.${s1}`, { estado: 'autorizado' }], ['DELETE', `soportes_autorizados?id=eq.${s1}`]]) {
      const z = await ensayo(m, u, tok, y)
      ok(p, `${m} directo en soportes_autorizados`, denegado(z), '42501', visto(z))
    }
  }
  r = await responde('cli_p_admin', sQ)
  ok('cli_p_admin', 'responder una solicitud de otra empresa', rechazo(r, /no existe o ya/), 'rechazo', visto(r))

  // Vigente: lee P completa y nada más, sin escribir; los demás siguen fuera.
  debe('autorizar', await responde('cli_p_admin', s1))
  igual('base', 'un soporte dura 7 días', await bd.sql(`select vence_en - respondido_en from public.soportes_autorizados where id = '${s1}'`), '7 days')
  await mide('soporte vigente', true)
  await mide('soporte vigente, sin segundo factor', false, 'consultor_p', T['consultor_p·aal1'])
  for (const p of ['socio', 'socio_2', 'consultor', 'auditor', 'lectura', 'administracion']) await mide('con soporte vigente de otro', false, p)
  for (const t of TABLAS.filter((x) => !x.vista && (x.org || x.t === 'organizaciones'))) await atacaEscritura('consultor_p · soporte vigente', { soporte: 'P' }, 'P', t, T.consultor_p, t.org && t.t !== 'soportes_autorizados' ? await muestra(t.t, 'P') : null)
  r = await ensayo('PATCH', `notificaciones?org_id=eq.${P}`, T.consultor_p, { leida_en: '2026-01-01' })
  ok('consultor_p · soporte vigente', 'marcar un aviso de P', intacta(r), 'nada', visto(r))
  for (const b of Object.keys(CUBETAS)) await atacaArchivos('consultor_p · soporte vigente', T.consultor_p, b, 'P', null)
  ok('siembra', 'soportes_autorizados tiene filas', +await bd.sql(`select count(*) from public.soportes_autorizados where org_id = '${P}'`) > 0, 'al menos 1', '0')

  await dejaRastro('soportes_autorizados', 'P')
  for (const { t, c } of await columnasDePersona()) if (t === 'soportes_autorizados' && !(`${t}.${c}` in MI_NOMBRE_SI_ABRE)) await conMiNombre(t, c, ['P'])
  // El plazo y quién es quedan fijos, y el correo que ve el administrador es el de acceso.
  for (const x of ["vence_en = now() + interval '1 year'", "persona_correo = 'x'", "persona_nombre = 'x'", "solicitante_correo = 'x'"]) {
    const z = await bd.prueba(`begin; update public.soportes_autorizados set ${x} where id = '${s1}'; rollback`)
    ok('postgres', `cambiar ${x.split(' ')[0]} de un soporte, siendo el dueño`, /no se cambia/.test(z.error ?? ''), 'rechazo', z.error ?? 'entró')
  }
  // Las otras formas de quedarse sin administrador. La baja se prueba abajo, por la API.
  for (const [que, q] of [['pasa a cuenta de pruebas', `update public.usuarios set es_dev = true where id = '${id('cli_p_admin')}'`], ['cambia de rol', `update public.usuarios_organizaciones set rol_cliente = 'responsable' where usuario_id = '${id('cli_p_admin')}'`], ['pierde su asignación', `delete from public.usuarios_organizaciones where usuario_id = '${id('cli_p_admin')}'`]]) {
    const z = await bd.prueba(`begin; ${q}; select estado from public.soportes_autorizados where id = '${s1}'; rollback`)
    ok('base', `soporte cuando su administrador ${que}`, z.t === 'revocado', 'revocado', z.t)
  }
  const otroAdmin = await bd.prueba(`begin; delete from public.usuarios_organizaciones where usuario_id = '${id('cli_p_admin')}'; select prueba.ve('socio', 'aal2', format('select asignar_primer_administrador(%L, %L)::text', '${P}', '${id('cli_p_otra')}')); rollback`)
  ok('socio', 'nombrar a otro administrador cuando ya no queda el primero', /ya tuvo administrador/.test(otroAdmin.t), 'rechazo', otroAdmin.t)

  const borra = await bd.prueba(`begin; delete from public.soportes_autorizados where id = '${s1}'; rollback`)
  ok('postgres', 'borrar un soporte, siendo el dueño', /no se borra/.test(borra.error ?? ''), 'rechazo', borra.error ?? 'entró')
  debe('revocar', await revoca('cli_p_admin', s1))
  await ninguno('soporte revocado')
  r = await responde('cli_p_admin', s1)
  ok('cli_p_admin', 'reabrir un soporte revocado', rechazo(r, /no existe o ya/), 'rechazo', visto(r))

  const da = async (persona = 'consultor_p') => { const s = debe('pedir', await pide7('socio', persona)); debe('autorizar', await responde('cli_p_admin', s)); return s }
  const abre = async () => (await rest('GET', `hallazgos?select=id&org_id=eq.${P}`, T.consultor_p)).n > 0
  const control = async () => ok('consultor_p', 'control: un soporte nuevo abre', await abre(), 'abre', 'no abre')
  const vence = (s) => dios.sql(`begin; set local session_replication_role = replica; update public.soportes_autorizados set vence_en = now() - interval '1 second' where id = '${s}'; commit`)

  // Quien edita A y tiene soporte en P no se trae nada de P: ni filas ni archivos.
  let s = await da('mixto')
  ok('mixto', 'control: su soporte abre', (await rest('GET', `hallazgos?select=id&org_id=eq.${P}`, T.mixto)).n > 0, 'abre', 'no abre')
  await seLleva('mixto · soporte vigente', T.mixto, 'P', 'A')
  for (const b of Object.keys(CUBETAS)) await atacaArchivos('mixto · soporte vigente', T.mixto, b, 'P', 'A')
  debe('revocar', await revoca('cli_p_admin', s))

  s = await da(); await control()
  await vence(s); await ninguno('soporte vencido')
  r = await revoca('cli_p_admin', s)
  ok('cli_p_admin', 'revocar uno vencido', rechazo(r, /no existe o ya/), 'rechazo', visto(r))

  s = debe('pedir', await pide7('socio', 'consultor_p')); debe('rechazar', await responde('cli_p_admin', s, false))
  await ninguno('soporte rechazado')

  // Cambia el factor después de la autorización: el soporte no se hereda.
  s = await da(); await control(); T.consultor_p = await fresca('consultor_p')
  ok('consultor_p', 'heredar el soporte con un segundo factor nuevo', !await abre(), 'no abre', 'abre')
  debe('revocar', await revoca('cli_p_admin', s))

  // La baja y el cambio de rol lo terminan, y volver no lo revive.
  for (const [x, y] of [[{ activo: false }, { activo: true }], [{ rol: 'cliente' }, { rol: 'consultor' }]]) {
    s = await da(); await control()
    for (const z of [x, y]) {
      r = await rest('PATCH', `usuarios?id=eq.${id('consultor_p')}`, T.socio, z, 'return=representation')
      ok('consultor_p', `soporte después de ${JSON.stringify(z)}`, r.n === 1 && !await abre(), 'no abre', visto(r))
    }
  }
  // Sin administrador no hay soporte, ni al volver él.
  s = await da(); await control()
  for (const activo of [false, true]) {
    r = await rest('PATCH', `usuarios?id=eq.${id('cli_p_admin')}`, T.socio, { activo }, 'return=representation')
    ok('consultor_p', `soporte con el administrador ${activo ? 'de vuelta' : 'de baja'}`, r.n === 1 && !await abre(), 'no abre', visto(r))
  }
  // El correo que el administrador comprueba tiene que seguir siendo el de esa persona.
  await rest('PATCH', `usuarios?id=eq.${id('consultor_p')}`, T.socio, { correo: 'disfraz@prueba.local' }, 'return=minimal')
  s = debe('pedir', await pide7('socio', 'consultor_p'))
  igual('cli_p_admin', 'cliente_soportes(): el correo es el de acceso, no el que se escribe', (await rpc('cliente_soportes', T.cli_p_admin)).j.find((x) => x.id === s)?.persona_correo, 'consultor_p@prueba.local')
  await pide('AUTH', 'PUT', `/admin/users/${id('consultor_p')}`, E.SERVICIO, { email: 'otra@prueba.local', email_confirm: true })
  r = await responde('cli_p_admin', s)
  ok('cli_p_admin', 'autorizar a quien cambió de correo', rechazo(r, /cambió desde que se pidió/) && !await abre(), 'rechazo', visto(r))
  await pide('AUTH', 'PUT', `/admin/users/${id('consultor_p')}`, E.SERVICIO, { email: 'consultor_p@prueba.local', email_confirm: true })
  debe('rechazar', await responde('cli_p_admin', s, false))

  const ciclo = (await bd.filas(`select operacion o, usuario_id u, despues ->> 'estado' e from public.audit_logs where tabla = 'soportes_autorizados' and registro_id = '${s1}' order by id`)).map((x) => `${x.o} ${x.e} ${x.u === id('socio') ? 'socio' : x.u === id('cli_p_admin') ? 'cli_p_admin' : '?'}`)
  ok('bitácora', 'un soporte queda registrado completo', ciclo.join() === 'INSERT pendiente socio,UPDATE autorizado cli_p_admin,UPDATE revocado cli_p_admin', 'pedir, autorizar y revocar, con autor', ciclo.join())
}

// ═══ 9 · Mudanzas: qué rastro queda de cada lado ════════════════════════════
// Anonimato, ya son bitácora, o no son un acto de nadie. El porqué, en docs/04.
const SIN_BITACORA = ['audit_logs', 'bitacora_proyecto', 'correos_cambiados', 'cuest_codigos', 'cuest_definiciones', 'cuest_participantes', 'cuest_respuestas', 'hallazgos_historial', 'notificaciones', 'preferencias_tablero']
// Lo que impide borrarlas. Para ver si la baja deja rastro se apaga, y se deshace.
const NO_SE_BORRAN = { auditorias: ['auditorias_inmutables'], hallazgos: ['hallazgos_inmutables'], soportes_autorizados: ['soportes_autorizados_sellar'] }
const LEEN = { administracion: 'B', cli_b: 'B', auditor: 'A', cli_responsable: 'A' }
async function vuelca(p) {
  const s = new Set()
  await enParalelo(TABLAS, async (t) => {
    const r = await rest('GET', `${t.t}?select=*`, T[p])
    if (Array.isArray(r.j)) for (const f of r.j) s.add(`${t.t} ${JSON.stringify(f)}`)
  }, 10)
  for (const f of Object.keys(CLIENTE)) for (const x of (await rpc(f, T[p])).j ?? []) s.add(`${f}() ${JSON.stringify(x)}`)
  return s
}
async function mudanzas() {
  const antes = {}
  const movidas = []
  // 1. Una fila de A por tabla, con sus textos marcados. Si no se puede crear, una que ya esté.
  const planes = []
  for (const { t } of TABLAS.filter((x) => x.org && !x.vista && x.t !== 'audit_logs')) {
    const f = await muestra(t, 'A')
    let plan = null
    const mete = (x) => `insert into public.${t} (${Object.keys(x).join()}) select ${Object.keys(x).join()} from jsonb_populate_record(null::public.${t}, ${lit(x)}::jsonb)`
    const cabe = async (x) => !(await bd.prueba(`begin; ${mete(x)}; rollback`)).error
    const marca = (c) => ({ ...f, [c]: `VIEJO ${t}.${c}` })
    const textos = f ? tabla(t).cols.filter((c) => typeof f[c] === 'string' && !/^[0-9a-f-]{36}$|^\d{4}-\d\d/.test(f[c])) : []
    // La copia puede chocar con la original por un código único: marcado, ya no.
    if (f && !await cabe(f)) for (const c of textos) if (await cabe(marca(c))) { Object.assign(f, marca(c)); break }
    if (f && await cabe(f)) {
      for (const c of textos) if (await cabe(marca(c))) Object.assign(f, marca(c))
      plan = { t, nueva: mete(f) }
    }
    planes.push(plan ?? { t })
  }
  for (const x of planes) if (x.nueva) {
    x.f = JSON.parse(await bd.sql(`with x as (${x.nueva} returning *) select to_jsonb(x) from x`))
  }
  for (const p of Object.keys(LEEN)) antes[p] = await vuelca(p)
  const marca = +await bd.sql('select max(id) from public.audit_logs')

  // 2. Se mudan a B y se corrigen en el mismo paso, por la API.
  const noSeMudan = {}
  for (const x of planes) {
    const { t } = x
    let m = null
    if (x.f) {
      const cs = ENLACES.filter((y) => y.t === t), cambio = { org_id: id('B') }
      for (const c of cs) if (x.f[c.c] != null) cambio[c.c] = await bd.sql(`select id from public.${c.r} where org_id = '${id('B')}' order by id limit 1`)
      const pk = tabla(t).pk
      const pasa = async (y) => (await bd.prueba(`begin; update public.${t} set ${Object.entries(y).map(([k, v]) => `${k} = ${lit(v)}`).join()} where ${pk.map((k) => `${k} = ${lit(x.f[k])}`).join(' and ')}; rollback`)).error
      const e = await pasa(cambio)
      if (!e) {
        for (const c of tabla(t).cols) if (String(x.f[c]).startsWith('VIEJO') && !await pasa({ ...cambio, [c]: `NUEVO ${t}.${c}` })) cambio[c] = `NUEVO ${t}.${c}`
        m = { f: x.f, cambio }
      } else noSeMudan[t] = e
    }
    if (!m) { const y = await mudanzaPosible(t, 'A', 'B'); if (y.f) m = y; else noSeMudan[t] = noSeMudan[t] ?? y.motivo }
    if (!m) continue
    let r
    for (const quien of ['consultor', 'service_role', 'socio']) {
      r = await rest('PATCH', `${t}?${filtro(t, m.f)}`, quien === 'service_role' ? E.SERVICIO : T[quien], m.cambio, 'return=representation')
      if (r.s === 200 && r.n === 1 && r.j[0].org_id === id('B')) break
    }
    if (!(r.s === 200 && r.n === 1)) { noSeMudan[t] = visto(r); continue }
    delete noSeMudan[t]
    const queda = JSON.stringify(r.j[0])
    movidas.push({ t, queda, viejos: [id('A'), ...Object.keys(m.cambio).map((k) => String(m.f[k]))].filter((v) => v.length > 8 && v !== 'null' && !queda.includes(v)), nuevos: Object.values(m.cambio).map(String).filter((v) => v.length > 8) })
  }
  igual('catálogo', 'las tablas que no se pueden mudar son las declaradas', Object.keys(noSeMudan), Object.keys(NO_SE_MUDAN))
  if (Object.keys(noSeMudan).join() !== Object.keys(NO_SE_MUDAN).join()) for (const [t, e] of Object.entries(noSeMudan)) if (!(t in NO_SE_MUDAN)) ok('catálogo', `mudar ${t} para probar su rastro`, false, 'se muda', e)

  const conBitacora = new Set((await bd.filas(`select tgrelid::regclass::text t from pg_trigger g join pg_proc p on p.oid = g.tgfoid where p.proname = 'registrar_bitacora'`)).map((x) => x.t))
  // 3. Lo nuevo que lee cada lado no trae nada del otro.
  for (const [p, lado] of Object.entries(LEEN)) {
    // Sus propios avisos los lee cada quien, sean de la empresa que sean.
    const nuevo = [...await vuelca(p)].filter((x) => !antes[p].has(x) && !x.startsWith('notificaciones '))
    const de = (x) => { const t = x.slice(0, x.indexOf(' ')); return t === 'audit_logs' ? JSON.parse(x.slice(11)).tabla : { hallazgos_historial: 'hallazgos', bitacora_proyecto: 'proyectos' }[t] ?? t }
    const propias = Map.groupBy(nuevo, de)
    // Una fila puede conservar un texto de su empresa anterior (la ruta de un archivo): eso
    // se le perdona a ella, y a ninguna otra.
    const conservado = movidas.map((m) => m.queda).join()
    const general = [...new Set(movidas.flatMap((m) => (lado === 'B' ? m.viejos : m.nuevos)))].filter((v) => lado === 'A' || !conservado.includes(v))
    const suelto = nuevo.find((x) => !x.startsWith('usuarios ') && general.some((v) => x.includes(v)) && !movidas.some((m) => m.t === de(x)))
    ok(p, `mudanza: leer algo de ${lado === 'B' ? 'la empresa anterior' : 'la empresa nueva'} en otra tabla`, !suelto, 'nada', suelto ?? '')
    for (const m of movidas) {
      const prohibido = lado === 'B' ? m.viejos : m.nuevos
      const y = (propias.get(m.t) ?? []).find((x) => prohibido.some((v) => x.includes(v)))
      ok(p, `mudanza de ${m.t}: leer lo que es de ${lado === 'B' ? 'la empresa anterior' : 'la empresa nueva'}`, !y, 'nada', y ?? '')
      if (p.startsWith('cli') || !conBitacora.has(m.t)) continue
      const suyos = nuevo.filter((x) => x.startsWith('audit_logs ')).map((x) => JSON.parse(x.slice(11))).filter((x) => x.tabla === m.t && x.operacion === 'UPDATE' && (x.antes === null) !== (x.despues === null))
      ok(p, `mudanza de ${m.t}: su empresa conserva el rastro`, suyos.length === 1 && (lado === 'A') === (suyos[0].despues === null), lado === 'A' ? 'un renglón: salió' : 'un renglón: entró', `${suyos.length} renglones`)
    }
  }
  for (const [p, c] of Object.entries(CUENTAS)) if (!lee(c).some((e) => 'AB'.includes(e))) {
    const r = await rest('GET', `audit_logs?select=id&id=gt.${marca}&org_id=not.is.null`, T[p])
    ok(p, 'leer el rastro de una mudanza entre A y B', r.n === 0, 'nada', visto(r))
  }
  ok('todas', 'se mudó una fila de casi cada tabla', movidas.length >= 30, 'al menos 30', String(movidas.length))
}

// ═══ 10 · Carreras ══════════════════════════════════════════════════════════
const VUELTAS = 40
async function carreras() {
  const juega = [T.socio, T.socio_2]
  // Las cuentas van con conexión directa: aquí se prueba lo que pasa después del alta.
  await dios.sql(`insert into auth.users (id, email, aud, role, raw_user_meta_data) select prueba.id('carrera:' || n), 'carrera' || n || '@prueba.local', 'authenticated', 'authenticated', '{}' from generate_series(0, ${VUELTAS * 2 - 1}) n`)
  const asigna = (tok, u, e, x) => rest('POST', 'usuarios_organizaciones', tok, { usuario_id: u, org_id: e, ...x }, 'return=minimal')

  // A · La misma persona del cliente, a dos empresas a la vez.
  let dos = 0, una = 0
  for (const i of rango(VUELTAS)) {
    const u = id(`carrera:${i}`), x = i % 2 ? { rol_cliente: 'colaborador' } : {}
    await Promise.all([asigna(juega[0], u, id('A'), x), asigna(juega[1], u, id('B'), x)])
    const n = +await bd.sql(`select count(*) from public.usuarios_organizaciones where usuario_id = '${u}'`)
    if (n > 1) dos++; else if (n === 1) una++
  }
  igual('socio y socio_2', 'asignar a la vez la misma persona a dos empresas: quedó en dos', dos, 0)
  igual('socio y socio_2', 'asignar a la vez la misma persona a dos empresas: quedó en una', una, VUELTAS)

  // B · Convertir la empresa mientras otro socio asigna a alguien. El alta de un
  // `administrador` en ese momento se prueba a mano en T37.
  let tarde = 0, convertidas = 0
  for (const i of rango(VUELTAS)) {
    const o = id(`carrera:org:${i}`)
    await rest('POST', 'organizaciones', juega[0], { id: o, razon_social: `Carrera ${i}` }, 'return=minimal')
    const x = i % 2 ? [id('sin_asignar'), { papel: 'lider' }] : [id(`carrera:${VUELTAS + i}`), { rol_cliente: 'colaborador' }]
    const [c] = await Promise.all([rest('PATCH', `organizaciones?id=eq.${o}`, juega[0], { tipo_servicio: 'plataforma' }, 'return=minimal'), espera(i % 6).then(() => asigna(juega[1], x[0], o, x[1]))])
    if (c.s < 300) convertidas++
    const l = (await bd.filas(`select tabla t from public.audit_logs where org_id = '${o}' and (tabla = 'usuarios_organizaciones' or operacion = 'UPDATE') order by id`)).map((y) => y.t)
    if (l.lastIndexOf('usuarios_organizaciones') > l.indexOf('organizaciones')) tarde++
  }
  igual('socio y socio_2', 'asignar a alguien en una empresa que ya se convirtió', tarde, 0)
  igual('socio', 'convertir mientras otro asigna: se convierten todas', convertidas, VUELTAS)
  igual('socio y socio_2', 'convertir mientras otro asigna: gente del cliente que se quedó sin corte', await bd.sql(`select count(*) from public.usuarios_organizaciones uo join public.usuarios u on u.id = uo.usuario_id
    where u.rol = 'cliente' and uo.org_id in (${rango(VUELTAS).map((i) => lit(id(`carrera:org:${i}`))).join()}) and not public.acceso_cortado(u.id)`), 0)

  // C · Dar de baja (o pasar a cliente) mientras el administrador autoriza el soporte.
  // Fuera de las empresas que se convirtieron arriba: con ellas ya no volvería de `cliente` [F06·B2].
  await bd.sql(`delete from public.usuarios_organizaciones where usuario_id = '${id('sin_asignar')}'`)
  await dios.sql(`delete from auth.mfa_factors where user_id = '${id('sin_asignar')}'`)
  await segundoFactor(await entra('sin_asignar'))
  let vivos = 0, pasaron = 0
  for (const i of rango(VUELTAS)) {
    const s = await rpc('soporte_solicitar', juega[i % 2], { p_org: id('P'), p_persona: id('sin_asignar'), p_motivo: 'x' })
    if (s.s >= 300) throw new Error(`carrera de baja: no se pudo pedir soporte: ${visto(s)}`)
    const pon = (x) => rest('PATCH', `usuarios?id=eq.${id('sin_asignar')}`, T.socio, x, 'return=minimal')
    const [a, b] = await Promise.all([espera(i % 4).then(() => rpc('cliente_responder_soporte', T.cli_p_admin, { p_id: s.j, p_autoriza: true })), pon(i % 2 ? { activo: false } : { rol: 'cliente' })])
    if (b.s >= 300) throw new Error(`carrera de baja: no se dio de baja: ${visto(b)}`)
    if (a.s < 300) pasaron++
    await pon({ activo: true, rol: 'consultor' })
    vivos += +await bd.sql(`select count(*) from public.soportes_autorizados where persona_id = '${id('sin_asignar')}' and estado = 'autorizado' and vence_en > now()`)
    if (a.s >= 300) await rpc('cliente_responder_soporte', T.cli_p_admin, { p_id: s.j, p_autoriza: false })
    await dios.sql(`begin; set local session_replication_role = replica; update public.soportes_autorizados set vence_en = now() where persona_id = '${id('sin_asignar')}' and estado = 'autorizado'; commit`)
  }
  igual('sin_asignar', `dar de baja mientras autorizan: soportes que sobreviven (${pasaron} se autorizaron)`, vivos, 0)

  // D · Con dos conexiones: la primera se queda dentro de su transacción mientras entra la
  // segunda, que tiene que esperarla y ser rechazada.
  const cruza = async (que, primera, segunda, motivo) => {
    await bd.sql(`begin; ${primera}`)
    const r = otra.prueba(segunda)
    await espera(700)
    await bd.sql('commit')
    const { t } = await r
    ok('dos sesiones', que, motivo.test(t), `rechazo (${motivo.source})`, t || 'entró')
  }
  await bd.sql(`insert into public.sitios (id, org_id, nombre) select prueba.id('cruza:sitio:' || n), prueba.id('A'), 'x' from generate_series(1, 2) n;
    insert into public.contactos (id, org_id, nombre) select prueba.id('cruza:contacto:' || n), prueba.id('A'), 'x' from generate_series(1, 2) n`)
  const muda = (t, k) => `update public.${t} set org_id = '${id('B')}' where id = '${id(k)}'`
  const apunta = (t, c, k) => `insert into public.${t} (org_id, nombre, ${c}) values ('${id('A')}', 'x', '${id(k)}')`
  await cruza('apuntar a un sitio mientras se muda', muda('sitios', 'cruza:sitio:1'), apunta('contactos', 'sitio_id', 'cruza:sitio:1'), /Ese sitio no pertenece/)
  await cruza('mudar un sitio mientras lo apuntan', apunta('contactos', 'sitio_id', 'cruza:sitio:2'), muda('sitios', 'cruza:sitio:2'), /no pasa a otra/)
  await cruza('apuntar a un contacto mientras se muda', muda('contactos', 'cruza:contacto:1'), apunta('procesos', 'dueno_contacto_id', 'cruza:contacto:1'), /no pertenece/)
  await cruza('mudar un contacto mientras lo apuntan', apunta('procesos', 'dueno_contacto_id', 'cruza:contacto:2'), muda('contactos', 'cruza:contacto:2'), /no pasa a otra/)
  const nombra = (p, c) => `select prueba.ve('${p}', 'aal2', format('select asignar_primer_administrador(%L, %L)::text', '${id('W')}', '${id(c)}'))`
  await cruza('nombrar a la vez a dos primeros administradores', nombra('socio', 'cli_r_1'), nombra('socio_2', 'cli_r_2'), /ya tuvo administrador/)

  // Los dos administradores de P se van a la vez: ninguno debe dar por vivo al otro.
  await bd.sql(`insert into public.usuarios_organizaciones (usuario_id, org_id, rol_cliente) values ('${id('cli_p_otra')}', '${id('P')}', 'administrador')`)
  const ped = await rpc('soporte_solicitar', T.socio, { p_org: id('P'), p_persona: id('sin_asignar'), p_motivo: 'x' })
  const si = await rpc('cliente_responder_soporte', T.cli_p_admin, { p_id: ped.j, p_autoriza: true })
  if (si.s >= 300) throw new Error(`carrera de administradores: no se autorizó: ${visto(si)}`)
  const baja = (p) => `update public.usuarios set activo = false where id = '${id(p)}'`
  await bd.sql(`begin; ${baja('cli_p_admin')}`)
  const segunda = otra.prueba(baja('cli_p_otra'))
  await espera(700)
  await bd.sql('commit')
  await segunda
  igual('dos sesiones', 'dar de baja a la vez a los dos administradores: el soporte queda', await bd.sql(`select estado from public.soportes_autorizados where id = '${ped.j}'`), 'revocado')
  await bd.sql(`update public.usuarios set activo = true where id = '${id('cli_p_admin')}'`)
  await cruza('pedir soporte mientras dan de baja al único administrador', baja('cli_p_admin'),
    `select prueba.ve('socio', 'aal2', format('select soporte_solicitar(%L, %L, %L)::text', '${id('P')}', '${id('consultor_p')}', 'x'))`, /no tiene un administrador activo/)
}

// ═══ 11 · Convertir corta los accesos anteriores ════════════════════════════
// Con cuentas de verdad: todo lo que se puede preparar antes se prepara, se convierte la
// empresa, y nada sirve. La conversión de antes de esta migración (P y Q) no lo prueba.
const AUTH = async (m, ruta, tok, x) => {
  const r = await fetch(E.AUTH + ruta, { method: m, redirect: 'manual', signal: AbortSignal.timeout(60000), headers: { apikey: E.ANON, authorization: `Bearer ${tok ?? E.ANON}`, 'content-type': 'application/json' }, body: x && JSON.stringify(x) })
  const t = await r.text()
  let j = null
  try { j = JSON.parse(t) } catch { j = null }
  return { s: r.status, t, j, h: r.headers }
}
const teclea = (correo, clave = E.CLAVE) => AUTH('POST', '/token?grant_type=password', null, { email: `${correo}@prueba.local`, password: clave })
const conSesion = (r) => /access_token/.test(r.t + (r.h.get('location') ?? ''))
async function cuentaNueva(nombre) {
  const r = await AUTH('POST', '/admin/users', E.SERVICIO, { email: `${nombre}@prueba.local`, password: E.CLAVE, email_confirm: true, user_metadata: { nombre } })
  if (!r.j?.id) throw new Error(`no se creó ${nombre}: ${r.s} ${r.t}`)
  return r.j.id
}
async function empresaCon(clave, gente) {
  const o = id(`corte:${clave}`)
  const pon = async (t, x) => { const r = await rest('POST', t, T.socio, x, 'return=minimal'); if (r.s >= 300) throw new Error(`${t}: ${visto(r)}`) }
  await pon('organizaciones', { id: o, razon_social: `Corte ${clave}` })
  const u = {}
  for (const [n, rol] of Object.entries(gente)) { u[n] = await cuentaNueva(`corte_${clave}_${n}`); await pon('usuarios_organizaciones', { usuario_id: u[n], org_id: o, rol_cliente: rol }) }
  return { o, u }
}
const convierte = (o) => rest('PATCH', `organizaciones?id=eq.${o}`, T.socio, { tipo_servicio: 'plataforma' }, 'return=representation')
const PROPIAS = ['usuarios', 'notificaciones', 'preferencias_tablero', 'push_suscripciones']
async function corte() {
  const colgado = ['flow_state', 'mfa_factors', 'one_time_tokens', 'refresh_tokens', 'sessions']
  const deAuth = (cond) => dios.sql(`select md5(concat(${['users', 'identities', ...colgado].map((t) => `(select string_agg(x::text, '|' order by x::text) from auth.${t} x where ${t === 'users' ? 'id' : 'user_id'}::text ${cond})`).join()}))`)
  const { o, u } = await empresaCon('uno', { administrador: 'administrador', responsable: 'responsable', colaborador: 'colaborador', baja: 'responsable', sin_rol: null })
  const antes = {}
  for (const n of Object.keys(u)) {
    const c = `corte_uno_${n}`, s = (await teclea(c)).j, a = antes[n] = { viejo: s.access_token }
    const f = (await AUTH('POST', '/factors', a.viejo, { factor_type: 'totp', friendly_name: 'plantado' })).j
    const reto = (await AUTH('POST', `/factors/${f.id}/challenge`, a.viejo, {})).j
    const dos = (await AUTH('POST', `/factors/${f.id}/verify`, a.viejo, { challenge_id: reto.id, code: totp(f.totp.secret) })).j
    Object.assign(a, { factor: f.id, token: dos.access_token, renueva: dos.refresh_token, ligas: {} })
    await AUTH('PUT', '/user', a.token, { email: `${c}_otro@prueba.local` })
    for (const type of ['recovery', 'magiclink']) a.ligas[type] = (await AUTH('POST', '/admin/generate_link', E.SERVICIO, { type, email: `${c}@prueba.local` })).j.hashed_token
    await rest('POST', 'preferencias_tablero', a.token, { usuario_id: u[n] }, 'return=minimal')
    await rest('POST', 'push_suscripciones', a.token, { usuario_id: u[n], endpoint: `https://push.prueba.local/${c}`, p256dh: 'x', auth: 'x' }, 'return=minimal')
  }
  await bd.sql(`insert into public.notificaciones (usuario_id, org_id, categoria, titulo, clave_evento) select x, prueba.id('A'), 'accion_por_vencer', 'x', 'corte' from unnest(array[${Object.values(u).map(lit).join()}]::uuid[]) x`)
  // Control: todo eso servía. Sin esto, lo de abajo no probaría nada.
  const propias = async (tok) => (await Promise.all(PROPIAS.map(async (t) => [t, (await rest('GET', `${t}?select=*`, tok)).n]))).filter((x) => x[1]).map((x) => x[0])
  for (const [n, a] of Object.entries(antes)) {
    ok(n, 'control: antes de convertir lee', (await rpc('cliente_mi_acceso', a.token)).n === (n === 'sin_rol' ? 0 : 1), 'su empresa', 'no lee')
    igual(n, 'control: antes de convertir lee lo suyo', await propias(a.token), PROPIAS)
    ok(n, 'control: tenía ligas pendientes', !!a.ligas.recovery && !!a.ligas.magiclink, 'sí', 'no')
  }
  const gen = (await AUTH('POST', '/admin/generate_link', E.SERVICIO, { type: 'recovery', email: 'cli_suelta@prueba.local' })).j.hashed_token
  ok('cli_suelta', 'control: una liga sin corte sí abre', conSesion(await AUTH('POST', '/verify', null, { type: 'recovery', token_hash: gen })), 'abre', 'no abre')
  const r0 = await rest('PATCH', `usuarios?id=eq.${u.baja}`, T.socio, { activo: false }, 'return=representation')
  if (r0.n !== 1) throw new Error(`no se dio de baja: ${visto(r0)}`)

  // Si algo falla a media conversión, no queda nada a medias.
  const suyos = `in (${Object.values(u).map(lit).join()})`, ajenos = `not ${suyos}`
  let huellas = await deAuth(suyos)
  const falla = await dios.prueba(`begin; revoke delete on auth.sessions from postgres; set local role postgres; update public.organizaciones set tipo_servicio = 'plataforma' where id = '${o}'`)
  await dios.prueba('rollback')
  ok('postgres', 'convertir cuando no se puede cortar', /permission denied for table sessions/.test(falla.error ?? '') && huellas === await deAuth(suyos) && await bd.sql(`select tipo_servicio from public.organizaciones where id = '${o}'`) === 'consultoria', 'falla entera', falla.error ?? 'se convirtió')

  huellas = await deAuth(ajenos)
  const desde = +await bd.sql('select max(id) from public.audit_logs')
  let r = await convierte(o)
  if (!ok('socio', 'convertir la empresa', r.n === 1, 'entra', visto(r))) return
  ok('todas', 'el corte no toca a nadie más', huellas === await deAuth(ajenos), 'idénticas', 'cambió otra cuenta')
  for (const t of colgado) igual('base', `lo que queda en auth.${t} de la gente de la empresa`, await dios.sql(`select count(*) from auth.${t} where user_id::text ${suyos}`), 0)
  igual('base', 'contraseñas, teléfonos y códigos que quedan en sus cuentas', await dios.sql(`select count(*) from auth.users where id::text ${suyos} and concat(encrypted_password, phone, recovery_token, confirmation_token, reauthentication_token, email_change, email_change_token_new, email_change_token_current, phone_change, phone_change_token) <> ''`), 0)
  const rastro = await bd.filas(`select operacion o, usuario_id q, org_id e, contexto c, despues d from public.audit_logs where id > ${desde} and tabla = 'accesos_cortados'`)
  igual('bitácora', 'el corte deja un renglón por cuenta', rastro.filter((x) => x.o === 'INSERT' && x.q === id('socio') && x.e === o && /^Corte de accesos/.test(x.c)).map((x) => x.d.usuario_id), Object.values(u))
  igual('bitácora', 'el renglón del corte no lleva nada secreto', [...new Set(rastro.flatMap((x) => Object.keys(x.d)))], ['usuario_id', 'org_id', 'cortado_en', 'cortado_por'])
  igual('bitácora', 'lo que sigue ya no lleva el motivo del corte', await bd.sql(`select count(*) from public.audit_logs where id > ${desde} and tabla <> 'accesos_cortados' and contexto is not null`), 0)

  const nadaSirve = async (n, a, c) => {
    for (const [que, x] of [['la contraseña de antes', await teclea(c)], ['renovar la sesión de antes', await AUTH('POST', '/token?grant_type=refresh_token', null, { refresh_token: a.renueva })],
      ['el factor de antes', await AUTH('POST', `/factors/${a.factor}/challenge`, a.token, {})], ['registrar otro factor con la sesión de antes', await AUTH('POST', '/factors', a.token, { factor_type: 'totp', friendly_name: 'z' })],
      ['cambiar la contraseña con la sesión de antes', await AUTH('PUT', '/user', a.token, { password: `${E.CLAVE}Z` })],
      ...await Promise.all(Object.entries(a.ligas).map(async ([type, token_hash]) => [`la liga de antes (${type})`, await AUTH('POST', '/verify', null, { type, token_hash })]))]) ok(n, `usar ${que}`, x.s >= 400 && !conSesion(x), 'rechazo', `${x.s} ${x.t}`)
    for (const tok of [a.token, a.viejo]) {
      for (const f of ['cliente_mi_acceso', ...Object.keys(CLIENTE), 'cliente_soportes']) { const x = await rpc(f, tok); ok(n, `leer ${f}() con un token de antes`, x.s === 200 && x.n === 0, 'nada', visto(x)) }
      igual(n, 'leer lo suyo con un token de antes', await propias(tok), [])
      const x = await ensayo('PATCH', `usuarios?id=eq.${u[n]}`, tok, { nombre: 'x' })
      ok(n, 'cambiar su ficha con un token de antes', intacta(x), 'nada', visto(x))
    }
  }
  for (const [n, a] of Object.entries(antes)) {
    const c = `corte_uno_${n}`
    await nadaSirve(n, a, c)
    // Mientras B2 no levante el corte, tampoco lo que se pida después.
    let x = await AUTH('PUT', `/admin/users/${u[n]}`, E.SERVICIO, { password: E.CLAVE })
    ok('service_role', 'poner contraseña a una cuenta cortada', x.s >= 400 && !conSesion(await teclea(c)), 'rechazo', `${x.s} ${x.t}`)
    const liga = (await AUTH('POST', '/admin/generate_link', E.SERVICIO, { type: 'recovery', email: `${c}@prueba.local` })).j?.hashed_token
    x = await AUTH('POST', '/verify', null, { type: 'recovery', token_hash: liga })
    ok('service_role', 'entrar a una cuenta cortada con una liga nueva', !conSesion(x), 'rechazo', `${x.s} ${x.t}`)
    x = await dios.prueba(`insert into auth.mfa_factors (id, user_id, factor_type, status, created_at, updated_at) values (gen_random_uuid(), '${u[n]}', 'totp', 'verified', now(), now())`)
    ok('Auth', 'registrar un factor en una cuenta cortada', /se cortaron/.test(x.error ?? ''), 'rechazo', x.error ?? 'entró')
  }

  // Guardarla otra vez no vuelve a cortar.
  const sello = () => bd.sql(`select string_agg(x::text, '|' order by x::text) from public.accesos_cortados x where org_id = '${o}'`), sellado = await sello()
  r = await rest('PATCH', `organizaciones?id=eq.${o}`, T.socio, { tipo_servicio: 'plataforma', giro: 'x' }, 'return=representation')
  ok('socio', 'guardar una empresa que ya era de plataforma', sellado === await sello(), 'no vuelve a cortar', 'cortó otra vez')

  // El primer administrador, dado de alta después, entra y trabaja; y guardar no lo saca.
  const dos = await empresaCon('dos', { responsable: 'responsable' })
  r = await convierte(dos.o)
  const adm = await cuentaNueva('corte_dos_nuevo')
  r = await rpc('asignar_primer_administrador', T.socio, { p_org: dos.o, p_cuenta: adm })
  ok('socio', 'nombrar al primer administrador después de convertir', r.s < 300, 'entra', visto(r))
  let ses = await entra('corte_dos_nuevo')
  r = await AUTH('PUT', '/user', ses, { password: `${E.CLAVE}N` })
  ok('primer administrador', 'poner su propia contraseña', r.s === 200, '200', `${r.s} ${r.t}`)
  const otraVez = await teclea('corte_dos_nuevo', `${E.CLAVE}N`)
  ok('primer administrador', 'entrar con su propia contraseña', conSesion(otraVez), 'entra', `${otraVez.s} ${otraVez.t}`)
  ses = await segundoFactor(otraVez.j.access_token)
  await rest('PATCH', `organizaciones?id=eq.${dos.o}`, T.socio, { tipo_servicio: 'plataforma', giro: 'x' }, 'return=minimal')
  r = await rpc('cliente_mi_acceso', ses)
  ok('primer administrador', 'leer su empresa, también después de que la guarden', r.n === 1 && r.j[0].falta_segundo_factor === false, '1', visto(r))

  // Desde la consola SQL corta igual.
  const tres = await empresaCon('tres', { responsable: 'responsable' }), s3 = (await teclea('corte_tres_responsable')).j
  await bd.sql(`update public.organizaciones set tipo_servicio = 'plataforma' where id = '${tres.o}'`)
  ok('postgres', 'convertir desde la consola: la contraseña y el token de antes', !conSesion(await teclea('corte_tres_responsable')) && (await rpc('cliente_mi_acceso', s3.access_token)).n === 0, 'no sirven', 'sirven')

  // Carreras. En orden forzado: una conexión se queda dentro de su transacción mientras
  // entra la otra. `cambia` es lo que manda la ruta de la contraseña temporal.
  const cambia = (cta) => AUTH('PUT', `/admin/users/${cta}`, E.SERVICIO, { password: `${E.CLAVE}T`, user_metadata: { debe_cambiar_contrasena: true } })
  const util = async (n) => conSesion(await teclea(n, `${E.CLAVE}T`)) || conSesion(await teclea(n))
  const vivas = (cta) => dios.sql(`select count(*) from auth.sessions where user_id = '${cta}'`)
  const factores = (cta) => dios.sql(`select count(*) from auth.mfa_factors where user_id = '${cta}'`)
  const convierteSql = (org) => `update public.organizaciones set tipo_servicio = 'plataforma' where id = '${org}'`
  const cifrada = await dios.sql(`select extensions.crypt('${E.CLAVE}T', extensions.gen_salt('bf', 4))`)
  for (const [k, que, primera, segunda] of [
    ['a', 'una contraseña a medio escribir cuando se convierte', (x) => dios.sql(`begin; set local role supabase_auth_admin; update auth.users set encrypted_password = '${cifrada}' where id = '${x.u.r}'`), (x) => bd.sql(convierteSql(x.o))],
    ['b', 'una contraseña que llega a media conversión', (x) => dios.sql(`begin; set local role postgres; ${convierteSql(x.o)}`), (x) => cambia(x.u.r)],
    ['c', 'un inicio de sesión que llega a media conversión', (x) => dios.sql(`begin; set local role postgres; ${convierteSql(x.o)}`), () => teclea('corte_c_r')],
    ['e', 'un segundo factor que llega a media conversión', async (x) => { x.t = (await teclea('corte_e_r')).j.access_token; await dios.sql(`begin; set local role postgres; ${convierteSql(x.o)}`) }, (x) => AUTH('POST', '/factors', x.t, { factor_type: 'totp', friendly_name: 'tarde' })],
    ['d', 'una sesión a medio abrir cuando se convierte', (x) => dios.sql(`begin; set local role supabase_auth_admin; insert into auth.sessions (id, user_id, created_at, updated_at) values (gen_random_uuid(), '${x.u.r}', now(), now())`), (x) => bd.sql(convierteSql(x.o))],
  ]) {
    const x = await empresaCon(k, { r: 'responsable' })
    await primera(x)
    let lista = false
    const s = segunda(x).then((y) => { lista = true; return y })
    await espera(700)
    const espero = !lista
    await dios.sql('commit')
    const y = await s
    ok('carrera', que, espero && !(y?.t && conSesion(y)) && !await util(`corte_${k}_r`) && await vivas(x.u.r) === '0' && await factores(x.u.r) === '0', 'espera, y no queda nada útil', `${espero ? 'esperó' : 'no esperó'} · ${y?.s ?? ''} · ${await vivas(x.u.r)} sesiones · ${await factores(x.u.r)} factores`)
  }
  // Y sueltas: la contraseña cae en cualquier momento de la conversión.
  let utiles = 0, puestas = 0
  for (const i of rango(20)) {
    const x = await empresaCon(`s${i}`, { r: 'responsable' })
    const [, y] = await Promise.all([espera(i % 7).then(() => convierte(x.o)), espera(i % 5).then(() => cambia(x.u.r))])
    if (y.s < 300) puestas++
    if (await util(`corte_s${i}_r`)) utiles++
  }
  igual('carrera', `cambiar la contraseña mientras se convierte: contraseñas útiles (${puestas} de 20 alcanzaron a escribirse)`, utiles, 0)
}

// ═══ 12 · Archivos: sólo la subida normal, y convertir la corta a medio camino ═
// Storage tiene otras formas de escribir, y varias terminan después sin volver a preguntar. Ninguna
// se puede empezar con una sesión, en ninguna empresa. Se mira el CONTENIDO, no sólo el renglón.
const TARDE = /no se cambian con un permiso anterior/
const SIN_VIA = /row-level security policy|Object not found|Access denied/i
const PERSONAL = ['socio', 'consultor', 'auditor']
// Una petición a la puerta S3 de Storage con la sesión de esa persona, firmada como lo hace un cliente S3.
async function s3(tok, m, ruta, q = '', cuerpo = '', x = {}) {
  const hace = (y) => createHash('sha256').update(y).digest('hex'), firma = (k, y) => createHmac('sha256', k).update(y).digest()
  const cuando = new Date().toISOString().replace(/[-:]|\.\d+/g, ''), dia = cuando.slice(0, 8), alcance = `${dia}/stub/s3/aws4_request`
  const h = { host: new URL(E.STORAGE).host, 'x-amz-content-sha256': hace(cuerpo), 'x-amz-date': cuando, 'x-amz-security-token': tok, ...x }, n = Object.keys(h).sort()
  const canon = [m, `/s3${ruta}`, q, ...n.map((k) => `${k}:${h[k]}`), '', n.join(';'), hace(cuerpo)].join('\n')
  const llave = firma(firma(firma(firma(`AWS4${E.ANON}`, dia), 'stub'), 's3'), 'aws4_request')
  const enc = { ...h }
  delete enc.host
  const r = await fetch(`${E.STORAGE}/s3${ruta}${q ? `?${q}` : ''}`, { method: m, signal: AbortSignal.timeout(60000), body: cuerpo || undefined,
    headers: { ...enc, authorization: `AWS4-HMAC-SHA256 Credential=stub/${alcance}, SignedHeaders=${n.join(';')}, Signature=${createHmac('sha256', llave).update(['AWS4-HMAC-SHA256', cuando, alcance, hace(canon)].join('\n')).digest('hex')}` } })
  return { s: r.status, t: await r.text() }
}
async function archivos() {
  const S = (m, u, tok, x, h) => pide('STORAGE', m, u, tok, x, h), baja = (b, n) => S('GET', `/object/${b}/${n}`, E.SERVICIO).then((r) => r.t, (e) => `no abre: ${e.message}`)
  const renglones = (o) => dios.sql(`select md5(string_agg(x::text, '|' order by name)) from storage.objects x where name like '${o}/%'`)
  const ENCIMA = { 'x-upsert': 'true' }
  const nueva = async (clave) => {
    const x = await empresaCon(clave, { r: 'responsable' })
    for (const [p, papel] of [['consultor', 'lider'], ['auditor', 'auditor']]) {
      const r = await rest('POST', 'usuarios_organizaciones', T.socio, { usuario_id: id(p), org_id: x.o, papel }, 'return=minimal')
      if (r.s >= 300) throw new Error(`no se asignó ${p}: ${visto(r)}`)
    }
    return { ...x, cliente: (await teclea(`corte_${clave}_r`)).j.access_token }
  }
  const conMano = async (o) => { const r = await convierte(o); if (r.n !== 1) throw new Error(`no se convirtió: ${visto(r)}`) }
  // Una liga de subida como las que daba Storage: hoy nadie la puede pedir, y se firma aquí con la llave de esta corrida.
  const firmada = (quien, b, n) => {
    const ya = Math.floor(Date.now() / 1000), p = [{ alg: 'HS256', typ: 'JWT' }, { owner: quien, url: `${b}/${n}`, upsert: true, scope: 'upload', iat: ya, exp: ya + 3600 }].map((x) => Buffer.from(JSON.stringify(x)).toString('base64url')).join('.')
    return `/object/upload/sign/${b}/${n}?token=${p}.${createHmac('sha256', E.SECRETO).update(p).digest('base64url')}`
  }

  for (const [b, [ext, tipo]] of Object.entries(CUBETAS)) for (const clase of ['consultoría', 'plataforma']) {
    const h = { 'content-type': tipo }, { o, u, cliente } = await nueva(`vias_${b}_${clase === 'plataforma' ? 'p' : 'c'}`), ruta = (n) => `${o}/2026/${n}.${ext}`
    const sube = async (n, x) => { const r = await S('POST', `/object/${b}/${ruta(n)}`, E.SERVICIO, Buffer.from(x), h); if (r.s !== 200) throw new Error(`no subió ${n}: ${r.s} ${r.t}`) }
    await sube('fijo', 'ORIGINAL'); await sube('otro', 'OTRO')
    if (clase === 'plataforma') await conMano(o)
    const partes = (tok, n, enc = {}) => S('POST', '/upload/resumable', tok, undefined, { 'tus-resumable': '1.0.0', 'upload-length': '7', 'upload-metadata': Object.entries({ bucketName: b, objectName: ruta(n), contentType: tipo }).map(([k, y]) => `${k} ${Buffer.from(y).toString('base64')}`).join(), ...enc })
    const antes = await renglones(o), PISADO = Buffer.from('PISADO!')
    for (const [p, tok] of [...PERSONAL.map((x) => [x, T[x]]), ['cliente', cliente]]) {
      for (const [que, fn] of [
        ['reemplazar con PUT', () => S('PUT', `/object/${b}/${ruta('fijo')}`, tok, PISADO, h)], ['subir con PUT', () => S('PUT', `/object/${b}/${ruta('put')}`, tok, PISADO, h)],
        ['pedir una liga de subida', () => S('POST', `/object/upload/sign/${b}/${ruta('liga')}`, tok, {})], ['pedir una liga para reemplazar', () => S('POST', `/object/upload/sign/${b}/${ruta('fijo')}`, tok, {}, ENCIMA)],
        ['empezar por partes', () => partes(tok, 'partes')], ['empezar un reemplazo por partes', () => partes(tok, 'fijo', ENCIMA)],
        ['subir por S3', () => s3(tok, 'PUT', `/${b}/${ruta('s3')}`, '', 'PISADO!', h)], ['reemplazar por S3', () => s3(tok, 'PUT', `/${b}/${ruta('fijo')}`, '', 'PISADO!', h)],
        ['empezar por partes en S3', () => s3(tok, 'POST', `/${b}/${ruta('s3partes')}`, 'uploads=', '', h)], ['copiar por S3', () => s3(tok, 'PUT', `/${b}/${ruta('s3copia')}`, '', '', { 'x-amz-copy-source': `/${b}/${ruta('otro')}` })],
        ['copiar', () => S('POST', '/object/copy', tok, { bucketId: b, sourceKey: ruta('otro'), destinationKey: ruta('copia') })], ['copiar encima', () => S('POST', '/object/copy', tok, { bucketId: b, sourceKey: ruta('otro'), destinationKey: ruta('fijo') }, ENCIMA)],
        ['mover', () => S('POST', '/object/move', tok, { bucketId: b, sourceKey: ruta('otro'), destinationKey: ruta('movido') })],
      ]) {
        const r = await fn()
        ok(p, `${que} en ${b} de una empresa de ${clase}`, r.s >= 400 && SIN_VIA.test(r.t), 'rechazo', `${r.s} ${r.t.slice(0, 200)}`)
      }
      if (clase === 'plataforma' || p === 'cliente') for (const [que, n, enc] of [['subir', 'normal', h], ['reemplazar', 'fijo', { ...h, ...ENCIMA }]]) {
        const r = await S('POST', `/object/${b}/${ruta(n)}`, tok, PISADO, enc)
        ok(p, `${que} con la subida normal en ${b} de una empresa de ${clase}`, rechazo(r, RLS), 'rechazo', `${r.s} ${r.t}`)
      }
      // Una liga anterior a la migración: ésta sí llega a escribir, y la frena `corte_archivos`.
      if (clase === 'plataforma') for (const n of ['fijo', 'vieja']) {
        const r = await S('PUT', firmada(p === 'cliente' ? u.r : id(p), b, ruta(n)), null, PISADO, h)
        ok(p, `usar una liga de subida anterior en ${b} (${n})`, r.s >= 400 && TARDE.test(r.t), 'rechazo', `${r.s} ${r.t}`)
      }
      ok(p, `los archivos de ${b} tras probar cada vía en ${clase}`, antes === await renglones(o), 'idénticos', 'cambiaron')
      igual(p, `lo que dicen los archivos de ${b} tras probar cada vía en ${clase}`, [await baja(b, ruta('fijo')), await baja(b, ruta('otro'))], ['ORIGINAL', 'OTRO'])
    }
    // La normal sirve en consultoría, también para reemplazar un documento. La evidencia no se reemplaza.
    if (clase === 'consultoría') for (const p of PERSONAL) {
      let r = await S('POST', `/object/${b}/${ruta(p)}`, T[p], Buffer.from('UNO'), h)
      ok(p, `subir con la subida normal en ${b}`, r.s === 200 && await baja(b, ruta(p)) === 'UNO', 'entra', `${r.s} ${r.t}`)
      r = await S('POST', `/object/${b}/${ruta(p)}`, T[p], Buffer.from('DOS'), { ...h, ...ENCIMA })
      const si = b === 'documentos'
      ok(p, `reemplazar con la subida normal en ${b}`, (si ? r.s === 200 : rechazo(r, RLS)) && await baja(b, ruta(p)) === (si ? 'DOS' : 'UNO'), si ? 'entra' : 'rechazo', `${r.s} ${r.t}`)
    }
    // Lo que la app hace con su llave de servicio sigue igual en las dos.
    for (const [que, m, url, x, enc] of [['reemplazar', 'PUT', `/object/${b}/${ruta('fijo')}`, Buffer.from('APP'), h], ['copiar', 'POST', '/object/copy', { bucketId: b, sourceKey: ruta('fijo'), destinationKey: ruta('copia') }],
      ['mover', 'POST', '/object/move', { bucketId: b, sourceKey: ruta('fijo'), destinationKey: ruta('movido') }], ['borrar', 'DELETE', `/object/${b}/${ruta('copia')}`]]) {
      const r = await S(m, url, E.SERVICIO, x, enc)
      ok('service_role', `${que} en ${b} de una empresa de ${clase}`, r.s === 200, 'entra', `${r.s} ${r.t}`)
    }
  }

  // La subida normal cruzada con la conversión. Storage todavía ve consultoría y autoriza; al
  // escribir tiene que esperar, y ya no entra. La lenta termina de mandar el archivo después.
  for (const [b, [ext, tipo]] of Object.entries(CUBETAS)) {
    const h = { 'content-type': tipo }, { o } = await nueva(`media_${b}`), ruta = (n) => `${o}/2026/${n}.${ext}`, encima = b === 'documentos'
    for (const p of PERSONAL) for (const n of [`fijo-${p}`, `lento-${p}`]) {
      const r = await S('POST', `/object/${b}/${ruta(n)}`, T.socio, Buffer.from('ORIGINAL'), h)
      if (r.s !== 200) throw new Error(`no subió ${n}: ${r.s} ${r.t}`)
    }
    const antes = await renglones(o), sueltas = []
    const lenta = (tok, n, enc) => fetch(`${E.STORAGE}/object/${b}/${ruta(n)}`, { method: 'POST', duplex: 'half', signal: AbortSignal.timeout(60000), headers: { authorization: `Bearer ${tok}`, ...h, ...enc },
      body: new ReadableStream({ async start(c) { c.enqueue(Buffer.from('TAR')); await new Promise((r) => sueltas.push(r)); c.enqueue(Buffer.from('DE')); c.close() } }) }).then(async (r) => ({ s: r.status, t: await r.text() }))
    const lentas = PERSONAL.flatMap((p) => [[p, 'subir', lenta(T[p], `lento-nuevo-${p}`, {})], ...(encima ? [[p, 'reemplazar', lenta(T[p], `lento-${p}`, ENCIMA)]] : [])])
    for (const l of lentas) l[2] = l[2].catch((e) => ({ s: 0, t: e.message }))
    await espera(1000)
    await dios.sql(`begin; set local role postgres; update public.organizaciones set tipo_servicio = 'plataforma' where id = '${o}'`)
    const listas = new Set(), rapidas = PERSONAL.flatMap((p) => [[p, 'subir', `nuevo-${p}`, {}], ...(encima ? [[p, 'reemplazar', `fijo-${p}`, ENCIMA]] : [])])
      .map(([p, que, n, enc]) => [p, que, n, S('POST', `/object/${b}/${ruta(n)}`, T[p], Buffer.from('TARDE'), { ...h, ...enc }).catch((e) => ({ s: 0, t: e.message })).then((r) => { listas.add(n); return r })])
    await espera(1500)
    const sinEsperar = new Set(listas)
    await dios.sql('commit')
    for (const [p, que, n, va] of rapidas) {
      const r = await va
      ok(p, `${que} en ${b} a media conversión`, !sinEsperar.has(n) && r.s >= 400 && TARDE.test(r.t), 'espera y se rechaza', `${sinEsperar.has(n) ? 'no esperó' : 'esperó'} · ${r.s} ${r.t}`)
    }
    for (const f of sueltas) f()
    for (const [p, que, va] of lentas) { const r = await va; ok(p, `${que} en ${b}: empieza antes de convertir y termina después`, r.s >= 400 && TARDE.test(r.t), 'rechazo', `${r.s} ${r.t}`) }
    ok('todas', `los renglones de ${b} tras la conversión`, antes === await renglones(o), 'idénticos', 'cambiaron')
    for (const p of PERSONAL) for (const n of [`fijo-${p}`, `lento-${p}`]) igual(p, `${n.split('-')[0]}: lo que dice el archivo de ${b} tras la conversión`, await baja(b, ruta(n)), 'ORIGINAL')
  }

  // Al revés: una subida a medio escribir. La conversión la espera, y queda ANTES.
  const m = await nueva('espera'), n = `${m.o}/2026/primero.pdf`
  await dios.sql(`begin; set local role service_role; insert into storage.objects (bucket_id, name, owner_id) values ('documentos', '${n}', '${id('socio')}')`)
  let lista = false
  const conv = convierte(m.o).then((r) => { lista = true; return r })
  await espera(700)
  const espero = !lista
  await dios.sql('commit')
  ok('carrera', 'convertir mientras termina una subida', espero && (await conv).n === 1 && await existe('documentos', n), 'espera, y las dos quedan', espero ? 'esperó' : 'no esperó')

  // Y sueltas: el reemplazo cae en cualquier momento de la conversión.
  let entraron = 0, malas = 0
  for (const i of rango(20)) {
    const x = await nueva(`suelta_${i}`), f = `${x.o}/2026/x.pdf`, h = { 'content-type': 'application/pdf' }
    await S('POST', `/object/documentos/${f}`, T.socio, Buffer.from('ORIGINAL'), h)
    const pisa = (t) => S('POST', `/object/documentos/${f}`, T.socio, Buffer.from(t), { ...h, ...ENCIMA })
    const [, r] = await Promise.all([espera(i % 7).then(() => convierte(x.o)), espera(i % 5).then(() => pisa('ENTRA'))])
    const queda = await baja('documentos', f), otra = await pisa('OTRA VEZ')
    if (r.s === 200) entraron++
    if (queda !== (r.s === 200 ? 'ENTRA' : 'ORIGINAL') || (r.s !== 200 && !TARDE.test(r.t) && !rechazo(r, RLS)) || !rechazo(otra, RLS) || await baja('documentos', f) !== queda) malas++
  }
  igual('carrera', `reemplazar mientras se convierte: resultados a medias (${entraron} de 20 entraron antes)`, malas, 0)
}

// ═══ 13 · La configuración de la firma: una fila para las dos particiones ═════════
// La cambia un socio real. Uno de pruebas, sólo lo que está dentro de `plantillas.dev`.
const DE_PRUEBAS = /^Una cuenta de pruebas no cambia la configuración/
async function configuracion() {
  // Las columnas salen del catálogo, y el valor de su tipo: una nueva se prueba sola.
  const cols = await bd.filas(`select a.attname c, case when a.atttypid = 'jsonb'::regtype then '{"x":1}'::jsonb when a.atttypid = 'uuid'::regtype then to_jsonb('${id('auditor')}'::text)
      when y.typcategory = 'A' then '["x"]' when y.typcategory = 'N' then '2' when y.typcategory = 'B' then to_jsonb(not coalesce((select (to_jsonb(f) ->> a.attname)::boolean from public.config_firma f), false))
      when y.typcategory = 'D' then '"2001-01-01"' else '"PISADA"' end v
    from pg_attribute a join pg_type y on y.oid = a.atttypid
   where a.attrelid = 'public.config_firma'::regclass and a.attnum > 0 and not a.attisdropped and a.attgenerated = '' and a.attname <> 'id' order by a.attnum`)
  const fila = 'config_firma?id=eq.1', reales = { tareas: { real: 1 }, verificacion: { real: 1 } }
  const real = () => bd.sql(`select (to_jsonb(f) - 'actualizado_en' - 'actualizado_por') #- '{plantillas,dev}' from public.config_firma f`)

  let r = await rest('PATCH', fila, T.socio, { plantillas: { ...reales, dev: { tareas: { de: 'dev' } } }, telefono: '222' }, 'return=representation')
  ok('socio', 'guardar la configuración', r.n === 1 && r.j[0].telefono === '222', 'entra', visto(r))
  const antes = await real()

  for (const [p, c] of Object.entries(CUENTAS)) for (const { c: col, v } of cols) {
    r = await ensayo('PATCH', fila, T[p], { [col]: v })
    if (col === 'actualizado_en') { ok(p, 'fijar cuándo cambió la configuración', socio(c) ? r.n === 1 && !r.j[0][col].startsWith('2001') : intacta(r), 'lo pone la base', visto(r)); continue }
    const puede = socio(c) && !c.dev
    ok(p, `cambiar ${col} de la firma`, puede ? r.n === 1 && r.j[0][col] !== null : socio(c) ? rechazo(r, DE_PRUEBAS) : intacta(r), puede ? 'entra' : 'rechazo', visto(r))
  }
  for (const [que, plantillas] of [['vaciar', {}], ['dejar sólo lo suyo en', { dev: {} }], ['quitar una llave real de', { tareas: reales.tareas, dev: {} }], ['agregar una llave real a', { ...reales, otra: 1, dev: {} }], ['volver lista', ['dev']], ['volver texto', 'dev']]) {
    r = await ensayo('PATCH', fila, T.socio_dev, { plantillas })
    ok('socio_dev', `${que} plantillas`, rechazo(r, DE_PRUEBAS), 'rechazo', visto(r))
  }
  // Guardadas de verdad: lo suyo entra y lo real queda idéntico.
  const suyas = { tareas: { de: 'app' }, verificacion: { de: 'app' } }
  r = await rest('PATCH', fila, T.socio_dev, { plantillas: { ...reales, dev: suyas } }, 'return=representation')
  ok('socio_dev', 'guardar sus plantillas', r.n === 1 && r.j[0].plantillas.dev.verificacion.de === 'app', 'entra', visto(r))
  igual('socio_dev', 'lo real después de guardar las suyas', await real(), antes)
  r = await ensayo('PATCH', fila, E.SERVICIO, { telefono: '333', plantillas: {} })
  ok('service_role', 'cambiar la configuración', r.n === 1 && r.j[0].telefono === '333', 'entra', visto(r))
}

// Todo lo que Auth guarda y se parece a un código, tabla por tabla. Una columna que no esté aquí hace
// fallar la prueba: decide si con ella se entra y, si es así, ponle el candado `correo_codigos`.
const CODIGOS_DE_AUTH = {
  // Con candado: códigos de una persona con los que se abre una sesión o se confirma un correo.
  users: 'confirmation_token,email_change_token_current,email_change_token_new,phone_change_token,reauthentication_token,recovery_token',
  one_time_tokens: 'token_hash,token_type', flow_state: 'auth_code,auth_code_issued_at,code_challenge,code_challenge_method,invite_token,provider_access_token,provider_refresh_token',
  oauth_authorizations: 'authorization_code,code_challenge,code_challenge_method,nonce',
  // Con el de `sessions`: sin sesión, la llave de renovar no se puede escribir ni sirve.
  sessions: 'refresh_token_counter,refresh_token_hmac_key', refresh_tokens: 'token',
  // Sin candado. Segundo factor: pide una sesión viva, y el cambio las cierra; no va al correo.
  mfa_challenges: 'otp_code', mfa_factors: 'last_webauthn_challenge_data,secret', webauthn_challenges: 'challenge_type',
  // Sin candado: no son de una persona, sino de una app o de un proveedor.
  custom_oauth_providers: 'client_secret,skip_nonce_check,token_url', oauth_client_states: 'code_verifier', oauth_clients: 'client_secret_hash,token_endpoint_auth_method',
}

// ═══ 14 · El correo de acceso: lo cambia Summit, no el cliente ══════════════════
// GoTrue contesta «error» sin decir qué candado fue, así que un rechazo se comprueba en la
// base: la cuenta queda idéntica. El mismo intento, hecho por el personal, es el control.
async function correo() {
  const correoDe = (p) => `${p}@prueba.local`
  const cuentaDe = (u) => dios.sql(`select concat_ws('|', a.email, a.email_change, a.email_change_token_new, a.email_change_token_current, a.encrypted_password, u.correo, (select identity_data ->> 'email' from auth.identities where user_id = a.id),
      (select count(*) from auth.sessions where user_id = a.id), (select string_agg(token_type::text || token_hash, ',' order by token_hash) from auth.one_time_tokens where user_id = a.id)) from auth.users a join public.usuarios u on u.id = a.id where a.id = '${u}'`)
  const con = async (u) => (await bd.sql(`select concat_ws(' ', a.email, u.correo, (select identity_data ->> 'email' from auth.identities where user_id = a.id)) from auth.users a join public.usuarios u on u.id = a.id where a.id = '${u}'`)).split(' ')
  const cambia = (quien, u, nuevo, tok = E.SERVICIO) => rpc('cambiar_correo_de_acceso', tok, { p_socio: quien, p_usuario: u, p_correo: nuevo })
  const usa = (token_hash) => AUTH('POST', '/verify', null, { type: 'email_change', token_hash })
  const ligasDe = async (u) => { const [x] = await bd.filas(`select datos ->> 'token_hash' a, datos ->> 'token_hash_new' b from prueba.correos where usuario_id = '${u}' order by n desc limit 1`); return [x?.a, x?.b].filter(Boolean) }
  const hazlo = (u, rol) => bd.sql(`update public.usuarios set rol = '${rol}' where id = '${u}'`)
  const intacto = async (p, que, u, fn, motivo) => {
    const antes = await cuentaDe(u), r = await fn()
    ok(p, que, r.s >= 400 && (!motivo || rechazo(r, motivo)), motivo ? `rechazo: ${motivo.source}` : 'rechazo', visto(r))
    ok(p, `${que}: la cuenta queda idéntica`, antes === await cuentaDe(u), 'idéntica', 'cambió')
  }

  // Pedirlo a Auth con la sesión propia: el personal puede, el cliente no.
  for (const [p, c] of Object.entries(CUENTAS)) {
    if (c.rol === 'anon' || c.aal1) continue
    // Sesión recién hecha y con segundo factor: que no lo frene una sesión gastada.
    const tok = await fresca(p), pideloA = () => AUTH('PUT', '/user', tok, { email: correoDe(`${p}_robado`) })
    if (c.rol === 'cliente') { await intacto(p, 'pedir a Auth otro correo', id(p), pideloA); continue }
    const r = await pideloA()
    ok(p, 'control: el personal sí lo pide', r.s === 200 && r.j.new_email === correoDe(`${p}_robado`), 'entra', visto(r))
    await dios.sql(`begin; delete from auth.one_time_tokens where user_id = '${id(p)}'; update auth.users set email_change = '', email_change_token_new = '', email_change_token_current = '' where id = '${id(p)}'; commit`)
  }
  // Ni con la llave de servicio por Auth: la única entrada es la función.
  for (const p of ['cli_admin', 'cli_p_admin']) {
    await intacto('service_role', `cambiar por Auth el correo de ${p}`, id(p), () => AUTH('PUT', `/admin/users/${id(p)}`, E.SERVICIO, { email: correoDe('robado'), email_confirm: true }))
    for (const type of ['email_change_new', 'email_change_current']) await intacto('service_role', `pedir una liga ${type} de ${p}`, id(p), () => AUTH('POST', '/admin/generate_link', E.SERVICIO, { type, email: correoDe(p), new_email: correoDe('robado') }))
  }

  // Ligas pedidas antes de la migración, o antes de volverse cliente.
  const deAntes = Object.fromEntries((await bd.filas(`select split_part(email, '@', 1) n, id from auth.users where email like 'antes\\_%'`)).map((x) => [x.n, x.id]))
  // Volver a pedir el mismo correo no cambia `email_change`: sólo sus códigos.
  const otroDe = correoDe('antes_entera_otro'), suya = (await teclea('antes_entera')).j.access_token
  await intacto('antes_entera', 'pedir otra vez el correo que ya tenía pedido', deAntes.antes_entera, () => AUTH('PUT', '/user', suya, { email: otroDe }))
  for (const type of ['email_change_new', 'email_change_current']) await intacto('service_role', `pedir otra vez su liga ${type}`, deAntes.antes_entera, () => AUTH('POST', '/admin/generate_link', E.SERVICIO, { type, email: correoDe('antes_entera'), new_email: otroDe }))
  await hazlo(deAntes.antes_personal, 'consultor')
  deAntes.era_personal = await cuentaNueva('era_personal')
  await hazlo(deAntes.era_personal, 'consultor')
  await AUTH('PUT', '/user', (await teclea('era_personal')).j.access_token, { email: correoDe('era_personal_otro') })
  await hazlo(deAntes.era_personal, 'cliente')
  for (const n of ['antes_entera', 'antes_a_medias', 'era_personal', 'antes_personal']) {
    const u = deAntes[n], ligas = await ligasDe(u), pasa = n === 'antes_personal'
    if (!ok(n, 'tenía sus dos ligas', ligas.length === 2 && !!await bd.sql(`select email_change from auth.users where id = '${u}'`), 'sí', `${ligas.length}`)) continue
    const r = []
    for (const l of ligas) r.push(await usa(l))
    ok(n, 'confirmar con ligas de antes', pasa ? r[1].s === 200 : r[1].s >= 400 && !conSesion(r[1]), pasa ? 'entra: es del personal' : 'rechazo', visto(r[1]))
    const [enAuth, enFicha] = await con(u)
    igual(n, 'su correo después de confirmar', [enAuth, enFicha], [correoDe(pasa ? `${n}_otro` : n), correoDe(n)])
  }

  // La función: quién, a quién y con qué.
  for (const [p, c] of Object.entries(CUENTAS)) {
    const r = await cambia(id('socio'), id('nuevo'), correoDe('robado'), T[p])
    ok(p, 'llamar a la función con su sesión', rechazo(r, SIN_PERMISO), 'permiso denegado', visto(r))
    if (c.rol === 'anon' || c.aal1 || socio(c)) continue
    await intacto(p, 'cambiar el de otra cuenta', id('cli_admin'), () => cambia(id(p), id('cli_admin'), correoDe('robado')), /^Sólo un socio/)
  }
  await intacto('socio', 'cambiar el suyo', id('socio'), () => cambia(id('socio'), id('socio'), correoDe('robado')), /otro socio/)
  for (const p of ['cli_admin', 'consultor', 'socio']) await intacto('socio_dev', `cambiar el de ${p}, que es real`, id(p), () => cambia(id('socio_dev'), id(p), correoDe('robado')), /no existe/)
  const nadie = await cambia(id('socio'), id('no hay'), correoDe('robado'))
  ok('socio', 'cambiar el de una cuenta que no hay', rechazo(nadie, /no existe/), 'rechazo', visto(nadie))
  await bd.sql(`insert into public.usuarios_organizaciones (usuario_id, org_id, papel) values ('${await cuentaNueva('en_p_sin_rol')}', '${id('P')}', 'lectura')`)
  const enP = (await bd.filas(`select uo.usuario_id u, coalesce(uo.rol_cliente, 'sin rol') r from public.usuarios_organizaciones uo join public.usuarios u on u.id = uo.usuario_id where uo.org_id in ('${id('P')}', '${id('Q')}') and u.rol = 'cliente'`))
  ok('siembra', 'hay gente de plataforma de cada rol', ['administrador', 'responsable', 'colaborador', 'sin rol'].every((r) => enP.some((x) => x.r === r)), 'sí', [...new Set(enP.map((x) => x.r))].join())
  for (const { u, r } of enP) await intacto('socio', `cambiar el de alguien de plataforma (${r})`, u, () => cambia(id('socio'), u, correoDe('robado')), /empresa de plataforma/)

  // Nada de lo que Summit le puede cambiar a una cuenta de plataforma sin `rol_cliente` le abre el
  // cambio de correo. Una, asignada desde la consola; otra, de una empresa convertida por la app.
  const { o: oR, u: uR } = await empresaCon('rodeo', { sin_rol: null })
  await convierte(oR)
  for (const [u, org] of [[enP.find((x) => x.r === 'sin rol').u, id('P')], [uR.sin_rol, oR]]) {
    const ficha = `usuarios?id=eq.${u}`, liga = `usuarios_organizaciones?usuario_id=eq.${u}&org_id=eq.${org}`
    const suyo = () => bd.sql(`select concat_ws('|', rol, (select string_agg(org_id::text, ',') from public.usuarios_organizaciones where usuario_id = id)) from public.usuarios where id = '${u}'`)
    const antes = await suyo()
    for (const [p, tok] of [['socio', T.socio], ['service_role', E.SERVICIO]]) {
      for (const rol of ['consultor', 'auditor', 'administracion', 'socio']) { const r = await rest('PATCH', ficha, tok, { rol }, 'return=representation'); ok(p, 'hacer personal a alguien de plataforma sin rol', rechazo(r, /no puede hacerla personal/), 'rechazo', visto(r)) }
      await rest('PATCH', liga, tok, { org_id: id('A') }, 'return=minimal')
      await rest('DELETE', liga, tok)
      igual(p, 'su rol y su empresa después de intentarlo', await suyo(), antes)
      for (const x of [{ activo: false }, { activo: true }, { es_dev: true }, { es_dev: false }, { nombre: 'Otra' }]) {
        await rest('PATCH', ficha, tok, x, 'return=minimal')
        await intacto(p, `cambiarle el correo después de ${JSON.stringify(x)}`, u, () => cambia(id('socio'), u, correoDe('robado')), /empresa de plataforma/)
      }
    }
  }
  // Con la conversión a medias: espera, y ya no puede.
  const { o: oC, u: uC } = await empresaCon('rodeo_c', { sin_rol: null })
  await dios.sql(`begin; set local role postgres; update public.organizaciones set tipo_servicio = 'plataforma' where id = '${oC}'`)
  const sube = rest('PATCH', `usuarios?id=eq.${uC.sin_rol}`, T.socio, { rol: 'consultor' }, 'return=representation')
  await espera(700)
  await dios.sql('commit')
  const subio = await sube
  ok('carrera', 'hacerla personal a media conversión', rechazo(subio, /no puede hacerla personal/), 'espera y se rechaza', visto(subio))
  // El personal que conserva su asignación a una empresa convertida sí: no es gente de ella.
  const deSummit = await cuentaNueva('summit_en_p')
  await hazlo(deSummit, 'consultor')
  await bd.sql(`insert into public.usuarios_organizaciones (usuario_id, org_id, papel) values ('${deSummit}', '${id('P')}', 'lider')`)
  const delPersonal = await cambia(id('socio'), deSummit, correoDe('summit_en_p_nuevo'))
  ok('socio', 'cambiar el de alguien de Summit asignado a una empresa de plataforma', delPersonal.s === 200, 'entra', visto(delPersonal))

  // Ocupado: por una cuenta, con mayúsculas, por una de la otra partición, o sólo en la ficha de alguien.
  await bd.sql(`update public.usuarios set correo = '${correoDe('solo_en_la_ficha')}' where id = '${id('lectura')}'`)
  for (const x of ['consultor', 'CONSULTOR', 'cli_dev', 'solo_en_la_ficha']) await intacto('socio', `poner uno ocupado (${x})`, id('cli_admin'), () => cambia(id('socio'), id('cli_admin'), correoDe(x)), /^Ya existe una cuenta con/)
  await bd.sql(`update public.usuarios set correo = '${correoDe('lectura')}' where id = '${id('lectura')}'`)
  for (const x of ['', '   ', null, 'sin-arroba', 'a@b', 'a b@prueba.local', 'a@b@prueba.local', '@prueba.local', `${'a'.repeat(250)}@prueba.local`]) await intacto('socio', 'poner uno inválido', id('cli_admin'), () => cambia(id('socio'), id('cli_admin'), x), /no parece válido/)
  await intacto('socio', 'poner el que ya tiene', id('cli_admin'), () => cambia(id('socio'), id('cli_admin'), correoDe('cli_admin')), /ya es su correo/)

  // El cambio, con todo lo que se puede tener abierto antes.
  const { o, u } = await empresaCon('correo', { r: 'responsable', c: 'colaborador' })
  u.p = await cuentaNueva('corte_correo_p'); await hazlo(u.p, 'consultor')
  u.d = await cuentaNueva('corte_correo_d'); await bd.sql(`update public.usuarios set es_dev = true where id = '${u.d}'`)
  for (const [n, quien] of [['r', 'socio'], ['p', 'socio_2'], ['d', 'socio_dev']]) {
    const viejo = `corte_correo_${n}`, nuevo = `nuevo_correo_${n}`, s = (await teclea(viejo)).j, ligas = {}
    const f = (await AUTH('POST', '/factors', s.access_token, { factor_type: 'totp', friendly_name: 'suyo' })).j
    for (const type of ['recovery', 'magiclink']) ligas[type] = (await AUTH('POST', '/admin/generate_link', E.SERVICIO, { type, email: correoDe(viejo) })).j?.hashed_token
    if (n === 'p') { await AUTH('PUT', '/user', s.access_token, { email: correoDe('corte_correo_p_otro') }); [, ligas.email_change] = await ligasDe(u.p) }
    ok(n, 'control: tenía ligas pendientes', Object.values(ligas).every(Boolean) && +await dios.sql(`select count(*) from auth.one_time_tokens where user_id = '${u[n]}'`) > 0, 'sí', Object.keys(ligas).join())
    const ajenas = () => dios.sql(`select md5(string_agg(concat(a.id, a.email, a.encrypted_password, u.correo, (select count(*) from auth.sessions where user_id = a.id)), '|' order by a.id)) from auth.users a join public.usuarios u on u.id = a.id where a.id <> '${u[n]}'`)
    const antes = await ajenas(), desde = +await bd.sql('select max(id) from public.audit_logs')
    const r = await cambia(id(quien), u[n], `  Nuevo_Correo_${n.toUpperCase()}@Prueba.Local `)
    if (!ok(quien, 'cambiar el correo de una cuenta', r.s === 200 && r.j.id === u[n] && r.j.correo === correoDe(nuevo), 'entra', visto(r))) continue
    igual(quien, 'la cuenta, la ficha y la identidad dicen lo mismo, en minúsculas', await con(u[n]), Array(3).fill(correoDe(nuevo)))
    await espera(1100)   // que lo de abajo lo frene cada candado, y no el segundo de más
    ok(quien, 'el cambio no toca a nadie más', antes === await ajenas(), 'idénticas', 'cambió otra')
    igual(quien, 'sesiones y ligas que quedan', await dios.sql(`select (select count(*) from auth.sessions where user_id = '${u[n]}') + (select count(*) from auth.refresh_tokens where user_id = '${u[n]}') + (select count(*) from auth.one_time_tokens where user_id = '${u[n]}')`), 0)
    igual(quien, 'su segundo factor sigue', await dios.sql(`select count(*) from auth.mfa_factors where id = '${f.id}'`), 1)
    for (const [que, x] of [['entrar con el correo anterior', await teclea(viejo)], ['renovar la sesión de antes', await AUTH('POST', '/token?grant_type=refresh_token', null, { refresh_token: s.refresh_token })], ['usar la sesión de antes en Auth', await AUTH('GET', '/user', s.access_token)],
      ...await Promise.all(Object.entries(ligas).map(async ([type, token_hash]) => [`usar la liga de antes (${type})`, await AUTH('POST', '/verify', null, { type, token_hash })]))]) ok(n, que, x.s >= 400 && !conSesion(x), 'rechazo', visto(x))
    ok(n, 'entrar con el nuevo y la misma contraseña', conSesion(await teclea(nuevo)), 'entra', 'no entra')
    const rastro = await bd.filas(`select usuario_id q, contexto c, antes ->> 'correo' a, despues ->> 'correo' d from public.audit_logs where id > ${desde} and tabla = 'usuarios' and registro_id = '${u[n]}'`)
    ok('bitácora', 'quién, el anterior y el nuevo', rastro.filter((x) => x.q === id(quien) && x.c?.startsWith(`Correo de acceso: de ${correoDe(viejo)} a ${correoDe(nuevo)} — por `)).length === 1, 'un renglón', JSON.stringify(rastro))
    ok('bitácora', 'el cambio de la ficha', rastro.some((x) => x.a === correoDe(viejo) && x.d === correoDe(nuevo)), 'un renglón', JSON.stringify(rastro))
  }
  // Los candados de los códigos, uno por uno: una transacción de Auth que empezó antes del cambio
  // no escribe ninguno, en ninguna parte. Después del segundo de más, sí.
  const columnas = await dios.filas(`select c.relname t, string_agg(a.attname, ',' order by a.attname collate "C") c from pg_attribute a join pg_class c on c.oid = a.attrelid
    where c.relnamespace = 'auth'::regnamespace and c.relkind = 'r' and a.attnum > 0 and not a.attisdropped and a.attname ~ 'token|code|hash|otp|secret|challenge|nonce|verifier' and a.attname <> 'last_challenged_at' group by 1`)
  igual('catálogo', 'columnas de códigos en `auth`', columnas.map((x) => `${x.t}: ${x.c}`), Object.entries(CODIGOS_DE_AUTH).map(([t, c]) => `${t}: ${c}`))
  const dir = await cuentaNueva('codigos'), app = id('app oauth')
  await dios.sql(`insert into auth.oauth_clients (id, registration_type, redirect_uris, grant_types, token_endpoint_auth_method, client_secret_hash) values ('${app}', 'manual', 'https://app.prueba.local', 'authorization_code', 'client_secret_basic', 'x')`)
  const flujo = (k, u) => `insert into auth.flow_state (id, user_id, auth_code, code_challenge_method, code_challenge, provider_type, authentication_method) values ('${id(k)}', ${u}, '${k}', 's256', 'x', 'email', 'recovery')`
  const permiso = (k, u) => `insert into auth.oauth_authorizations (id, authorization_id, client_id, user_id, redirect_uri, scope) values ('${id(k)}', '${k}', '${app}', ${u}, 'https://app.prueba.local', 'openid')`
  const SUYA = `'${dir}'`
  await dios.sql(`${flujo('flujo suyo', SUYA)}; ${permiso('permiso suyo', SUYA)}; ${flujo('flujo de nadie', 'null')}; ${permiso('permiso de nadie', 'null')}`)
  const escribe = [
    ...CODIGOS_DE_AUTH.users.split(',').map((c) => [`auth.users.${c}`, `update auth.users set ${c} = 'a medias ${c}' where id = ${SUYA}`]),
    ['one_time_tokens', `insert into auth.one_time_tokens (id, user_id, token_type, token_hash, relates_to) values (gen_random_uuid(), ${SUYA}, 'recovery_token', 'a medias', 'x')`],
    ['flow_state', flujo('flujo a medias', SUYA)], ['oauth_authorizations', permiso('permiso a medias', SUYA)],
    ['flow_state, al saberse de quién es', `update auth.flow_state set user_id = ${SUYA} where id = '${id('flujo de nadie')}'`],
    ['oauth_authorizations, al saberse de quién es', `update auth.oauth_authorizations set user_id = ${SUYA} where id = '${id('permiso de nadie')}'`],
  ]
  // El personal, para que en `auth.users` lo frene este candado y no el de los clientes.
  await hazlo(dir, 'consultor')
  await dios.sql('begin; set local role supabase_auth_admin; select now()')
  const cambioDir = await cambia(id('socio'), dir, correoDe('codigos_nuevo'))
  ok('socio', 'cambiar el correo con Auth a medias', cambioDir.s === 200, 'entra', visto(cambioDir))
  for (const [que, q] of escribe) {
    await dios.sql('savepoint s')
    const x = await dios.prueba(q)
    ok('Auth', `escribir un código a medias en ${que}`, /acaba de cambiar/.test(x.error ?? ''), 'rechazo', x.error ?? 'entró')
    await dios.sql('rollback to s')
  }
  await dios.sql('rollback')
  igual('socio', 'flujos y permisos de antes que quedan', await dios.sql(`select (select count(*) from auth.flow_state where user_id = ${SUYA}) + (select count(*) from auth.oauth_authorizations where user_id = ${SUYA})`), 0)
  await espera(1100)
  await dios.sql('begin; set local role supabase_auth_admin')
  for (const [que, q] of escribe) {
    await dios.sql('savepoint s')
    const x = await dios.prueba(q)
    ok('Auth', `control: después sí se escribe en ${que}`, !x.error, 'entra', x.error ?? '')
    await dios.sql('rollback to s')
  }
  await dios.sql('rollback')
  // Sin abrazo mortal: el cambio, detenido con la cuenta ya tomada, y Auth con un renglón suyo.
  await dios.sql(`${permiso('permiso tomado', SUYA)}; begin; select 1 from auth.identities where user_id = ${SUYA} for update`)
  const detenido = cambia(id('socio'), dir, correoDe('codigos_otro'))
  await espera(500)
  await otra.sql('begin')
  const toma = otra.prueba(`update auth.oauth_authorizations set nonce = 'x' where id = '${id('permiso tomado')}'`)
  await espera(500)
  await dios.sql('commit')
  await espera(300)
  const tomado = await toma
  await otra.sql(tomado.error ? 'rollback' : 'commit')
  const siguio = await detenido
  ok('carrera', 'el cambio y Auth no se traban', !tomado.error && siguio.s === 200, 'los dos terminan', `${tomado.error ?? ''} · ${visto(siguio)}`)
  igual('carrera', 'el permiso que Auth tenía tomado', await dios.sql(`select count(*) from auth.oauth_authorizations where user_id = ${SUYA}`), 0)

  // Lo que Auth tiene a medias. En orden forzado: el cambio se queda sin confirmar, llega la petición
  // —que todavía lee la liga viva— y tiene que esperar y quedarse en nada.
  // Pedir una liga, por cada vía. La que alcance a salir se usa ya pasado el segundo de más.
  const verificador = 'v'.repeat(50), pkce = { code_challenge: createHash('sha256').update(verificador).digest('base64url'), code_challenge_method: 's256' }
  const PIDE = {
    'pedir /recover': (email) => AUTH('POST', '/recover', null, { email }),
    'pedir /recover con PKCE': (email) => AUTH('POST', '/recover', null, { email, ...pkce }),
    'pedir /magiclink': (email) => AUTH('POST', '/magiclink', null, { email }),
    'pedir /otp': (email) => AUTH('POST', '/otp', null, { email, create_user: false }),
    'generar recovery': (email) => AUTH('POST', '/admin/generate_link', E.SERVICIO, { type: 'recovery', email }),
    'generar magiclink': (email) => AUTH('POST', '/admin/generate_link', E.SERVICIO, { type: 'magiclink', email }),
    'pedir /recover, en su segundo cambio': (email) => AUTH('POST', '/recover', null, { email }),
  }
  // Usa la última liga de la cuenta, la que haya devuelto Auth o la que llegó al buzón.
  const usaLaDe = async (c, que, x) => {
    const [m] = await bd.filas(`select datos ->> 'token_hash' h, para from prueba.correos where usuario_id = '${c}' order by n desc limit 1`)
    const token_hash = x.j?.hashed_token ?? m?.h, type = /magiclink|otp/.test(que) ? 'magiclink' : 'recovery'
    if (!token_hash) return { liga: false, abre: false, para: null }
    if (!/PKCE/.test(que)) return { liga: true, abre: conSesion(await AUTH('POST', '/verify', null, { type, token_hash })), para: m?.para }
    const auth_code = ((await AUTH('GET', `/verify?type=${type}&token=${token_hash}`)).h.get('location') ?? '').match(/[?&]code=([^&#]+)/)?.[1]
    return { liga: true, abre: !!auth_code && conSesion(await AUTH('POST', '/token?grant_type=pkce', null, { auth_code, code_verifier: verificador })), para: m?.para }
  }
  let i = 0
  for (const rol of ['cliente', 'consultor']) for (const que of ['recovery', 'magiclink', 'contraseña', ...Object.keys(PIDE), ...(rol === 'consultor' ? ['primera liga de correo', 'segunda liga de correo', 'pedir otro correo', 'ponerle otro correo con la llave de servicio'] : [])]) {
    const n = `cruce_${++i}`, c = await cuentaNueva(n), nuevo = correoDe(`${n}_nuevo`), otro = correoDe(`${n}_otro`)
    if (rol !== 'cliente') await hazlo(c, rol)
    const tok = (await teclea(n)).j.access_token
    let va, viejo = correoDe(n)
    if (/segundo cambio/.test(que)) { viejo = correoDe(`${n}_primero`); await cambia(id('socio'), c, viejo); await espera(1100) }
    if (PIDE[que]) va = () => PIDE[que](viejo)
    else if (que === 'contraseña') va = () => teclea(n)
    // Ni código ni sesión: aquí sólo lo frena `impedir_cambio_de_correo()`.
    else if (que.startsWith('ponerle')) va = () => AUTH('PUT', `/admin/users/${c}`, E.SERVICIO, { email: otro, email_confirm: true })
    else if (que === 'pedir otro correo') va = () => AUTH('PUT', '/user', tok, { email: otro })
    else if (/liga de correo/.test(que)) {
      await AUTH('PUT', '/user', tok, { email: otro })
      const [una, dos] = await ligasDe(c)
      if (que.startsWith('segunda')) await usa(una)
      va = () => usa(que.startsWith('segunda') ? dos : una)
    } else { const l = (await AUTH('POST', '/admin/generate_link', E.SERVICIO, { type: que, email: correoDe(n) })).j?.hashed_token; va = () => AUTH('POST', '/verify', null, { type: que, token_hash: l }) }
    await bd.sql(`begin; select public.cambiar_correo_de_acceso('${id('socio')}', '${c}', '${nuevo}')`)
    await espera(1100)   // más que el segundo de más: la hora tiene que ser la de confirmar
    let lista = false
    const p = va().then((x) => { lista = true; return x })
    await espera(500)
    const espero = !lista, hora = await bd.sql('select clock_timestamp()')
    await bd.sql('commit')
    const x = await p
    ok(rol, `${que}, a medias cuando le cambian el correo`, espero && !conSesion(x), 'espera y no abre', `${espero ? 'esperó' : 'no esperó'} · ${visto(x)}`)
    igual(rol, `${que}: su correo después`, await con(c), Array(3).fill(nuevo))
    igual(rol, `${que}: sesiones, ligas y cambios pendientes que quedan`, await dios.sql(`select (select count(*) from auth.sessions where user_id = '${c}') + (select count(*) from auth.one_time_tokens where user_id = '${c}') + (select count(*) from auth.users where id = '${c}' and concat(email_change, ${CODIGOS_DE_AUTH.users}) <> '') + (select count(*) from auth.flow_state where user_id = '${c}')`), 0)
    igual(rol, `${que}: la hora es la de confirmar, y un segundo más`, await bd.sql(`select desde >= '${hora}'::timestamptz + interval '1 second' from public.correos_cambiados where usuario_id = '${c}'`), 't')
    await espera(1100)
    if (PIDE[que]) {
      const tarde = await usaLaDe(c, que, x)
      ok(rol, `${que}, a medias, y usar la liga después`, !tarde.abre, 'no abre', 'abrió sesión')
      const otraVez = await PIDE[que](nuevo), sirve = await usaLaDe(c, que, otraVez)
      ok(rol, `control: ${que} pasado el segundo`, otraVez.s === 200 && sirve.abre, 'la liga abre', `${visto(otraVez)} · ${JSON.stringify(sirve)}`)
      if (!que.startsWith('generar')) igual(rol, `${que} pasado el segundo: a qué correo llega`, sirve.para, nuevo)
    }
    const entro = await teclea(`${n}_nuevo`)
    ok(rol, 'y enseguida entra con el nuevo', conSesion(entro), 'entra', visto(entro))
    // Con una cuenta que no haya pedido otro: Auth sólo deja pedir uno por minuto.
    if (rol === 'cliente' || que !== 'recovery') continue
    // Control: después, el personal sigue pudiendo cambiar el suyo con sus ligas.
    await AUTH('PUT', '/user', entro.j.access_token, { email: otro })
    for (const l of await ligasDe(c)) await usa(l)
    igual(rol, 'después del cambio, el personal cambia el suyo con sus ligas', (await con(c))[0], otro)
  }

  // Todo o nada: si la ficha no se deja escribir, la cuenta tampoco cambia.
  await bd.sql(`create function prueba.truena() returns trigger language plpgsql as $f$ begin raise exception 'no se deja'; end $f$; create trigger zz_truena before update on public.usuarios for each row execute function prueba.truena()`)
  await intacto('socio', 'cambiarlo cuando falla el segundo paso', u.c, () => cambia(id('socio'), u.c, correoDe('a_medias')), /no se deja/)
  await bd.sql('drop trigger zz_truena on public.usuarios; drop function prueba.truena()')

  // Lo demás de una cuenta `cliente` sigue igual: contraseña temporal, baja y reactivación.
  let r = await AUTH('PUT', `/admin/users/${u.c}`, E.SERVICIO, { password: `${E.CLAVE}T`, user_metadata: { debe_cambiar_contrasena: true } })
  ok('service_role', 'ponerle contraseña temporal', r.s === 200 && conSesion(await teclea('corte_correo_c', `${E.CLAVE}T`)), 'entra', visto(r))
  for (const [ban_duration, entraria] of [['876000h', false], ['none', true]]) {
    r = await AUTH('PUT', `/admin/users/${u.c}`, E.SERVICIO, { ban_duration })
    ok('service_role', `bloqueo ${ban_duration}`, r.s === 200 && conSesion(await teclea('corte_correo_c', `${E.CLAVE}T`)) === entraria, entraria ? 'entra' : 'no entra', visto(r))
  }
  r = await AUTH('PUT', '/user', (await teclea('corte_correo_c', `${E.CLAVE}T`)).j.access_token, { password: E.CLAVE })
  ok('cliente', 'cambiar su propia contraseña', r.s === 200, 'entra', visto(r))

  // Cruzado con la conversión: espera a que termine, y ya no puede.
  await dios.sql(`begin; set local role postgres; update public.organizaciones set tipo_servicio = 'plataforma' where id = '${o}'`)
  let lista = false
  const va = cambia(id('socio'), u.c, correoDe('a_media_conversion')).then((x) => { lista = true; return x })
  await espera(1000)
  const espero = !lista
  await dios.sql('commit')
  r = await va
  ok('carrera', 'cambiarlo a media conversión', espero && rechazo(r, /empresa de plataforma/), 'espera y se rechaza', `${espero ? 'esperó' : 'no esperó'} · ${visto(r)}`)
  igual('carrera', 'su correo después', await con(u.c), Array(3).fill(correoDe('corte_correo_c')))
}

// ═══ Todo junto ═════════════════════════════════════════════════════════════
// Con el mínimo de comprobaciones de cada parte: una que se quede corta no es un verde.
const PARTES = [
  ['preparar', preparar, 300], ['leer', leer, 8000], ['escribir', escribir, 27000], ['llevarse', llevarse, 120], ['forma', forma, 14], ['funciones', funciones, 4800], ['storage', storage, 6400],
  ['ascenso', ascenso, 1200], ['bitácora', bitacora, 1100], ['soporte', soporte, 4500], ['mudanzas', mudanzas, 250], ['carreras', carreras, 13], ['corte', corte, 212], ['archivos', archivos, 330],
  ['configuración', configuracion, 480], ['correo', correo, 530],
]
// Para trabajar en una parte sin esperar a las demás. «preparar» va siempre.
const SOLO = (process.env.SOLO ?? '').split(',').filter(Boolean)
for (const s of SOLO) if (!PARTES.some(([n]) => n === s)) aborta(`no hay una parte «${s}»`)
async function principal() {
  const inicio = Date.now()
  let sigue = true
  for (const [nombre, fn, minimo] of PARTES.filter(([n]) => !SOLO.length || n === 'preparar' || SOLO.includes(n))) {
    parte = nombre
    cuenta[nombre] = { n: 0, f: 0 }
    if (!sigue) { ok('la prueba', 'esta parte corrió', false, 'sí', 'no se pudo preparar la pila'); continue }
    try {
      await fn()
      ok('la prueba', 'esta parte corrió completa', cuenta[nombre].n >= minimo, `al menos ${minimo} comprobaciones`, String(cuenta[nombre].n))
    } catch (e) {
      ok('la prueba', 'esta parte corrió completa', false, 'sí', `se cortó: ${e?.message ?? e}`)
      if (nombre === 'preparar') sigue = false
    }
    if (nombre === 'preparar' && sigue) { CORTE = +await bd.sql('select max(id) from public.audit_logs'); SELLO = await selloBitacora() }
    console.log(`   ${nombre.padEnd(10)} ${String(cuenta[nombre].n).padStart(6)} comprobaciones · ${cuenta[nombre].f} fallas`)
  }
  parte = 'bitácora'
  cuenta[parte] ??= { n: 0, f: 0 }
  if (sigue) ok('todas', 'los renglones de antes siguen idénticos al final', SELLO === await selloBitacora(), 'idénticos', 'cambiaron')

  const total = Object.values(cuenta).reduce((a, x) => a + x.n, 0), malas = Object.values(cuenta).reduce((a, x) => a + x.f, 0)
  const lista = [...fallas.values()]
  for (const f of lista.slice(0, 60)) {
    const c = [...f.ctas]
    console.log(`FALLA ${f.parte} · ${c.slice(0, 4).join(', ')}${c.length > 4 ? ` y ${c.length - 4} más` : ''} · ${f.intento} · esperado: ${f.esperado} · obtenido: ${f.obtenido}`)
  }
  if (lista.length > 60) console.log(`… y ${lista.length - 60} fallas distintas más`)
  if (SOLO.length) console.log(`== ⚠️ Sólo ${SOLO.join(', ')}: no es la prueba completa`)
  console.log(`== Aislamiento: ${total} comprobaciones · ${malas} FALLA · ${Math.round((Date.now() - inicio) / 1000)} s`)
  return malas === 0
}

let bien = false
try { bien = await principal() } catch (e) { console.error(`FALLA la prueba se cortó: ${tapa(e?.stack ?? e)}`) }
bd.cierra(); otra.cierra(); dios.cierra()
process.exitCode = bien ? 0 : 1
