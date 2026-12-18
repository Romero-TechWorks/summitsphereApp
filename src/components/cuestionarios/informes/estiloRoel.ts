/**
 * El CSS de los documentos de César Roel [TW-CESARROEL · B4, D5]. **No** es
 * `estilo-informe-summit.css`: imita el `SGI-P-CA-01` del despacho.
 *
 * - TeX Gyre Schola 11 (el clon libre de Century Schoolbook con que se hizo
 *   ese PDF), servida desde `public/cuestionarios/fuentes/` con su licencia
 *   GUST al lado. Respaldo: Century Schoolbook, Georgia, serif.
 * - Títulos en guinda `#943634`; encabezados de tabla guinda con letra blanca.
 * - Pie en TODAS las páginas con `@page` y sus cajas de margen: leyenda de
 *   propiedad, «Página N de M», código, emisión, versión y «Confidencial».
 *   Lo tecleado en el formulario de impresión entra con `cadenaCss()`.
 *
 * ⚠️ Los colores van literales (la ventana de impresión no hereda
 * `globals.css`). Todo va bajo `.roel-doc` para que la vista previa dentro del
 * panel no toque el resto de la app; `@page` y `body` sólo van en la ventana
 * que se imprime (`documentoParaImprimir`).
 */
// Relativos con `.ts` (no `@/`): la prueba de punta a punta de B4 lo carga
// con node para armar el mismo HTML que escribe el botón «Imprimir».
import { cadenaCss } from '../../../lib/cuestionarios/informes/formato.ts'
import { LEYENDA_PROPIEDAD, TEXTOS_INFORMES } from '../../../lib/cuestionarios/informes/textos.ts'

export const GUINDA = '#943634'
export const LOGO_ROEL = '/cuestionarios/logo-cesar-roel.jpg'
const FUENTES = '/cuestionarios/fuentes'

export const FUENTE_ROEL = "'TeX Gyre Schola', 'Century Schoolbook', Georgia, serif"

/** `@font-face` con rutas absolutas del origen (la ventana `about:blank` hereda el origen). */
export function cssFuentes(origen = ''): string {
  const cara = (archivo: string, peso: number, estilo: string) =>
    `@font-face{font-family:'TeX Gyre Schola';src:url('${origen}${FUENTES}/${archivo}') format('opentype');font-weight:${peso};font-style:${estilo};font-display:block}`
  return [
    cara('texgyreschola-regular.otf', 400, 'normal'),
    cara('texgyreschola-bold.otf', 700, 'normal'),
    cara('texgyreschola-italic.otf', 400, 'italic'),
    cara('texgyreschola-bolditalic.otf', 700, 'italic'),
  ].join('\n')
}

/** El documento, dentro de `.roel-doc`. Vale igual en la vista previa y en papel. */
export const CSS_DOCUMENTO = `
.roel-doc{font-family:${FUENTE_ROEL};font-size:11pt;line-height:1.45;color:#000;background:#fff;text-align:left}
.roel-doc *{box-sizing:border-box}
.roel-doc + .roel-doc{break-before:page}
.roel-cabecera{display:flex;align-items:center;gap:26pt;margin:0 0 14pt}
.roel-logo{width:2.1in;height:auto;flex:none;display:block}
.roel-titulo{margin:0;font-size:14pt;line-height:1.35;font-weight:700;color:${GUINDA}}
.roel-subtitulo{margin:2pt 0 0;font-size:10pt;font-weight:400;color:${GUINDA}}
.roel-doc h2{margin:14pt 0 6pt;font-size:11pt;font-weight:700;color:${GUINDA};break-after:avoid}
.roel-doc h3{margin:10pt 0 4pt;font-size:11pt;font-weight:700;color:#000;break-after:avoid}
.roel-doc p{margin:0 0 6pt}
.roel-doc table{width:100%;border-collapse:collapse;margin:4pt 0 10pt;font-size:10pt;line-height:1.35}
.roel-doc th{background:${GUINDA};color:#fff;font-weight:700;border:0.75pt solid ${GUINDA};padding:4pt 6pt;text-align:center;vertical-align:middle;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.roel-doc td{border:0.75pt solid #000;padding:4pt 6pt;vertical-align:top}
.roel-doc tr{break-inside:avoid}
.roel-doc table.roel-marco{margin:0;font-size:11pt;line-height:1.45;border:0}
.roel-doc table.roel-marco>thead>tr>td,.roel-doc table.roel-marco>tbody>tr>td{border:0;padding:0}
.roel-doc table.roel-marco>tbody>tr{break-inside:auto}
.roel-doc table.roel-marco>thead{display:table-header-group}
.roel-doc .roel-c{text-align:center}
.roel-doc .roel-etiqueta{font-weight:700;width:34%}
.roel-doc .roel-intro{font-style:italic}
.roel-doc .roel-pre{white-space:pre-line}
.roel-doc .roel-nota{font-size:8.5pt;margin-top:12pt}
.roel-doc .roel-firmas td{width:auto;padding:5pt 6pt}
.roel-doc .roel-firmas .roel-area{text-align:center;font-weight:700}
.roel-doc .roel-firmas{break-inside:avoid;margin-top:14pt}
.roel-doc .roel-dominio td:first-child{padding-left:16pt}
.roel-doc .roel-sin-corte{white-space:nowrap;hyphens:none}
@media print{.roel-doc .roel-simbolo{display:none}}
`

/** Lo que va en el pie de cada página. Se teclea al imprimir; no se guarda. */
export interface DatosPie {
  codigo: string
  emision: string
  version: string
}

/** `@page` carta con el pie del despacho en las cajas de margen. */
export function cssPagina(pie: DatosPie): string {
  const comun = `font-family:${FUENTE_ROEL};color:${GUINDA};vertical-align:top;border-top:0.75pt solid #000;padding-top:5pt`
  const lineas = [
    `"Página " counter(page) " de " counter(pages)`,
    pie.codigo.trim() ? cadenaCss(pie.codigo.trim()) : null,
    pie.emision.trim() ? `"Emisión: " ${cadenaCss(pie.emision.trim())}` : null,
    pie.version.trim() ? `"Vers: " ${cadenaCss(pie.version.trim())}` : null,
    cadenaCss(TEXTOS_INFORMES.confidencial),
  ].filter((l): l is string => l !== null)
  return `
@page{size:letter;margin:2cm 2cm 3.6cm 2.2cm;
  @bottom-left{content:${cadenaCss(LEYENDA_PROPIEDAD)};${comun};font-size:6.5pt;line-height:1.5;text-align:justify;width:68%}
  @bottom-right{content:${lineas.join(' "\\A" ')};${comun};font-size:7.5pt;line-height:1.45;white-space:pre;text-align:right}
}
html,body{margin:0;padding:0;background:#fff}
`
}

/** El HTML completo de la ventana que se imprime. `cuerpo` es el marcado ya renderizado del documento. */
export function documentoParaImprimir(opciones: { titulo: string; cuerpo: string; pie: DatosPie; origen: string }): string {
  const titulo = opciones.titulo.replace(/[<>&"]/g, ' ')
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><title>${titulo}</title><style>${cssFuentes(opciones.origen)}${CSS_DOCUMENTO}${cssPagina(opciones.pie)}</style></head><body>${opciones.cuerpo}</body></html>`
}
