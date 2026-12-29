'use client'

import { useEffect } from 'react'

/**
 * Vuelve a pedir la pantalla que no abrió, cuando regresa la señal [F06·B5].
 *
 * El resto de la app NO se recarga (`reloadOnOnline: false` en
 * `next.config.mjs`). Ésta sí: no hay nada escrito que perder, y como no monta
 * la sincronía, lo pendiente no saldría de aquí. La dirección sigue siendo la
 * que se pidió, así que recargar abre esa pantalla, y ella vacía la cola.
 *
 * ⚠️ Sólo con el evento `online`: ni temporizador, ni mirar `navigator.onLine`
 * al montar. Con WiFi pero sin internet el navegador dice que hay red, la
 * recarga vuelve a caer aquí y sería un bucle. Así, cada evento recarga una vez.
 */
export function RecargaAlVolver() {
  useEffect(() => {
    const recargar = () => window.location.reload()
    window.addEventListener('online', recargar, { once: true })
    return () => window.removeEventListener('online', recargar)
  }, [])

  return null
}
