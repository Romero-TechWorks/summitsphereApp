'use client'

import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useEnLinea } from '@/lib/offline/estado'
import MarcoAcceso from '@/components/auth/MarcoAcceso'
import Turnstile from '@/components/auth/Turnstile'
import Aviso from '@/components/ui/Aviso'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'

/**
 * `/recuperar` — **pedir la liga** de «Olvidé mi contraseña» [F06·B2].
 *
 * El correo lo manda Supabase, con la plantilla de `docs/09` (`J06`). La liga abre
 * `/restablecer`.
 *
 * ⚠️ **La respuesta es la misma exista o no la cuenta.** Supabase contesta igual, menos en
 * dos casos que sólo le pasan a una cuenta que existe: el tope de correos (429) y no poder
 * mandarlo (500, también justo después de cambiarle el correo). Los dos caen en el mismo
 * aviso, que ya dice qué hacer si no llega. Si agregas un mensaje, que no dependa de la cuenta.
 */
export default function PaginaRecuperar() {
  const enLinea = useEnLinea()
  const [correo, setCorreo] = useState('')
  const [enviado, setEnviado] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pidiendo, setPidiendo] = useState(false)
  const [token, setToken] = useState<string | null>(null)
  const [reinicio, setReinicio] = useState(0)

  async function pedir(evento: React.FormEvent) {
    evento.preventDefault()
    setError(null)
    setPidiendo(true)
    const limpio = correo.trim()
    try {
      const { error: fallo } = await createClient().auth.resetPasswordForEmail(limpio, token ? { captchaToken: token } : undefined)
      const problema = fallo ? problemaAlPedir(fallo) : null
      if (problema) setError(problema)
      else setEnviado(limpio)
    } catch {
      setError(SIN_SERVIDOR)
    } finally {
      // Un token de Turnstile sirve una vez.
      setReinicio((n) => n + 1)
      setToken(null)
      setPidiendo(false)
    }
  }

  const regresar = <Link href="/login" style={{ padding: '6px 8px', fontSize: 13, color: 'var(--texto)' }}>Regresar a la entrada</Link>

  if (enviado) {
    return (
      <MarcoAcceso titulo="Revisa tu correo" bajada="La liga sirve una sola vez" pie={regresar}>
        <p role="status" style={{ margin: 0, overflowWrap: 'anywhere' }}>
          Si <strong>{enviado}</strong> tiene una cuenta, le va a llegar una liga para poner una contraseña nueva.
        </p>
        <p style={{ margin: 0 }}>
          ¿No llega en cinco minutos? Busca en el correo no deseado, revisa que lo hayas escrito bien y pide otra. Si
          tampoco llega, pídele ayuda a la administración de Summit.
        </p>
        <Button onClick={() => setEnviado(null)} style={{ width: '100%' }}>Pedir otra</Button>
      </MarcoAcceso>
    )
  }

  return (
    <MarcoAcceso titulo="Olvidé mi contraseña" bajada="Te mandamos una liga para poner una nueva" pie={regresar}>
      <form onSubmit={pedir} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Input
          etiqueta="Correo con el que entras"
          type="email"
          required
          maxLength={254}
          autoComplete="username"
          value={correo}
          onChange={(e) => setCorreo(e.target.value)}
        />
        {!enLinea && <Aviso tono="advertencia">Sin conexión. Para pedir la liga necesitas internet.</Aviso>}
        {error && <Aviso tono="error">{error}</Aviso>}
        <Turnstile alCambiarToken={setToken} reinicio={reinicio} />
        <Button type="submit" variante="primario" cargando={pidiendo} disabled={!enLinea} style={{ width: '100%' }}>
          Mandarme la liga
        </Button>
      </form>
    </MarcoAcceso>
  )
}

const SIN_SERVIDOR = 'No hay conexión con el servidor. Revisa tu internet y vuelve a intentarlo.'

/** Lo que se puede decir sin contar si la cuenta existe. `null`: el aviso de siempre. */
function problemaAlPedir(fallo: { status?: number; code?: string; message: string }): string | null {
  if (fallo.code === 'captcha_failed' || /captcha/i.test(fallo.message)) {
    return 'La comprobación de seguridad no se pudo validar. Espera a que termine y vuelve a intentarlo; si sigue, recarga la página.'
  }
  if (fallo.code === 'over_request_rate_limit') return 'Se pidieron demasiadas ligas desde esta conexión. Espera unos minutos y vuelve a intentarlo.'
  if (fallo.code === 'validation_failed' || fallo.code === 'email_address_invalid') return 'Ese correo no parece válido. Revísalo.'
  if (!fallo.status || fallo.status > 500) return SIN_SERVIDOR
  return null
}
