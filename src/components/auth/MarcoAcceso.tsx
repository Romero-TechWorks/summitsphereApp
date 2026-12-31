import type { ReactNode } from 'react'
import Logo from '@/components/ui/Logo'

/** El marco de las pantallas para recuperar el acceso [F06·B2]: el mismo aspecto que `/login`. */
export default function MarcoAcceso({
  titulo,
  bajada,
  children,
  pie,
}: {
  titulo: string
  bajada: string
  children: ReactNode
  pie?: ReactNode
}) {
  return (
    <div
      style={{
        minHeight: 'var(--vh-full)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        background: 'var(--fondo)',
      }}
    >
      <div style={{ width: '100%', maxWidth: 380 }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, marginBottom: 24 }}>
          <Logo size={52} sobre="claro" />
          <h1 className="display" style={{ fontSize: 30, color: 'var(--texto)', textAlign: 'center' }}>{titulo}</h1>
          <p style={{ fontSize: 13, color: 'var(--texto-dim)', textAlign: 'center' }}>{bajada}</p>
        </div>
        <div
          style={{
            background: 'var(--superficie)',
            border: '1px solid var(--borde)',
            borderRadius: 8,
            padding: 22,
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            fontSize: 14,
            lineHeight: 1.55,
            color: 'var(--texto)',
          }}
        >
          {children}
        </div>
        {pie && <div style={{ marginTop: 14, textAlign: 'center' }}>{pie}</div>}
      </div>
    </div>
  )
}
