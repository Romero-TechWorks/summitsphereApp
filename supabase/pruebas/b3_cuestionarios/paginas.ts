/**
 * Las PANTALLAS del panel con sesión real [TW-CESARROEL · B3], contra el
 * Supabase LOCAL y `npm run dev`. Va después de `punta_a_punta.sh` (usa sus
 * cuentas) y necesita TOTP encendido en el `config.toml` local
 * (`[auth.mfa.totp] enroll_enabled = verify_enabled = true`): el socio entra
 * con segundo factor, como exige `src/proxy.ts`.
 *
 *   API_URL=… ANON_KEY=… SERVICE_KEY=… [BASE] [BD] node --no-warnings supabase/pruebas/b3_cuestionarios/paginas.ts
 *
 * Comprueba que la sección del personal de la Guía I sólo la ve el lector, que
 * la lista pinta el aviso de retención y que nada de eso va a otra cuenta.
 */
import { execFileSync } from 'node:child_process'
import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../../../src/types/database.ts'
import { conSegundoFactor, cookies, panelHttp } from './sesionHttp.ts'

type Cliente = SupabaseClient<Database>
const { API_URL, ANON_KEY, SERVICE_KEY } = process.env as Record<string, string>
const BASE = process.env.BASE ?? 'http://localhost:3000'
const BD = process.env.BD ?? 'supabase_db_cuestb3'
const DEMO = '00000000-0000-0000-0000-0000000000d3'
const CLAVE = 'Prueba-b3-local-2026'

let ok = 0
let falla = 0
const es = (t: string, real: unknown, esperado: unknown) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) { ok++; console.log(`OK    ${t}`) } else { falla++; console.log(`FALLA ${t} (esperaba ${JSON.stringify(esperado)}, salió ${JSON.stringify(real)})`) }
}
const sql = (q: string) => execFileSync('docker', ['exec', '-i', BD, 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-Atq'], { input: q, encoding: 'utf8' }).trim()
const admin: Cliente = createClient<Database>(API_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })

async function entrar(correo: string): Promise<Cliente> {
  const c = createClient<Database>(API_URL, ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
  const { error } = await c.auth.signInWithPassword({ email: correo, password: CLAVE })
  if (error) throw new Error(`No entró ${correo}: ${error.message}`)
  return c
}

async function pagina(ruta: string, c: Cliente): Promise<{ status: number; texto: string }> {
  const r = await fetch(`${BASE}${ruta}`, { redirect: 'manual', headers: { cookie: await cookies(API_URL, c) } })
  return { status: r.status, texto: await r.text() }
}

async function principal() {
  const manuel = await entrar('manuel@b3.prueba')
  await conSegundoFactor(manuel, admin)
  const consultor = await entrar('consultor@b3.prueba')

  const creada = await panelHttp(BASE, API_URL, manuel, { accion: 'crear', org_id: DEMO, definicion_id: 'nom035-gr1@1', preajuste: 'cesar-roel' })
  const id = creada.cuerpo.ok && 'id' in creada.cuerpo ? creada.cuerpo.id! : ''
  await panelHttp(BASE, API_URL, manuel, { accion: 'cargar_personal', aplicacion_id: id, lista: 'Dora Pantalla, Abogada, litigio, d@x.mx\nEloy Pantalla, Pasante, litigio, e@x.mx' })
  // Una cerrada a 10 días de su fin de conservación, para el aviso (D9).
  sql(`update cuest_aplicaciones set conservar_hasta = (now() at time zone 'America/Mexico_City')::date + 10
        where org_id = '${DEMO}' and estado = 'cerrada' and identidad = 'anonimo'`)

  const lectorDetalle = await pagina(`/cumplimiento/cuestionarios/${id}`, manuel)
  es('detalle Guía I como lector (socio con segundo factor): carga', lectorDetalle.status, 200)
  // El armazón del dashboard pinta en el navegador: lo que llega es la carga
  // RSC, con la referencia al componente y sus props.
  es('el lector recibe la sección del personal con los nombres', [lectorDetalle.texto.includes('PersonalGr1'), lectorDetalle.texto.includes('Dora Pantalla')], [true, true])
  es('en la página no hay links ni hashes', [/\/c\/[A-Za-z0-9_-]{43}/.test(lectorDetalle.texto), /[0-9a-f]{64}/.test(lectorDetalle.texto)], [false, false])

  const consDetalle = await pagina(`/cumplimiento/cuestionarios/${id}`, consultor)
  es('detalle Guía I como consultor: carga', consDetalle.status, 200)
  es('el consultor NO recibe la sección ni los nombres (sí el avance)', [consDetalle.texto.includes('PersonalGr1'), consDetalle.texto.includes('Dora Pantalla'), consDetalle.texto.includes('Convocados')], [false, false, true])

  const lista = await pagina('/cumplimiento/cuestionarios', consultor)
  es('la lista carga, por organización', [lista.status, lista.texto.includes('Organización de demostración (B3)')], [200, true])
  es('la lista avisa la retención a ≤ 30 días y dice que no borra', [lista.texto.includes('Conservar hasta'), lista.texto.includes('no se borra nada sola')], [true, true])
  const cumplimiento = await pagina('/cumplimiento', consultor)
  es('/cumplimiento enlaza al panel', /href\\*"?:?\\*"\/cumplimiento\/cuestionarios\\*"/.test(cumplimiento.texto), true)

  console.log(`== Resultado: ${ok} OK · ${falla} FALLA`)
  process.exit(falla === 0 ? 0 : 1)
}

principal().catch((e) => { console.error('Error de la prueba:', e instanceof Error ? e.message : e); process.exit(2) })
