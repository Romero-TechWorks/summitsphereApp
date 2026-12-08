import Image from 'next/image'
import { textosPantalla } from './textosPantalla'

/**
 * El marco de las pantallas de cuestionario [TW-CESARROEL · B2, D4 v5].
 *
 * Logo del cliente arriba como logo principal, sobre una franja **blanca**: el
 * JPG trae fondo blanco y sobre `--fondo` se vería un recuadro. El de Summit,
 * chico en el pie. Colores de la app.
 *
 * No depende de la ruta ni de la sesión (D14): otra ruta —el portal del
 * cliente— lo monta igual.
 */
export default function MarcoCuestionario({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ minHeight: 'var(--vh-full)', display: 'flex', flexDirection: 'column', background: 'var(--fondo)', color: 'var(--texto)' }}>
      <header style={{ background: 'var(--superficie)', borderBottom: '1px solid var(--borde)' }}>
        <div style={{ maxWidth: 760, margin: '0 auto', padding: '14px 16px', display: 'flex', justifyContent: 'center' }}>
          <Image
            src="/cuestionarios/logo-cesar-roel.jpg"
            alt="César Roel Abogados"
            width={1000}
            height={245}
            priority
            style={{ width: '100%', maxWidth: 300, height: 'auto' }}
          />
        </div>
      </header>

      <main style={{ flex: 1, width: '100%', maxWidth: 760, margin: '0 auto', padding: '20px 12px 32px' }}>
        {children}
      </main>

      <footer style={{ borderTop: '1px solid var(--borde)', background: 'var(--superficie)' }}>
        <div style={{ maxWidth: 760, margin: '0 auto', padding: '10px 16px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontSize: 12.5, color: 'var(--texto-dim)' }}>
          <span>{textosPantalla.pie.plataforma}</span>
          <Image src="/cuestionarios/logo-summit-sphere.jpeg" alt="Summit-Sphere" width={36} height={36} style={{ width: 36, height: 36 }} />
        </div>
      </footer>
    </div>
  )
}

/** Una tarjeta blanca del contenido. */
export function Tarjeta({ children, destacada = false }: { children: React.ReactNode; destacada?: boolean }) {
  return (
    <section
      style={{
        background: 'var(--superficie)',
        border: `1px solid ${destacada ? 'var(--borde-fuerte)' : 'var(--borde)'}`,
        borderRadius: 12,
        padding: '18px 16px',
        marginBottom: 16,
      }}
    >
      {children}
    </section>
  )
}
