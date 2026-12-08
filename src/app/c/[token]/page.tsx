import { clienteCuestionarios } from '@/lib/cuestionarios/servidor'
import { claveBorrador, resolverCredencial } from '@/lib/cuestionarios/credencial'
import type { Resuelto } from '@/lib/cuestionarios/credencial'
import MarcoCuestionario from '@/components/cuestionarios/MarcoCuestionario'
import Mensaje from '@/components/cuestionarios/Mensaje'
import { textosPantalla } from '@/components/cuestionarios/textosPantalla'
import Contestar from './Contestar'

/**
 * `/c/[token]`: contestar un cuestionario con un link personal (Guía I) o un
 * código de un solo uso (Guía III) [TW-CESARROEL · B2].
 *
 * El token se resuelve **aquí, en el servidor**, con `service_role` (`anon` no
 * tiene nada en `cuest_*`). Al navegador llegan la definición, los catálogos de
 * su aplicación y —sólo en la Guía I— el nombre del propio participante. Nunca
 * hashes ni ids.
 *
 * ⚠️ No escribe en `audit_logs` aunque use `service_role` (lo que pide
 * `lib/supabase/admin.ts`): un registro con hora de quién abrió qué link es
 * justo el cruce que la Guía III prohíbe (D12), y en la Guía I expondría quién
 * contestó a quien lee la bitácora (D8).
 */
export default async function PaginaCuestionario({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params

  let resuelto: Resuelto
  try {
    resuelto = await resolverCredencial(clienteCuestionarios(), token)
  } catch {
    // Sólo llega aquí si falta la configuración del servidor (la llave de
    // `service_role`): es un fallo nuestro, no un link malo.
    resuelto = { ok: false, motivo: 'error' }
  }

  if (!resuelto.ok) {
    const t = resuelto.motivo === 'no_disponible' ? textosPantalla.noDisponible : textosPantalla.errorCarga
    return (
      <MarcoCuestionario>
        <Mensaje titulo={t.titulo} texto={t.texto} />
      </MarcoCuestionario>
    )
  }

  return (
    <MarcoCuestionario>
      <Contestar token={token} claveAlmacen={claveBorrador(token)} pantalla={resuelto.pantalla} />
    </MarcoCuestionario>
  )
}
