import type { Catalogos, Definicion, Seccion } from '@/lib/cuestionarios/esquema'
import type { PersonaGr1 } from '@/lib/cuestionarios/informes/gr1'
import { etiquetaDeCatalogo } from '@/lib/cuestionarios/informes/gr1'
import { fechaDocumento } from '@/lib/cuestionarios/informes/formato'
import { FORMATO_GR1 } from '@/lib/cuestionarios/informes/textos'
import { DocumentoRoel, Simbolo, TablaFirmas } from './DocumentoRoel'

/**
 * El cuestionario contestado (SGI-F-RH-24 lleno) de una persona, para el
 * expediente de Summit [TW-CESARROEL · B4, D8].
 *
 * ⚠️ **El texto de los reactivos, instrucciones, criterios y pies sale de la
 * definición con que se contestó** (idéntica a `docs/fuentes/`); aquí no se
 * escribe ningún texto de la norma. El consentimiento es el texto **guardado**
 * con la respuesta (lo que la persona aceptó), con su versión y fecha.
 *
 * Sólo lo arma el lector de la Guía I (lo comprueba el servidor).
 */
export default function CuestionarioContestado(props: {
  definicion: Definicion
  catalogos: Catalogos
  persona: PersonaGr1
  firmas: Readonly<Record<string, string>>
}) {
  const { definicion: def, persona: p } = props
  const cal = def.calificacion
  const consentimiento = def.textos.consentimiento

  const valorDato = (id: string): string => {
    const campo = def.datosGenerales.find((c) => c.id === id)
    const valor = p.datosGenerales[id] ?? ''
    if (!campo || campo.tipo !== 'opcion_unica') return valor
    return 'catalogo' in campo.opciones
      ? etiquetaDeCatalogo(props.catalogos, campo.opciones.catalogo, valor)
      : (campo.opciones.opciones.find((o) => o.valor === valor)?.etiqueta ?? valor)
  }

  return (
    <DocumentoRoel titulo={def.titulo} subtitulo={def.codigoFormato}>
      <p><Simbolo>ℹ</Simbolo>{def.textos.aviso}</p>

      <h2>{FORMATO_GR1.seccionDatos}</h2>
      {p.consentimiento ? (
        <>
          <p className="roel-pre">{p.consentimiento.texto}</p>
          <p style={{ fontSize: '9pt' }}>
            Versión del consentimiento: {p.consentimiento.version} · Fecha: {fechaDocumento(p.consentimiento.fecha)}
          </p>
        </>
      ) : (
        consentimiento && <p>{consentimiento.texto}</p>
      )}
      <table>
        <tbody>
          <tr><td className="roel-etiqueta">{FORMATO_GR1.folio}</td><td>{p.folio}</td></tr>
          {def.datosGenerales.map((c) => (
            <tr key={c.id}><td className="roel-etiqueta">{c.etiqueta}</td><td>{valorDato(c.id)}</td></tr>
          ))}
          <tr><td className="roel-etiqueta">{FORMATO_GR1.fechaAplicacion}</td><td>{fechaDocumento(p.fecha)}</td></tr>
          {consentimiento && (
            <tr>
              <td className="roel-etiqueta">{FORMATO_GR1.consentimiento}</td>
              <td>{p.consentimiento ? '☒' : '☐'} {consentimiento.aceptacion}{'     '}Firma: ______________________</td>
            </tr>
          )}
        </tbody>
      </table>

      <h2>{FORMATO_GR1.seccionInstrucciones}</h2>
      <p>{def.textos.instrucciones}</p>

      {def.secciones.map((s) => <SeccionContestada key={s.id} definicion={def} seccion={s} respuestas={p.respuestas} />)}

      {cal.tipo === 'conteo' && (
        <>
          <h2>{FORMATO_GR1.seccionEvaluacion}</h2>
          <h3>{FORMATO_GR1.criteriosTitulo}</h3>
          <table>
            <thead><tr><th style={{ width: '8%' }} /><th>{FORMATO_GR1.criterioColumna}</th></tr></thead>
            <tbody>
              {cal.reglasResultado.criterios.map((c) => (
                <tr key={c.clave}><td className="roel-c">{c.clave}</td><td>{c.texto}</td></tr>
              ))}
            </tbody>
          </table>

          <table>
            <thead>
              <tr>
                {p.resultado.conteos.map((c, i) => {
                  const contada = def.escalas.si_no?.opciones.find((o) => o.valor === cal.reglasResultado.respuestaContada)?.etiqueta ?? cal.reglasResultado.respuestaContada
                  return <th key={c.seccion}>{i === 0 ? `Respuestas «${contada}» Sección ${c.seccion}` : `Sección ${c.seccion}`}</th>
                })}
              </tr>
            </thead>
            <tbody>
              <tr>{p.resultado.conteos.map((c) => <td key={c.seccion} className="roel-c">{c.contadas} de {c.de}</td>)}</tr>
            </tbody>
          </table>

          <table>
            <tbody>
              <tr>
                <td className="roel-etiqueta">{FORMATO_GR1.resultado}</td>
                <td>
                  {p.resultado.requiereValoracion ? '☐' : '☒'} {cal.reglasResultado.etiquetas.negativo}{'     '}
                  {p.resultado.requiereValoracion ? '☒' : '☐'} {cal.reglasResultado.etiquetas.positivo}
                </td>
              </tr>
              <tr>
                <td className="roel-etiqueta">{FORMATO_GR1.canalizacion}</td>
                <td style={{ whiteSpace: 'pre-wrap' }}>{FORMATO_GR1.canalizacionTexto}</td>
              </tr>
            </tbody>
          </table>
        </>
      )}

      <TablaFirmas firmas={FORMATO_GR1.firmas} nombres={props.firmas} />

      <p className="roel-nota"><Simbolo>⚠</Simbolo>{def.textos.pieConfidencialidad}</p>
    </DocumentoRoel>
  )
}

/** Una sección con sus preguntas y una «X» en la opción elegida. Sin respuesta, en blanco. */
function SeccionContestada(props: { definicion: Definicion; seccion: Seccion; respuestas: Readonly<Record<string, string>> }) {
  const { seccion: s, respuestas: r } = props
  const opciones = props.definicion.escalas[s.tipoRespuesta]?.opciones ?? []
  const columnas = 2 + opciones.length
  const marca = (id: string, valor: string) => (r[id] === valor ? 'X' : '')
  return (
    <>
      {s.titulo && <h3>{s.titulo}</h3>}
      <table>
        <thead>
          <tr>
            <th style={{ width: '9%' }}>{FORMATO_GR1.numeroColumna}</th>
            <th>{FORMATO_GR1.preguntaColumna}</th>
            {opciones.map((o) => <th key={o.valor} style={{ width: '9%' }}>{o.etiqueta}</th>)}
          </tr>
        </thead>
        <tbody>
          {s.introduccion && (
            <tr><td colSpan={columnas} className="roel-intro">{s.introduccion}</td></tr>
          )}
          {s.filtro && (
            <tr>
              <td />
              <td>{s.filtro.texto} <em>{s.filtro.indicacion}</em></td>
              {(props.definicion.escalas.si_no?.opciones ?? []).map((o) => <td key={o.valor} className="roel-c">{marca(s.filtro!.id, o.valor)}</td>)}
            </tr>
          )}
          {s.preguntas.map((q) => (
            <tr key={q.id}>
              <td className="roel-c">{q.numero}</td>
              <td>{q.texto}</td>
              {opciones.map((o) => <td key={o.valor} className="roel-c">{marca(q.id, o.valor)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
