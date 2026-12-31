/**
 * El middleware de sesión (docs/03_ARQUITECTURA.md §7.1).
 *
 * ⚠️ En Next.js 16 el archivo se llama `proxy.ts` y exporta `proxy`.
 * `middleware.ts` está deprecado: si renombras este archivo, deja de correr y
 * la app queda ABIERTA sin que nada falle ni avise.
 *
 * Hace cinco cosas (docs/03_ARQUITECTURA.md §7.1):
 *   1. Refresca la sesión de Supabase en cada petición.
 *   2. Redirige a `/login` a quien no tenga sesión.
 *   3. Manda a `/contrasena` a quien entró con una contraseña temporal [F06·B3].
 *   4. Exige `aal2` —segundo factor— a los roles `socio` y `administracion`, y al
 *      `cliente` que administra su empresa [F06·B1].
 *   5. A quien entró con la liga de «Olvidé mi contraseña» no le deja usar nada más
 *      que `/restablecer` hasta que ponga su contraseña [F06·B2].
 *
 * ⚠️ El MFA se impone AQUÍ, no en la interfaz. Una pantalla que se esconde no
 * protege nada: los datos siguen a un `fetch` de distancia. Sin `aal2` en el
 * token, un socio no llega a ninguna ruta que no sea `/mfa`.
 */

import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { exigeMfa } from '@/lib/auth/roles'
import type { Database } from '@/types/database'

/** Rutas que existen sin sesión. */
const RUTAS_PUBLICAS = ['/login', '/recuperar', '/restablecer']

/**
 * Donde se usa la liga del correo y se pone la contraseña [F06·B2]. Se llega también
 * con sesión: quien abre la liga puede tener otra abierta en ese aparato.
 */
const RUTA_RESTABLECER = '/restablecer'

/**
 * La pantalla del segundo factor: pide sesión, pero está exenta de exigir
 * `aal2` — es donde se consigue. Sin esta excepción, quien tenga que enrolarse
 * queda en un bucle de redirecciones contra sí mismo.
 */
const RUTA_MFA = '/mfa'

/**
 * Donde se cambia la contraseña temporal que dio un socio [F06·B3]. Exenta de
 * la marca por el mismo motivo que `/mfa` del segundo factor: es donde se quita.
 */
const RUTA_CONTRASENA = '/contrasena'

export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  // Sin credenciales no se puede comprobar ninguna sesión. Se cierra la puerta
  // —nunca se deja pasar— y se dice exactamente qué falta.
  //
  // Es el estado en el que queda un despliegue nuevo de Vercel antes de cargar
  // las variables: sin esto, `createServerClient` lanza dentro de la librería y
  // el navegador enseña un 500 genérico que no menciona ninguna variable.
  if (!url || !anonKey) {
    const faltan = [
      url ? null : 'NEXT_PUBLIC_SUPABASE_URL',
      anonKey ? null : 'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    ].filter(Boolean).join(', ')

    return new NextResponse(
      `SummitApp no está configurada todavía.\n\n` +
      `Faltan estas variables de entorno: ${faltan}\n\n` +
      `En Vercel: Settings → Environment Variables, marcando los tres entornos\n` +
      `(Production, Preview y Development).\n` +
      `En local: .env.local\n\n` +
      `Detalle: guias/05_VARIABLES_DE_ENTORNO.md\n`,
      { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } },
    )
  }

  let respuesta = NextResponse.next({ request })

  const supabase = createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        respuesta = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) =>
          respuesta.cookies.set(name, value, options),
        )
      },
    },
  })

  // ⚠️ `getUser()` y no `getSession()`. `getSession()` lee la cookie y confía en
  // ella; `getUser()` valida el token contra Supabase. En un guard de acceso la
  // diferencia es que uno se puede falsificar y el otro no.
  const { data: { user } } = await supabase.auth.getUser()
  const ruta = request.nextUrl.pathname
  const esPublica = RUTAS_PUBLICAS.some((p) => ruta === p || ruta.startsWith(`${p}/`))

  if (!user && !esPublica) {
    const destino = request.nextUrl.clone()
    destino.pathname = '/login'
    // Para devolverlo a donde iba después de entrar. Sólo rutas internas: un
    // `?siguiente=https://otro-sitio` convertiría el login en un redirector
    // abierto y en el anzuelo perfecto para un correo de phishing.
    destino.searchParams.set('siguiente', ruta)
    return NextResponse.redirect(destino)
  }

  // Lo que dice el token de cómo se entró. Se lee sin tocar la red, y una sola vez.
  const niveles = user ? (await supabase.auth.mfa.getAuthenticatorAssuranceLevel()).data : null
  const tieneFactorSinUsar = niveles?.currentLevel === 'aal1' && niveles?.nextLevel === 'aal2'

  // ⚠️ Entró con una liga y no con su contraseña. Va antes que todo lo demás: no usa la
  // app, ni sus rutas de API, hasta ponerla. Al guardarla se sale y entra con ella, así que
  // esta sesión nunca llega a servir para otra cosa. Con segundo factor, primero `/mfa`:
  // quien sólo tenga el correo no le cambia la contraseña a nadie.
  if (user && entroConLiga(niveles?.currentAuthenticationMethods)) {
    if (ruta.startsWith('/api/')) {
      return NextResponse.json({ ok: false, motivo: 'Primero pon tu contraseña nueva.' }, { status: 403 })
    }
    const toca = tieneFactorSinUsar ? RUTA_MFA : RUTA_RESTABLECER
    if (ruta === toca) return respuesta
    const destino = request.nextUrl.clone()
    destino.pathname = toca
    destino.search = ''
    return NextResponse.redirect(destino)
  }

  if (ruta === RUTA_RESTABLECER) return respuesta

  if (user && esPublica) {
    const destino = request.nextUrl.clone()
    destino.pathname = '/'
    destino.search = ''
    return NextResponse.redirect(destino)
  }

  // ⚠️ ANTES que el segundo factor, salvo una excepción. Quien tenga que
  // ENROLARSE lo hace ya con su contraseña definitiva. Pero quien YA tiene un
  // factor y no lo ha usado en esta sesión —un socio al que otro le generó una
  // temporal— pasa primero por `/mfa`: cambiar la contraseña de una cuenta con
  // segundo factor sin haberlo usado sería saltárselo.
  //
  // Sale casi gratis: `user_metadata` viene en lo que `getUser()` ya devolvió,
  // y los niveles se leen del token sin tocar la red. La marca la pone
  // `/api/users` y la quita la propia persona al guardar su contraseña.
  const debeCambiar = user?.user_metadata?.debe_cambiar_contrasena === true
  if (user && debeCambiar && !ruta.startsWith('/api/')) {
    const toca = tieneFactorSinUsar ? RUTA_MFA : RUTA_CONTRASENA
    if (ruta !== toca) {
      const destino = request.nextUrl.clone()
      destino.pathname = toca
      destino.search = ''
      return NextResponse.redirect(destino)
    }
    // Está donde le toca. `/contrasena` se libra aquí del segundo factor de su
    // rol —enrolará después, ya con su contraseña—; `/mfa` es `/mfa`.
    return respuesta
  }

  if (user && ruta !== RUTA_MFA && await faltaSegundoFactor(supabase, user.id, niveles)) {
    const destino = request.nextUrl.clone()
    destino.pathname = RUTA_MFA
    destino.search = ''
    return NextResponse.redirect(destino)
  }

  return respuesta
}

type Niveles = Awaited<ReturnType<ReturnType<typeof createServerClient<Database>>['auth']['mfa']['getAuthenticatorAssuranceLevel']>>['data']

/**
 * Si la sesión salió de una liga del correo. Supabase anota en el token con qué se
 * entró; en esta app la única otra entrada es la contraseña. Sin nada anotado no se
 * supone que fue una liga: dejaría a esa persona dando vueltas.
 */
function entroConLiga(metodos: NonNullable<Niveles>['currentAuthenticationMethods'] | undefined): boolean {
  const nombres = (metodos ?? []).map((m) => (typeof m === 'string' ? m : m.method))
  return nombres.length > 0 && !nombres.includes('password')
}

/**
 * Si esta petición tiene que pasar antes por `/mfa`.
 *
 * Los dos niveles de Supabase dicen todo lo que hace falta saber, y sin tocar
 * la red: `currentLevel` es lo que trae el token de ESTA sesión, `nextLevel` es
 * hasta dónde podría llegar este usuario con los factores que ya tiene.
 *
 *   aal2 / aal2 → ya verificó en esta sesión. Pasa.
 *   aal1 / aal2 → tiene un factor y no lo ha usado todavía. A `/mfa`, sea cual
 *                 sea su rol: si te enrolaste, se te exige — también al
 *                 consultor que lo activó por su cuenta.
 *   aal1 / aal1 → no tiene ningún factor. Sólo aquí hace falta saber el rol, y
 *                 sólo si es `cliente`, además, qué es dentro de su empresa.
 *
 * ⚠️ El orden importa por costo: la consulta a `usuarios` es lo último y sólo la
 * pagan las cuentas sin segundo factor. Ponerla arriba sería una consulta a la
 * base **en cada navegación de cada usuario**, y el proxy corre antes de pintar
 * un solo píxel.
 */
async function faltaSegundoFactor(
  supabase: ReturnType<typeof createServerClient<Database>>,
  usuarioId: string,
  niveles: Niveles,
): Promise<boolean> {
  if (niveles?.currentLevel === 'aal2') return false
  if (niveles?.nextLevel === 'aal2') return true

  const { data: perfil, error } = await supabase
    .from('usuarios')
    .select('rol')
    .eq('id', usuarioId)
    .maybeSingle()

  // Sin perfil todavía —o sin poder leerlo— no se inventa un rol. La cuenta
  // pasa, pero no ve nada: el RLS no le da ninguna organización mientras nadie
  // se la asigne. Cerrarle el paso aquí, en cambio, dejaría a un usuario recién
  // creado atrapado en `/mfa` sin nada que enrolar que le sirviera.
  if (error || !perfil) return false

  // El administrador de una empresa cliente también [F06·B1]. Una consulta más,
  // que el personal de la firma no paga. Si falla, pasa sin ver nada: el candado
  // de verdad es la base, que sin `aal2` no le devuelve ningún dato.
  if (perfil.rol === 'cliente') {
    const { data: acceso } = await supabase.rpc('cliente_mi_acceso').maybeSingle()
    return acceso?.falta_segundo_factor === true
  }

  return exigeMfa(perfil.rol)
}

/**
 * Qué NO pasa por el guard de sesión.
 *
 * ⚠️ **Los archivos de la PWA tienen que quedar fuera.** Si `/sw.js` entra aquí,
 * un visitante sin sesión lo pide, el guard lo manda a `/login` y el navegador
 * recibe HTML donde esperaba JavaScript. Da dos errores que no se parecen en
 * nada a su causa:
 *
 *     SecurityError: ... script resource is behind a redirect, which is disallowed
 *     Uncaught SyntaxError: Unexpected token '<'
 *
 * El efecto real es que **el service worker no se registra en la pantalla de
 * login**: en un primer arranque la capa offline no existe hasta que el usuario
 * entra y la página vuelve a registrarlo. Lo mismo con `manifest.json`, que es
 * lo que el navegador lee para ofrecer instalar la app.
 *
 * ⚠️ Al agregar un archivo generado a `public/`, hay que sumarlo a esta lista.
 * `worker-*` y `swe-worker-*` van por separado a propósito: los dos patrones se
 * anclan al inicio de la ruta, así que `worker-.*` no cubre a `swe-worker-*`.
 *
 * `fallback-*` es el módulo que el plugin genera para la pantalla de respaldo
 * sin conexión, y lo carga el propio `sw.js` con `importScripts`. Si el guard lo
 * redirigiera, **la instalación entera del service worker fallaría** — no sólo
 * la pantalla de respaldo: la app se quedaría sin capa offline y sin ningún
 * error que apunte a esta lista.
 *
 * `monitoring` es el túnel de Sentry: va sin sesión a propósito (ver
 * `next.config.mjs`). Los dos cambios se hacen juntos SIEMPRE.
 *
 * `api/cron` queda fuera porque lo dispara Vercel, no un navegador: llega sin
 * sesión y el guard lo mandaría a `/login`, así que la tarea nunca correría. Se
 * autentica sola con `CRON_SECRET`. El resto de `/api` sí pasa por aquí.
 *
 * `~offline` es la pantalla de respaldo del service worker (ver
 * `next.config.mjs`): se pinta **cuando no hay red**, así que no puede depender
 * de una sesión que en ese momento no se puede validar. Y el worker la precachea
 * pidiéndola por HTTP al instalarse: si el guard respondiera con la redirección
 * a `/login`, lo que quedaría guardado como pantalla de respaldo sería el login.
 *
 * `c/` y `api/cuestionarios/enviar` son los cuestionarios públicos
 * [TW-CESARROEL · B2]: los contesta el personal del cliente desde un link o un
 * código, **sin cuenta**. Su seguridad es el token, que la página y la API
 * resuelven en el servidor contra su hash. ⚠️ Va `c/` **con la barra**: `c` a
 * secas, anclado al inicio, dejaría sin guard a `/cartera`, `/cumplimiento`,
 * `/capacitacion` y `/contrasena`. Y sólo `enviar` de la API: lo que B3 ponga
 * bajo `/api/cuestionarios/` para el panel sí pasa por el guard.
 * [B3] `c$` es `/c` exacta, donde se teclea el código de la Guía III: con el `$`
 * no alcanza a `/cartera` ni a `/cumplimiento/cuestionarios` (el panel de
 * Summit, que sí pide sesión).
 *
 * ⚠️ Toda ruta pública nueva se suma a esta lista **en el mismo commit que la
 * crea**, no después.
 */
export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|manifest.json|monitoring|api/cron|api/cuestionarios/enviar|c/|c$|~offline|sw\\.js|workbox-.*\\.js|worker-.*\\.js|swe-worker-.*\\.js|fallback-.*\\.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|js\\.map)$).*)',
  ],
}
