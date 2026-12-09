/**
 * Las acciones del panel de cuestionarios de Summit [TW-CESARROEL · B3].
 *
 * Lo llama `POST /api/cuestionarios/panel` con las dependencias reales
 * (`panelServidor.ts`); las pruebas, con un cliente simulado.
 *
 * ⚠️ **El candado vive aquí, ANTES de tocar `service_role`**, en este orden:
 *   1. sesión (`getUser()`), 2. usuario activo, 3. la aplicación se lee con el
 *   cliente **de la sesión** (RLS: si no es de mis organizaciones, no existe),
 *   4. `puedo_editar_org(org_id de la aplicación)` y 5. para el personal de la
 *   Guía I, `cuest_soy_lector_gr1(org_id)`.
 * La `org_id` sale siempre de la aplicación leída de la base, nunca del cuerpo
 * de la petición (salvo al crear, que es cuando se elige).
 *
 * ⚠️ Con `service_role` sólo se escribe lo que `authenticated` no puede:
 * participantes (alta y cambio de `token_hash`) y códigos. Crear, abrir,
 * cerrar y borrar la aplicación van con el cliente de la sesión, por RLS y los
 * triggers de B1.
 *
 * ⚠️ Tokens y códigos en claro sólo salen en la respuesta que los muestra. Aquí
 * no hay `console.*`, y a `audit_logs` va qué se hizo y cuántos, nunca nombres,
 * tokens, códigos ni hashes (con `org_id` nulo, como la bitácora de lectores:
 * así no la ve el consultor).
 *
 * Imports relativos con `.ts`: las pruebas corren con node.
 */
import { z } from 'zod'
import { catalogosRequeridos } from './calificador.ts'
import { hashCredencial } from './credencial.ts'
import { obtenerDefinicion } from './definiciones/index.ts'
import { Catalogos } from './esquema.ts'
import { generarCodigos, generarToken } from './generar.ts'
import { armarHoja, linkDeCodigo } from './hoja.ts'
import { formatearCodigo } from './codigos.ts'
import { leerListaPersonal } from './personal.ts'
import type { ErrorRenglon } from './personal.ts'
import { catalogosParaDefinicion, obtenerPreajuste } from './preajustes.ts'
import { conservarHasta, hoyEnMexico } from './retencion.ts'

export const MAX_CODIGOS_POR_TANDA = 500
export const MAX_CODIGOS_POR_APLICACION = 2000
export const MAX_CONVOCADOS = 100_000
/** Ids por DELETE al reponer: `in.(…)` va en la URL (≈ 37 bytes por id). */
export const LOTE_BORRADO_CODIGOS = 100

/* ─── Lo que se lee y se escribe ──────────────────────────────────────── */

export interface AplicacionLeida {
  id: string
  org_id: string
  definicion_id: string
  identidad: 'nominativo' | 'anonimo'
  estado: 'borrador' | 'abierta' | 'cerrada'
  catalogos: unknown
}

export interface AvanceLeido {
  total_convocado: number
  participantes: number
  contestaron: number
  codigos: number
  codigos_usados: number
}

export interface NuevaAplicacion {
  org_id: string
  definicion_id: string
  identidad: 'nominativo' | 'anonimo'
  catalogos: Catalogos
  catalogos_requeridos: string[]
  periodo_inicio: string | null
  periodo_fin: string | null
  creado_por: string
}

export interface FilaParticipanteNueva {
  aplicacion_id: string
  org_id: string
  nombre: string
  puesto: string | null
  grupo: string
  contacto: string | null
  token_hash: string
}

export interface FilaCodigoNueva {
  aplicacion_id: string
  org_id: string
  codigo_hash: string
}

/** Los dos cambios de estado que hace el panel. */
export type CambioEstado =
  | { estado: 'abierta'; total_convocado: number }
  | { estado: 'cerrada'; conservar_hasta: string }

/** Lo que sólo `service_role` puede escribir. Se pide DESPUÉS del candado. */
export interface Privilegiado {
  insertarParticipantes(filas: FilaParticipanteNueva[]): Promise<void>
  /** Cambia el hash de un participante PENDIENTE de esa aplicación. `false` si no había. */
  cambiarToken(aplicacionId: string, participanteId: string, tokenHash: string): Promise<boolean>
  /** Devuelve los ids creados. */
  insertarCodigos(filas: FilaCodigoNueva[]): Promise<string[]>
  /** Los ids de TODOS los códigos no usados de la aplicación (por páginas). */
  idsCodigosNoUsados(aplicacionId: string): Promise<string[]>
  /**
   * Borra esos ids (a lo más `LOTE_BORRADO_CODIGOS`) si siguen sin usar y son
   * de la aplicación. Una sola sentencia: o borra el lote o lanza. Devuelve cuántos.
   */
  borrarCodigosPorId(aplicacionId: string, ids: readonly string[]): Promise<number>
  anotar(entrada: { aplicacionId: string; usuarioId: string; operacion: 'INSERT' | 'UPDATE' | 'DELETE'; contexto: string }): Promise<void>
}

/** Todo lo de fuera. Las funciones de lectura usan el cliente de la SESIÓN. */
export interface DependenciasPanel {
  /** `https://host`: para armar links y la hoja (`origenDeLinks()` de `dominio.ts`). */
  origen: string
  /** Fuera de producción: los links son de prueba y se avisa. */
  prueba?: boolean
  /** `getUser()`: el id de quien llama, o `null` sin sesión. */
  usuarioSesion(): Promise<string | null>
  /** `usuarios.activo` de quien llama (`null` si no hay fila). */
  usuarioActivo(id: string): Promise<boolean | null>
  puedoEditarOrg(orgId: string): Promise<boolean>
  soyLectorGr1(orgId: string): Promise<boolean>
  /** La aplicación por RLS: `null` si no existe o no es de mis organizaciones. */
  leerAplicacion(id: string): Promise<AplicacionLeida | null>
  avance(aplicacionId: string): Promise<AvanceLeido | null>
  /** Nombres ya cargados (sólo el lector los ve). */
  nombresParticipantes(aplicacionId: string): Promise<string[]>
  insertarAplicacion(fila: NuevaAplicacion): Promise<string>
  /** UPDATE con `estado = estadoActual` en el filtro; `false` si tocó 0 filas. */
  actualizarAplicacion(id: string, estadoActual: AplicacionLeida['estado'], cambios: CambioEstado): Promise<boolean>
  /** DELETE de un borrador; `false` si tocó 0 filas. */
  borrarAplicacion(id: string): Promise<boolean>
  /** El cliente `service_role`. Sólo se llama después del candado. */
  privilegiado(): Privilegiado
  /** `<svg>` del QR de un texto. */
  qrSvg(texto: string): Promise<string>
  /** Hoy `AAAA-MM-DD` en México (inyectable para las pruebas). */
  hoy?: () => string
}

/* ─── La petición ─────────────────────────────────────────────────────── */

const Uuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)
const Fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

export const PeticionPanel = z.discriminatedUnion('accion', [
  z.object({
    accion: z.literal('crear'),
    org_id: Uuid,
    definicion_id: z.string().max(80),
    preajuste: z.string().max(80),
    periodo_inicio: Fecha.nullable().optional(),
    periodo_fin: Fecha.nullable().optional(),
  }).strict(),
  z.object({ accion: z.literal('borrar'), aplicacion_id: Uuid }).strict(),
  z.object({ accion: z.literal('cargar_personal'), aplicacion_id: Uuid, lista: z.string().max(200_000) }).strict(),
  z.object({ accion: z.literal('regenerar_link'), aplicacion_id: Uuid, participante_id: Uuid }).strict(),
  z.object({
    accion: z.literal('generar_codigos'),
    aplicacion_id: Uuid,
    cantidad: z.number().int().min(1).max(MAX_CODIGOS_POR_TANDA),
  }).strict(),
  z.object({
    accion: z.literal('reponer_codigos'),
    aplicacion_id: Uuid,
    // Los ids de los códigos que ya se repusieron en esta misma serie de
    // tandas (la respuesta anterior los da): no se vuelven a reponer.
    excluir: z.array(Uuid).max(MAX_CODIGOS_POR_APLICACION).optional(),
  }).strict(),
  z.object({
    accion: z.literal('abrir'),
    aplicacion_id: Uuid,
    total_convocado: z.number().int().min(1).max(MAX_CONVOCADOS).nullable().optional(),
  }).strict(),
  z.object({ accion: z.literal('cerrar'), aplicacion_id: Uuid, confirmo: z.literal(true) }).strict(),
])
export type PeticionPanel = z.infer<typeof PeticionPanel>

/* ─── La respuesta ────────────────────────────────────────────────────── */

export type CuerpoPanel =
  | { ok: true; id?: string }
  | { ok: true; personas: { nombre: string; link: string }[]; prueba: boolean }
  | { ok: true; link: string; prueba: boolean }
  | {
      ok: true
      codigos: string[]
      html: string
      prueba: boolean
      /** Sólo al reponer: */
      invalidados?: number
      /** Viejos no usados que siguen sirviendo y faltan por reponer. */
      quedan?: number
      /** Ids de los nuevos: se mandan en `excluir` en la tanda siguiente. */
      nuevos_ids?: string[]
      /** Algo salió a medias (los códigos de esta respuesta sí sirven). */
      aviso?: string
    }
  | { ok: false; motivo: string; errores?: ErrorRenglon[] }

export interface ResultadoPanel {
  status: number
  cuerpo: CuerpoPanel
}

const no = (status: number, motivo: string, errores?: ErrorRenglon[]): ResultadoPanel => ({
  status,
  cuerpo: errores ? { ok: false, motivo, errores } : { ok: false, motivo },
})

const NO_ENCONTRADA = 'No se encontró la aplicación, o no es de una organización tuya.'

/* ─── El candado ──────────────────────────────────────────────────────── */

type Candado =
  | { ok: true; usuarioId: string }
  | { ok: false; resultado: ResultadoPanel }

async function quienLlama(deps: DependenciasPanel): Promise<Candado> {
  const usuarioId = await deps.usuarioSesion()
  if (!usuarioId) return { ok: false, resultado: no(401, 'Tu sesión terminó. Vuelve a entrar.') }
  const activo = await deps.usuarioActivo(usuarioId)
  if (activo !== true) return { ok: false, resultado: no(403, 'Tu cuenta no está activa.') }
  return { ok: true, usuarioId }
}

type ConAplicacion =
  | { ok: true; usuarioId: string; apl: AplicacionLeida }
  | { ok: false; resultado: ResultadoPanel }

/**
 * Sesión, usuario activo, aplicación por RLS, `puedo_editar_org` y, si se
 * pide, lector de la Guía I. Todo antes de cualquier `service_role`.
 */
async function candadoAplicacion(
  deps: DependenciasPanel,
  aplicacionId: string,
  opciones: { lector?: boolean } = {},
): Promise<ConAplicacion> {
  const quien = await quienLlama(deps)
  if (!quien.ok) return quien
  const apl = await deps.leerAplicacion(aplicacionId)
  if (!apl) return { ok: false, resultado: no(404, NO_ENCONTRADA) }
  if (!(await deps.puedoEditarOrg(apl.org_id))) {
    return { ok: false, resultado: no(403, 'No puedes modificar los cuestionarios de esta organización.') }
  }
  if (opciones.lector) {
    if (apl.identidad !== 'nominativo') return { ok: false, resultado: no(409, 'Esta aplicación no es de la Guía I.') }
    if (!(await deps.soyLectorGr1(apl.org_id))) {
      return { ok: false, resultado: no(403, 'Sólo la persona designada para leer la Guía I de esta organización carga el personal y sus links.') }
    }
  }
  return { ok: true, usuarioId: quien.usuarioId, apl }
}

/* ─── Las acciones ────────────────────────────────────────────────────── */

async function crear(deps: DependenciasPanel, p: Extract<PeticionPanel, { accion: 'crear' }>): Promise<ResultadoPanel> {
  const quien = await quienLlama(deps)
  if (!quien.ok) return quien.resultado
  if (!(await deps.puedoEditarOrg(p.org_id))) return no(403, 'No puedes crear cuestionarios en esta organización.')

  const arroba = p.definicion_id.lastIndexOf('@')
  const def = arroba > 0 ? obtenerDefinicion(p.definicion_id.slice(0, arroba), p.definicion_id.slice(arroba + 1)) : null
  if (!def) return no(400, 'Ese cuestionario no está registrado.')
  const preajuste = obtenerPreajuste(p.preajuste)
  if (!preajuste) return no(400, 'Ese juego de catálogos no existe.')
  const catalogos = catalogosParaDefinicion(preajuste, def)
  if (!catalogos) return no(400, 'A ese juego de catálogos le falta alguno de los que usa el cuestionario.')

  const inicio = p.periodo_inicio ?? null
  const fin = p.periodo_fin ?? null
  if (inicio && fin && fin < inicio) return no(400, 'El periodo termina antes de empezar.')

  const id = await deps.insertarAplicacion({
    org_id: p.org_id,
    definicion_id: `${def.clave}@${def.version}`,
    identidad: def.identidad,
    catalogos,
    catalogos_requeridos: catalogosRequeridos(def),
    periodo_inicio: inicio,
    periodo_fin: fin,
    creado_por: quien.usuarioId,
  })
  return { status: 200, cuerpo: { ok: true, id } }
}

async function borrar(deps: DependenciasPanel, aplicacionId: string): Promise<ResultadoPanel> {
  const c = await candadoAplicacion(deps, aplicacionId)
  if (!c.ok) return c.resultado
  if (c.apl.estado !== 'borrador') return no(409, 'Sólo se borra un borrador.')
  if (!(await deps.borrarAplicacion(c.apl.id))) return no(409, 'No se borró: la aplicación ya no es un borrador o no tienes permiso.')
  return { status: 200, cuerpo: { ok: true } }
}

async function cargarPersonal(deps: DependenciasPanel, aplicacionId: string, lista: string): Promise<ResultadoPanel> {
  const c = await candadoAplicacion(deps, aplicacionId, { lector: true })
  if (!c.ok) return c.resultado
  if (c.apl.estado !== 'borrador') return no(409, 'El personal se carga mientras la aplicación es borrador: una vez abierta no cambian los convocados.')

  const catalogos = Catalogos.safeParse(c.apl.catalogos)
  const grupos = catalogos.success ? (catalogos.data.grupos ?? []) : []
  if (grupos.length === 0) return no(409, 'La aplicación no tiene catálogo de grupos.')

  const leida = leerListaPersonal(lista, grupos, await deps.nombresParticipantes(c.apl.id))
  if (leida.errores.length > 0) return no(400, 'La lista tiene errores; no se cargó a nadie.', leida.errores)

  const conToken = leida.personas.map((persona) => ({ persona, token: generarToken() }))
  await deps.privilegiado().insertarParticipantes(conToken.map(({ persona, token }) => ({
    aplicacion_id: c.apl.id,
    org_id: c.apl.org_id,
    nombre: persona.nombre,
    puesto: persona.puesto,
    grupo: persona.grupo,
    contacto: persona.contacto,
    token_hash: hashCredencial(token),
  })))
  await deps.privilegiado().anotar({
    aplicacionId: c.apl.id,
    usuarioId: c.usuarioId,
    operacion: 'INSERT',
    contexto: `Cuestionarios: alta de ${conToken.length} persona(s) de la Guía I con su link`,
  })
  return {
    status: 200,
    cuerpo: { ok: true, personas: conToken.map(({ persona, token }) => ({ nombre: persona.nombre, link: linkDeCodigo(deps.origen, token) })), prueba: deps.prueba ?? false },
  }
}

async function regenerarLink(deps: DependenciasPanel, aplicacionId: string, participanteId: string): Promise<ResultadoPanel> {
  const c = await candadoAplicacion(deps, aplicacionId, { lector: true })
  if (!c.ok) return c.resultado
  if (c.apl.estado === 'cerrada') return no(409, 'La aplicación está cerrada.')

  const token = generarToken()
  const cambiado = await deps.privilegiado().cambiarToken(c.apl.id, participanteId, hashCredencial(token))
  if (!cambiado) return no(409, 'Esa persona ya contestó o no está en esta aplicación.')
  await deps.privilegiado().anotar({
    aplicacionId: c.apl.id,
    usuarioId: c.usuarioId,
    operacion: 'UPDATE',
    contexto: 'Cuestionarios: se regeneró el link de una persona de la Guía I (el anterior dejó de servir)',
  })
  return { status: 200, cuerpo: { ok: true, link: linkDeCodigo(deps.origen, token), prueba: deps.prueba ?? false } }
}

async function hojaDe(deps: DependenciasPanel, codigos: string[]): Promise<string> {
  const recortes = await Promise.all(codigos.map(async (codigo) => ({
    codigo,
    qrSvg: await deps.qrSvg(linkDeCodigo(deps.origen, codigo)),
  })))
  return armarHoja(deps.origen, recortes, { prueba: deps.prueba ?? false })
}

async function generarCodigosAccion(deps: DependenciasPanel, aplicacionId: string, cantidad: number): Promise<ResultadoPanel> {
  const c = await candadoAplicacion(deps, aplicacionId)
  if (!c.ok) return c.resultado
  if (c.apl.identidad !== 'anonimo') return no(409, 'Esta aplicación no es de la Guía III.')
  if (c.apl.estado !== 'borrador') return no(409, 'Los códigos se generan mientras la aplicación es borrador. Abierta, sólo se reponen los no usados.')
  const avance = await deps.avance(c.apl.id)
  if ((avance?.codigos ?? 0) + cantidad > MAX_CODIGOS_POR_APLICACION) {
    return no(400, `Una aplicación admite hasta ${MAX_CODIGOS_POR_APLICACION} códigos.`)
  }

  const codigos = generarCodigos(cantidad)
  await deps.privilegiado().insertarCodigos(codigos.map((codigo) => ({
    aplicacion_id: c.apl.id,
    org_id: c.apl.org_id,
    codigo_hash: hashCredencial(codigo),
  })))
  await deps.privilegiado().anotar({
    aplicacionId: c.apl.id,
    usuarioId: c.usuarioId,
    operacion: 'INSERT',
    contexto: `Cuestionarios: se generaron ${cantidad} código(s) de la Guía III`,
  })
  return { status: 200, cuerpo: { ok: true, codigos: codigos.map(formatearCodigo), html: await hojaDe(deps, codigos), prueba: deps.prueba ?? false } }
}

/**
 * «Reponer códigos no usados», por tandas de a lo más `MAX_CODIGOS_POR_TANDA`.
 *
 * 1. Se leen los ids de los no usados ANTES de insertar (menos `excluir`, los
 *    ya repuestos en esta serie): son exactamente los que se invalidan.
 * 2. Se arma la hoja (QR) antes de escribir nada: si falla, no se tocó la base.
 * 3. Se insertan los nuevos (una sentencia: o entran todos o ninguno).
 * 4. Se borran esos ids viejos en lotes de `LOTE_BORRADO_CODIGOS` con `in`.
 *    Si un lote falla, se para y **se devuelven los nuevos igual** (ya sirven)
 *    con un aviso: los viejos sin borrar siguen contando en `quedan`.
 *
 * Dos «reponer» a la vez sobre la misma aplicación: los dos leen los mismos
 * viejos y los borran (el segundo borra 0), y ninguno toca los nuevos del otro.
 * Con más de una tanda, la segunda de uno sí puede invalidar los nuevos del
 * otro (no los tiene en `excluir`); la interfaz no deja lanzar dos.
 */
async function reponerCodigos(deps: DependenciasPanel, aplicacionId: string, excluir: readonly string[] = []): Promise<ResultadoPanel> {
  const c = await candadoAplicacion(deps, aplicacionId)
  if (!c.ok) return c.resultado
  if (c.apl.identidad !== 'anonimo') return no(409, 'Esta aplicación no es de la Guía III.')
  if (c.apl.estado === 'cerrada') return no(409, 'La aplicación está cerrada.')

  const admin = deps.privilegiado()
  const yaRepuestos = new Set(excluir.map((id) => id.toLowerCase()))
  const viejos = (await admin.idsCodigosNoUsados(c.apl.id)).filter((id) => !yaRepuestos.has(id.toLowerCase()))
  if (viejos.length === 0) return no(409, 'No hay códigos sin usar que reponer.')
  const tanda = viejos.slice(0, MAX_CODIGOS_POR_TANDA)

  const codigos = generarCodigos(tanda.length)
  const html = await hojaDe(deps, codigos)
  const nuevos = await admin.insertarCodigos(codigos.map((codigo) => ({
    aplicacion_id: c.apl.id,
    org_id: c.apl.org_id,
    codigo_hash: hashCredencial(codigo),
  })))

  let invalidados = 0
  let sinBorrar = 0
  const avisos: string[] = []
  for (let i = 0; i < tanda.length; i += LOTE_BORRADO_CODIGOS) {
    const lote = tanda.slice(i, i + LOTE_BORRADO_CODIGOS)
    try {
      invalidados += await admin.borrarCodigosPorId(c.apl.id, lote)
    } catch (e) {
      sinBorrar = tanda.length - i
      avisos.push(`No se pudieron invalidar ${sinBorrar} código(s) anteriores (${e instanceof Error ? e.message : 'error desconocido'}): siguen sirviendo. Vuelve a «Reponer» para terminar.`)
      break
    }
  }
  const quedan = viejos.length - tanda.length + sinBorrar

  try {
    await admin.anotar({
      aplicacionId: c.apl.id,
      usuarioId: c.usuarioId,
      operacion: 'DELETE',
      contexto: `Cuestionarios: se repusieron ${tanda.length} código(s) no usados de la Guía III (${invalidados} invalidados, ${quedan} por reponer)`,
    })
  } catch (e) {
    // Los nuevos ya están en la base: si la bitácora falla, se devuelven igual
    // (si no, quedarían códigos que nadie ve) y se dice.
    avisos.push(`La bitácora no registró esta reposición (${e instanceof Error ? e.message : 'error desconocido'}).`)
  }

  return {
    status: 200,
    cuerpo: {
      ok: true,
      codigos: codigos.map(formatearCodigo),
      html,
      prueba: deps.prueba ?? false,
      invalidados,
      quedan,
      nuevos_ids: nuevos,
      ...(avisos.length > 0 ? { aviso: avisos.join(' ') } : {}),
    },
  }
}

async function abrir(deps: DependenciasPanel, aplicacionId: string, total: number | null | undefined): Promise<ResultadoPanel> {
  const c = await candadoAplicacion(deps, aplicacionId)
  if (!c.ok) return c.resultado
  if (c.apl.estado !== 'borrador') return no(409, 'Sólo se abre un borrador.')
  const avance = await deps.avance(c.apl.id)
  if (!avance) return no(500, 'No se pudo leer el avance de la aplicación.')
  const convocables = c.apl.identidad === 'nominativo' ? avance.participantes : avance.codigos
  if (convocables < 1) {
    return no(409, c.apl.identidad === 'nominativo'
      ? 'Para abrirla hace falta al menos una persona con su link.'
      : 'Para abrirla hace falta al menos un código.')
  }
  const total_convocado = total ?? convocables
  if (!(await deps.actualizarAplicacion(c.apl.id, 'borrador', { estado: 'abierta', total_convocado }))) {
    return no(409, 'No se abrió: la aplicación cambió de estado o no tienes permiso.')
  }
  return { status: 200, cuerpo: { ok: true } }
}

async function cerrar(deps: DependenciasPanel, aplicacionId: string): Promise<ResultadoPanel> {
  const c = await candadoAplicacion(deps, aplicacionId)
  if (!c.ok) return c.resultado
  if (c.apl.estado !== 'abierta') return no(409, 'Sólo se cierra una aplicación abierta.')
  const hasta = conservarHasta((deps.hoy ?? hoyEnMexico)())
  if (!hasta) return no(500, 'No se pudo calcular la fecha de conservación.')
  if (!(await deps.actualizarAplicacion(c.apl.id, 'abierta', { estado: 'cerrada', conservar_hasta: hasta }))) {
    return no(409, 'No se cerró: la aplicación cambió de estado o no tienes permiso.')
  }
  return { status: 200, cuerpo: { ok: true } }
}

/**
 * Procesa una petición del panel. Nunca lanza: un fallo de la base es 500 con
 * un mensaje que no lleva tokens, códigos ni hashes.
 */
export async function procesarPanel(deps: DependenciasPanel, cuerpo: unknown): Promise<ResultadoPanel> {
  const p = PeticionPanel.safeParse(cuerpo)
  if (!p.success) return no(400, 'La petición no tiene la forma esperada.')
  try {
    switch (p.data.accion) {
      case 'crear': return await crear(deps, p.data)
      case 'borrar': return await borrar(deps, p.data.aplicacion_id)
      case 'cargar_personal': return await cargarPersonal(deps, p.data.aplicacion_id, p.data.lista)
      case 'regenerar_link': return await regenerarLink(deps, p.data.aplicacion_id, p.data.participante_id)
      case 'generar_codigos': return await generarCodigosAccion(deps, p.data.aplicacion_id, p.data.cantidad)
      case 'reponer_codigos': return await reponerCodigos(deps, p.data.aplicacion_id, p.data.excluir)
      case 'abrir': return await abrir(deps, p.data.aplicacion_id, p.data.total_convocado)
      case 'cerrar': return await cerrar(deps, p.data.aplicacion_id)
    }
  } catch (e) {
    // El motivo de la base sí se dice (CLAUDE.md: un catch vacío con mejor
    // letra no sirve), pero sólo su `message`: lo que se manda a la base son
    // hashes, nunca tokens ni códigos en claro.
    const motivo = e instanceof Error ? e.message : (typeof (e as { message?: unknown })?.message === 'string' ? (e as { message: string }).message : 'error desconocido')
    return no(500, `No se pudo completar: ${motivo}`)
  }
}
