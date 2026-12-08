/**
 * Resolver el token de un link `/c/[token]` [TW-CESARROEL · B2].
 *
 * Lo usan la página (para pintar) y la API de envío (para guardar), siempre
 * **en el servidor** y con el cliente `service_role`: `anon` no tiene nada en
 * las tablas `cuest_*` (B1).
 *
 * ⚠️ **Un solo «no disponible» para tres casos**: token falso, ya usado o de una
 * aplicación que no está `abierta`. Quien tenga un link no debe poder averiguar
 * si otro token existe ni si ya se contestó. Sólo un fallo de la base se
 * distingue (`error`), porque decir «este link no sirve» cuando lo que cayó es
 * la red sería mentirle a quien sí tiene un link bueno.
 *
 * ⚠️ Lo que sale de aquí hacia el navegador no lleva hashes ni ids de
 * participante: el id de la aplicación y el del participante se quedan en el
 * servidor (ver `ParaPantalla`).
 *
 * Imports relativos con `.ts` (ver `esquema.ts`): las pruebas corren con node.
 */
import { createHash } from 'node:crypto'
import { z } from 'zod'
import { catalogosRequeridos, validarCatalogos } from './calificador.ts'
import { obtenerDefinicion } from './definiciones/index.ts'
import { Catalogos } from './esquema.ts'
import type { Definicion } from './esquema.ts'

/** Tope de largo de un token. Lo que pase de aquí ni se hashea. */
export const MAX_TOKEN = 200

/** Igual que `cuest_hash_credencial` (B1): sha256 en hex del texto UTF-8. */
export function hashCredencial(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex')
}

/**
 * La clave del borrador en `localStorage`: derivada del token, nunca el token
 * en claro, y **distinta** de `token_hash` (lleva otro prefijo), para que lo
 * guardado en el teléfono no sea la llave con que se busca en la base.
 */
export function claveBorrador(token: string): string {
  return `cuest:${createHash('sha256').update(`borrador-local|${token}`, 'utf8').digest('hex').slice(0, 32)}`
}

/* ─── El cliente de Supabase, reducido a lo que se usa ─────────────────────── */

export interface RespuestaBd { data: unknown; error: unknown }

/** Lo mínimo de supabase-js que usa el resolvedor: `from().select().eq().maybeSingle()`. */
export interface ClienteBd {
  from(tabla: string): {
    select(columnas: string): {
      eq(columna: string, valor: string): { maybeSingle(): PromiseLike<RespuestaBd> }
    }
  }
}

const FilaParticipante = z.object({
  aplicacion_id: z.string(),
  nombre: z.string(),
  estado: z.string(),
})
const FilaCodigo = z.object({ aplicacion_id: z.string(), usado: z.boolean() })
const FilaAplicacion = z.object({
  id: z.string(),
  definicion_id: z.string(),
  identidad: z.string(),
  estado: z.string(),
  catalogos: z.unknown(),
})

/* ─── Resultado ─────────────────────────────────────────────────────────── */

/** Lo que la página puede mandar al navegador. Nada de ids ni hashes. */
export interface ParaPantalla {
  definicion: Definicion
  catalogos: Catalogos
  /** Sólo en un cuestionario nominativo: el nombre del propio participante. */
  nombreParticipante: string | null
}

export type Resuelto =
  | {
      ok: true
      /** Se queda en el servidor: lo usa la API para llamar a `cuest_enviar`. */
      aplicacionId: string
      pantalla: ParaPantalla
    }
  | { ok: false; motivo: 'no_disponible' | 'error' }

const NO_DISPONIBLE = { ok: false, motivo: 'no_disponible' } as const
const ERROR = { ok: false, motivo: 'error' } as const

/** Un id que no existe, para consultar `cuest_aplicaciones` aunque el token no exista. */
const ID_NULO = '00000000-0000-0000-0000-000000000000'

/**
 * Busca el token entre los participantes (Guía I) y entre los códigos (Guía
 * III), y luego su aplicación. Nunca lanza.
 *
 * ⚠️ **Siempre las mismas 3 consultas**, sea el token bueno, falso, usado o de
 * una aplicación cerrada: si el número cambiara según el caso, el tiempo de
 * respuesta diría cuál es (y la página `/c/[token]` no tiene Turnstile). Por
 * eso se consultan las dos tablas de credenciales a la vez y la de
 * aplicaciones con `ID_NULO` cuando no hay a quién buscar, y la decisión se
 * toma al final. Sólo un fallo de la base corta antes (y ése da `error`).
 */
export async function resolverCredencial(cliente: ClienteBd, token: string): Promise<Resuelto> {
  try {
    if (typeof token !== 'string' || token.length === 0 || token.length > MAX_TOKEN) return NO_DISPONIBLE
    const hash = hashCredencial(token)

    const [part, cod] = await Promise.all([
      cliente.from('cuest_participantes').select('aplicacion_id, nombre, estado').eq('token_hash', hash).maybeSingle(),
      cliente.from('cuest_codigos').select('aplicacion_id, usado').eq('codigo_hash', hash).maybeSingle(),
    ])
    if (part.error || cod.error) return ERROR

    let candidato: {
      aplicacionId: string
      nombre: string | null
      identidad: 'nominativo' | 'anonimo'
      libre: boolean
    } | null = null
    if (part.data) {
      const fila = FilaParticipante.safeParse(part.data)
      if (!fila.success) return ERROR
      candidato = {
        aplicacionId: fila.data.aplicacion_id,
        nombre: fila.data.nombre,
        identidad: 'nominativo',
        libre: fila.data.estado === 'pendiente',
      }
    } else if (cod.data) {
      const fila = FilaCodigo.safeParse(cod.data)
      if (!fila.success) return ERROR
      candidato = { aplicacionId: fila.data.aplicacion_id, nombre: null, identidad: 'anonimo', libre: !fila.data.usado }
    }

    const apl = await cliente.from('cuest_aplicaciones')
      .select('id, definicion_id, identidad, estado, catalogos')
      .eq('id', candidato?.aplicacionId ?? ID_NULO)
      .maybeSingle()
    if (apl.error) return ERROR
    if (!candidato || !candidato.libre || !apl.data) return NO_DISPONIBLE
    const identidadEsperada = candidato.identidad
    const nombreParticipante = candidato.nombre
    const aplicacion = FilaAplicacion.safeParse(apl.data)
    if (!aplicacion.success) return ERROR
    if (aplicacion.data.estado !== 'abierta') return NO_DISPONIBLE
    if (aplicacion.data.identidad !== identidadEsperada) return ERROR

    const arroba = aplicacion.data.definicion_id.lastIndexOf('@')
    const definicion = arroba > 0
      ? obtenerDefinicion(aplicacion.data.definicion_id.slice(0, arroba), aplicacion.data.definicion_id.slice(arroba + 1))
      : null
    if (!definicion || definicion.identidad !== identidadEsperada) return ERROR

    if (validarCatalogos(definicion, aplicacion.data.catalogos).length > 0) return ERROR
    // Al navegador sólo van los catálogos que esta definición usa.
    const todos = Catalogos.parse(aplicacion.data.catalogos)
    const catalogos: Catalogos = Object.fromEntries(catalogosRequeridos(definicion).map((n) => [n, todos[n]]))

    return {
      ok: true,
      aplicacionId: aplicacion.data.id,
      pantalla: { definicion, catalogos, nombreParticipante },
    }
  } catch {
    // Un `throw` dentro de la librería (red caída, respuesta rara) es un fallo
    // de infraestructura, no un link malo. No se registra nada: el token y su
    // hash no salen de esta función ni a la consola.
    return ERROR
  }
}
