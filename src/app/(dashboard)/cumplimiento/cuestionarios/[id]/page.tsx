import Link from 'next/link'
import { leerDetallePanel } from '@/lib/cuestionarios/lecturasPanel'
import { Catalogos } from '@/lib/cuestionarios/esquema'
import { estadoRetencion, hoyEnMexico } from '@/lib/cuestionarios/retencion'
import { formatDateOnly } from '@/lib/utils/dates'
import { mensajeDeError } from '@/lib/supabase/errores'
import { Aviso, Badge, EncabezadoPagina } from '@/components/ui'
import AccionesEstado from '@/components/cuestionarios/panel/AccionesEstado'
import CodigosGr3 from '@/components/cuestionarios/panel/CodigosGr3'
import PersonalGr1 from '@/components/cuestionarios/panel/PersonalGr1'
import { etiquetaEstado, nombreCuestionario, participacion } from '@/components/cuestionarios/panel/etiquetas'

/**
 * `/cumplimiento/cuestionarios/[id]` — una aplicación [TW-CESARROEL · B3].
 *
 * Avance con `cuest_avance` (sólo números). Resultados y documentos: en
 * `./resultados`, `./informe`, `./constancias` y `./contestados` [B4]. La
 * sección del personal de la Guía I **sólo aparece para su lector**
 * (`cuest_soy_lector_gr1`); a los demás ni se les menciona quién contestó.
 */
export const dynamic = 'force-dynamic'

export default async function PaginaAplicacion({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  let detalle
  try {
    detalle = await leerDetallePanel(id)
  } catch (e) {
    return (
      <div className="contenido-pagina">
        <Volver />
        <Aviso>No se pudo leer la aplicación: {mensajeDeError(e)}. Revisa la conexión y recarga.</Aviso>
      </div>
    )
  }
  if (!detalle) {
    return (
      <div className="contenido-pagina">
        <Volver />
        <Aviso>No se encontró la aplicación, o no es de una organización tuya.</Aviso>
      </div>
    )
  }

  const { aplicacion: a, avance: av } = detalle
  const e = etiquetaEstado(a.estado)
  const esGr1 = a.identidad === 'nominativo'
  const convocables = esGr1 ? av?.participantes ?? 0 : av?.codigos ?? 0
  const convocados = a.estado === 'borrador' ? convocables : a.total_convocado
  const pct = av && a.estado !== 'borrador' ? participacion(av.contestaron, a.total_convocado) : null
  const r = estadoRetencion(a.conservar_hasta, hoyEnMexico())
  const catalogos = Catalogos.safeParse(a.catalogos)
  const grupos = catalogos.success ? (catalogos.data.grupos ?? []) : []

  return (
    <div className="contenido-pagina" style={{ display: 'flex', flexDirection: 'column', gap: 22, maxWidth: 980 }}>
      <div>
        <Volver />
        <EncabezadoPagina
          titulo={nombreCuestionario(a.definicion_id)}
          meta={
            <>
              <span>{detalle.organizacion}</span>
              <Badge tono={e.tono}>{e.texto}</Badge>
              <span>Periodo: {formatDateOnly(a.periodo_inicio)} – {formatDateOnly(a.periodo_fin)}</span>
            </>
          }
        />
      </div>

      {r.tipo === 'vencida' && (
        <Aviso tono="error">
          El periodo de conservación venció el {formatDateOnly(a.conservar_hasta)} (5 años desde el cierre, D9). La app
          no borra nada sola: decide qué hacer con estos datos.
        </Aviso>
      )}
      {r.tipo === 'por_vencer' && (
        <Aviso tono="advertencia">
          Se conserva hasta el {formatDateOnly(a.conservar_hasta)} ({r.dias} día(s)). La app sólo avisa: no borra nada sola.
        </Aviso>
      )}

      <section style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <Cifra titulo="Convocados" valor={String(convocados)} nota={a.estado === 'borrador' ? (esGr1 ? 'personas cargadas' : 'códigos generados') : 'fijado al abrir'} />
        <Cifra titulo="Contestaron" valor={av ? String(av.contestaron) : '—'} />
        <Cifra titulo="Participación" valor={pct !== null ? `${pct}%` : '—'} />
        {!esGr1 && <Cifra titulo="Códigos usados" valor={av ? `${av.codigos_usados} de ${av.codigos}` : '—'} />}
        {a.conservar_hasta && <Cifra titulo="Conservar hasta" valor={formatDateOnly(a.conservar_hasta)} />}
      </section>

      {!detalle.puedoEditar && (
        <Aviso tono="info">Puedes ver el avance, pero no modificar los cuestionarios de esta organización.</Aviso>
      )}

      {detalle.puedoEditar && esGr1 && detalle.esLector && detalle.participantes && (
        <PersonalGr1
          aplicacionId={a.id}
          estado={a.estado}
          participantes={detalle.participantes}
          grupos={grupos}
        />
      )}

      {detalle.puedoEditar && !esGr1 && av && (
        <CodigosGr3 aplicacionId={a.id} estado={a.estado} codigos={av.codigos} usados={av.codigos_usados} />
      )}

      {detalle.puedoEditar && (
        <AccionesEstado
          key={`${a.estado}-${convocables}`}
          aplicacionId={a.id}
          estado={a.estado}
          identidad={a.identidad}
          convocables={convocables}
        />
      )}

      {a.estado !== 'borrador' && (
        <div>
          <Link href={`/cumplimiento/cuestionarios/${a.id}/resultados`} prefetch={false} style={{ fontWeight: 600 }}>
            Ver resultados e informes →
          </Link>
        </div>
      )}

      {a.estado === 'cerrada' && (
        <p style={{ margin: 0, fontSize: 13, color: 'var(--texto-dim)' }}>
          Aplicación cerrada: ya no entra ninguna respuesta y no se puede reabrir.
        </p>
      )}
    </div>
  )
}

function Volver() {
  return (
    <Link href="/cumplimiento/cuestionarios" prefetch={false} style={{ fontSize: 13, color: 'var(--texto-dim)' }}>
      ← Cuestionarios NOM-035
    </Link>
  )
}

function Cifra({ titulo, valor, nota }: { titulo: string; valor: string; nota?: string }) {
  return (
    <div style={{ padding: '10px 14px', border: '1px solid var(--borde)', borderRadius: 8, background: 'var(--superficie)', minWidth: 140 }}>
      <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '.06em', color: 'var(--texto-dim)' }}>{titulo}</div>
      <div style={{ fontSize: 22, fontWeight: 600 }}>{valor}</div>
      {nota && <div style={{ fontSize: 12, color: 'var(--texto-dim)' }}>{nota}</div>}
    </div>
  )
}
