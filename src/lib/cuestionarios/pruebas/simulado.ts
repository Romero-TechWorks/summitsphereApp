/**
 * Un cliente de Supabase simulado para las pruebas de B2: tablas en memoria
 * con `from().select().eq().maybeSingle()` y la RPC `cuest_enviar`, que imita
 * a la de B1 (credencial de un solo uso, aplicación abierta, folio aleatorio).
 */
import { hashCredencial } from '../credencial.ts'
import type { ClienteBd } from '../credencial.ts'
import type { DependenciasEnvio } from '../envio.ts'
import { catalogosCesarRoel } from './catalogos-cesar-roel.ts'

type Fila = Record<string, unknown>

export interface BaseSimulada {
  tablas: Record<string, Fila[]>
  guardadas: Fila[]
  /** Si se pone, toda consulta devuelve este error (base caída). */
  fallar?: boolean
}

export const APL_GR1 = 'a0000000-0000-0000-0000-000000000001'
export const APL_GR3 = 'a0000000-0000-0000-0000-000000000003'
export const APL_CERRADA = 'a0000000-0000-0000-0000-000000000009'

export function baseSimulada(): BaseSimulada {
  return {
    guardadas: [],
    tablas: {
      cuest_aplicaciones: [
        { id: APL_GR1, definicion_id: 'nom035-gr1@1', identidad: 'nominativo', estado: 'abierta', catalogos: { grupos: catalogosCesarRoel.grupos } },
        { id: APL_GR3, definicion_id: 'nom035-gr3@1', identidad: 'anonimo', estado: 'abierta', catalogos: catalogosCesarRoel },
        { id: APL_CERRADA, definicion_id: 'nom035-gr3@1', identidad: 'anonimo', estado: 'cerrada', catalogos: catalogosCesarRoel },
      ],
      cuest_participantes: [
        { id: 'p1', aplicacion_id: APL_GR1, nombre: 'Ana Pérez', estado: 'pendiente', token_hash: hashCredencial('tok-ana') },
        { id: 'p2', aplicacion_id: APL_GR1, nombre: 'Beto Ruiz', estado: 'contesto', token_hash: hashCredencial('tok-beto') },
      ],
      cuest_codigos: [
        { id: 'c1', aplicacion_id: APL_GR3, usado: false, codigo_hash: hashCredencial('COD-1') },
        { id: 'c2', aplicacion_id: APL_GR3, usado: true, codigo_hash: hashCredencial('COD-2') },
        { id: 'c9', aplicacion_id: APL_CERRADA, usado: false, codigo_hash: hashCredencial('COD-9') },
      ],
    },
  }
}

export function clienteSimulado(base: BaseSimulada): ClienteBd {
  return {
    from(tabla) {
      return {
        select(columnas) {
          return {
            eq(columna, valor) {
              return {
                maybeSingle: async () => {
                  if (base.fallar) return { data: null, error: { message: 'caída' } }
                  const fila = (base.tablas[tabla] ?? []).find((f) => f[columna] === valor)
                  if (!fila) return { data: null, error: null }
                  const cols = columnas.split(',').map((c) => c.trim())
                  return { data: Object.fromEntries(cols.map((c) => [c, fila[c]])), error: null }
                },
              }
            },
          }
        },
      }
    },
  }
}

/** `cuest_enviar` simulada. */
export function enviarSimulado(base: BaseSimulada): DependenciasEnvio['enviar'] {
  return async (args) => {
    const apl = base.tablas.cuest_aplicaciones.find((a) => a.id === args.p_aplicacion)
    if (!apl || apl.estado !== 'abierta') return { data: null, error: { code: 'P0001' } }
    const hash = hashCredencial(args.p_credencial)
    if (apl.identidad === 'nominativo') {
      const p = base.tablas.cuest_participantes.find((x) => x.token_hash === hash && x.estado === 'pendiente')
      if (!p) return { data: null, error: { code: 'P0001' } }
      p.estado = 'contesto'
    } else {
      const c = base.tablas.cuest_codigos.find((x) => x.codigo_hash === hash && !x.usado)
      if (!c) return { data: null, error: { code: 'P0001' } }
      c.usado = true
    }
    base.guardadas.push({ ...args })
    return { data: 'ABCDEF012345', error: null }
  }
}
