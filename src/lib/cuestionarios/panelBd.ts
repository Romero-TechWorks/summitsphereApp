/**
 * `panel.ts` contra Supabase de verdad [TW-CESARROEL · B3]: recibe los
 * clientes ya hechos, para que lo use igual la ruta (`panelServidor.ts`) que la
 * prueba de punta a punta contra el Supabase local
 * (`supabase/pruebas/b3_cuestionarios/`). Sin imports de servidor ni alias: lo
 * carga node directamente.
 *
 * - Lecturas y escrituras de la aplicación: **cliente de la sesión** (RLS y
 *   triggers de B1).
 * - `service_role`: **sólo** dentro de `privilegiado()`, que `panel.ts` pide
 *   después del candado. Se crea en ese momento (`crearAdmin`), no antes.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database, Json } from '../../types/database.ts'
import { LOTE_BORRADO_CODIGOS } from './panel.ts'
import type { AplicacionLeida, DependenciasPanel, Privilegiado } from './panel.ts'

type Cliente = SupabaseClient<Database>

const ESTADOS: readonly string[] = ['borrador', 'abierta', 'cerrada']
const IDENTIDADES: readonly string[] = ['nominativo', 'anonimo']
/** Lo que PostgREST devuelve a lo más por consulta (`max_rows`). */
const PAGINA_LECTURA = 1000

function lanzar(error: { message: string } | null): void {
  if (error) throw new Error(error.message)
}

function privilegiado(admin: Cliente): Privilegiado {
  return {
    async insertarParticipantes(filas) {
      const { error } = await admin.from('cuest_participantes').insert(filas)
      lanzar(error)
    },
    async cambiarToken(aplicacionId, participanteId, tokenHash) {
      const { data, error } = await admin
        .from('cuest_participantes')
        .update({ token_hash: tokenHash })
        .eq('id', participanteId)
        .eq('aplicacion_id', aplicacionId)
        .eq('estado', 'pendiente')
        .select('id')
      lanzar(error)
      return (data?.length ?? 0) === 1
    },
    async insertarCodigos(filas) {
      const { data, error } = await admin.from('cuest_codigos').insert(filas).select('id')
      lanzar(error)
      return (data ?? []).map((f) => f.id)
    },
    async idsCodigosNoUsados(aplicacionId) {
      // Por páginas: PostgREST corta en `max_rows` (1000 en local; puede ser
      // menos), así que se avanza por lo que llegó hasta una página vacía. Los
      // ids van en el cuerpo de la respuesta, nunca en la URL.
      const ids: string[] = []
      for (;;) {
        const { data, error } = await admin
          .from('cuest_codigos')
          .select('id')
          .eq('aplicacion_id', aplicacionId)
          .eq('usado', false)
          .order('id')
          .range(ids.length, ids.length + PAGINA_LECTURA - 1)
        lanzar(error)
        const filas = data ?? []
        if (filas.length === 0) return ids
        ids.push(...filas.map((f) => f.id))
      }
    },
    async borrarCodigosPorId(aplicacionId, ids) {
      // Un lote acotado: `in.(…)` va en la URL del DELETE (≈ 37 bytes por id).
      if (ids.length === 0) return 0
      if (ids.length > LOTE_BORRADO_CODIGOS) throw new Error(`Se borran a lo más ${LOTE_BORRADO_CODIGOS} códigos por petición.`)
      const { data, error } = await admin
        .from('cuest_codigos')
        .delete()
        .eq('aplicacion_id', aplicacionId)
        .eq('usado', false)
        .in('id', [...ids])
        .select('id')
      lanzar(error)
      return data?.length ?? 0
    },
    async anotar({ aplicacionId, usuarioId, operacion, contexto }) {
      // `org_id` nulo a propósito: así sólo la ve el socio de la partición, no
      // el consultor asignado (como `cuest_bitacora_lectores()` de B1). Sin
      // nombres, tokens, códigos ni hashes.
      const { error } = await admin.from('audit_logs').insert({
        tabla: 'cuest_aplicaciones',
        registro_id: aplicacionId,
        operacion,
        usuario_id: usuarioId,
        org_id: null,
        contexto,
      })
      lanzar(error)
    },
  }
}

/**
 * Las dependencias de una petición. `origen` y `prueba` salen de
 * `origenDeLinks()` (`dominio.ts`); `sesion`
 * es el cliente con la sesión de quien llama; `crearAdmin` da el cliente
 * `service_role` y sólo se llama después del candado.
 */
export function dependenciasConClientes(opciones: {
  origen: string
  /** Fuera de producción: links de prueba (con aviso). */
  prueba?: boolean
  sesion: Cliente
  crearAdmin: () => Cliente
  qrSvg: (texto: string) => Promise<string>
}): DependenciasPanel {
  const { origen, crearAdmin } = opciones
  const supabase = opciones.sesion
  let usuarioVerificado = false
  let admin: Privilegiado | null = null

  return {
    origen,
    prueba: opciones.prueba ?? false,
    async usuarioSesion() {
      // `getUser()` valida el token contra Supabase: una cookie se falsifica.
      const { data: { user } } = await supabase.auth.getUser()
      usuarioVerificado = Boolean(user)
      return user?.id ?? null
    },
    async usuarioActivo(id) {
      const { data, error } = await supabase.from('usuarios').select('activo').eq('id', id).maybeSingle()
      lanzar(error)
      return data ? data.activo : null
    },
    async puedoEditarOrg(orgId) {
      const { data, error } = await supabase.rpc('puedo_editar_org', { p_org: orgId })
      lanzar(error)
      return data === true
    },
    async soyLectorGr1(orgId) {
      const { data, error } = await supabase.rpc('cuest_soy_lector_gr1', { p_org: orgId })
      lanzar(error)
      return data === true
    },
    async leerAplicacion(id) {
      const { data, error } = await supabase
        .from('cuest_aplicaciones')
        .select('id, org_id, definicion_id, identidad, estado, catalogos')
        .eq('id', id)
        .maybeSingle()
      lanzar(error)
      if (!data || !ESTADOS.includes(data.estado) || !IDENTIDADES.includes(data.identidad)) return null
      return data as AplicacionLeida
    },
    async avance(aplicacionId) {
      const { data, error } = await supabase.rpc('cuest_avance', { p_aplicacion: aplicacionId })
      lanzar(error)
      return data?.[0] ?? null
    },
    async nombresParticipantes(aplicacionId) {
      const { data, error } = await supabase.from('cuest_participantes').select('nombre').eq('aplicacion_id', aplicacionId)
      lanzar(error)
      return (data ?? []).map((f) => f.nombre)
    },
    async insertarAplicacion(fila) {
      const { data, error } = await supabase
        .from('cuest_aplicaciones')
        .insert({ ...fila, catalogos: fila.catalogos as Json })
        .select('id')
        .single()
      lanzar(error)
      if (!data) throw new Error('La base no devolvió la aplicación creada.')
      return data.id
    },
    async actualizarAplicacion(id, estadoActual, cambios) {
      const { data, error } = await supabase
        .from('cuest_aplicaciones')
        .update(cambios)
        .eq('id', id)
        .eq('estado', estadoActual)
        .select('id')
      lanzar(error)
      // Un UPDATE bloqueado por RLS afecta 0 filas y responde 200.
      return (data?.length ?? 0) === 1
    },
    async borrarAplicacion(id) {
      const { data, error } = await supabase
        .from('cuest_aplicaciones')
        .delete()
        .eq('id', id)
        .eq('estado', 'borrador')
        .select('id')
      lanzar(error)
      return (data?.length ?? 0) === 1
    },
    privilegiado() {
      if (admin) return admin
      // Defensa extra: `panel.ts` ya pasó el candado, pero si alguien
      // reordenara el código, sin sesión verificada no hay `service_role`.
      if (!usuarioVerificado) throw new Error('Sin sesión verificada no se usa service_role.')
      admin = privilegiado(crearAdmin())
      return admin
    },
    qrSvg: opciones.qrSvg,
  }
}
