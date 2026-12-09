/**
 * Retención de 5 años (D9) [TW-CESARROEL · B3].
 *
 * Al cerrar una aplicación se fija `conservar_hasta` = día del cierre + 5 años.
 * Cuando vence, la app **sólo avisa**: no se borra nada solo.
 *
 * Fechas como texto `AAAA-MM-DD` (columnas `date`): nunca `new Date('AAAA-MM-DD')`
 * para pintarlas, que en México corre un día (CLAUDE.md, trampas heredadas).
 */

export const ANOS_RETENCION = 5
/** A cuántos días o menos del vencimiento se avisa. */
export const DIAS_AVISO_RETENCION = 30

const FECHA = /^(\d{4})-(\d{2})-(\d{2})$/

/** Hoy en la Ciudad de México, `AAAA-MM-DD` (el mismo día que usa `cuest_enviar`). */
export function hoyEnMexico(ahora: Date = new Date()): string {
  // `en-CA` da `AAAA-MM-DD`.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Mexico_City',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(ahora)
}

function partes(fecha: string): [number, number, number] | null {
  const m = FECHA.exec(fecha)
  if (!m) return null
  const [a, me, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const prueba = new Date(Date.UTC(a, me - 1, d))
  if (prueba.getUTCFullYear() !== a || prueba.getUTCMonth() !== me - 1 || prueba.getUTCDate() !== d) return null
  return [a, me, d]
}

const dos = (n: number) => String(n).padStart(2, '0')

/**
 * Día del cierre + 5 años. Un 29 de febrero cae en 28 de febrero (como
 * `date + interval '5 years'` en Postgres). `null` si la fecha no es válida.
 */
export function conservarHasta(fechaCierre: string): string | null {
  const p = partes(fechaCierre)
  if (!p) return null
  const [a, m, d] = p
  const anio = a + ANOS_RETENCION
  const ultimoDelMes = new Date(Date.UTC(anio, m, 0)).getUTCDate()
  return `${anio}-${dos(m)}-${dos(Math.min(d, ultimoDelMes))}`
}

/** Días de `desde` a `hasta` (negativo si `hasta` ya pasó). */
export function diasEntre(desde: string, hasta: string): number | null {
  const a = partes(desde)
  const b = partes(hasta)
  if (!a || !b) return null
  return Math.round((Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])) / 86_400_000)
}

export type EstadoRetencion =
  | { tipo: 'sin_fecha' }
  | { tipo: 'vigente'; dias: number }
  | { tipo: 'por_vencer'; dias: number }
  | { tipo: 'vencida'; dias: number }

/**
 * Cómo está la retención de una aplicación hoy. `conservar_hasta` es el
 * último día que se conserva: «vencida» es a partir del día siguiente; «por
 * vencer», de 30 días antes hasta ese mismo día.
 */
export function estadoRetencion(conservar: string | null, hoy: string): EstadoRetencion {
  if (!conservar) return { tipo: 'sin_fecha' }
  const dias = diasEntre(hoy, conservar)
  if (dias === null) return { tipo: 'sin_fecha' }
  if (dias < 0) return { tipo: 'vencida', dias }
  if (dias <= DIAS_AVISO_RETENCION) return { tipo: 'por_vencer', dias }
  return { tipo: 'vigente', dias }
}
