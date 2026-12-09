import Link from 'next/link'
import { leerListaPanel } from '@/lib/cuestionarios/lecturasPanel'
import { definiciones } from '@/lib/cuestionarios/definiciones'
import { preajustes } from '@/lib/cuestionarios/preajustes'
import { estadoRetencion, hoyEnMexico } from '@/lib/cuestionarios/retencion'
import { formatDateOnly } from '@/lib/utils/dates'
import { Aviso, Badge, EncabezadoPagina, EstadoVacio } from '@/components/ui'
import CrearAplicacion from '@/components/cuestionarios/panel/CrearAplicacion'
import { etiquetaEstado, nombreCuestionario, participacion } from '@/components/cuestionarios/panel/etiquetas'
import { mensajeDeError } from '@/lib/supabase/errores'

/**
 * `/cumplimiento/cuestionarios` — las aplicaciones de la NOM-035 por
 * organización [TW-CESARROEL · B3]. Server Component: lee con el cliente de la
 * sesión (RLS), sin `service_role` y sin caché persistida (ver
 * `lib/cuestionarios/lecturasPanel.ts`).
 *
 * Marca las que tienen `conservar_hasta` vencido o a 30 días o menos (D9).
 * **Sólo avisa: nada se borra solo.**
 */
export const dynamic = 'force-dynamic'

export default async function PaginaCuestionarios() {
  let lista
  try {
    lista = await leerListaPanel()
  } catch (e) {
    return (
      <div className="contenido-pagina">
        <EncabezadoPagina titulo="Cuestionarios NOM-035" />
        <Aviso>No se pudo leer la lista: {mensajeDeError(e)}. Revisa la conexión y recarga.</Aviso>
      </div>
    )
  }

  const hoy = hoyEnMexico()
  const porOrg = new Map<string, typeof lista.aplicaciones>()
  for (const a of lista.aplicaciones) porOrg.set(a.org_id, [...(porOrg.get(a.org_id) ?? []), a])
  const nombreOrg = (id: string) => lista.organizaciones.find((o) => o.id === id)?.razon_social ?? '(organización)'
  const retencion = lista.aplicaciones
    .map((a) => ({ a, r: estadoRetencion(a.conservar_hasta, hoy) }))
    .filter(({ r }) => r.tipo === 'vencida' || r.tipo === 'por_vencer')

  const cuestionarios = Object.values(definiciones).map((d) => ({ id: `${d.clave}@${d.version}`, nombre: nombreCuestionario(`${d.clave}@${d.version}`) }))

  return (
    <div className="contenido-pagina" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div>
        <Link href="/cumplimiento" prefetch={false} style={{ fontSize: 13, color: 'var(--texto-dim)' }}>← Cumplimiento</Link>
        <EncabezadoPagina
          titulo="Cuestionarios NOM-035"
          meta={<span>Guías de Referencia I y III · {lista.aplicaciones.length} aplicación(es)</span>}
        />
      </div>

      {retencion.length > 0 && (
        <Aviso tono="advertencia">
          {retencion.length === 1 ? 'Una aplicación llega' : `${retencion.length} aplicaciones llegan`} al fin de su
          periodo de conservación de 5 años (D9). La app sólo avisa: no se borra nada sola. Decide qué hacer con sus
          datos antes de la fecha.
        </Aviso>
      )}

      <CrearAplicacion organizaciones={lista.organizaciones} cuestionarios={cuestionarios} preajustes={preajustes.map((p) => ({ id: p.id, nombre: p.nombre }))} />

      {lista.aplicaciones.length === 0 ? (
        <EstadoVacio titulo="Sin aplicaciones" descripcion="Crea la primera aplicación de un cuestionario para una organización." />
      ) : (
        [...porOrg.entries()].map(([orgId, apls]) => (
          <section key={orgId} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <h3 style={{ fontSize: 16, margin: 0 }}>{nombreOrg(orgId)}</h3>
            {apls.map((a) => {
              const e = etiquetaEstado(a.estado)
              const av = a.avance
              const convocados = a.estado === 'borrador'
                ? (a.identidad === 'nominativo' ? av?.participantes ?? 0 : av?.codigos ?? 0)
                : a.total_convocado
              const pct = av ? participacion(av.contestaron, a.total_convocado) : null
              const r = estadoRetencion(a.conservar_hasta, hoy)
              return (
                <Link
                  key={a.id}
                  href={`/cumplimiento/cuestionarios/${a.id}`}
                  prefetch={false}
                  style={{
                    display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 14px',
                    padding: '12px 14px', border: '1px solid var(--borde)', borderRadius: 8,
                    background: 'var(--superficie)', color: 'var(--texto)', textDecoration: 'none',
                  }}
                >
                  <span style={{ fontWeight: 600, flex: '1 1 260px', minWidth: 0 }}>{nombreCuestionario(a.definicion_id)}</span>
                  <Badge tono={e.tono}>{e.texto}</Badge>
                  <span style={{ fontSize: 13, color: 'var(--texto-dim)' }}>
                    Periodo: {formatDateOnly(a.periodo_inicio)} – {formatDateOnly(a.periodo_fin)}
                  </span>
                  <span style={{ fontSize: 13 }}>
                    {av ? `${av.contestaron} de ${convocados} contestaron` : 'Avance no disponible'}
                    {pct !== null && a.estado !== 'borrador' ? ` · ${pct}%` : ''}
                  </span>
                  {r.tipo === 'vencida' && <Badge tono="error">Conservación vencida · {formatDateOnly(a.conservar_hasta)}</Badge>}
                  {r.tipo === 'por_vencer' && <Badge tono="advertencia">Conservar hasta {formatDateOnly(a.conservar_hasta)} · {r.dias} día(s)</Badge>}
                </Link>
              )
            })}
          </section>
        ))
      )}
    </div>
  )
}
