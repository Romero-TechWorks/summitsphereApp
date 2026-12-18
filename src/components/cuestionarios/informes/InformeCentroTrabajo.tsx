import type { DatosCentro } from '@/lib/cuestionarios/informes/documentos'
import { fechaDocumento, porcentajeTexto } from '@/lib/cuestionarios/informes/formato'
import { FORMATO_GR3, TEXTOS_INFORMES } from '@/lib/cuestionarios/informes/textos'
import { DocumentoRoel, SinCorte, Simbolo, TablaFirmas } from './DocumentoRoel'

/**
 * Informe de resultados del centro de trabajo (Guía III) para César Roel
 * [TW-CESARROEL · B4, D5, D11]: la sección 4 del SGI-F-RH-25 llena.
 *
 * Recibe `DatosCentro` ya armado (`lib/cuestionarios/informes/documentos.ts`):
 * sólo agregados de 5 o más respuestas, sin folios ni fechas individuales. La
 * parte «folio del Programa de intervención (SGI-F-CA-16)» queda en blanco
 * para que la llene el despacho.
 */
export default function InformeCentroTrabajo(props: { datos: DatosCentro; firmas: Readonly<Record<string, string>> }) {
  const d = props.datos
  const [convocado, recibidos, participacion, periodo] = FORMATO_GR3.participacion
  const [colArea, colNivel, colAccion] = FORMATO_GR3.tablaAcciones
  return (
    <DocumentoRoel titulo={TEXTOS_INFORMES.tituloCentro} subtitulo={`${TEXTOS_INFORMES.subtituloGr3} · ${d.organizacion}`}>
      <h2>{FORMATO_GR3.seccion}</h2>

      <table>
        <thead>
          <tr><th>{convocado}</th><th>{recibidos}</th><th>{participacion}</th><th>{periodo}</th></tr>
        </thead>
        <tbody>
          <tr>
            <td className="roel-c">{d.convocados}</td>
            <td className="roel-c">{d.recibidos}</td>
            <td className="roel-c">{d.participacion === null ? '_____ %' : porcentajeTexto(d.participacion)}</td>
            <td className="roel-c">{fechaDocumento(d.periodoInicio)} al {fechaDocumento(d.periodoFin)}</td>
          </tr>
        </tbody>
      </table>

      <table>
        <thead>
          <tr>
            <th>{FORMATO_GR3.distribucion}</th>
            {d.distribucion.map((n) => <th key={n.id}>{n.encabezado}</th>)}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="roel-etiqueta">{FORMATO_GR3.numero}</td>
            {d.distribucion.map((n) => <td key={n.id} className="roel-c">{n.numero}</td>)}
          </tr>
          <tr>
            <td className="roel-etiqueta">{FORMATO_GR3.porcentaje}</td>
            {d.distribucion.map((n) => <td key={n.id} className="roel-c">{porcentajeTexto(n.porcentaje)}</td>)}
          </tr>
        </tbody>
      </table>

      <table>
        <thead>
          <tr><th style={{ width: '30%' }}>{colArea}</th><th style={{ width: '14%' }}>{colNivel}</th><th><SinCorte texto={colAccion} /></th></tr>
        </thead>
        <tbody>
          {d.renglones.length === 0 && (
            <tr><td colSpan={3} className="roel-c">{TEXTOS_INFORMES.sinMedioOMas}</td></tr>
          )}
          {d.renglones.map((r) => (
            <tr key={`${r.tipo}-${r.nombre}`} className={r.tipo === 'dominio' ? 'roel-dominio' : undefined}>
              <td>{r.tipo === 'categoria' ? <strong>Categoría: {r.nombre}</strong> : <>Dominio: {r.nombre}</>}</td>
              <td className="roel-c">{r.nivel.etiqueta}</td>
              <td>
                <p>{r.accion}</p>
                <p style={{ margin: 0 }}>{TEXTOS_INFORMES.folioPrograma}</p>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="roel-nota" style={{ marginTop: 0 }}>{TEXTOS_INFORMES.notaMetodo}</p>

      <TablaFirmas firmas={FORMATO_GR3.firmas} nombres={props.firmas} />

      <p className="roel-nota"><Simbolo>⚠</Simbolo>{d.pieConfidencialidad}</p>
    </DocumentoRoel>
  )
}
