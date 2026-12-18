import { notFound } from 'next/navigation'
import { Aviso } from '@/components/ui'
import MarcoResultados, { ErrorLectura } from '@/components/cuestionarios/informes/MarcoResultados'
import MesaImpresion from '@/components/cuestionarios/informes/MesaImpresion'
import { datosInformeCentro } from '@/lib/cuestionarios/informes/documentos'
import type { ResultadoDatosCentro } from '@/lib/cuestionarios/informes/documentos'
import { leerBaseInforme, leerResultadosGr3 } from '@/lib/cuestionarios/informes/lecturas'
import type { BaseInforme, ResultadosGr3 } from '@/lib/cuestionarios/informes/lecturas'
import { TEXTOS_INFORMES } from '@/lib/cuestionarios/informes/textos'
import { mensajeDeError } from '@/lib/supabase/errores'

/**
 * `/cumplimiento/cuestionarios/[id]/informe` — el informe del centro de
 * trabajo de la Guía III para César Roel [TW-CESARROEL · B4, D5, D11].
 *
 * Sólo con la aplicación **cerrada**, 5 respuestas o más y para un socio (lo
 * que deja `cuest_respuestas_gr3`). El documento es un componente aparte
 * (`InformeCentroTrabajo`) que recibe los datos ya filtrados: el portal del
 * cliente lo podrá montar sin este panel (D14).
 */
export const dynamic = 'force-dynamic'

const MOTIVOS: Record<Exclude<ResultadoDatosCentro, { ok: true }>['motivo'], string> = {
  no_cerrada: 'El informe del centro de trabajo sólo se genera con la aplicación cerrada.',
  menos_de_5: TEXTOS_INFORMES.menosDeCinco,
  no_es_gr3: 'Esta aplicación no es de la Guía III.',
}

export default async function PaginaInformeCentro({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  let base: BaseInforme | null
  let gr3: ResultadosGr3 | null = null
  try {
    base = await leerBaseInforme(id)
    if (base?.aplicacion.identidad === 'anonimo') gr3 = await leerResultadosGr3(base)
  } catch (e) {
    return <ErrorLectura aplicacionId={id} motivo={mensajeDeError(e)} />
  }
  if (!base || base.aplicacion.identidad !== 'anonimo' || !gr3) notFound()

  const a = base.aplicacion
  const titulo = TEXTOS_INFORMES.tituloCentro
  if (!gr3.permitido) {
    return (
      <MarcoResultados aplicacionId={a.id} titulo={titulo}>
        <Aviso tono="info">Los resultados de la Guía III sólo los ven los socios.</Aviso>
      </MarcoResultados>
    )
  }

  const r = datosInformeCentro({
    definicion: base.definicion,
    organizacion: base.organizacion,
    estado: a.estado,
    totalConvocado: a.total_convocado,
    periodoInicio: a.periodo_inicio,
    periodoFin: a.periodo_fin,
    // Abierta, `leerResultadosGr3` no lee filas: `datosInformeCentro` responde «no_cerrada».
    informe: gr3.cerrada ? gr3.informe : { publicable: false },
  })

  return (
    <MarcoResultados aplicacionId={a.id} titulo={titulo} meta={<span>{base.organizacion}</span>} ancho={1100}>
      {r.ok ? (
        <MesaImpresion documento={{ tipo: 'centro', datos: r.datos }} tituloVentana={titulo} />
      ) : (
        <Aviso tono="info">{MOTIVOS[r.motivo]}</Aviso>
      )}
    </MarcoResultados>
  )
}
