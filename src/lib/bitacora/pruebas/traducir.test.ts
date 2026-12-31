/**
 * El traductor de la bitácora [F06·B5 · T24].
 *
 *   node --test "src/lib/bitacora/pruebas/*.test.ts"     (desde summitApp/)
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { conoceCampo, valorLegible } from '../campos.ts'
import { diaEnMexico, horaEnMexico, tituloDeDia } from '../fechas.ts'
import { GRUPOS, TABLAS, tablasDelGrupo } from '../tablas.ts'
import { detalleDe, juntar, textoDe, tipoDeEnlace, valoresDe, type RenglonBitacora } from '../traducir.ts'

let n = 1000
const renglon = (x: Partial<RenglonBitacora>): RenglonBitacora => ({
  id: n--, creado_en: '2027-03-14T16:32:00Z', tabla: 'hallazgos', registro_id: 'r1', operacion: 'UPDATE', usuario_id: 'u1', autor: 'Ana',
  org_id: 'o1', empresa: 'Aceros', registro: 'AUD-2026-014/H-03', partes: {}, cambios: [], contexto: null, mudanza: null, vivo: true, auditoria_id: null, ...x,
})
const cambio = (campo: string, antes: unknown, despues: unknown) => ({ campo, antes, despues })

test('un cambio: el ejemplo del plan', () => {
  assert.equal(textoDe(renglon({ cambios: [cambio('estado', 'abierto', 'en_accion')] })),
    'Ana cambió el estado del hallazgo AUD-2026-014/H-03 de Abierto a En acción')
})

test('alta y baja', () => {
  assert.equal(textoDe(renglon({ operacion: 'INSERT', cambios: [{ campo: 'folio', despues: 'x' }] })), 'Ana registró el hallazgo AUD-2026-014/H-03')
  assert.equal(textoDe(renglon({ operacion: 'DELETE', tabla: 'riesgos', registro: 'Derrame' })), 'Ana eliminó el riesgo u oportunidad Derrame')
  const norma = { tabla: 'auditoria_normas', registro: null, partes: { norma_id: 'ISO 9001', auditoria_id: 'AUD-2026-014' } }
  assert.equal(textoDe(renglon({ ...norma, operacion: 'INSERT' })), 'Ana agregó la norma ISO 9001 a la auditoría AUD-2026-014')
  assert.equal(textoDe(renglon({ ...norma, operacion: 'DELETE' })), 'Ana quitó la norma ISO 9001 de la auditoría AUD-2026-014')
})

test('varios campos: se nombran, y si son muchos se cuentan', () => {
  const c = ['estado', 'tipo', 'descripcion', 'causa_raiz', 'fecha_compromiso'].map((x) => cambio(x, 'a', 'b'))
  assert.equal(textoDe(renglon({ cambios: c.slice(0, 2) })), 'Ana cambió 2 datos del hallazgo AUD-2026-014/H-03: estado y tipo')
  assert.equal(textoDe(renglon({ cambios: c })), 'Ana cambió 5 datos del hallazgo AUD-2026-014/H-03: estado, tipo, descripción y 2 más')
})

test('poner, quitar, lo largo, lo reservado y lo que no se resuelve', () => {
  assert.equal(textoDe(renglon({ cambios: [cambio('fecha_compromiso', null, '2027-03-20')] })), 'Ana puso la fecha compromiso del hallazgo AUD-2026-014/H-03: 20 mar 2027')
  assert.equal(textoDe(renglon({ cambios: [cambio('responsable_contacto_id', 'Luis', null)] })), 'Ana quitó el responsable del cliente del hallazgo AUD-2026-014/H-03: era Luis')
  assert.equal(textoDe(renglon({ cambios: [cambio('descripcion', 'corta', 'x'.repeat(200))] })), 'Ana cambió la descripción del hallazgo AUD-2026-014/H-03')
  const logo = renglon({ tabla: 'config_firma', registro: null, org_id: null, cambios: [{ campo: 'logotipo_url', oculto: true }] })
  assert.equal(textoDe(logo), 'Ana cambió el logotipo de la configuración de la firma')
  assert.equal(valoresDe(detalleDe(juntar([logo])[0])[0]), 'Cambió. Su contenido no se muestra aquí.')
  const perdido = renglon({ cambios: [cambio('sitio_id', { sin_nombre: true }, 'Norte')] })
  assert.equal(textoDe(perdido), 'Ana cambió el sitio del hallazgo AUD-2026-014/H-03')
  assert.equal(valoresDe(detalleDe(juntar([perdido])[0])[0]), 'un registro que ya no está → Norte')
  assert.equal(textoDe(renglon({ tabla: 'obligaciones', registro: 'Extintores', cambios: [cambio('aplica', false, true)] })), 'Ana cambió «Si aplica» en la obligación Extintores: de No a Sí')
  assert.equal(textoDe(renglon({})), 'Ana guardó el hallazgo AUD-2026-014/H-03 sin cambios que mostrar')
})

test('desconocidos: frase genérica, nunca error ni undefined', () => {
  assert.equal(textoDe(renglon({ tabla: 'tabla_futura', registro: null, cambios: [{ campo: 'x', oculto: true }] })), 'Ana cambió algo en «tabla_futura»')
  assert.equal(textoDe(renglon({ cambios: [cambio('campo_futuro', 'a', 'b')] })), 'Ana cambió el campo «campo_futuro» del hallazgo AUD-2026-014/H-03 de a a b')
  assert.equal(textoDe(renglon({ cambios: [cambio('estado', 'abierto', 'hibernando')] })), 'Ana cambió el estado del hallazgo AUD-2026-014/H-03 de Abierto a hibernando')
  assert.equal(textoDe(renglon({ operacion: 'FUSION' })), 'Ana hizo «FUSION» en el hallazgo AUD-2026-014/H-03')
  // Nombres que también existen en todo objeto de JavaScript.
  assert.equal(textoDe(renglon({ tabla: 'constructor', operacion: 'toString', registro: null })), 'Ana hizo «toString» en «constructor»')
  assert.equal(valorLegible('hallazgos', 'constructor', 'x'), 'x')

  const raros: unknown[] = [null, undefined, 7, 'x', {}, [null, 1, 'x', {}, { campo: 3 }, { campo: 'estado' }, { campo: 'estado', antes: [], despues: {} }]]
  for (const tabla of [...Object.keys(TABLAS), 'otra', 'auth', '']) for (const operacion of ['INSERT', 'UPDATE', 'DELETE', 'inicio_sesion', '']) {
    for (const cambios of raros) for (const partes of raros) for (const mudanza of [null, 'salio', 'entro', 'x']) {
      const r = renglon({ tabla, operacion, cambios, partes, mudanza, registro: null, autor: null, contexto: null })
      const [e] = juntar([r])
      const todo = [textoDe(r), ...detalleDe(e).flatMap((l) => [l.campo, valoresDe(l)])].join(' | ')
      assert.doesNotMatch(todo, /undefined|\[object|NaN|null| {2}/, `${tabla} ${operacion}: ${todo}`)
    }
  }
})

test('cortar el acceso, devolverlo y volver a cortarlo', () => {
  const corte = { tabla: 'accesos_cortados', registro: null, partes: { usuario_id: 'Luis' } }
  const devuelto = 'Acceso devuelto por el administrador de la empresa', cortado = 'Corte de accesos: la empresa pasó a plataforma'
  assert.equal(textoDe(renglon({ ...corte, operacion: 'INSERT', contexto: cortado })), 'Ana cortó los accesos anteriores de Luis')
  assert.equal(textoDe(renglon({ ...corte, operacion: 'INSERT', contexto: 'Acceso devuelto: un socio la nombró administradora' })), 'Ana le dio acceso como administrador a Luis')
  assert.equal(textoDe(renglon({ ...corte, operacion: 'INSERT', contexto: 'Alta por el administrador de la empresa' })), 'Ana dejó lista la cuenta de Luis: su contraseña la pone con la liga que llega a su correo')
  assert.equal(textoDe(renglon({ ...corte, contexto: devuelto, cambios: [{ campo: 'levantado_en', oculto: true }] })), 'Ana le devolvió el acceso a Luis')
  assert.equal(textoDe(renglon({ ...corte, contexto: cortado, cambios: [{ campo: 'levantado_en', oculto: true }] })), 'Ana volvió a cortar los accesos de Luis')
})

test('quién: el sistema, y alguien que ya no está', () => {
  assert.match(textoDe(renglon({ usuario_id: null, autor: null })), /^El sistema /)
  assert.match(textoDe(renglon({ autor: null })), /^Alguien que ya no está en la app /)
})

test('mudanza: se dice, sin nombrar a la otra empresa', () => {
  const sitio = { tabla: 'sitios', registro: 'Norte', cambios: [{ campo: 'nombre', antes: 'Norte' }] }
  assert.equal(textoDe(renglon({ ...sitio, mudanza: 'salio' })), 'Ana movió el sitio Norte a otra empresa: salió de ésta')
  assert.equal(textoDe(renglon({ ...sitio, mudanza: 'entro' })), 'Ana movió el sitio Norte a esta empresa: entró desde otra')
  // La anotada antes de `20261227140000` en un solo renglón: la base manda sólo el lado de ésta.
  const vieja = renglon({ tabla: 'sitios', registro: 'Ya en A', mudanza: 'entro', cambios: [{ campo: 'nombre', despues: 'Ya en A' }] })
  assert.equal(textoDe(vieja), 'Ana movió el sitio Ya en A a esta empresa: entró desde otra')
  assert.deepEqual(detalleDe({ clave: 1, principal: vieja, renglones: [vieja] }).map(valoresDe), ['Ya en A'])
})

test('registro borrado: se lee con el nombre que quedó y no lleva enlace', () => {
  const r = renglon({ operacion: 'DELETE', tabla: 'documentos', registro: 'P-01 · Compras', vivo: false })
  assert.equal(textoDe(r), 'Ana eliminó el documento P-01 · Compras')
  assert.equal(tipoDeEnlace(r), null)
  assert.equal(tipoDeEnlace({ ...r, vivo: true }), 'documento')
  assert.equal(tipoDeEnlace(renglon({ tabla: 'sitios' })), null)
})

test('sesión, cuestionarios y los nombres que son una fecha', () => {
  assert.equal(textoDe(renglon({ tabla: 'auth', operacion: 'inicio_sesion', registro: null })), 'Ana entró a la app')
  assert.equal(textoDe(renglon({ tabla: 'cuest_aplicaciones', registro: null, contexto: 'Cuestionarios: se generaron 5 código(s) de la Guía III' })),
    'Ana trabajó en los cuestionarios NOM-035: se generaron 5 código(s) de la Guía III')
  assert.equal(textoDe(renglon({ tabla: 'asistentes', operacion: 'INSERT', registro: 'Luis', partes: { sesion_id: '2026-12-01 · Alturas' } })),
    'Ana agregó el asistente Luis a la sesión 1 dic 2026 · Alturas')
})

// ── Una cuenta, dos renglones ──
const cuenta = { tabla: 'usuarios', org_id: null, empresa: null, registro: 'Luis', registro_id: 'c1' }
const nota = (contexto: string, x: Partial<RenglonBitacora> = {}) => renglon({ ...cuenta, contexto: `${contexto} — por Ana`, creado_en: '2027-03-14T16:32:02Z', ...x })
const delTrigger = (x: Partial<RenglonBitacora>) => renglon({ ...cuenta, usuario_id: null, autor: null, creado_en: '2027-03-14T16:32:01Z', ...x })

test('la baja de una cuenta se junta en una línea, con su detalle', () => {
  const lista = [nota('Baja de luis@x.mx (cuenta bloqueada)'), delTrigger({ cambios: [cambio('activo', true, false)] })]
  const e = juntar(lista)
  assert.equal(e.length, 1)
  assert.equal(e[0].renglones.length, 2)
  assert.equal(textoDe(e[0].principal), 'Ana dio de baja la cuenta de Luis y la bloqueó')
  assert.deepEqual(detalleDe(e[0]).map(valoresDe), ['Sí → No'])
})

test('el alta junta también el renglón que le pone el rol', () => {
  const e = juntar([
    nota('Alta de luis@x.mx como auditor, con contraseña temporal', { operacion: 'INSERT' }),
    delTrigger({ cambios: [cambio('rol', 'cliente', 'auditor')] }),
    delTrigger({ operacion: 'INSERT', cambios: [{ campo: 'nombre', despues: 'Luis' }] }),
  ])
  assert.equal(e.length, 1)
  assert.equal(textoDe(e[0].principal), 'Ana dio de alta la cuenta de Luis como Auditor, con contraseña temporal')
  assert.deepEqual(detalleDe(e[0]).map(valoresDe), ['Cliente → Auditor', 'Luis'])
})

test('en la duda se muestran los dos', () => {
  const baja = () => nota('Baja de luis@x.mx (cuenta bloqueada)')
  const activo = cambio('activo', true, false)
  const sueltos: [string, RenglonBitacora[]][] = [
    ['otra cuenta', [baja(), delTrigger({ registro_id: 'c2', cambios: [activo] })]],
    ['lejos en el tiempo', [baja(), delTrigger({ cambios: [activo], creado_en: '2027-03-14T16:31:30Z' })]],
    ['después de la nota', [baja(), delTrigger({ cambios: [activo], creado_en: '2027-03-14T16:32:03Z' })]],
    ['otro cambio', [baja(), delTrigger({ cambios: [cambio('telefono', '1', '2')] })]],
    ['lo contrario', [baja(), delTrigger({ cambios: [cambio('activo', false, true)] })]],
    ['con autor', [baja(), delTrigger({ usuario_id: 'u2', autor: 'Eva', cambios: [activo] })]],
    ['la contraseña no toca el perfil', [nota('Contraseña temporal nueva para luis@x.mx'), delTrigger({ cambios: [cambio('rol', 'a', 'b')] })]],
    ['dos candidatos', [baja(), delTrigger({ cambios: [activo] }), delTrigger({ cambios: [activo] })]],
    ['dos notas para uno', [baja(), baja(), delTrigger({ cambios: [activo] })]],
  ]
  for (const [caso, lista] of sueltos) assert.equal(juntar(lista).length, lista.length, caso)
})

test('juntar nunca pierde un renglón ni cambia el orden', () => {
  const lista = [renglon({}), nota('Baja de luis@x.mx (cuenta bloqueada)'), renglon({}), delTrigger({ cambios: [cambio('activo', true, false)] }), renglon({})]
  const e = juntar(lista)
  assert.deepEqual(e.flatMap((x) => x.renglones.map((r) => r.id)).sort(), lista.map((r) => r.id).sort())
  assert.deepEqual(e.map((x) => x.clave), [0, 1, 2, 4].map((i) => lista[i].id))
})

// ── Fechas ──
test('las fechas son las de Ciudad de México, con cualquier zona del aparato', () => {
  assert.equal(diaEnMexico('2027-03-15T05:30:00Z'), '2027-03-14')
  assert.equal(horaEnMexico('2027-03-15T05:30:00Z'), '23:30')
  assert.equal(horaEnMexico('2027-03-15T06:05:00Z'), '00:05')
  const ahora = new Date('2027-03-15T05:30:00Z')
  assert.equal(tituloDeDia('2027-03-14', ahora), 'Hoy')
  assert.equal(tituloDeDia('2027-03-13', ahora), 'Ayer')
  assert.match(tituloDeDia('2027-03-12', ahora), /^Viernes,? 12 de marzo de 2027$/)
  assert.equal(horaEnMexico('no es fecha'), 'no es fecha')
  assert.equal(valorLegible('auditorias', 'cerrada_en', '2027-03-15T05:30:00+00:00'), '14 mar 2027, 23:30')
})

// ── Contra las migraciones ──
const MIGS = new URL('../../../../supabase/migrations/', import.meta.url)
const archivos = readdirSync(MIGS).filter((f) => f.endsWith('.sql')).sort()
const sql = archivos.map((f) => readFileSync(new URL(f, MIGS), 'utf8')).join('\n').replace(/--.*$/gm, '')

test('cubre todas las tablas con trigger de bitácora, y ninguna de más', () => {
  const conTrigger = new Set([...sql.matchAll(/create trigger \w+\s+after [^;]*?\son\s+(?:public\.)?(\w+)[^;]*?execute (?:function|procedure) (?:public\.)?(?:registrar_bitacora|cuest_bitacora_lectores)\(\)/gi)].map((m) => m[1]))
  assert.ok(conTrigger.size >= 51, `sólo se leyeron ${conTrigger.size}`)
  assert.deepEqual(Object.keys(TABLAS).sort(), [...conTrigger].sort())
})

test('todo lo que la base deja leer tiene nombre, y sus tablas son las del traductor', () => {
  const bloques = [...sql.matchAll(/c_campos constant jsonb := '(\{[\s\S]*?\n\s*\})';/g)]
  const campos = JSON.parse(bloques[bloques.length - 1][1]) as Record<string, Record<string, string>>
  assert.deepEqual(Object.keys(campos).sort(), Object.keys(TABLAS).filter((t) => !t.startsWith('cuest_')).sort())
  const sinNombre = Object.entries(campos).flatMap(([t, c]) => Object.values(c).flatMap((x) => x.split(' ')).filter((x) => !conoceCampo(x)).map((x) => `${t}.${x}`))
  assert.deepEqual(sinNombre, [])
  for (const [t, d] of Object.entries(TABLAS)) for (const c of [d.nombrada, d.de?.campo]) {
    if (c) assert.ok(campos[t].p.split(' ').includes(c), `${t}.${c} no llega en \`partes\``)
  }
})

test('cada tabla cae en un grupo del filtro, y uno desconocido no filtra', () => {
  assert.deepEqual(GRUPOS.flatMap((g) => tablasDelGrupo(g.clave) ?? []).sort(), [...Object.keys(TABLAS), 'auth'].sort())
  assert.equal(tablasDelGrupo('x'), null)
  assert.equal(tablasDelGrupo(null), null)
})
