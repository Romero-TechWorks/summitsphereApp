/**
 * Las dependencias reales de `panel.ts` [TW-CESARROEL · B3]. Sólo servidor;
 * lo importa únicamente `src/app/api/cuestionarios/panel/route.ts`.
 *
 * Une `panelBd.ts` con el cliente de la sesión (`lib/supabase/server.ts`), el
 * de `service_role` (`lib/supabase/admin.ts`, que se crea sólo después del
 * candado) y el QR, con `qrcode` **en el servidor**, como SVG.
 */
import 'server-only'
import QRCode from 'qrcode'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import type { OrigenLinks } from './dominio.ts'
import type { DependenciasPanel } from './panel.ts'
import { dependenciasConClientes } from './panelBd.ts'

export async function dependenciasPanel(links: OrigenLinks): Promise<DependenciasPanel> {
  return dependenciasConClientes({
    origen: links.origen,
    prueba: links.prueba,
    sesion: await createClient(),
    crearAdmin: createAdminClient,
    qrSvg: (texto) => QRCode.toString(texto, { type: 'svg', errorCorrectionLevel: 'M', margin: 0 }),
  })
}
