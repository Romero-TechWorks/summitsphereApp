import type { DatosConstancia } from '@/lib/cuestionarios/informes/documentos'
import { FORMATO_GR1, TEXTOS_INFORMES } from '@/lib/cuestionarios/informes/textos'
import { DocumentoRoel, TablaFirmas } from './DocumentoRoel'

/**
 * Constancia de canalización (Guía I) [TW-CESARROEL · B4, D8, D12]: una por
 * persona que **requiere** valoración clínica. Sólo su nombre y el resultado:
 * **sin respuestas ni puntajes**. Firmas Evaluó / Recibe para canalización.
 * El renglón «Canalización» del formato va en blanco, para llenarse a mano.
 *
 * Sólo la arma el lector de la Guía I (lo comprueba el servidor).
 */
export default function ConstanciaCanalizacion(props: { organizacion: string; datos: DatosConstancia; firmas: Readonly<Record<string, string>> }) {
  return (
    <DocumentoRoel titulo={TEXTOS_INFORMES.tituloConstancia} subtitulo={`${TEXTOS_INFORMES.subtituloGr1} · ${props.organizacion}`}>
      <table>
        <tbody>
          <tr><td className="roel-etiqueta">Nombre</td><td>{props.datos.nombre}</td></tr>
          <tr><td className="roel-etiqueta">{FORMATO_GR1.resultado}</td><td><strong>{props.datos.resultado}</strong></td></tr>
          <tr><td className="roel-etiqueta">{FORMATO_GR1.canalizacion}</td><td style={{ whiteSpace: 'pre-wrap' }}>{FORMATO_GR1.canalizacionTexto}</td></tr>
        </tbody>
      </table>
      <TablaFirmas firmas={FORMATO_GR1.firmas} nombres={props.firmas} />
    </DocumentoRoel>
  )
}
