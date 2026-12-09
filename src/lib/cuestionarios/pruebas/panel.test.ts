/**
 * Las acciones del panel [B3] con dependencias simuladas: el candado
 * (sesión, usuario activo, organización, lector de la Guía I) va ANTES de
 * `service_role`, y los efectos (hashes, estados, retención) son los pedidos.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hashCredencial } from '../credencial.ts'
import { normalizarCodigo } from '../codigos.ts'
import { LOTE_BORRADO_CODIGOS, MAX_CODIGOS_POR_TANDA, procesarPanel } from '../panel.ts'
import type { AplicacionLeida, DependenciasPanel, FilaCodigoNueva, FilaParticipanteNueva } from '../panel.ts'
import { catalogosCesarRoel } from './catalogos-cesar-roel.ts'

const ORG = '0000000a-0000-4000-8000-000000000001'
const OTRA_ORG = '0000000a-0000-4000-8000-000000000002'
const APL1 = '0000000b-0000-4000-8000-000000000001'
const APL3 = '0000000b-0000-4000-8000-000000000003'
const APL_OTRA = '0000000b-0000-4000-8000-000000000009'
const MANUEL = '0000000c-0000-4000-8000-000000000001'
const CONSULTOR = '0000000c-0000-4000-8000-000000000002'
const INACTIVO = '0000000c-0000-4000-8000-000000000003'

interface Mundo {
  sesion: string | null
  activos: Record<string, boolean>
  /** org → usuarios que pueden editarla. */
  editores: Record<string, string[]>
  /** org → lectores de la Guía I. */
  lectores: Record<string, string[]>
  /** org → usuarios que la ven (RLS de lectura). */
  visibles: Record<string, string[]>
  aplicaciones: (AplicacionLeida & Record<string, unknown>)[]
  participantes: (FilaParticipanteNueva & { id: string; estado: string })[]
  codigos: (FilaCodigoNueva & { id: string; usado: boolean })[]
  bitacora: string[]
  privilegiadoUsado: number
  /** Tamaño de cada lote de borrado por id. */
  lotes: number[]
  /** Si se pone, el lote con ese número (desde 0) lanza. */
  fallarLote?: number
}

function mundo(): Mundo {
  return {
    sesion: MANUEL,
    activos: { [MANUEL]: true, [CONSULTOR]: true, [INACTIVO]: false },
    editores: { [ORG]: [MANUEL, CONSULTOR, INACTIVO], [OTRA_ORG]: [] },
    lectores: { [ORG]: [MANUEL] },
    visibles: { [ORG]: [MANUEL, CONSULTOR, INACTIVO], [OTRA_ORG]: [] },
    aplicaciones: [
      { id: APL1, org_id: ORG, definicion_id: 'nom035-gr1@1', identidad: 'nominativo', estado: 'borrador', catalogos: { grupos: catalogosCesarRoel.grupos } },
      { id: APL3, org_id: ORG, definicion_id: 'nom035-gr3@1', identidad: 'anonimo', estado: 'borrador', catalogos: catalogosCesarRoel },
      { id: APL_OTRA, org_id: OTRA_ORG, definicion_id: 'nom035-gr3@1', identidad: 'anonimo', estado: 'borrador', catalogos: catalogosCesarRoel },
    ],
    participantes: [],
    codigos: [],
    bitacora: [],
    privilegiadoUsado: 0,
    lotes: [],
  }
}

let siguienteId = 0
const nuevoId = () => `00000000-0000-4000-8000-${String(++siguienteId).padStart(12, '0')}`

function deps(m: Mundo): DependenciasPanel {
  const ve = (org: string) => m.sesion !== null && (m.visibles[org] ?? []).includes(m.sesion)
  return {
    origen: 'https://app.ejemplo.com',
    hoy: () => '2026-12-08',
    async usuarioSesion() { return m.sesion },
    async usuarioActivo(id) { return id in m.activos ? m.activos[id] : null },
    async puedoEditarOrg(org) { return m.sesion !== null && (m.editores[org] ?? []).includes(m.sesion) },
    async soyLectorGr1(org) { return m.sesion !== null && (m.lectores[org] ?? []).includes(m.sesion) && m.activos[m.sesion] === true },
    async leerAplicacion(id) {
      const a = m.aplicaciones.find((x) => x.id === id)
      return a && ve(a.org_id) ? a : null
    },
    async avance(id) {
      const a = m.aplicaciones.find((x) => x.id === id)
      if (!a) return null
      const cods = m.codigos.filter((c) => c.aplicacion_id === id)
      return {
        total_convocado: Number(a.total_convocado ?? 0),
        participantes: m.participantes.filter((p) => p.aplicacion_id === id).length,
        contestaron: 0,
        codigos: cods.length,
        codigos_usados: cods.filter((c) => c.usado).length,
      }
    },
    async nombresParticipantes(id) { return m.participantes.filter((p) => p.aplicacion_id === id).map((p) => p.nombre) },
    async insertarAplicacion(fila) {
      const id = nuevoId()
      m.aplicaciones.push({ id, estado: 'borrador', ...fila })
      return id
    },
    async actualizarAplicacion(id, estadoActual, cambios) {
      const a = m.aplicaciones.find((x) => x.id === id && x.estado === estadoActual)
      if (!a) return false
      Object.assign(a, cambios)
      return true
    },
    async borrarAplicacion(id) {
      const i = m.aplicaciones.findIndex((x) => x.id === id && x.estado === 'borrador')
      if (i < 0) return false
      m.aplicaciones.splice(i, 1)
      return true
    },
    privilegiado() {
      m.privilegiadoUsado++
      return {
        async insertarParticipantes(filas) { for (const f of filas) m.participantes.push({ ...f, id: nuevoId(), estado: 'pendiente' }) },
        async cambiarToken(apl, pid, hash) {
          const p = m.participantes.find((x) => x.id === pid && x.aplicacion_id === apl && x.estado === 'pendiente')
          if (!p) return false
          p.token_hash = hash
          return true
        },
        async insertarCodigos(filas) {
          return filas.map((f) => { const id = nuevoId(); m.codigos.push({ ...f, id, usado: false }); return id })
        },
        async idsCodigosNoUsados(apl) { return m.codigos.filter((c) => c.aplicacion_id === apl && !c.usado).map((c) => c.id) },
        async borrarCodigosPorId(apl, ids) {
          if (m.fallarLote === m.lotes.length) { m.lotes.push(-1); throw new Error('falla simulada') }
          m.lotes.push(ids.length)
          const antes = m.codigos.length
          m.codigos = m.codigos.filter((c) => !(c.aplicacion_id === apl && !c.usado && ids.includes(c.id)))
          return antes - m.codigos.length
        },
        async anotar(e) { m.bitacora.push(`${e.operacion}|${e.aplicacionId}|${e.contexto}`) },
      }
    },
    async qrSvg(texto) { return `<svg data-qr="${texto.length}"></svg>` },
  }
}

const LISTA = 'Ana Pérez, Abogada, litigio, ana@x.mx\nBeto Ruiz, Pasante, corresponsalia, 5512345678\nCarla Díaz, Asistente, recepcion, '

test('crear: borrador con identidad y catálogos requeridos de la definición', async () => {
  const m = mundo()
  const r = await procesarPanel(deps(m), { accion: 'crear', org_id: ORG, definicion_id: 'nom035-gr1@1', preajuste: 'cesar-roel', periodo_inicio: '2026-12-10', periodo_fin: null })
  assert.equal(r.status, 200)
  const creada = m.aplicaciones.at(-1)!
  assert.equal(creada.identidad, 'nominativo')
  assert.deepEqual(creada.catalogos_requeridos, ['grupos'])
  assert.deepEqual(Object.keys(creada.catalogos as object), ['grupos'], 'sólo los catálogos que usa la Guía I')
  assert.equal(creada.creado_por, MANUEL)
  const r3 = await procesarPanel(deps(m), { accion: 'crear', org_id: ORG, definicion_id: 'nom035-gr3@1', preajuste: 'cesar-roel' })
  assert.equal(r3.status, 200)
  assert.deepEqual(m.aplicaciones.at(-1)!.catalogos_requeridos, ['grupos', 'tipos_puesto', 'antiguedad'])
})

test('crear: rechaza cuestionario o preajuste desconocido, periodo al revés y otra organización', async () => {
  const m = mundo()
  const base = { accion: 'crear', org_id: ORG, definicion_id: 'nom035-gr3@1', preajuste: 'cesar-roel' }
  assert.equal((await procesarPanel(deps(m), { ...base, definicion_id: 'nom035-gr2@1' })).status, 400)
  assert.equal((await procesarPanel(deps(m), { ...base, preajuste: 'otro' })).status, 400)
  assert.equal((await procesarPanel(deps(m), { ...base, periodo_inicio: '2026-12-10', periodo_fin: '2026-12-01' })).status, 400)
  assert.equal((await procesarPanel(deps(m), { ...base, org_id: OTRA_ORG })).status, 403)
  assert.equal((await procesarPanel(deps(m), { ...base, identidad: 'nominativo' })).status, 400, 'la identidad no la elige el formulario')
  assert.equal(m.aplicaciones.length, 3)
})

test('cargar personal: el lector recibe un link por persona; en la base sólo el hash', async () => {
  const m = mundo()
  const r = await procesarPanel(deps(m), { accion: 'cargar_personal', aplicacion_id: APL1, lista: LISTA })
  assert.equal(r.status, 200)
  assert.ok(r.cuerpo.ok && 'personas' in r.cuerpo)
  const personas = r.cuerpo.ok && 'personas' in r.cuerpo ? r.cuerpo.personas : []
  assert.deepEqual(personas.map((p) => p.nombre), ['Ana Pérez', 'Beto Ruiz', 'Carla Díaz'])
  assert.equal(m.participantes.length, 3)
  for (const [i, p] of personas.entries()) {
    const token = p.link.replace('https://app.ejemplo.com/c/', '')
    assert.match(token, /^[A-Za-z0-9_-]{43}$/)
    assert.equal(m.participantes[i].token_hash, hashCredencial(token))
    assert.ok(!JSON.stringify(m.participantes).includes(token), 'el token en claro no se guarda')
    assert.ok(!m.bitacora.join('').includes(token) && !m.bitacora.join('').includes(p.nombre), 'la bitácora no lleva tokens ni nombres')
  }
  assert.equal(m.participantes[0].org_id, ORG, 'la org sale de la aplicación')
  assert.equal(m.participantes[1].grupo, 'corresponsalia')
  // Pegar otra vez la misma lista no duplica.
  const otra = await procesarPanel(deps(m), { accion: 'cargar_personal', aplicacion_id: APL1, lista: LISTA })
  assert.equal(otra.status, 400)
  assert.equal(m.participantes.length, 3)
})

test('cargar personal: rechaza al consultor sin lectura de la Guía I, sin tocar service_role', async () => {
  const m = mundo()
  m.sesion = CONSULTOR
  const r = await procesarPanel(deps(m), { accion: 'cargar_personal', aplicacion_id: APL1, lista: LISTA })
  assert.equal(r.status, 403)
  assert.equal(m.participantes.length, 0)
  assert.equal(m.privilegiadoUsado, 0)
  const reg = await procesarPanel(deps(m), { accion: 'regenerar_link', aplicacion_id: APL1, participante_id: nuevoId() })
  assert.equal(reg.status, 403)
  assert.equal(m.privilegiadoUsado, 0)
})

test('el candado: sin sesión, usuario inactivo, otra organización', async () => {
  const casos: [Partial<Mundo>, Record<string, unknown>, number][] = [
    [{ sesion: null }, { accion: 'generar_codigos', aplicacion_id: APL3, cantidad: 3 }, 401],
    [{ sesion: INACTIVO }, { accion: 'generar_codigos', aplicacion_id: APL3, cantidad: 3 }, 403],
    [{ sesion: INACTIVO }, { accion: 'crear', org_id: ORG, definicion_id: 'nom035-gr3@1', preajuste: 'cesar-roel' }, 403],
    [{}, { accion: 'generar_codigos', aplicacion_id: APL_OTRA, cantidad: 3 }, 404],
    [{}, { accion: 'abrir', aplicacion_id: APL_OTRA }, 404],
  ]
  for (const [cambio, peticion, status] of casos) {
    const m = { ...mundo(), ...cambio }
    const r = await procesarPanel(deps(m), peticion)
    assert.equal(r.status, status, JSON.stringify(peticion))
    assert.equal(m.privilegiadoUsado, 0)
    assert.equal(m.codigos.length, 0)
  }
  // Ve la organización pero no puede editarla (papel «lectura»).
  const m = mundo()
  m.visibles[OTRA_ORG] = [MANUEL]
  assert.equal((await procesarPanel(deps(m), { accion: 'generar_codigos', aplicacion_id: APL_OTRA, cantidad: 3 })).status, 403)
  assert.equal(m.privilegiadoUsado, 0)
})

test('lector de la Guía I de otra organización no carga personal aquí', async () => {
  const m = mundo()
  m.lectores = { [OTRA_ORG]: [MANUEL] }
  const r = await procesarPanel(deps(m), { accion: 'cargar_personal', aplicacion_id: APL1, lista: LISTA })
  assert.equal(r.status, 403)
  assert.equal(m.privilegiadoUsado, 0)
})

test('regenerar link: reemplaza el hash de un pendiente; no a quien ya contestó', async () => {
  const m = mundo()
  await procesarPanel(deps(m), { accion: 'cargar_personal', aplicacion_id: APL1, lista: LISTA })
  const p = m.participantes[0]
  const viejo = p.token_hash
  const r = await procesarPanel(deps(m), { accion: 'regenerar_link', aplicacion_id: APL1, participante_id: p.id })
  assert.equal(r.status, 200)
  const link = r.cuerpo.ok && 'link' in r.cuerpo ? r.cuerpo.link : ''
  assert.notEqual(p.token_hash, viejo)
  assert.equal(p.token_hash, hashCredencial(link.split('/c/')[1]))
  m.participantes[1].estado = 'contesto'
  assert.equal((await procesarPanel(deps(m), { accion: 'regenerar_link', aplicacion_id: APL1, participante_id: m.participantes[1].id })).status, 409)
})

test('códigos: canónicos, hasheados, sin persona; hoja con QR al link /c/<código>', async () => {
  const m = mundo()
  const r = await procesarPanel(deps(m), { accion: 'generar_codigos', aplicacion_id: APL3, cantidad: 6 })
  assert.equal(r.status, 200)
  const cuerpo = r.cuerpo.ok && 'codigos' in r.cuerpo ? r.cuerpo : null
  assert.ok(cuerpo)
  assert.equal(cuerpo.codigos.length, 6)
  for (const c of cuerpo.codigos) {
    assert.match(c, /^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/)
    const canon = normalizarCodigo(c)!
    assert.ok(m.codigos.some((x) => x.codigo_hash === hashCredencial(canon)))
    assert.ok(cuerpo.html.includes(`https://app.ejemplo.com/c/${canon}`))
  }
  assert.deepEqual(Object.keys(m.codigos[0]).sort(), ['aplicacion_id', 'codigo_hash', 'id', 'org_id', 'usado'], 'sin persona')
  assert.equal(m.codigos[0].org_id, ORG)
  assert.equal(cuerpo.html.match(/data-qr=/g)?.length, 6)
  assert.ok(!m.bitacora.join('').includes(cuerpo.codigos[0]))
  // En la Guía I no hay códigos; y en la III no hay personal.
  assert.equal((await procesarPanel(deps(m), { accion: 'generar_codigos', aplicacion_id: APL1, cantidad: 2 })).status, 409)
  assert.equal((await procesarPanel(deps(m), { accion: 'cargar_personal', aplicacion_id: APL3, lista: LISTA })).status, 409)
})

test('abrir: exige convocables, fija total_convocado (por omisión, el conteo); luego no se generan más', async () => {
  const m = mundo()
  assert.equal((await procesarPanel(deps(m), { accion: 'abrir', aplicacion_id: APL3 })).status, 409, 'sin códigos no abre')
  await procesarPanel(deps(m), { accion: 'generar_codigos', aplicacion_id: APL3, cantidad: 6 })
  assert.equal((await procesarPanel(deps(m), { accion: 'abrir', aplicacion_id: APL3 })).status, 200)
  const a = m.aplicaciones.find((x) => x.id === APL3)!
  assert.equal(a.estado, 'abierta')
  assert.equal(a.total_convocado, 6)
  assert.equal((await procesarPanel(deps(m), { accion: 'generar_codigos', aplicacion_id: APL3, cantidad: 1 })).status, 409)
  assert.equal((await procesarPanel(deps(m), { accion: 'abrir', aplicacion_id: APL3 })).status, 409)
  assert.equal((await procesarPanel(deps(m), { accion: 'borrar', aplicacion_id: APL3 })).status, 409, 'abierta no se borra')

  const m1 = mundo()
  await procesarPanel(deps(m1), { accion: 'cargar_personal', aplicacion_id: APL1, lista: LISTA })
  assert.equal((await procesarPanel(deps(m1), { accion: 'abrir', aplicacion_id: APL1, total_convocado: 10 })).status, 200)
  assert.equal(m1.aplicaciones.find((x) => x.id === APL1)!.total_convocado, 10)
  assert.equal((await procesarPanel(deps(m1), { accion: 'cargar_personal', aplicacion_id: APL1, lista: 'Dora, X, litigio, y' })).status, 409)
})

test('reponer: invalida los no usados y genera la misma cantidad', async () => {
  const m = mundo()
  await procesarPanel(deps(m), { accion: 'generar_codigos', aplicacion_id: APL3, cantidad: 6 })
  await procesarPanel(deps(m), { accion: 'abrir', aplicacion_id: APL3 })
  m.codigos[0].usado = true
  const usado = m.codigos[0].codigo_hash
  const viejos = m.codigos.slice(1).map((c) => c.codigo_hash)
  const r = await procesarPanel(deps(m), { accion: 'reponer_codigos', aplicacion_id: APL3 })
  assert.equal(r.status, 200)
  const cuerpo = r.cuerpo.ok && 'codigos' in r.cuerpo ? r.cuerpo : null
  assert.equal(cuerpo?.codigos.length, 5)
  assert.equal(cuerpo?.invalidados, 5)
  assert.equal(m.codigos.length, 6)
  assert.ok(m.codigos.some((c) => c.codigo_hash === usado), 'el usado se queda')
  for (const h of viejos) assert.ok(!m.codigos.some((c) => c.codigo_hash === h), 'los viejos no usados ya no están')
  assert.equal(cuerpo?.quedan, 0)
  assert.equal(cuerpo?.nuevos_ids?.length, 5)
})

/** Una Guía III abierta con `n` códigos sin usar, sin pasar por el tope de generar. */
async function conCodigos(n: number): Promise<Mundo> {
  const m = mundo()
  for (let hechos = 0; hechos < n; hechos += MAX_CODIGOS_POR_TANDA) {
    await procesarPanel(deps(m), { accion: 'generar_codigos', aplicacion_id: APL3, cantidad: Math.min(MAX_CODIGOS_POR_TANDA, n - hechos) })
  }
  await procesarPanel(deps(m), { accion: 'abrir', aplicacion_id: APL3 })
  return m
}

test('reponer 1200: tandas de 500, borra exactamente los viejos en lotes de ≤ 100', async () => {
  const m = await conCodigos(1200)
  const viejos = new Set(m.codigos.map((c) => c.id))
  let excluir: string[] = []
  const tandas: [number | undefined, number | undefined][] = []
  for (;;) {
    const r = await procesarPanel(deps(m), { accion: 'reponer_codigos', aplicacion_id: APL3, excluir })
    if (r.status === 409) break
    assert.equal(r.status, 200)
    const c = r.cuerpo.ok && 'codigos' in r.cuerpo ? r.cuerpo : null
    tandas.push([c?.codigos.length, c?.quedan])
    assert.equal(c?.invalidados, c?.codigos.length)
    excluir = [...excluir, ...(c?.nuevos_ids ?? [])]
    assert.ok(tandas.length <= 3, 'no se cicla')
  }
  assert.deepEqual(tandas, [[500, 700], [500, 200], [200, 0]])
  assert.ok(m.lotes.every((n) => n > 0 && n <= LOTE_BORRADO_CODIGOS), 'lotes de ≤ 100')
  assert.equal(m.lotes.reduce((a, b) => a + b, 0), 1200)
  assert.equal(m.codigos.length, 1200, 'siguen 1200')
  assert.ok(m.codigos.every((c) => !viejos.has(c.id)), 'ningún viejo sigue vivo')
})

test('reponer: si un lote falla, los nuevos se devuelven igual y los viejos sin borrar quedan por reponer', async () => {
  const m = await conCodigos(300)
  m.fallarLote = 1
  const r = await procesarPanel(deps(m), { accion: 'reponer_codigos', aplicacion_id: APL3 })
  assert.equal(r.status, 200)
  const c = r.cuerpo.ok && 'codigos' in r.cuerpo ? r.cuerpo : null
  assert.equal(c?.codigos.length, 300, 'los nuevos no quedan invisibles')
  assert.equal(c?.invalidados, 100)
  assert.equal(c?.quedan, 200)
  assert.match(c?.aviso ?? '', /siguen sirviendo/)
  assert.equal(m.codigos.length, 500)
  // La siguiente tanda (excluyendo los nuevos) termina el trabajo.
  m.fallarLote = undefined
  const r2 = await procesarPanel(deps(m), { accion: 'reponer_codigos', aplicacion_id: APL3, excluir: c?.nuevos_ids })
  const c2 = r2.cuerpo.ok && 'codigos' in r2.cuerpo ? r2.cuerpo : null
  assert.deepEqual([r2.status, c2?.invalidados, c2?.quedan], [200, 200, 0])
  assert.ok(c?.nuevos_ids?.every((id) => m.codigos.some((x) => x.id === id)), 'los nuevos de la tanda 1 siguen')
})

test('reponer: dos a la vez (una tanda) no dejan vivos los viejos ni se borran los nuevos', async () => {
  const m = await conCodigos(6)
  const viejos = m.codigos.map((c) => c.id)
  const [a, b] = await Promise.all([
    procesarPanel(deps(m), { accion: 'reponer_codigos', aplicacion_id: APL3 }),
    procesarPanel(deps(m), { accion: 'reponer_codigos', aplicacion_id: APL3 }),
  ])
  assert.deepEqual([a.status, b.status], [200, 200])
  assert.ok(viejos.every((id) => !m.codigos.some((c) => c.id === id)), 'los viejos murieron')
  for (const r of [a, b]) {
    const ids = r.cuerpo.ok && 'nuevos_ids' in r.cuerpo ? r.cuerpo.nuevos_ids ?? [] : []
    assert.ok(ids.length === 6 && ids.every((id) => m.codigos.some((c) => c.id === id)), 'los nuevos de cada uno siguen')
  }
})

test('reponer: excluir mal formado o enorme se rechaza', async () => {
  const m = await conCodigos(2)
  assert.equal((await procesarPanel(deps(m), { accion: 'reponer_codigos', aplicacion_id: APL3, excluir: ['x'] })).status, 400)
  assert.equal((await procesarPanel(deps(m), { accion: 'reponer_codigos', aplicacion_id: APL3, excluir: Array(2001).fill(APL3) })).status, 400)
})

test('links y hoja marcan si son de prueba', async () => {
  const m = mundo()
  const d = { ...deps(m), prueba: true }
  const c = await procesarPanel(d, { accion: 'cargar_personal', aplicacion_id: APL1, lista: LISTA })
  assert.equal(c.cuerpo.ok && 'personas' in c.cuerpo ? c.cuerpo.prueba : null, true)
  const g = await procesarPanel(d, { accion: 'generar_codigos', aplicacion_id: APL3, cantidad: 1 })
  const html = g.cuerpo.ok && 'html' in g.cuerpo ? g.cuerpo.html : ''
  assert.ok(html.includes('Links de prueba: no repartir'))
  const g2 = await procesarPanel(deps(m), { accion: 'generar_codigos', aplicacion_id: APL3, cantidad: 1 })
  const c2 = g2.cuerpo.ok && 'html' in g2.cuerpo ? g2.cuerpo : null
  assert.deepEqual([c2?.prueba, c2?.html.includes('Links de prueba')], [false, false])
})

test('cerrar: exige confirmación; conservar_hasta = hoy + 5 años; cerrada no se reabre ni repone', async () => {
  const m = mundo()
  await procesarPanel(deps(m), { accion: 'generar_codigos', aplicacion_id: APL3, cantidad: 2 })
  assert.equal((await procesarPanel(deps(m), { accion: 'cerrar', aplicacion_id: APL3, confirmo: true })).status, 409, 'un borrador no se cierra')
  await procesarPanel(deps(m), { accion: 'abrir', aplicacion_id: APL3 })
  assert.equal((await procesarPanel(deps(m), { accion: 'cerrar', aplicacion_id: APL3 })).status, 400, 'sin confirmación')
  assert.equal((await procesarPanel(deps(m), { accion: 'cerrar', aplicacion_id: APL3, confirmo: true })).status, 200)
  const a = m.aplicaciones.find((x) => x.id === APL3)!
  assert.equal(a.estado, 'cerrada')
  assert.equal(a.conservar_hasta, '2031-12-08')
  assert.equal((await procesarPanel(deps(m), { accion: 'abrir', aplicacion_id: APL3 })).status, 409)
  assert.equal((await procesarPanel(deps(m), { accion: 'reponer_codigos', aplicacion_id: APL3 })).status, 409)
})

test('borrar: sólo un borrador', async () => {
  const m = mundo()
  assert.equal((await procesarPanel(deps(m), { accion: 'borrar', aplicacion_id: APL1 })).status, 200)
  assert.ok(!m.aplicaciones.some((a) => a.id === APL1))
})

test('peticiones mal formadas no llegan a nada', async () => {
  const m = mundo()
  for (const p of [null, 'x', {}, { accion: 'otra' }, { accion: 'generar_codigos', aplicacion_id: APL3, cantidad: 0 },
    { accion: 'generar_codigos', aplicacion_id: APL3, cantidad: 501 }, { accion: 'generar_codigos', aplicacion_id: 'no-uuid', cantidad: 2 },
    { accion: 'generar_codigos', aplicacion_id: APL3, cantidad: 2, org_id: OTRA_ORG }]) {
    assert.equal((await procesarPanel(deps(m), p)).status, 400, JSON.stringify(p))
  }
  assert.equal(m.privilegiadoUsado, 0)
})

test('un fallo de la base es 500 con su motivo, sin lanzar', async () => {
  const m = mundo()
  const d = deps(m)
  d.leerAplicacion = async () => { throw new Error('se cayó la red') }
  const r = await procesarPanel(d, { accion: 'abrir', aplicacion_id: APL3 })
  assert.equal(r.status, 500)
  assert.ok(!r.cuerpo.ok && r.cuerpo.motivo.includes('se cayó la red'))
})
