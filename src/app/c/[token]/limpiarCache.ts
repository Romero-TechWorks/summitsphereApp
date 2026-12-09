/**
 * Lo que nunca debe quedarse en la Cache Storage [B2, ampliado en B3]: las
 * pantallas públicas (`/c` y `/c/<token>`), la API, y el panel de Summit
 * `/cumplimiento/cuestionarios` (lleva nombres del personal de la Guía I).
 */
export function esRutaDeCuestionarios(ruta: string): boolean {
  return ruta === '/c'
    || ruta.startsWith('/c/')
    || ruta.startsWith('/api/cuestionarios/')
    || ruta === '/cumplimiento/cuestionarios'
    || ruta.startsWith('/cumplimiento/cuestionarios/')
}

/**
 * Borra de la Cache Storage del navegador todo lo de `/c/…` y de la API de
 * envío [TW-CESARROEL · B2].
 *
 * Por qué hace falta aunque `next.config.mjs` diga `NetworkOnly`: con
 * `cacheOnFrontEndNav`, el plugin de la PWA vuelve a pedir la URL en cada
 * `pushState`/`replaceState` —el App Router hace uno al hidratar— y la guarda
 * en la caché `pages` por fuera del service worker. Esa entrada tendría como
 * llave la URL **con el token** y como contenido la página. La regla
 * `NetworkOnly` impide servirla; esto impide que se quede guardada.
 *
 * Nunca lanza. Sin `caches` (contexto no seguro, navegador viejo) no hay nada
 * que limpiar: tampoco hay service worker que lo haya guardado.
 */
export async function limpiarCacheCuestionario(): Promise<void> {
  if (typeof caches === 'undefined') return
  try {
    for (const nombre of await caches.keys()) {
      const cache = await caches.open(nombre)
      for (const peticion of await cache.keys()) {
        const ruta = new URL(peticion.url).pathname
        if (esRutaDeCuestionarios(ruta)) await cache.delete(peticion)
      }
    }
  } catch {
    // Cache Storage bloqueada o cerrándose: no se guardó nada que borrar.
    return
  }
}

/**
 * Limpia al montar y unos segundos después (el guardado del plugin es
 * asíncrono y puede llegar tarde), y al salir de la página. Devuelve la
 * función que lo apaga, para el `useEffect`.
 */
export function vigilarCacheCuestionario(): () => void {
  void limpiarCacheCuestionario()
  const tiempos = [1500, 5000, 15000].map((ms) => window.setTimeout(() => void limpiarCacheCuestionario(), ms))
  const alSalir = () => void limpiarCacheCuestionario()
  window.addEventListener('pagehide', alSalir)
  return () => {
    tiempos.forEach((t) => window.clearTimeout(t))
    window.removeEventListener('pagehide', alSalir)
  }
}
