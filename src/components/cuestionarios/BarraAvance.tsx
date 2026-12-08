import type { Avance } from '@/lib/cuestionarios/flujo'
import { textosPantalla } from './textosPantalla'

/** Barra de avance, pegada arriba al hacer scroll [TW-CESARROEL · B2]. */
export default function BarraAvance({ avance }: { avance: Avance }) {
  return (
    <div
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 5,
        background: 'var(--fondo)',
        padding: '10px 0',
        marginBottom: 8,
      }}
    >
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={avance.total}
        aria-valuenow={avance.contestadas}
        aria-label={textosPantalla.avance(avance.contestadas, avance.total)}
        style={{ height: 10, borderRadius: 5, background: 'var(--superficie-3)', overflow: 'hidden' }}
      >
        <div style={{ width: `${avance.porcentaje}%`, height: '100%', background: 'var(--verde)', transition: 'width 0.2s' }} />
      </div>
      <p style={{ fontSize: 13.5, color: 'var(--texto-dim)', marginTop: 4, textAlign: 'right' }}>
        {textosPantalla.avance(avance.contestadas, avance.total)}
      </p>
    </div>
  )
}
