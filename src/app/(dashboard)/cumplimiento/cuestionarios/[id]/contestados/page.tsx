import { notFound } from 'next/navigation'
import { Aviso } from '@/components/ui'
import MarcoResultados, { ErrorLectura } from '@/components/cuestionarios/informes/MarcoResultados'
import MesaImpresion from '@/components/cuestionarios/informes/MesaImpresion'
import { leerBaseInforme, leerResultadosGr1 } from '@/lib/cuestionarios/informes/lecturas'
import type { BaseInforme, ResultadosGr1 } from '@/lib/cuestionarios/informes/lecturas'
import { mensajeDeError } from '@/lib/supabase/errores'
import { cargarContestados } from './acciones'

/**
 * `/cumplimiento/cuestionarios/[id]/contestados` — el SGI-F-RH-24 lleno de
 * cada persona, para el expediente de Summit [TW-CESARROEL · B4, D8, D12].
 *
 * ⚠️ **Sólo el lector de la Guía I** (comprobado en el servidor); cualquier
 * otro recibe un 404, aunque llame la URL directo. La persona se elige en la
 * pantalla, nunca en la URL; al navegador sólo llegan los nombres, y las
 * respuestas de quien se elija (o de todas) con `cargarContestados`.
 */
export const dynamic = 'force-dynamic'

export default async function PaginaContestados({ params }: { params: Promise<{ id: string }> }) {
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

  const titulo = 'Cuestionarios contestados · Guía I'
  return (
    <MarcoResultados aplicacionId={base.aplicacion.id} titulo={titulo} meta={<span>{base.organizacion}</span>} ancho={1100}>
      {gr1.personas.length === 0 ? (
        <Aviso tono="info">Todavía no contesta nadie.</Aviso>
      ) : (
        <MesaImpresion
          documento={{
            tipo: 'contestados',
            definicion: base.definicion,
            catalogos: base.aplicacion.catalogos,
            // Sólo id y nombre: las respuestas viajan con `cargar`, de quien se elija.
            personas: gr1.personas.map((p) => ({ id: p.id, nombre: p.nombre })),
            cargar: cargarContestados.bind(null, base.aplicacion.id),
          }}
          tituloVentana={base.definicion.codigoFormato}
        />
      )}
    </MarcoResultados>
  )
}
