/* eslint-disable @next/next/no-img-element -- el documento se copia a una ventana `about:blank` para imprimir: `next/image` no sirve allí. */
import type { Firma } from '@/lib/cuestionarios/informes/textos'
import { LOGO_ROEL } from './estiloRoel'

/**
 * El armazón de un documento de César Roel [TW-CESARROEL · B4, D5]: logo del
 * despacho arriba a la izquierda y el título a la derecha, en cada página. **Sin el logo de
 * Summit.** El pie va en `@page` (`estiloRoel.ts`), no aquí.
 *
 * Componentes puros (sin hooks, sin sesión, sin ruta): reciben los datos ya
 * filtrados y se pueden montar en el panel o, después, en el portal (D14).
 */
export function DocumentoRoel(props: { titulo: string; subtitulo?: string; children: React.ReactNode }) {
  return (
    <article className="roel-doc">
      {/* Tabla marco: Chrome repite su <thead> en cada hoja, así el logo y el
          título salen arriba de todas las páginas, como en el SGI-P-CA-01. */}
      <table className="roel-marco">
        <thead>
          <tr>
            <td>
              <div className="roel-cabecera">
                <img className="roel-logo" src={LOGO_ROEL} alt="César Roel Abogados" />
                <div>
                  <h1 className="roel-titulo">{props.titulo}</h1>
                  {props.subtitulo && <p className="roel-subtitulo">{props.subtitulo}</p>}
                </div>
              </div>
            </td>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>{props.children}</td>
          </tr>
        </tbody>
      </table>
    </article>
  )
}

/**
 * «⚠» e «ℹ» del formato: TeX Gyre Schola no trae esos glifos y Chrome los
 * pintaría con otra fuente. Se ven en pantalla y **no salen en el PDF**
 * (`.roel-simbolo` en `@media print`); el texto que los sigue no cambia.
 */
export function Simbolo({ children }: { children: string }) {
  return <span className="roel-simbolo">{children} </span>
}

/** Un código como «SGI-F-CA-16» sin partirse en sus guiones al final de renglón. */
export function SinCorte({ texto, codigo = 'SGI-F-CA-16' }: { texto: string; codigo?: string }) {
  const i = texto.indexOf(codigo)
  if (i < 0) return <>{texto}</>
  return <>{texto.slice(0, i)}<span className="roel-sin-corte">{codigo}</span>{texto.slice(i + codigo.length)}</>
}

const LINEA = '______________________'

/** Tabla de firmas como en los formatos: título, área, Nombre, Firma y Fecha. */
export function TablaFirmas(props: { firmas: readonly Firma[]; nombres: Readonly<Record<string, string>> }) {
  return (
    <table className="roel-firmas">
      <thead>
        <tr>{props.firmas.map((f) => <th key={f.clave}>{f.titulo}</th>)}</tr>
      </thead>
      <tbody>
        <tr>{props.firmas.map((f) => <td key={f.clave} className="roel-area">{f.area}</td>)}</tr>
        <tr>{props.firmas.map((f) => <td key={f.clave}>Nombre: {props.nombres[f.clave]?.trim() || LINEA}</td>)}</tr>
        <tr>{props.firmas.map((f) => <td key={f.clave}>Firma:  {LINEA}</td>)}</tr>
        <tr>{props.firmas.map((f) => <td key={f.clave}>Fecha:  ___/___/______</td>)}</tr>
      </tbody>
    </table>
  )
}
