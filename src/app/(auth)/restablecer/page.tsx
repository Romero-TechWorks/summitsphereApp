'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useEnLinea } from '@/lib/offline/estado'
import MarcoAcceso from '@/components/auth/MarcoAcceso'
import FormularioContrasena from '@/components/cuenta/FormularioContrasena'
import Aviso from '@/components/ui/Aviso'
import Button from '@/components/ui/Button'

type Modo = 'cargando' | 'liga' | 'formulario' | 'guardada' | 'sin-liga'

/**
 * `/restablecer` — **usar la liga** del correo y poner la contraseña [F06·B2].
 *
 * ⚠️ **La liga sólo se gasta al pulsar el botón.** Los filtros de correo abren las ligas
 * para revisarlas: si se usara al abrir la página, llegaría gastada.
 *
 * ⚠️ El código viene detrás de un `#` (`/restablecer#token_hash=…`): esa parte no llega a
 * ningún servidor. Se lee, y se quita de la barra enseguida para que tampoco quede en el
 * historial ni en los reportes de errores.
 *
 * Con la liga usada, `src/proxy.ts` no deja ir a otra parte. Al guardar se sale: con la
 * contraseña nueva se entra por `/login`, como siempre.
 */
export default function PaginaRestablecer() {
  const enLinea = useEnLinea()
  const [modo, setModo] = useState<Modo>('cargando')
  const [correo, setCorreo] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pedirOtra, setPedirOtra] = useState(false)
  const [abriendo, setAbriendo] = useState(false)
  const liga = useRef<string | null>(null)

  const preparar = useCallback(async () => {
    const codigo = new URLSearchParams(window.location.hash.slice(1)).get('token_hash')
    if (codigo) {
      liga.current = codigo
      // La de `History`, no `history.replaceState`: Next, la PWA y Sentry envuelven ésa y
      // apuntarían la dirección que se está quitando.
      History.prototype.replaceState.call(window.history, window.history.state, '', window.location.pathname)
      setError(null)
      setPedirOtra(false)
    }
    if (liga.current) {
      setModo('liga')
      return
    }
    // Sin código, sólo se sigue si la liga ya se usó en este aparato.
    const supabase = createClient()
    const { data: { session } } = await supabase.auth.getSession()
    const { data: niveles } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    const metodos = (niveles?.currentAuthenticationMethods ?? []).map((m) => (typeof m === 'string' ? m : m.method))
    setCorreo(session?.user.email ?? null)
    setModo(session && metodos.length > 0 && !metodos.includes('password') ? 'formulario' : 'sin-liga')
  }, [])

  useEffect(() => {
    // Lee la dirección y la sesión, que están fuera de React, al montar y si se abre otra
    // liga en esta misma pestaña: entonces sólo cambia lo que va detrás del `#`.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void preparar()
    const otraLiga = () => void preparar()
    window.addEventListener('hashchange', otraLiga)
    return () => window.removeEventListener('hashchange', otraLiga)
  }, [preparar])

  async function usar() {
    if (!liga.current) return
    setError(null)
    setAbriendo(true)
    try {
      const { error: fallo } = await createClient().auth.verifyOtp({ type: 'recovery', token_hash: liga.current })
      if (!fallo) {
        // Carga completa: el guard ve la sesión nueva y decide si toca `/mfa` o volver aquí.
        window.location.replace('/')
        return
      }
      const p = problemaAlUsar(fallo)
      setError(p.texto)
      setPedirOtra(p.otra)
    } catch {
      setError(SIN_SERVIDOR)
    }
    setAbriendo(false)
  }

  async function guardada() {
    setModo('guardada')
    await createClient().auth.signOut({ scope: 'local' })
  }

  async function salir(destino: '/login' | '/recuperar') {
    await createClient().auth.signOut({ scope: 'local' })
    window.location.replace(destino)
  }

  if (modo === 'guardada') {
    return (
      <MarcoAcceso titulo="Contraseña guardada" bajada="Tus otras sesiones se cerraron">
        <p role="status" style={{ margin: 0 }}>Entra con tu contraseña nueva.</p>
        <Button variante="primario" onClick={() => void salir('/login')} style={{ width: '100%' }}>Entrar</Button>
      </MarcoAcceso>
    )
  }

  if (modo === 'formulario') {
    return (
      <MarcoAcceso
        titulo="Tu contraseña nueva"
        bajada={correo ? `Para la cuenta ${correo}` : 'Pon una que sólo tú conozcas'}
        pie={<Button variante="fantasma" tamano="sm" onClick={() => void salir('/login')}>Salir sin cambiarla</Button>}
      >
        {!enLinea && <Aviso tono="advertencia">Sin conexión. Para guardarla necesitas internet.</Aviso>}
        <FormularioContrasena
          alTerminar={() => void guardada()}
          siEsLaMisma="Ésa ya es tu contraseña. Sal y entra con ella, o escribe otra."
        />
      </MarcoAcceso>
    )
  }

  return (
    <MarcoAcceso
      titulo="Contraseña nueva"
      bajada="Con la liga que te llegó por correo"
      pie={<Button variante="fantasma" tamano="sm" onClick={() => window.location.replace('/login')}>Ir a la entrada</Button>}
    >
      {!enLinea && <Aviso tono="advertencia">Sin conexión. Para usar la liga necesitas internet.</Aviso>}
      {modo === 'cargando' && <p style={{ margin: 0, color: 'var(--texto-dim)' }}>Preparando…</p>}
      {modo === 'sin-liga' && (
        <>
          <p style={{ margin: 0 }}>
            Para poner una contraseña nueva, abre completa la liga que te llegó por correo, o pide otra.
          </p>
          <Button variante="primario" onClick={() => window.location.replace('/recuperar')} style={{ width: '100%' }}>Pedir una liga</Button>
        </>
      )}
      {modo === 'liga' && (
        <>
          {error ? <Aviso tono="error">{error}</Aviso> : <p style={{ margin: 0 }}>Pulsa para seguir. La liga sirve una sola vez.</p>}
          {pedirOtra ? (
            <Button variante="primario" onClick={() => void salir('/recuperar')} style={{ width: '100%' }}>Pedir otra liga</Button>
          ) : (
            <Button variante="primario" cargando={abriendo} disabled={!enLinea} onClick={() => void usar()} style={{ width: '100%' }}>
              Poner mi contraseña
            </Button>
          )}
        </>
      )}
    </MarcoAcceso>
  )
}

const SIN_SERVIDOR = 'No hay conexión con el servidor. Revisa tu internet y vuelve a pulsar.'

function problemaAlUsar(fallo: { status?: number; code?: string }): { texto: string; otra: boolean } {
  if (!fallo.status || fallo.status > 500) return { texto: SIN_SERVIDOR, otra: false }
  if (fallo.code === 'user_banned') return { texto: 'Esta cuenta está dada de baja. Pregunta a la administración de Summit o de tu empresa.', otra: false }
  if (fallo.code === 'over_request_rate_limit') return { texto: 'Hubo demasiados intentos desde esta conexión. Espera unos minutos y vuelve a pulsar.', otra: false }
  if (fallo.status === 500) {
    return {
      texto: 'Todavía no se puede abrir esta cuenta. Espera un minuto y vuelve a pulsar. Si sigue igual, su acceso está cortado: pídeselo al administrador de tu empresa o, si tú la administras, a Summit.',
      otra: false,
    }
  }
  return { texto: 'Esta liga ya se usó, venció o pediste otra después. Sirve sólo la última que te llegó.', otra: true }
}
