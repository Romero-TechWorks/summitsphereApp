'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Tarjeta } from '@/components/cuestionarios/MarcoCuestionario'
import { normalizarCodigo } from '@/lib/cuestionarios/codigos'
import { textosCodigos } from '@/lib/cuestionarios/textosCodigos'
import { vigilarCacheCuestionario } from './[token]/limpiarCache'

/**
 * El campo «Escriba su código» [TW-CESARROEL · B3].
 *
 * ⚠️ El código no se manda en un formulario GET (quedaría en `/c?codigo=…`, en
 * el historial y en los registros): el campo no tiene `name` y la navegación la
 * hace el router a `/c/<canónico>`, igual que el QR.
 */
export default function TeclearCodigo() {
  const t = textosCodigos.teclear
  const router = useRouter()
  const [texto, setTexto] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [yendo, setYendo] = useState(false)

  useEffect(() => vigilarCacheCuestionario(), [])

  const continuar = (e: React.FormEvent) => {
    e.preventDefault()
    const canonico = normalizarCodigo(texto)
    if (!canonico) {
      setError(t.invalido)
      return
    }
    setError(null)
    setYendo(true)
    router.push(`/c/${canonico}`)
  }

  return (
    <Tarjeta destacada>
      <h1 style={{ fontSize: 22, margin: '0 0 6px' }}>{t.titulo}</h1>
      <p style={{ margin: '0 0 16px', color: 'var(--texto-dim)', fontSize: 15 }}>{t.explicacion}</p>
      <form onSubmit={continuar} noValidate>
        <label htmlFor="codigo-cuestionario" style={{ display: 'block', fontWeight: 600, marginBottom: 6 }}>
          {t.etiquetaCampo}
        </label>
        <input
          id="codigo-cuestionario"
          value={texto}
          onChange={(e) => { setTexto(e.target.value); setError(null) }}
          placeholder={t.ejemplo}
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          inputMode="text"
          maxLength={40}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'codigo-error' : undefined}
          style={{
            width: '100%',
            fontSize: 22,
            letterSpacing: '.08em',
            fontFamily: 'ui-monospace, Menlo, Consolas, monospace',
            padding: '12px 14px',
            border: `1px solid ${error ? 'var(--error)' : 'var(--borde-fuerte)'}`,
            borderRadius: 10,
            background: 'var(--superficie)',
            color: 'var(--texto)',
            textTransform: 'uppercase',
          }}
        />
        {error && (
          <p id="codigo-error" role="alert" style={{ color: 'var(--error)', margin: '8px 0 0', fontSize: 15 }}>{error}</p>
        )}
        <button
          type="submit"
          disabled={yendo}
          style={{
            marginTop: 16,
            width: '100%',
            minHeight: 54,
            fontSize: 18,
            fontWeight: 700,
            borderRadius: 12,
            border: 'none',
            background: yendo ? 'var(--superficie-3)' : 'var(--verde)',
            color: yendo ? 'var(--texto-dim)' : 'var(--sobre-acento)',
            cursor: yendo ? 'wait' : 'pointer',
          }}
        >
          {t.boton}
        </button>
      </form>
    </Tarjeta>
  )
}
