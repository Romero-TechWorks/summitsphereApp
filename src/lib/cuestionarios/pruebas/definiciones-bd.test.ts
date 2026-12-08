/**
 * La siembra de `cuest_definiciones` contra el registro de TS [TW-CESARROEL · B1].
 *
 * La base decide la identidad (nominativa/anónima) y los catálogos que exige
 * cada aplicación a partir de `cuest_definiciones`, que siembra la migración.
 * Si alguien registra una definición en TS sin sembrarla (o la siembra con otra
 * identidad o catálogos), esto falla.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { definiciones } from '../definiciones/index.ts'
import { catalogosRequeridos } from '../calificador.ts'

const MIGRACION = new URL('../../../../supabase/migrations/20261208120000_cuestionarios_nom035.sql', import.meta.url)

/** Renglones `('id', 'identidad', '{a,b}')` entre las marcas de la siembra. */
function siembra(): [string, string, string[]][] {
  const sql = readFileSync(MIGRACION, 'utf8')
  const inicio = sql.indexOf('-- siembra:cuest_definiciones')
  const fin = sql.indexOf('-- fin:cuest_definiciones')
  assert.ok(inicio >= 0 && fin > inicio, 'no están las marcas de la siembra en la migración')
  const bloque = sql.slice(inicio, fin)
  return [...bloque.matchAll(/\('([^']+)',\s*'([^']+)',\s*'\{([^}]*)\}'\)/g)].map(
    ([, id, identidad, cats]) => [id, identidad, cats === '' ? [] : cats.split(',')],
  )
}

test('cuest_definiciones sembrada = registro de definiciones (id, identidad, catálogos)', () => {
  const enTs = Object.entries(definiciones)
    .map(([id, d]): [string, string, string[]] => [id, d.identidad, catalogosRequeridos(d)])
    .sort(([a], [b]) => a.localeCompare(b))
  const enBd = siembra().sort(([a], [b]) => a.localeCompare(b))
  assert.ok(enBd.length > 0, 'la siembra está vacía')
  assert.deepEqual(enBd, enTs)
})
