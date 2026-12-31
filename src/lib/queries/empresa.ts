/**
 * Lo que el administrador de una empresa cliente hace con su gente [F06·B2].
 *
 * Todo va por funciones `cliente_*` con la sesión de quien llama: quién puede, y de qué
 * empresa, lo decide la base. Aquí nunca se manda la empresa.
 *
 * ⚠️ Sin cola: son cuentas de acceso. Encolar una baja dejaría entrando a quien la pantalla
 * ya enseña dado de baja. Sin señal se dice y no se intenta.
 */

import { createClient } from '@/lib/supabase/client'
import { esFalloDeRed } from '@/lib/supabase/errores'
import { queryKeys } from '@/lib/query/keys'
import { exigirSenal, SESION_VENCIDA, SIN_RESPUESTA } from '@/lib/queries/usuarios'
import type { Database } from '@/types/database'

type Funciones = Database['public']['Functions']
export type MiAcceso = Funciones['cliente_mi_acceso']['Returns'][number]
/** ⚠️ Los tipos generados no saben qué columna de una función puede venir vacía. Éstas sí. */
type Vacias<T, K extends keyof T> = Omit<T, K> & { [C in K]: T[C] | null }
export type PersonaDeEmpresa = Vacias<Funciones['cliente_gente']['Returns'][number], 'rol_cliente'>
export type Movimiento = Vacias<Funciones['cliente_bitacora_gente']['Returns'][number], 'persona' | 'antes' | 'despues'>

/**
 * ⚠️ Cuelgan de `bitacora` a propósito: es lo único, con el buscador, que no se guarda en el
 * aparato (`offline/persistencia.ts`). Una lista de nombres y correos no tiene por qué
 * quedarse en un teléfono perdido, y sin señal aquí no se puede hacer nada.
 */
export const clavesEmpresa = {
  acceso: () => [...queryKeys.usuario.actual(), 'empresa'] as const,
  todo: () => [...queryKeys.bitacora.todo(), 'empresa'] as const,
  gente: () => [...clavesEmpresa.todo(), 'gente'] as const,
  movimientos: () => [...clavesEmpresa.todo(), 'movimientos'] as const,
}

type Respuesta<T> = { data: T | null; error: { message: string; code: string } | null; status: number }

async function pedir<T>(consulta: () => PromiseLike<Respuesta<T>>, sinRespuesta: string): Promise<T> {
  exigirSenal()
  const { data: { session } } = await createClient().auth.getSession()
  if (!session) throw new Error(SESION_VENCIDA)

  let r: Respuesta<T>
  try {
    r = await consulta()
  } catch (fallo) {
    throw esFalloDeRed(fallo) ? new Error(sinRespuesta) : fallo
  }
  // Antes que la red: un 401 es el servidor diciendo que la sesión ya no vale.
  if (r.status === 401) throw new Error(SESION_VENCIDA)
  if (r.error && esFalloDeRed(r.error)) throw new Error(sinRespuesta)
  // Una sesión que se cerró desde otro lado deja un token que la base todavía entiende: rechaza por permiso, y
  // el motivo sería el equivocado. El servidor acaba de contestar, así que aquí sí se le puede preguntar a Auth.
  if (r.error?.code === '42501') {
    const { error } = await createClient().auth.getUser()
    if (error && !esFalloDeRed(error)) throw new Error(SESION_VENCIDA)
  }
  if (r.error) throw r.error
  return r.data as T
}
const leer = <T>(consulta: () => PromiseLike<Respuesta<T>>) => pedir(consulta, 'No hubo respuesta del servidor. Revisa tu internet y vuelve a intentarlo.')
const escribir = <T>(consulta: () => PromiseLike<Respuesta<T>>) => pedir(consulta, SIN_RESPUESTA)

/** A qué empresa entra quien tiene la sesión, y con qué rol. `null` si a ninguna. */
export async function obtenerMiAcceso(): Promise<MiAcceso | null> {
  const { data, error } = await createClient().rpc('cliente_mi_acceso').maybeSingle()
  if (error) throw error
  return data
}

export const listarGente = () => leer<PersonaDeEmpresa[]>(() => createClient().rpc('cliente_gente'))
export const listarMovimientos = () => leer<Movimiento[]>(() => createClient().rpc('cliente_bitacora_gente'))

export type DatosPersona = { nombre: string; correo: string; rol: string }

export const darDeAltaPersona = (d: DatosPersona) =>
  escribir(() => createClient().rpc('cliente_dar_de_alta', { p_nombre: d.nombre, p_correo: d.correo, p_rol: d.rol }))
export const darDeBajaPersona = (cuenta: string) => escribir(() => createClient().rpc('cliente_dar_de_baja', { p_cuenta: cuenta }))
export const reactivarPersona = (cuenta: string) => escribir(() => createClient().rpc('cliente_reactivar', { p_cuenta: cuenta }))
export const cambiarRolPersona = (cuenta: string, rol: string) =>
  escribir(() => createClient().rpc('cliente_cambiar_rol', { p_cuenta: cuenta, p_rol: rol }))
export const cambiarCorreoPersona = (cuenta: string, correo: string) =>
  escribir(() => createClient().rpc('cliente_cambiar_correo', { p_cuenta: cuenta, p_correo: correo }))
/** `correo` es el que se enseñó al confirmar: si ya cambió, la base lo rechaza. */
export const devolverAcceso = (cuenta: string, correo: string) =>
  escribir(() => createClient().rpc('cliente_devolver_acceso', { p_cuenta: cuenta, p_correo: correo }))
