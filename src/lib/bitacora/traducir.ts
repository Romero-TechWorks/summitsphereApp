/**
 * De renglón de bitácora a frase [F06·B5]. Funciones puras: ni red ni React.
 *
 * ⚠️ **Nunca un error ni un `undefined`**: la lista se pinta en bucle, y un renglón
 * raro tumbaría la página entera. Lo que no se conoce se dice de forma genérica.
 */

import { campoComoTitulo, campoConArticulo, estaVacio, valorLegible } from './campos.ts'
import { etiquetaRol } from '../auth/roles.ts'
import { TABLAS, type TablaBitacora } from './tablas.ts'

/** Un renglón, como lo devuelve `bitacora_legible()`. */
export type RenglonBitacora = {
  id: number
  creado_en: string
  tabla: string
  registro_id: string | null
  operacion: string
  usuario_id: string | null
  autor: string | null
  org_id: string | null
  empresa: string | null
  registro: string | null
  partes: unknown
  cambios: unknown
  contexto: string | null
  mudanza: string | null
  vivo: boolean
  auditoria_id: string | null
}

/** Lo que se pinta en una línea: casi siempre un renglón; a veces los de una misma alta. */
export type Entrada = { clave: number; principal: RenglonBitacora; renglones: RenglonBitacora[] }

export type Frase = { autor: string; resto: string }

export type LineaDetalle = { clave: string; campo: string; antes: string | null; despues: string | null }

type Cambio = { campo: string; oculto: boolean; hayAntes: boolean; hayDespues: boolean; antes: unknown; despues: unknown }

/** Más largo que esto, el valor se lee en el detalle y no en la frase. */
const LARGO_EN_FRASE = 60

// ────────────────────────────────────────────────────────── lo que llega ──

function leerCambios(valor: unknown): Cambio[] {
  if (!Array.isArray(valor)) return []
  return valor.flatMap((c: unknown) => {
    if (typeof c !== 'object' || c === null || !('campo' in c) || typeof c.campo !== 'string') return []
    return [{
      campo: c.campo,
      oculto: 'oculto' in c && c.oculto === true,
      hayAntes: 'antes' in c,
      hayDespues: 'despues' in c,
      antes: 'antes' in c ? c.antes : null,
      despues: 'despues' in c ? c.despues : null,
    }]
  })
}

function parte(partes: unknown, campo: string | undefined): string | null {
  if (!campo || typeof partes !== 'object' || partes === null) return null
  const valor = (partes as Record<string, unknown>)[campo]
  return typeof valor === 'string' && valor !== '' ? conFechas(valor) : null
}

/** El nombre de una sesión o de una medición es su fecha: `2026-12-01` → `1 dic 2026`. */
function conFechas(texto: string): string {
  return texto.replace(/(^|· )(\d{4}-\d{2}-\d{2})(?= ·|$)/g, (_, antes: string, f: string) => antes + valorLegible('', '', f))
}

const tablaDe = (r: RenglonBitacora): TablaBitacora | null => (Object.hasOwn(TABLAS, r.tabla) ? TABLAS[r.tabla] : null)

const de = (sujeto: string) => (sujeto.startsWith('el ') ? `del ${sujeto.slice(3)}` : `de ${sujeto}`)
const a = (sujeto: string) => (sujeto.startsWith('el ') ? `al ${sujeto.slice(3)}` : `a ${sujeto}`)

const enumerar = (cosas: string[]) =>
  cosas.length < 2 ? cosas.join('') : `${cosas.slice(0, -1).join(', ')} y ${cosas[cosas.length - 1]}`

// ─────────────────────────────────────────────────────────────── la frase ──

function autorDe(r: RenglonBitacora): string {
  if (!r.usuario_id) return 'El sistema'
  return r.autor || 'Alguien que ya no está en la app'
}

/** «el hallazgo AUD-2026-014/H-03». */
function sujetoDe(r: RenglonBitacora, t: TablaBitacora): string {
  const nombre = r.registro ? conFechas(r.registro) : parte(r.partes, t.nombrada)
  if (nombre) return `${t.el} ${t.nombre} ${nombre}`
  // «la cuenta de» y las demás que terminan en preposición no se quedan colgando.
  return `${t.el} ${t.nombre}`.replace(/ (de|para)$/, ' $1 alguien')
}

function padreDe(r: RenglonBitacora, t: TablaBitacora): string | null {
  const nombre = parte(r.partes, t.de?.campo)
  return t.de && nombre ? `${t.de.el} ${t.de.nombre} ${nombre}` : null
}

export function fraseDe(r: RenglonBitacora): Frase {
  return { autor: autorDe(r), resto: restoDe(r) }
}

/** La frase en un solo texto. */
export function textoDe(r: RenglonBitacora): string {
  const { autor, resto } = fraseDe(r)
  return `${autor} ${resto}`
}

const VERBOS_SIN_TABLA = new Map([['INSERT', 'registró algo'], ['UPDATE', 'cambió algo'], ['DELETE', 'eliminó algo']])

function restoDe(r: RenglonBitacora): string {
  if (r.operacion === 'inicio_sesion') return 'entró a la app'

  const t = tablaDe(r)
  const nota = notaDe(r)
  if (nota) return nota
  if (!t) return `${VERBOS_SIN_TABLA.get(r.operacion) ?? `hizo «${r.operacion}»`} en «${r.tabla}»`

  const sujeto = sujetoDe(r, t)
  const padre = padreDe(r, t)
  const completo = padre ? `${sujeto} ${de(padre)}` : sujeto

  // Sin nombrar a la otra: quien lee la de una empresa no tiene por qué saber cuál es.
  if (r.mudanza === 'salio') return `movió ${completo} a otra empresa: salió de ésta`
  if (r.mudanza === 'entro') return `movió ${completo} a esta empresa: entró desde otra`

  const especial = fraseEspecial(r)
  if (especial) return especial

  switch (r.operacion) {
    case 'INSERT':
      if (t.enlaza) return padre ? `agregó ${sujeto} ${a(padre)}` : `agregó ${sujeto}`
      return `registró ${completo}`
    case 'DELETE':
      return `${t.enlaza ? 'quitó' : 'eliminó'} ${completo}`
    case 'UPDATE':
      return cambioDe(r, completo)
    default:
      return `hizo «${r.operacion}» en ${completo}`
  }
}

function fraseEspecial(r: RenglonBitacora): string | null {
  const quien = r.registro ?? parte(r.partes, 'usuario_id') ?? 'alguien'
  switch (`${r.tabla} ${r.operacion}`) {
    case 'usuarios INSERT': return `creó la cuenta de ${quien}`
    case 'usuarios_organizaciones INSERT': return `asignó a ${quien} a la empresa`
    case 'usuarios_organizaciones DELETE': return `le quitó la empresa a ${quien}`
    case 'soportes_autorizados INSERT': return `pidió permiso de soporte para ${quien}`
    case 'accesos_cortados INSERT':
      // El alta que hace el administrador de una empresa de plataforma: nadie le puso contraseña [F06·B2].
      if (r.contexto?.startsWith('Alta por')) return `dejó lista la cuenta de ${quien}: su contraseña la pone con la liga que llega a su correo`
      return r.contexto?.startsWith('Acceso devuelto') ? `le dio acceso como administrador a ${quien}` : `cortó los accesos anteriores de ${quien}`
    // Lo dice el motivo que deja `levantar_corte()`: la fecha llega sin su valor [F06·B2].
    case 'accesos_cortados UPDATE':
      return r.contexto?.startsWith('Acceso devuelto') ? `le devolvió el acceso a ${quien}` : `volvió a cortar los accesos de ${quien}`
    case 'push_suscripciones INSERT': return 'activó los avisos en un aparato'
    case 'push_suscripciones DELETE': return 'quitó los avisos de un aparato'
    default: return null
  }
}

function cambioDe(r: RenglonBitacora, sujeto: string): string {
  const cambios = leerCambios(r.cambios)
  if (cambios.length === 0) return `guardó ${sujeto} sin cambios que mostrar`

  if (cambios.length > 1) {
    const nombres = cambios.map((c) => campoConArticulo(c.campo).replace(/^(el|la|los|las) /, ''))
    const vistos = nombres.length > 4 ? [...nombres.slice(0, 3), `${nombres.length - 3} más`] : nombres
    return `cambió ${cambios.length} datos ${de(sujeto)}: ${enumerar(vistos)}`
  }

  const [c] = cambios
  const campo = campoConArticulo(c.campo)
  const directo = /^(el|la|los|las) /.test(campo)
  // «si aplica» o «quién aprobó» no se pueden decir «de la obligación».
  const que = directo ? `${campo} ${de(sujeto)}` : `«${campoComoTitulo(c.campo)}» en ${sujeto}`

  const antes = valorLegible(r.tabla, c.campo, c.antes)
  const despues = valorLegible(r.tabla, c.campo, c.despues)
  const seLee = !c.oculto && [c.antes, c.despues].every((v) => typeof v !== 'object' || v === null)
  if (!seLee || antes.length > LARGO_EN_FRASE || despues.length > LARGO_EN_FRASE) return `cambió ${que}`
  if (estaVacio(c.antes)) return `puso ${que}: ${despues}`
  if (estaVacio(c.despues)) return `quitó ${que}: era ${antes}`
  return `cambió ${que}${directo ? '' : ':'} de ${antes} a ${despues}`
}

// ──────────────────────────────────────────── lo que anota la app a mano ──

type Nota = 'alta' | 'reactivacion' | 'baja' | 'contrasena' | 'otra'

/** Un renglón sin `antes` ni `despues` que escribió `anotar()`, no un trigger. */
function tipoDeNota(r: RenglonBitacora): Nota | null {
  if (r.tabla !== 'usuarios' || !r.usuario_id || !r.contexto || r.mudanza || leerCambios(r.cambios).length > 0) return null
  if (r.contexto.startsWith('Alta de ')) return 'alta'
  if (r.contexto.startsWith('Reactivación de ')) return 'reactivacion'
  if (r.contexto.startsWith('Baja de ')) return 'baja'
  if (r.contexto.startsWith('Contraseña temporal nueva para ')) return 'contrasena'
  return 'otra'
}

function notaDe(r: RenglonBitacora): string | null {
  if (r.tabla.startsWith('cuest_') && r.contexto?.startsWith('Cuestionarios: ')) {
    return `trabajó en los cuestionarios NOM-035: ${r.contexto.slice('Cuestionarios: '.length)}`
  }

  const cuenta = `la cuenta de ${r.registro ?? 'alguien'}`
  switch (tipoDeNota(r)) {
    case 'alta': {
      const rol = / como (\w+), con contraseña temporal/.exec(r.contexto ?? '')?.[1]
      return `dio de alta ${cuenta}${rol ? ` como ${etiquetaRol(rol)}` : ''}, con contraseña temporal`
    }
    case 'reactivacion': return `reactivó ${cuenta}`
    case 'baja': return `dio de baja ${cuenta} y la bloqueó`
    case 'contrasena': return `le puso una contraseña temporal nueva a ${cuenta}`
    case 'otra': return `anotó algo sobre ${cuenta}: ${r.contexto}`
    default: return null
  }
}

// ───────────────────────────────────────────── una cuenta, dos renglones ──

/**
 * El trigger y `anotar()` escriben en la misma petición. Diez segundos cubren una
 * respuesta lenta de Auth sin alcanzar al siguiente cambio que alguien haga a mano.
 */
const CASI_SIMULTANEOS_MS = 10_000

/** Si ese renglón sin autor es lo que hizo la base al cumplir esa nota. */
function esDeLaNota(nota: RenglonBitacora, tipo: Nota, r: RenglonBitacora): boolean {
  if (r.tabla !== 'usuarios' || r.usuario_id || r.mudanza || !r.registro_id || r.registro_id !== nota.registro_id) return false
  const separacion = Date.parse(nota.creado_en) - Date.parse(r.creado_en)
  if (!(separacion >= 0 && separacion <= CASI_SIMULTANEOS_MS)) return false

  const cambios = leerCambios(r.cambios)
  if (cambios.length === 0) return false
  const activo = cambios.find((c) => c.campo === 'activo')
  // El alta crea la cuenta y enseguida le pone su rol: son dos renglones sin autor.
  if (tipo === 'alta') return r.operacion === 'INSERT' || (r.operacion === 'UPDATE' && !activo)
  if (tipo === 'baja') return r.operacion === 'UPDATE' && activo?.despues === false
  if (tipo === 'reactivacion') return r.operacion === 'UPDATE' && activo?.despues === true
  return false
}

/**
 * Junta lo que la base y la app anotaron de una misma alta, baja o reactivación.
 *
 * ⚠️ **En la duda no se junta**: si un renglón podría ser de dos notas, o una nota
 * tiene dos candidatos iguales, salen todos sueltos. Y lo juntado no se pierde: sus
 * cambios están en el detalle.
 */
export function juntar(renglones: readonly RenglonBitacora[]): Entrada[] {
  const notas = renglones.flatMap((r) => {
    const tipo = tipoDeNota(r)
    return tipo ? [{ r, suyos: renglones.filter((x) => esDeLaNota(r, tipo, x)) }] : []
  })

  const junto = new Map<number, RenglonBitacora[]>()
  const absorbidos = new Set<number>()
  for (const { r, suyos } of notas) {
    const claros = suyos.filter((x) =>
      notas.filter((n) => n.suyos.includes(x)).length === 1
      && suyos.filter((y) => y.operacion === x.operacion).length === 1)
    if (claros.length === 0) continue
    junto.set(r.id, claros)
    for (const x of claros) absorbidos.add(x.id)
  }

  return renglones
    .filter((r) => !absorbidos.has(r.id))
    .map((r) => ({ clave: r.id, principal: r, renglones: [r, ...(junto.get(r.id) ?? [])] }))
}

// ───────────────────────────────────────────────────────────── el detalle ──

/** Los campos que cambiaron. En un alta sólo hay `despues`; en una baja, sólo `antes`. */
export function detalleDe(entrada: Entrada): LineaDetalle[] {
  return entrada.renglones.flatMap((r) =>
    leerCambios(r.cambios).map((c) => ({
      clave: `${r.id}:${c.campo}`,
      campo: campoComoTitulo(c.campo),
      antes: c.oculto || !c.hayAntes ? null : valorLegible(r.tabla, c.campo, c.antes),
      despues: c.oculto || !c.hayDespues ? null : valorLegible(r.tabla, c.campo, c.despues),
    })))
}

/** Una línea del detalle en texto: «Abierto → En acción», o que no se muestra. */
export function valoresDe(l: LineaDetalle): string {
  if (l.antes !== null && l.despues !== null) return `${l.antes} → ${l.despues}`
  return l.despues ?? l.antes ?? 'Cambió. Su contenido no se muestra aquí.'
}

/** El tipo que espera `enlaceDe()`, si el registro existe y tiene pantalla. */
export function tipoDeEnlace(r: RenglonBitacora): string | null {
  return r.vivo && r.registro_id && r.org_id ? tablaDe(r)?.enlace ?? null : null
}
