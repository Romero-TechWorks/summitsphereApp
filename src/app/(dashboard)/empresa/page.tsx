import { Suspense } from 'react'
import PantallaEmpresa from '@/components/empresa/PantallaEmpresa'
import Skeleton from '@/components/ui/Skeleton'

/**
 * `/empresa` — la pantalla de la gente de una empresa cliente [F06·B2].
 *
 * ⚠️ El `<Suspense>` no es opcional: la pestaña sale del query string, y sin él
 * `npm run build` falla.
 */
export default function Pagina() {
  return (
    <Suspense fallback={<Cargando />}>
      <PantallaEmpresa />
    </Suspense>
  )
}

function Cargando() {
  return (
    <div className="contenido-pagina" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Skeleton alto={36} ancho="45%" />
      {[0, 1, 2].map((i) => <Skeleton key={i} alto={44} radio={4} />)}
    </div>
  )
}
