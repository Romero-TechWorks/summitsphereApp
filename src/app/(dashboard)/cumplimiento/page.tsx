import { Suspense } from 'react'
import Link from 'next/link'
import PantallaCumplimiento from '@/components/cumplimiento/PantallaCumplimiento'
import Skeleton from '@/components/ui/Skeleton'

/**
 * `/cumplimiento` — la matriz de obligaciones, el recorrido de campo y la
 * biblioteca de NOMs [F05·B1].
 *
 * ⚠️ El `<Suspense>` **no es opcional**: la pantalla lee la pestaña y el cliente
 * del query string con `useSearchParams()`, y sin un límite de suspense
 * `npm run build` falla. Mismo motivo que `/sistemas`.
 */
export default function Pagina() {
  return (
    <>
      <EnlaceCuestionarios />
      <Suspense fallback={<Cargando />}>
        <PantallaCumplimiento />
      </Suspense>
    </>
  )
}

/**
 * La entrada al panel de cuestionarios NOM-035 [TW-CESARROEL · B3]. Va aquí,
 * por fuera de la pantalla, para no rehacerla. `prefetch={false}`: el panel no
 * debe acabar en la caché del teléfono sin que nadie lo abra.
 */
function EnlaceCuestionarios() {
  return (
    <div className="contenido-pagina" style={{ paddingBottom: 0, display: 'flex', justifyContent: 'flex-end' }}>
      <Link
        href="/cumplimiento/cuestionarios"
        prefetch={false}
        style={{ fontSize: 13, fontWeight: 600, color: 'var(--cyan-tinta)', textDecoration: 'none' }}
      >
        Cuestionarios NOM-035 (Guías I y III) →
      </Link>
    </div>
  )
}

function Cargando() {
  return (
    <div className="contenido-pagina" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Skeleton alto={36} ancho="45%" />
      {[0, 1, 2, 3].map((i) => <Skeleton key={i} alto={44} radio={4} />)}
    </div>
  )
}
