/**
 * Consultas de usuarios.
 */

import { createClient } from '@/lib/supabase/client'
import { esFalloDeRed, exigirFilas, mensajeDeError } from '@/lib/supabase/errores'
import { offlineWrite, type ResultadoEscritura } from '@/lib/offline/mutate'
import type { Tables } from '@/types/database'

export type Usuario = Tables<'usuarios'>

/**
 * El perfil de quien tiene la sesión abierta.
 *
 * ⚠️ `getSession()`, **nunca `getUser()`**. `getUser()` valida el token contra
 * el servidor: en el guard del proxy eso es exactamente lo que se quiere, pero
 * aquí, dentro de la app y sin señal, es una llamada que se queda colgada y deja
 * la pantalla cargando para siempre. `getSession()` lee la sesión local.
 */
export async function obtenerUsuarioActual(): Promise<Usuario | null> {
  const supabase = createClient()

  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return null

  const { data, error } = await supabase
    .from('usuarios')
    .select('*')
    .eq('id', session.user.id)
    .maybeSingle()

  if (error) throw error
  return data
}

// ═══════════════════════════════════════════════ administración [F06·B3] ══

/**
 * Todas las cuentas que el RLS deja ver —a un socio, las de su partición—,
 * **incluidas las dadas de baja**: es la lista de `/admin?tab=usuarios`, donde
 * se reactivan.
 */
export async function listarCuentas(): Promise<Usuario[]> {
  const { data, error } = await createClient()
    .from('usuarios')
    .select('*')
    .order('activo', { ascending: false })
    .order('nombre')

  if (error) throw error
  return data ?? []
}

export type DatosPerfil = Pick<Usuario, 'nombre' | 'telefono' | 'rol' | 'certificaciones'>

/**
 * Cambiar nombre, teléfono, rol o certificaciones de una cuenta.
 *
 * ⚠️ **Esto SÍ pasa por la cola**, al revés que el alta y la baja: es una fila
 * de `public.usuarios` y el RLS + `proteger_rol_usuario()` ya deciden quién
 * puede — sólo un socio cambia un rol, y uno de pruebas sólo dentro de su
 * partición—. Cero filas es rechazo (`exigirFilas`).
 */
export async function actualizarPerfil(
  usuario: Usuario,
  datos: DatosPerfil,
): Promise<ResultadoEscritura<Usuario>> {
  return offlineWrite<Usuario>({
    tabla: 'usuarios',
    operacion: 'update',
    etiqueta: `Cambios en la cuenta de ${datos.nombre}`,
    valores: datos,
    filtro: { id: usuario.id },
    online: async () => {
      const { data, error } = await createClient()
        .from('usuarios')
        .update(datos)
        .eq('id', usuario.id)
        .select()
      if (error) throw error
      return exigirFilas(data, 'Cambios en la cuenta')[0]
    },
    offline: { ...usuario, ...datos },
  })
}

/** Sin respuesta no se sabe si se hizo: repetir a ciegas daría dos altas, o cambiaría otra vez la contraseña. */
export const SIN_RESPUESTA = 'No hubo respuesta del servidor. Puede que sí se haya hecho: revisa la lista antes de repetirlo.'
export const SESION_VENCIDA = 'Tu sesión terminó. Vuelve a entrar.'

export function exigirSenal() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('Sin conexión. Las cuentas se administran con internet.')
  }
}

/** Lo que devuelven las rutas de `/api/users`. */
type RespuestaApi = { ok: boolean; motivo?: string; avisos?: string[] }

/**
 * Llama a una ruta de `/api/users`.
 *
 * ⚠️ **Sin cola, a propósito**: tocan `auth.users` con `service_role` y no
 * tienen sentido sin red. Sin señal se dice y no se intenta.
 */
async function llamar<T extends RespuestaApi>(ruta: string, metodo: 'POST' | 'PATCH', cuerpo?: unknown): Promise<T> {
  exigirSenal()
  let respuesta: Response
  try {
    respuesta = await fetch(ruta, {
      method: metodo,
      headers: { 'content-type': 'application/json' },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    })
  } catch (fallo) {
    throw esFalloDeRed(fallo) ? new Error(SIN_RESPUESTA) : fallo
  }
  // Sin sesión, `src/proxy.ts` manda a `/login`: el navegador lo sigue y llega una página, no la respuesta.
  if (respuesta.status === 401 || (respuesta.redirected && new URL(respuesta.url).pathname === '/login')) {
    throw new Error(SESION_VENCIDA)
  }
  const datos = (await respuesta.json().catch(() => null)) as T | null
  if (!respuesta.ok || !datos?.ok) {
    throw new Error(datos?.motivo ?? `El servidor respondió ${respuesta.status}.`)
  }
  return datos
}

export type DatosAlta = { nombre: string; correo: string; rol: string; telefono?: string }

/** Alta con contraseña temporal. La contraseña llega UNA vez: se enseña y se olvida. */
export function darDeAltaCuenta(datos: DatosAlta) {
  return llamar<RespuestaApi & { id: string; contrasena: string }>('/api/users', 'POST', datos)
}

/** Contraseña temporal nueva para otra cuenta. */
export function nuevaContrasenaTemporal(usuarioId: string) {
  return llamar<RespuestaApi & { contrasena: string }>(`/api/users/${usuarioId}/contrasena`, 'POST')
}

/** Baja (bloquea la cuenta) o reactivación. */
export function cambiarActivoCuenta(usuarioId: string, activo: boolean) {
  return llamar<RespuestaApi & { usuario: Usuario }>(`/api/users/${usuarioId}`, 'PATCH', { activo })
}

/** Una empresa de plataforma donde se podría nombrar a esa cuenta; `motivo` dice por qué no, si no se puede. */
export type EmpresaParaNombrar = { org_id: string; empresa: string; correo: string; motivo: string | null }

/**
 * En qué empresas se puede nombrar administradora a esa cuenta, con el correo con el que
 * ENTRA: el de la ficha puede ser otro.
 *
 * Éstas dos van con la sesión del socio, no por `/api/users`: quién puede lo decide la base.
 * ⚠️ Sin cola y sin caché: se confirma sobre lo que hay en este momento.
 */
export async function empresasParaNombrar(usuarioId: string): Promise<EmpresaParaNombrar[]> {
  exigirSenal()
  const { data, error } = await createClient().rpc('empresas_para_nombrar', { p_cuenta: usuarioId })
  if (error) throw esFalloDeRed(error) ? new Error('No hubo respuesta del servidor. Revisa tu internet y vuelve a intentarlo.') : error
  return data
}

/**
 * La nombra administradora y le devuelve el acceso. Lo que tenía para entrar deja de servir.
 * `correo` es el que se enseñó al confirmar: si ya cambió, la base lo rechaza.
 */
export async function nombrarAdministrador(orgId: string, usuarioId: string, correo: string): Promise<void> {
  exigirSenal()
  const { error } = await createClient().rpc('asignar_primer_administrador', { p_org: orgId, p_cuenta: usuarioId, p_correo: correo })
  if (error) throw esFalloDeRed(error) ? new Error('No hubo respuesta del servidor. Puede que sí se haya nombrado: cierra y vuelve a abrir «Nombrar administrador» antes de repetirlo.') : error
}

/** Si la base rechazó el nombramiento porque el correo ya no es el que se enseñó. */
export function cambioElCorreo(fallo: unknown): boolean {
  return mensajeDeError(fallo).startsWith('El correo de acceso de esa persona no es el que confirmaste')
}

/** Los `id` de las cuentas de clientes que son, o fueron, de una empresa de plataforma [F06·B5]. */
export async function cuentasDePlataforma(): Promise<string[]> {
  const { data, error } = await createClient().rpc('cuentas_de_plataforma')
  if (error) throw error
  return data ?? []
}

/** Cambia el correo con el que esa cuenta entra. Cierra sus sesiones; su contraseña sigue. */
export function cambiarCorreoDeAcceso(usuarioId: string, correo: string) {
  return llamar<RespuestaApi & { usuario: Usuario }>(`/api/users/${usuarioId}/correo`, 'PATCH', { correo })
}
