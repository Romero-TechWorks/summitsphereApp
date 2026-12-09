/**
 * La hoja imprimible de códigos de la Guía III [TW-CESARROEL · B3, D4, D10].
 *
 * Un documento HTML completo, tamaño **carta**, con 6 recortes por hoja (2 × 3)
 * y línea de corte punteada. Cada recorte: logo de César Roel arriba (D4), el
 * código `XXXX-XXXX-XXXX`, su QR (que abre `/c/<código canónico>`), el link
 * escrito, las instrucciones en 4 pasos (`textosCodigos.ts`) y el logo de
 * Summit chico en el pie.
 *
 * ⚠️ **La hoja no se guarda**: se arma en la respuesta de la API con los códigos
 * recién generados y el panel la escribe en una ventana nueva (`about:blank`,
 * como `imprimirDocumento()` de `lib/plantillas/impresion.ts`). No tiene URL, ni
 * va a la caché, ni a la base.
 *
 * Los colores van literales: la ventana de impresión no hereda `globals.css`.
 * Puro y sin dependencias (el QR llega ya hecho): lo prueba `node --test`.
 */
import { formatearCodigo } from './codigos.ts'
import { AVISO_LINKS_PRUEBA } from './dominio.ts'
import { textosCodigos } from './textosCodigos.ts'

export const RECORTES_POR_HOJA = 6

export interface RecorteHoja {
  /** Forma canónica (sin guiones). */
  codigo: string
  /** `<svg …>` del QR, generado en el servidor. */
  qrSvg: string
}

/** Escapa texto para el HTML de la hoja. */
export function escHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** El link que abre el QR: `<origen>/c/<código canónico>`. */
export function linkDeCodigo(origen: string, codigo: string): string {
  return `${origen.replace(/\/+$/, '')}/c/${codigo}`
}

/** `https://app.ejemplo.com` → `app.ejemplo.com`. */
export function sitioDe(origen: string): string {
  return origen.replace(/^[a-z]+:\/\//i, '').replace(/\/+$/, '')
}

/** Sólo un `<svg>` sin scripts ni manejadores: lo que da `qrcode`. */
function svgSeguro(svg: string): string {
  const limpio = svg.trim()
  if (!/^<svg[\s>]/i.test(limpio) || /<script|\son[a-z]+\s*=|javascript:|<foreignObject/i.test(limpio)) return ''
  return limpio
}

function recorte(origen: string, r: RecorteHoja): string {
  const t = textosCodigos.hoja
  const link = linkDeCodigo(origen, r.codigo)
  const pasos = t.pasos(sitioDe(origen)).map((p) => `<li>${escHtml(p)}</li>`).join('')
  return `<div class="recorte">
  <span class="tijera" aria-hidden="true">&#9986;</span>
  <img class="logo-cr" src="${escHtml(origen)}/cuestionarios/logo-cesar-roel.jpg" alt="César Roel Abogados" />
  <div class="encabezado">${escHtml(t.encabezado)}</div>
  <div class="fila">
    <div class="qr">${svgSeguro(r.qrSvg)}</div>
    <div class="datos">
      <div class="rotulo">${escHtml(t.rotuloCodigo)}</div>
      <div class="codigo">${escHtml(formatearCodigo(r.codigo))}</div>
      <div class="rotulo">${escHtml(t.rotuloLink)}</div>
      <div class="link">${escHtml(link)}</div>
    </div>
  </div>
  <ol>${pasos}</ol>
  <div class="pie"><span>${escHtml(t.pie)}</span><img src="${escHtml(origen)}/cuestionarios/logo-summit-sphere.jpeg" alt="Summit-Sphere" /></div>
</div>`
}

/**
 * El documento completo, listo para `document.write` en una ventana nueva.
 * Con `prueba` (fuera de producción, `dominio.ts`), cada página lleva
 * `AVISO_LINKS_PRUEBA` arriba, también al imprimir.
 */
export function armarHoja(origen: string, recortes: readonly RecorteHoja[], opciones: { prueba?: boolean } = {}): string {
  const t = textosCodigos.hoja
  const franjaPrueba = opciones.prueba ? `<div class="prueba">${escHtml(AVISO_LINKS_PRUEBA)}</div>` : ''
  const paginas: string[] = []
  for (let i = 0; i < recortes.length; i += RECORTES_POR_HOJA) {
    const grupo = recortes.slice(i, i + RECORTES_POR_HOJA).map((r) => recorte(origen, r)).join('\n')
    paginas.push(`<section class="pagina${opciones.prueba ? ' con-prueba' : ''}">${franjaPrueba}${grupo}</section>`)
  }

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="referrer" content="no-referrer" />
<meta name="robots" content="noindex, nofollow" />
<title>${escHtml(t.tituloVentana)}</title>
<style>
  @page { size: letter; margin: 7mm; }
  * { box-sizing: border-box; }
  body { margin: 0; color: #0d1f35; font: 9pt/1.35 "DM Sans", system-ui, -apple-system, "Segoe UI", sans-serif;
         -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .aviso { max-width: 196mm; margin: 6mm auto 0; padding: 3mm 4mm; border: 1px solid #a55a00; border-radius: 2mm;
           color: #7a4200; background: #fff8ec; font-size: 10pt; display: flex; gap: 4mm; align-items: center; justify-content: space-between; }
  .aviso button { font: inherit; padding: 2mm 5mm; border-radius: 2mm; border: 1px solid #0d1f35; background: #0d1f35; color: #fff; cursor: pointer; }
  .pagina { display: grid; grid-template-columns: 98mm 98mm; grid-auto-rows: 86mm; width: 196mm; margin: 0 auto;
            break-after: page; page-break-after: always; }
  .pagina:last-of-type { break-after: auto; page-break-after: auto; }
  /* 5 mm + 3 × 86 mm = 263 mm: cabe en carta con 7 mm de margen (279,4 − 14 = 265,4 mm). */
  .pagina.con-prueba { grid-template-rows: 5mm; }
  .prueba { grid-column: 1 / -1; height: 5mm; display: flex; align-items: center; justify-content: center;
            background: #b00020; color: #fff; font-weight: 700; font-size: 10pt; letter-spacing: .04em; text-transform: uppercase; }
  .recorte { position: relative; border: 0.3mm dashed #4a6080; margin: -0.15mm; padding: 3mm 4mm 4.5mm;
             display: flex; flex-direction: column; gap: 1.1mm; overflow: hidden; break-inside: avoid; page-break-inside: avoid; }
  .tijera { position: absolute; top: -0.5mm; left: 2mm; font-size: 8pt; color: #4a6080; }
  .logo-cr { height: 8mm; width: auto; align-self: center; }
  .encabezado { text-align: center; font-size: 7.5pt; color: #4a6080; }
  .fila { display: flex; gap: 3mm; align-items: center; }
  .qr { flex: 0 0 29mm; width: 29mm; height: 29mm; }
  .qr svg { width: 29mm; height: 29mm; display: block; }
  .datos { min-width: 0; display: flex; flex-direction: column; gap: 0.4mm; }
  .rotulo { font-size: 6.5pt; text-transform: uppercase; letter-spacing: .05em; color: #4a6080; }
  .codigo { font: 700 14pt/1.1 ui-monospace, "DejaVu Sans Mono", Menlo, Consolas, monospace; letter-spacing: .04em; white-space: nowrap; }
  .link { font: 7pt/1.25 ui-monospace, "DejaVu Sans Mono", Menlo, Consolas, monospace; word-break: break-all; }
  ol { margin: 0; padding-left: 4mm; font-size: 7.5pt; line-height: 1.3; }
  ol li { margin: 0 0 0.1mm; }
  .pie { margin-top: auto; display: flex; justify-content: flex-end; align-items: center; gap: 1.5mm; font-size: 6pt; color: #4a6080; }
  /* El logo es casi cuadrado (1080 × 1070 px): alto fijo y ancho proporcional, sin encogerse. */
  .pie img { height: 5mm; width: auto; flex: none; }
  @media screen {
    body { background: #e8edf3; padding-bottom: 8mm; }
    .pagina { background: #fff; margin-top: 6mm; box-shadow: 0 1px 4px rgba(0,0,0,.15); }
  }
  @media print { .aviso { display: none; } }
</style>
</head>
<body>
<div class="aviso"><span>${escHtml(t.avisoPantalla)}</span><button type="button" onclick="window.print()">${escHtml(t.botonImprimir)}</button></div>
${paginas.join('\n')}
</body>
</html>`
}
