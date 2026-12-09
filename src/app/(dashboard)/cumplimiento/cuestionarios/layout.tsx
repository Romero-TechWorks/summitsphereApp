import type { Metadata } from 'next'
import LimpiarCachePanel from '@/components/cuestionarios/panel/LimpiarCachePanel'

/**
 * El panel de cuestionarios de Summit [TW-CESARROEL · B3], dentro del armazón
 * del dashboard (con sesión y la marca de Summit).
 *
 * ⚠️ Nada de esto se queda en el teléfono: `NetworkOnly` en `next.config.mjs` y
 * `LimpiarCachePanel` borra lo que `cacheOnFrontEndNav` guarde por fuera.
 */
export const metadata: Metadata = {
  title: 'Cuestionarios NOM-035',
  referrer: 'no-referrer',
  robots: { index: false, follow: false },
}

export default function LayoutCuestionariosPanel({ children }: { children: React.ReactNode }) {
  return (
    <>
      <LimpiarCachePanel />
      {children}
    </>
  )
}
