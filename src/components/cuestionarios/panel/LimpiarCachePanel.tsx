'use client'

import { useEffect } from 'react'
import { vigilarCacheCuestionario } from '@/app/c/[token]/limpiarCache'

/**
 * Borra de la Cache Storage lo que el plugin de la PWA guarde del panel de
 * cuestionarios por fuera del service worker (`cacheOnFrontEndNav`)
 * [TW-CESARROEL · B3]. Misma razón que en `/c/[token]` (B2): el panel lleva
 * los nombres del personal de la Guía I y no debe quedarse en el teléfono.
 */
export default function LimpiarCachePanel() {
  useEffect(() => vigilarCacheCuestionario(), [])
  return null
}
