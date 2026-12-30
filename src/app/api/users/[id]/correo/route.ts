import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/admin'
import { mensajeDeError } from '@/lib/supabase/errores'
import { error, ESTADO_DEL_RECHAZO, socioQueLlama } from '@/lib/api/usuarios'

/**
 * `PATCH /api/users/[id]/correo` — **cambiar el correo de acceso** de otra
 * cuenta [F06·B2 · T47].
 *
 * ⚠️ **Al revés que sus hermanas, aquí no se llama a `auth.admin`.** Por Auth la
 * base rechaza el cambio en una cuenta `cliente` —ahí no se distingue a la
 * persona de la llave de servicio—, y serían dos escrituras que pueden quedar
 * distintas. Todo lo hace `cambiar_correo_de_acceso()` en una transacción: la
 * cuenta, `usuarios.correo`, cerrar sus sesiones, anular sus ligas y la bitácora.
 *
 * Los candados (partición `dev`, cuenta propia, empresa de plataforma, correo
 * repetido) también viven en esa función, con el motivo que se enseña aquí. Lo
 * que la función NO puede saber es quién llama: por eso va primero
 * `socioQueLlama()`, y su `id` sale de la sesión, nunca del cuerpo.
 */
export const dynamic = 'force-dynamic'

const esquema = z.object({
  correo: z.string('Falta el correo nuevo.').trim().toLowerCase().max(254, 'Ese correo no parece válido.').email('Ese correo no parece válido.'),
}, 'Falta el correo nuevo.')

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const quien = await socioQueLlama()
  if ('rechazo' in quien) return quien.rechazo
  const { llamante } = quien

  const { id } = await params
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return error(404, 'Esa cuenta no existe.')

  const cuerpo = esquema.safeParse(await request.json().catch(() => null))
  if (!cuerpo.success) return error(400, cuerpo.error.issues[0]?.message ?? 'Falta el correo nuevo.')

  try {
    const { data: usuario, error: fallo } = await createAdminClient().rpc('cambiar_correo_de_acceso', {
      p_socio: llamante.id,
      p_usuario: id,
      p_correo: cuerpo.data.correo,
    })
    if (fallo) return error(ESTADO_DEL_RECHAZO[fallo.code] ?? 500, fallo.message)

    return NextResponse.json({ ok: true, usuario, avisos: [] })
  } catch (fallo) {
    return error(500, mensajeDeError(fallo))
  }
}
