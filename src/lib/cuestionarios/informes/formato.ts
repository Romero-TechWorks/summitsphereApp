/**
 * Cómo se escriben números y fechas en el panel y en los documentos
 * [TW-CESARROEL · B4]. Puro: lo prueba `node --test`.
 */

/**
 * Un promedio con un decimal, **truncado** (no redondeado): `49.96` → `49.9`.
 * Con cortes enteros (los de 3.3), lo escrito nunca contradice al nivel, que
 * se calcula con el valor exacto. Redondeando, 49.96 saldría «50.0 · Nulo».
 */
export function promedioTexto(valor: number): string {
  const t = Math.floor(valor * 10 + 1e-9) / 10
  return t.toFixed(1)
}

/** `12.5` → `12.5 %`. */
export function porcentajeTexto(valor: number): string {
  return `${valor.toFixed(1)} %`
}

/** Fecha `date` (`AAAA-MM-DD`) como en los formatos del despacho: `DD/MM/AAAA`. Sin `Date`: no corre un día. */
export function fechaDocumento(fecha: string | null | undefined): string {
  if (!fecha) return '__/__/____'
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(fecha)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : fecha
}

/** Participación en % con un decimal; `null` sin convocados. */
export function participacionPct(recibidos: number, convocados: number): number | null {
  if (!convocados || convocados <= 0) return null
  return Math.round((recibidos / convocados) * 1000) / 10
}

/**
 * Un texto dentro de una cadena CSS (`content: "…"` de `@page`): escapa la
 * barra, las comillas y los saltos, y quita lo que no sea imprimible. Lo que
 * se teclea en el formulario de impresión llega aquí (recortado a `max`;
 * la leyenda de propiedad mide ~300 caracteres y no se recorta).
 */
export function cadenaCss(texto: string, max = 400): string {
  const limpio = Array.from(texto.slice(0, max), (c) => {
    const n = c.charCodeAt(0)
    return n < 32 || n === 127 ? ' ' : c
  }).join('')
  return `"${limpio.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/</g, '\\3c ')}"`
}
