import { notFound } from 'next/navigation'
import { Aviso } from '@/components/ui'
import MarcoResultados, { ErrorLectura } from '@/components/cuestionarios/informes/MarcoResultados'
import MesaImpresion from '@/components/cuestionarios/informes/MesaImpresion'
import { datosConstancias } from '@/lib/cuestionarios/informes/documentos'
import { leerBaseInforme, leerResultadosGr1 } from '@/lib/cuestionarios/informes/lecturas'
import type { BaseInforme, ResultadosGr1 } from '@/lib/cuestionarios/informes/lecturas'
import { TEXTOS_INFORMES } from '@/lib/cuestionarios/informes/textos'
import { mensajeDeError } from '@/lib/supabase/errores'

/**
 * `/cumplimiento/cuestionarios/[id]/constancias` — constancias de canalización
 * de la Guía I [TW-CESARROEL · B4, D8, D12].
 *
 * ⚠️ **Sólo el lector de la Guía I** (`cuest_soy_lector_gr1`, comprobado en el
 * servidor por `leerResultadosGr1`). Cualquier otro recibe un 404, aunque
 * llame la URL directo. La persona se elige en la pantalla, nunca en la URL.
 */
export const dynamic = 'force-dynamic'

export default async function PaginaConstancias({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  let base: BaseInforme | null
  let gr1: ResultadosGr1 | null = null
  try {
    base = await leerBaseInforme(id)
    if (base?.aplicacion.identidad === 'nominativo') gr1 = await leerResultadosGr1(base)
  } catch (e) {
    return <ErrorLectura aplicacionId={id} motivo={mensajeDeError(e)} />
  }
  if (!base || !gr1 || !gr1.permitido) notFound()

  const constancias = datosConstancias(base.definicion, gr1.personas)
  const titulo = TEXTOS_INFORMES.tituloConstancia
  return (
    <MarcoResultados aplicacionId={base.aplicacion.id} titulo={titulo} meta={<span>{base.organizacion}</span>} ancho={1100}>
      {constancias.length === 0 ? (
        <Aviso tono="info">Nadie requiere valoración clínica: no hay constancias que imprimir.</Aviso>
      ) : (
        <MesaImpresion documento={{ tipo: 'constancias', organizacion: base.organizacion, constancias }} tituloVentana={titulo} />
      )}
    </MarcoResultados>
  )
}
