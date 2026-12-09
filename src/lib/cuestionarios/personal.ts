/**
 * Leer la lista del personal de la Guía I que se pega en el panel
 * [TW-CESARROEL · B3].
 *
 * Un renglón por persona: `nombre, puesto, grupo, contacto`. Separadas por
 * **tabulador** (lo que sale al copiar de una hoja de cálculo), por `;` o por
 * `,`. El grupo se escribe con su valor (`litigio`) o con su etiqueta
 * («Litigio, Amparos y Asistentes»), sin importar mayúsculas ni acentos, y se
 * guarda el **valor** del catálogo de la aplicación. Puesto y contacto pueden ir
 * vacíos.
 *
 * ⚠️ Varias etiquetas llevan coma («Finanzas, Recursos Humanos y TI»). Con comas
 * como separador, el grupo se busca uniendo pedazos hasta que uno case con el
 * catálogo; si no casa ninguno, el renglón es un error, no una suposición.
 *
 * Todo o nada: si un renglón tiene error, no se carga ninguno. Sin
 * dependencias: lo prueba `node --test`.
 */
import type { Opcion } from './esquema.ts'

export const MAX_PERSONAS = 500
export const MAX_TEXTO_LISTA = 200_000
const MAX_CAMPO = 200

export interface PersonaLeida {
  nombre: string
  puesto: string | null
  grupo: string
  contacto: string | null
}

export interface ErrorRenglon {
  /** Número de renglón en lo pegado, desde 1. */
  renglon: number
  motivo: string
}

export interface ListaLeida {
  personas: PersonaLeida[]
  errores: ErrorRenglon[]
}

/** Minúsculas, sin acentos, con los espacios juntos y uno tras cada coma: para comparar. */
export function comparable(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s*,\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim()
}

function buscarGrupo(texto: string, grupos: readonly Opcion[]): string | null {
  const c = comparable(texto)
  if (c === '') return null
  const hallado = grupos.find((g) => comparable(g.valor) === c || comparable(g.etiqueta) === c)
  return hallado ? hallado.valor : null
}

const vacioANull = (t: string | undefined): string | null => {
  const limpio = (t ?? '').trim()
  return limpio === '' ? null : limpio
}

/** Separa un renglón en nombre, puesto, grupo y contacto. */
function partirRenglon(
  renglon: string,
  grupos: readonly Opcion[],
): { ok: true; persona: PersonaLeida } | { ok: false; motivo: string } {
  const separador = renglon.includes('\t') ? '\t' : renglon.includes(';') ? ';' : ','
  const pedazos = renglon.split(separador).map((p) => p.trim())

  const nombre = pedazos[0] ?? ''
  const puesto = pedazos[1]
  if (pedazos.length < 3) return { ok: false, motivo: 'Faltan columnas: se esperan nombre, puesto, grupo y contacto.' }

  let grupo: string | null = null
  let contacto: string | null = null
  if (separador === ',') {
    // El grupo puede llevar comas: se prueba desde el pedazo 3 con el tramo
    // MÁS LARGO primero («Litigio, Amparos y Asistentes» antes que el valor
    // «litigio»); lo que sobra es el contacto.
    for (let fin = pedazos.length; fin >= 3 && grupo === null; fin--) {
      const candidato = buscarGrupo(pedazos.slice(2, fin).join(', '), grupos)
      if (candidato !== null) {
        grupo = candidato
        contacto = vacioANull(pedazos.slice(fin).join(', '))
      }
    }
  } else {
    if (pedazos.length > 4) return { ok: false, motivo: 'Sobran columnas: se esperan nombre, puesto, grupo y contacto.' }
    grupo = buscarGrupo(pedazos[2] ?? '', grupos)
    contacto = vacioANull(pedazos[3])
  }

  if (nombre === '') return { ok: false, motivo: 'Falta el nombre.' }
  if (grupo === null) {
    const escrito = separador === ',' ? pedazos.slice(2).join(',').trim() : (pedazos[2] ?? '').trim()
    return {
      ok: false,
      motivo: escrito === ''
        ? 'Falta el grupo.'
        : `El grupo «${escrito.slice(0, 60)}» no está en el catálogo de esta aplicación.`,
    }
  }
  const persona: PersonaLeida = { nombre, puesto: vacioANull(puesto), grupo, contacto }
  if ([persona.nombre, persona.puesto, persona.contacto].some((t) => (t?.length ?? 0) > MAX_CAMPO)) {
    return { ok: false, motivo: `Un campo pasa de ${MAX_CAMPO} caracteres.` }
  }
  return { ok: true, persona }
}

/**
 * Lee lo pegado. `yaCargados` son los nombres que la aplicación ya tiene: un
 * nombre repetido (en la lista o contra lo ya cargado) es error, para que pegar
 * dos veces la misma lista no duplique links.
 */
export function leerListaPersonal(
  texto: string,
  grupos: readonly Opcion[],
  yaCargados: readonly string[] = [],
): ListaLeida {
  if (typeof texto !== 'string' || texto.length > MAX_TEXTO_LISTA) {
    return { personas: [], errores: [{ renglon: 0, motivo: 'La lista es demasiado larga.' }] }
  }
  const personas: PersonaLeida[] = []
  const errores: ErrorRenglon[] = []
  const vistos = new Set(yaCargados.map(comparable))

  const renglones = texto.split(/\r?\n/)
  renglones.forEach((crudo, i) => {
    const renglon = crudo.trim()
    if (renglon === '') return
    // Un encabezado copiado de la hoja de cálculo («Nombre, Puesto, …»).
    if (personas.length === 0 && errores.length === 0 && comparable(renglon.split(/[\t;,]/)[0] ?? '') === 'nombre') return

    const leido = partirRenglon(renglon, grupos)
    if (!leido.ok) {
      errores.push({ renglon: i + 1, motivo: leido.motivo })
      return
    }
    const clave = comparable(leido.persona.nombre)
    if (vistos.has(clave)) {
      errores.push({ renglon: i + 1, motivo: `«${leido.persona.nombre}» ya está en la lista.` })
      return
    }
    vistos.add(clave)
    personas.push(leido.persona)
  })

  if (personas.length + errores.length === 0) errores.push({ renglon: 0, motivo: 'La lista está vacía.' })
  if (personas.length > MAX_PERSONAS) {
    errores.push({ renglon: 0, motivo: `Son ${personas.length} personas; el máximo por carga es ${MAX_PERSONAS}.` })
  }
  return { personas: errores.length > 0 ? [] : personas, errores }
}
