import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Aviso, Badge } from '@/components/ui'
import MarcoResultados, { ErrorLectura } from '@/components/cuestionarios/informes/MarcoResultados'
import { PanelGr1, PanelGr3 } from '@/components/cuestionarios/informes/PanelResultados'
import { etiquetaEstado, nombreCuestionario } from '@/components/cuestionarios/panel/etiquetas'
import { leerBaseInforme, leerResultadosGr1, leerResultadosGr3 } from '@/lib/cuestionarios/informes/lecturas'
import type { BaseInforme, ResultadosGr1, ResultadosGr3 } from '@/lib/cuestionarios/informes/lecturas'
import { alcanzaMinimo } from '@/lib/cuestionarios/informes/minimo'
import { participacionPct, porcentajeTexto } from '@/lib/cuestionarios/informes/formato'
import { TEXTOS_INFORMES } from '@/lib/cuestionarios/informes/textos'
import { mensajeDeError } from '@/lib/supabase/errores'

/**
 * `/cumplimiento/cuestionarios/[id]/resultados` — el panel de resultados, con
 * la marca de Summit [TW-CESARROEL · B4]. Participación y Guía I: abierta o cerrada.
 *
 * - Guía III: sólo socios (`cuest_respuestas_gr3`), sólo con la aplicación
 *   CERRADA (abierta: sólo participación; lo decide `leerResultadosGr3` en el
 *   servidor, B4 it. 2) y sólo agregados de 5 o
 *   más respuestas (`informes/minimo.ts`). Con menos de 5 no se muestra nada,
 *   ni el número exacto de respuestas.
 * - Guía I: la sección con nombres **sólo existe para su lector**; para los
 *   demás, la lectura ni se hace (`leerResultadosGr1`) y aquí no se menciona.
 *
 * Server Component con la sesión: nada de esto va a React Query ni a la caché
 * (`NetworkOnly` + `LimpiarCachePanel` del layout).
 */
export const dynamic = 'force-dynamic'

export default async function PaginaResultados({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  let base: BaseInforme | null
  let gr3: ResultadosGr3 | null = null
  let gr1: ResultadosGr1 | null = null
  try {
    base = await leerBaseInforme(id)
    if (base?.aplicacion.identidad === 'anonimo') gr3 = await leerResultadosGr3(base)
    if (base?.aplicacion.identidad === 'nominativo') gr1 = await leerResultadosGr1(base)
  } catch (e) {
    return <ErrorLectura aplicacionId={id} motivo={mensajeDeError(e)} />
  }
  if (!base) notFound()

  const a = base.aplicacion
  const e = etiquetaEstado(a.estado)
  const contestaron = base.avance?.contestaron ?? 0
  const esGr3 = a.identidad === 'anonimo'
  // En la Guía III, con menos de 5 no se dice cuántos (ni «hay 3»).
  const mostrarConteo = !esGr3 || alcanzaMinimo(contestaron)
  const pct = participacionPct(contestaron, a.total_convocado)

  return (
    <MarcoResultados
      aplicacionId={a.id}
      titulo={`Resultados · ${nombreCuestionario(a.definicion_id)}`}
      meta={<><span>{base.organizacion}</span><Badge tono={e.tono}>{e.texto}</Badge></>}
    >
      <section style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <Cifra titulo="Convocados" valor={a.estado === 'borrador' ? '—' : String(a.total_convocado)} />
        <Cifra titulo="Contestaron" valor={mostrarConteo ? String(contestaron) : 'Menos de 5'} />
        <Cifra titulo="Participación" valor={mostrarConteo && pct !== null ? porcentajeTexto(pct) : '—'} />
      </section>

      {gr3 && !gr3.permitido && (
        <Aviso tono="info">Los resultados de la Guía III sólo los ven los socios.</Aviso>
      )}
      {gr3?.permitido && !gr3.cerrada && <Aviso tono="info">{TEXTOS_INFORMES.soloCerrada}</Aviso>}
      {gr3?.permitido && gr3.cerrada && !gr3.informe.publicable && <Aviso tono="info">{TEXTOS_INFORMES.menosDeCinco}</Aviso>}
      {gr3?.permitido && gr3.cerrada && gr3.informe.publicable && (
        <>
          <PanelGr3 informe={gr3.informe} />
          {a.estado === 'cerrada' ? (
            <div>
              <Link href={`/cumplimiento/cuestionarios/${a.id}/informe`} prefetch={false} style={{ fontWeight: 600 }}>
                Informe del centro de trabajo (para César Roel) →
              </Link>
            </div>
          ) : (
            <p style={{ margin: 0, fontSize: 13, color: 'var(--texto-dim)' }}>
              El informe del centro de trabajo se genera cuando la aplicación esté cerrada.
            </p>
          )}
        </>
      )}

      {gr1?.permitido && (
        <>
          <PanelGr1 personas={gr1.personas} />
          <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
            <Link href={`/cumplimiento/cuestionarios/${a.id}/constancias`} prefetch={false} style={{ fontWeight: 600 }}>
              Constancias de canalización →
            </Link>
            <Link href={`/cumplimiento/cuestionarios/${a.id}/contestados`} prefetch={false} style={{ fontWeight: 600 }}>
              Cuestionarios contestados (expediente) →
            </Link>
          </div>
        </>
      )}
    </MarcoResultados>
  )
}

function Cifra({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div style={{ padding: '10px 14px', border: '1px solid var(--borde)', borderRadius: 8, background: 'var(--superficie)', minWidth: 140 }}>
      <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '.06em', color: 'var(--texto-dim)' }}>{titulo}</div>
      <div style={{ fontSize: 22, fontWeight: 600 }}>{valor}</div>
    </div>
  )
}
