/**
 * Sesión real por HTTP para las pruebas de B3 [TW-CESARROEL · B3]: cookies de
 * `@supabase/ssr` para `npm run dev`, segundo factor TOTP para el socio (lo
 * exige `src/proxy.ts`) y la llamada a `POST /api/cuestionarios/panel`.
 * Sólo contra el Supabase LOCAL. Es código de PRUEBA: no lo importa la app.
 */
import { createHmac } from 'node:crypto'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../../../src/types/database.ts'
import type { ResultadoPanel } from '../../../src/lib/cuestionarios/panel.ts'

type Cliente = SupabaseClient<Database>

/** TOTP de RFC 6238 (SHA-1, 30 s, 6 dígitos) desde el secreto base32. */
export function totp(secreto: string): string {
  const alfabeto = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let bits = ''
  for (const c of secreto.replace(/=+$/, '').toUpperCase()) bits += alfabeto.indexOf(c).toString(2).padStart(5, '0')
  const llave = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)))
  const contador = Buffer.alloc(8)
  contador.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)))
  const h = createHmac('sha1', llave).update(contador).digest()
  const o = h[h.length - 1] & 0xf
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, '0')
}

/** Enrola y verifica un TOTP nuevo: la sesión queda en `aal2`. */
export async function conSegundoFactor(c: Cliente, admin: Cliente): Promise<void> {
  const { data: usuario } = await c.auth.getUser()
  const { data: factores } = await admin.auth.admin.mfa.listFactors({ userId: usuario.user!.id })
  for (const f of factores?.factors ?? []) await admin.auth.admin.mfa.deleteFactor({ userId: usuario.user!.id, id: f.id })
  const { data: alta, error } = await c.auth.mfa.enroll({ factorType: 'totp' })
  if (error || !alta) throw new Error(`No se enroló el TOTP: ${error?.message}`)
  const { error: e2 } = await c.auth.mfa.challengeAndVerify({ factorId: alta.id, code: totp(alta.totp.secret) })
  if (e2) throw new Error(`No se verificó el TOTP: ${e2.message}`)
}

/** Las cookies que escribe `@supabase/ssr` (`sb-<ref>-auth-token`, en trozos). */
function cookiesDe(apiUrl: string, sesion: Session): string {
  const nombre = `sb-${new URL(apiUrl).hostname.split('.')[0]}-auth-token`
  const valor = `base64-${Buffer.from(JSON.stringify(sesion)).toString('base64url')}`
  const trozos = valor.match(/.{1,3180}/g)!
  return trozos.length === 1 ? `${nombre}=${valor}` : trozos.map((t, i) => `${nombre}.${i}=${t}`).join('; ')
}

export async function cookies(apiUrl: string, c: Cliente): Promise<string> {
  const { data } = await c.auth.getSession()
  return cookiesDe(apiUrl, data.session!)
}

export interface RespuestaPanel {
  status: number
  /** El JSON de la ruta; si no vino JSON (p. ej. una redirección del guard), `{ ok: false, motivo: <texto> }`. */
  cuerpo: ResultadoPanel['cuerpo']
  cabeceras: Headers
}

/** `POST /api/cuestionarios/panel` como lo hace el navegador (JSON, mismo Origin, cookies). */
export async function panelHttp(base: string, apiUrl: string, c: Cliente, peticion: unknown,
  extra: { tipo?: string; origen?: string } = {}): Promise<RespuestaPanel> {
  const r = await fetch(`${base}/api/cuestionarios/panel`, {
    method: 'POST',
    redirect: 'manual',
    headers: { 'content-type': extra.tipo ?? 'application/json', origin: extra.origen ?? base, cookie: await cookies(apiUrl, c) },
    body: JSON.stringify(peticion),
  })
  const texto = await r.text()
  let cuerpo: ResultadoPanel['cuerpo'] = { ok: false, motivo: texto }
  try { cuerpo = JSON.parse(texto) as ResultadoPanel['cuerpo'] } catch { /* redirección o HTML */ }
  return { status: r.status, cuerpo, cabeceras: r.headers }
}
