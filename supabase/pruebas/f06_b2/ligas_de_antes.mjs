// Pide cambios de correo ANTES de 20261229120000_correo_de_acceso.sql [F06·B2 · T47].
// La llama f06_b1/aislamiento.sh a media pila. Tres cuentas `cliente`: con las dos ligas sin
// usar, con una ya usada, y otra que la prueba hará del personal. La parte «correo» de
// scripts/verificar_aislamiento.mjs las usa después, con la migración puesta.
import { execFileSync } from 'node:child_process'

const { AISLA_AUTH: AUTH, AISLA_SERVICIO: SERVICIO, AISLA_CLAVE: CLAVE, AISLA_BD: BD } = process.env
const pide = async (m, ruta, tok, x) => {
  const r = await fetch(AUTH + ruta, { method: m, signal: AbortSignal.timeout(60000), headers: { authorization: `Bearer ${tok}`, 'content-type': 'application/json' }, body: JSON.stringify(x) })
  if (!r.ok) throw new Error(`${m} ${ruta.split('?')[0]}: ${r.status} ${await r.text()}`)
  return r.json()
}
for (const n of ['antes_entera', 'antes_a_medias', 'antes_personal']) {
  const email = `${n}@prueba.local`
  const { id } = await pide('POST', '/admin/users', SERVICIO, { email, password: CLAVE, email_confirm: true, user_metadata: { nombre: n } })
  const { access_token } = await pide('POST', '/token?grant_type=password', SERVICIO, { email, password: CLAVE })
  await pide('PUT', '/user', access_token, { email: `${n}_otro@prueba.local` })
  if (n !== 'antes_a_medias') continue
  const token_hash = execFileSync('docker', ['exec', BD, 'psql', '-U', 'postgres', '-d', 'postgres', '-Atc', `select datos ->> 'token_hash' from prueba.correos where usuario_id = '${id}'`]).toString().trim()
  await pide('POST', '/verify', SERVICIO, { type: 'email_change', token_hash })
}
