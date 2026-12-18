/**
 * Generador del ensayo de B5 [TW-CESARROEL · B5]. Guion: tarea `CR06` de
 * `docs/09_TAREAS_DEL_DUENO.md`.
 *
 * Desde `summitApp/`, sin dependencias nuevas:
 *
 *   node supabase/pruebas/b5_ensayo/generar.ts --lista
 *     → la lista del personal de la Guía I para pegar en el panel (10 + 2).
 *
 *   node supabase/pruebas/b5_ensayo/generar.ts --gr1 <id Guía I> --gr3 <id Guía III> \
 *        [--credenciales supabase/pruebas/b5_ensayo/privado/credenciales.txt] \
 *        [--salida supabase/pruebas/b5_ensayo/privado/ensayo.sql]
 *     → el `.sql` para el editor SQL de Supabase, y en pantalla qué se espera.
 *
 * ⚠️ `privado/` está en `.gitignore`: ahí van las credenciales y el `.sql`
 * (llevan links y códigos de un solo uso). No se lee ninguna llave ni `.env`,
 * y el generador no se conecta a ninguna base.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { armarSql, leerCredenciales, listaPersonal, resumen } from './ensayo.ts'

const AQUI = dirname(fileURLToPath(import.meta.url))
const PRIVADO = join(AQUI, 'privado')

function opcion(nombre: string): string | undefined {
  const i = process.argv.indexOf(`--${nombre}`)
  return i >= 0 ? process.argv[i + 1] : undefined
}

function principal(): number {
  if (process.argv.includes('--lista')) {
    console.log(listaPersonal())
    return 0
  }
  if (process.argv.includes('--resumen')) {
    console.log(resumen())
    return 0
  }
  const gr1 = opcion('gr1')?.trim()
  const gr3 = opcion('gr3')?.trim()
  if (!gr1 || !gr3) {
    console.error('Uso: node supabase/pruebas/b5_ensayo/generar.ts --gr1 <id Guía I> --gr3 <id Guía III> [--credenciales <archivo>] [--salida <archivo>]')
    console.error('     node supabase/pruebas/b5_ensayo/generar.ts --lista | --resumen')
    return 1
  }
  const archivo = opcion('credenciales') ?? join(PRIVADO, 'credenciales.txt')
  const salida = opcion('salida') ?? join(PRIVADO, 'ensayo.sql')

  let texto: string
  try { texto = readFileSync(archivo, 'utf8') } catch {
    console.error(`No se pudo leer el archivo de credenciales: ${archivo}`)
    return 1
  }
  try {
    const credenciales = leerCredenciales(texto)
    const fecha = new Intl.DateTimeFormat('es-MX', { timeZone: 'America/Mexico_City', dateStyle: 'long' }).format(new Date())
    const { sql, codigosSobrantes } = armarSql({ gr1, gr3, credenciales }, fecha)
    mkdirSync(dirname(salida), { recursive: true })
    writeFileSync(salida, sql, { encoding: 'utf8', mode: 0o600 })
    console.log(`Listo: ${salida}`)
    console.log(`  Guía I: ${credenciales.links.size} links del .sql.${credenciales.linksSobrantes.length > 0 ? ` Para contestar por /c: ${credenciales.linksSobrantes.map((l) => l.nombre).join(', ')}.` : ''}`)
    console.log(`  Guía III: 12 códigos del .sql.${codigosSobrantes.length > 0 ? ` Sin usar (para /c): ${codigosSobrantes.map((c) => `${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8)}`).join(', ')}.` : ''}`)
    console.log('')
    console.log(resumen())
    return 0
  } catch (e) {
    console.error(`No se generó el .sql: ${e instanceof Error ? e.message : 'error desconocido'}`)
    return 1
  }
}

process.exit(principal())
