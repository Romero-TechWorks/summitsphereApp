import type { Metadata } from 'next'

/**
 * Cuestionarios públicos [TW-CESARROEL · B2]: fuera de `(auth)` y de
 * `(dashboard)`, sin sesión y sin el armazón del panel. `src/proxy.ts` excluye
 * `c/` del guard, y `next.config.mjs` la deja fuera de toda caché.
 */
export const metadata: Metadata = {
  title: 'Cuestionario',
  // La URL lleva el token: que no viaje como `Referer` a ningún lado.
  referrer: 'no-referrer',
  robots: { index: false, follow: false },
}

export default function LayoutCuestionarios({ children }: { children: React.ReactNode }) {
  return children
}
