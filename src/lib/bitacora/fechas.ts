/**
 * Las fechas de la bitácora, **siempre en hora de Ciudad de México** [F06·B5].
 *
 * ⚠️ `formatDate()` de `lib/utils/dates.ts` usa la zona del aparato, y aquí no sirve:
 * los filtros de día se resuelven en la base con la hora de México, y con otra zona un
 * renglón saldría bajo un día distinto del que se pidió.
 */

import { formatDateOnly } from '../utils/dates.ts'

const ZONA = 'America/Mexico_City'

const PARTES = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})
const DIA_LARGO = new Intl.DateTimeFormat('es-MX', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

function partes(instante: string | Date): { dia: string; hora: string } | null {
  const fecha = typeof instante === 'string' ? new Date(instante) : instante
  if (Number.isNaN(fecha.getTime())) return null
  const p = Object.fromEntries(PARTES.formatToParts(fecha).map((x) => [x.type, x.value]))
  return { dia: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}` }
}

/** `2027-03-14`, el día en México de un instante. */
export function diaEnMexico(instante: string | Date): string {
  return partes(instante)?.dia ?? String(instante)
}

/** `10:32`. */
export function horaEnMexico(instante: string): string {
  return partes(instante)?.hora ?? instante
}

/** `14 mar 2027`, de una fecha sin hora. */
export function fechaCorta(fecha: string): string {
  return formatDateOnly(fecha)
}

/** `14 mar 2027, 10:32`, de un instante. */
export function instanteCorto(instante: string): string {
  const p = partes(instante)
  return p ? `${formatDateOnly(p.dia)}, ${p.hora}` : instante
}

/** «Hoy», «Ayer» o «domingo, 14 de marzo de 2027». `dia` viene de `diaEnMexico()`. */
export function tituloDeDia(dia: string, ahora: Date = new Date()): string {
  const hoy = diaEnMexico(ahora)
  if (dia === hoy) return 'Hoy'
  // A mediodía UTC: restar un día nunca cae en el equivocado.
  const ayer = new Date(`${hoy}T12:00:00Z`)
  ayer.setUTCDate(ayer.getUTCDate() - 1)
  if (dia === ayer.toISOString().slice(0, 10)) return 'Ayer'
  const fecha = new Date(`${dia}T12:00:00Z`)
  if (Number.isNaN(fecha.getTime())) return dia
  const texto = DIA_LARGO.format(fecha)
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}
