/**
 * Datos del ensayo de B5 y armado del `.sql` [TW-CESARROEL · B5].
 *
 * Lógica pura (sin red, sin base, sin archivos): la usan `generar.ts` (el
 * comando que corre Charles) y `punta_a_punta.ts` (la prueba local). Las
 * respuestas son **deterministas** (semilla fija): dos corridas dan el mismo
 * `.sql` salvo por las credenciales, que pone el panel.
 *
 * ⚠️ Las calificaciones las calcula `calificar()` de `src/lib/cuestionarios/`,
 * la misma función que usa la API de `/c`; aquí no se escribe ni se recalcula
 * ningún puntaje. El texto de los reactivos no se copia: sólo se usan los ids
 * de la definición.
 *
 * ⚠️ El `.sql` sólo llama a `cuest_enviar()`. Los candados (organización de
 * demostración, aplicación abierta y sin respuestas, cuestionario y catálogos
 * esperados) van ANTES del primer envío y dentro del mismo bloque `do`, que es
 * una sola transacción: si algo falla no queda nada escrito.
 */
import { calificar } from '../../../src/lib/cuestionarios/calificador.ts'
import type { ResultadoConteo, ResultadoSuma } from '../../../src/lib/cuestionarios/calificador.ts'
import { normalizarCodigo } from '../../../src/lib/cuestionarios/codigos.ts'
import { definiciones } from '../../../src/lib/cuestionarios/definiciones/index.ts'
import { VERSION_CONSENTIMIENTO } from '../../../src/lib/cuestionarios/envio.ts'
import type { Catalogos, Definicion } from '../../../src/lib/cuestionarios/esquema.ts'
import { informeGr3 } from '../../../src/lib/cuestionarios/informes/gr3.ts'
import type { InformeGr3 } from '../../../src/lib/cuestionarios/informes/gr3.ts'
import { renglonesMedioOMas } from '../../../src/lib/cuestionarios/informes/gr3.ts'
import { comparable } from '../../../src/lib/cuestionarios/personal.ts'
import { catalogosParaDefinicion, obtenerPreajuste } from '../../../src/lib/cuestionarios/preajustes.ts'

export const GR1: Definicion = definiciones['nom035-gr1@1']
export const GR3: Definicion = definiciones['nom035-gr3@1']

/** Los catálogos que el panel copia a cada aplicación con el preajuste «César Roel». */
function catalogosDe(def: Definicion): Catalogos {
  const preajuste = obtenerPreajuste('cesar-roel')
  const c = preajuste ? catalogosParaDefinicion(preajuste, def) : null
  if (!c) throw new Error(`El preajuste cesar-roel no trae los catálogos de ${def.clave}`)
  return c
}
export const CATALOGOS_GR1 = catalogosDe(GR1)
export const CATALOGOS_GR3 = catalogosDe(GR3)

/** Semilla fija del ensayo. Cambiarla cambia todas las respuestas de la Guía III. */
export const SEMILLA = 20261218

/** mulberry32: generador pseudoaleatorio de 32 bits, determinista. */
function azar(semilla: number): () => number {
  let a = semilla >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/* ─── Guía III ───────────────────────────────────────────────────────────── */

export type NivelId = 'nulo' | 'bajo' | 'medio' | 'alto' | 'muy_alto'

/** Los tres grupos del ensayo (decisión de Charles: 6 / 4 / 2). */
export const GRUPOS_ENSAYO = { A: 'litigio', B: 'consultoria', C: 'recepcion' } as const
export type LetraGrupo = keyof typeof GRUPOS_ENSAYO

export interface PerfilGr3 {
  letra: LetraGrupo
  tipo_puesto: string
  antiguedad: string
  /** Nivel de la calificación final que debe salir. */
  nivel: NivelId
  clientes: 'si' | 'no'
  jefatura: 'si' | 'no'
}

/** 12 respuestas: A con 6, B con 4, C con 2. Finales: 2 nulo, 3 bajo, 3 medio, 2 alto, 2 muy alto. */
export const PERFILES_GR3: readonly PerfilGr3[] = [
  { letra: 'A', tipo_puesto: 'profesional', antiguedad: 'mas_3', nivel: 'nulo', clientes: 'si', jefatura: 'no' },
  { letra: 'A', tipo_puesto: 'profesional', antiguedad: '1_a_3', nivel: 'bajo', clientes: 'si', jefatura: 'no' },
  { letra: 'A', tipo_puesto: 'profesional', antiguedad: 'menos_1', nivel: 'medio', clientes: 'no', jefatura: 'no' },
  { letra: 'A', tipo_puesto: 'operativo', antiguedad: 'mas_3', nivel: 'alto', clientes: 'no', jefatura: 'no' },
  { letra: 'A', tipo_puesto: 'supervisor', antiguedad: 'mas_3', nivel: 'muy_alto', clientes: 'si', jefatura: 'si' },
  { letra: 'A', tipo_puesto: 'operativo', antiguedad: '1_a_3', nivel: 'medio', clientes: 'si', jefatura: 'no' },
  { letra: 'B', tipo_puesto: 'operativo', antiguedad: 'menos_1', nivel: 'nulo', clientes: 'si', jefatura: 'no' },
  { letra: 'B', tipo_puesto: 'profesional', antiguedad: 'mas_3', nivel: 'bajo', clientes: 'si', jefatura: 'no' },
  { letra: 'B', tipo_puesto: 'supervisor', antiguedad: 'mas_3', nivel: 'alto', clientes: 'si', jefatura: 'si' },
  { letra: 'B', tipo_puesto: 'operativo', antiguedad: '1_a_3', nivel: 'muy_alto', clientes: 'si', jefatura: 'no' },
  { letra: 'C', tipo_puesto: 'operativo', antiguedad: 'mas_3', nivel: 'bajo', clientes: 'no', jefatura: 'no' },
  { letra: 'C', tipo_puesto: 'operativo', antiguedad: 'menos_1', nivel: 'medio', clientes: 'no', jefatura: 'no' },
]

/** Puntaje medio por ítem (0–4) con que se empieza a buscar cada nivel. */
const INTENSIDAD: Record<NivelId, number> = { nulo: 0.3, bajo: 0.9, medio: 1.25, alto: 1.7, muy_alto: 2.5 }

/** Sesgo por dominio: el despacho «sale» con carga y jornada altas y ambiente físico bajo. */
const SESGO: Record<string, number> = {
  carga_trabajo: 0.8,
  jornada_trabajo: 1.2,
  interferencia_trabajo_familia: 0.7,
  condiciones_ambiente: -0.6,
  violencia: -0.4,
}

export interface EnvioGr3 {
  datosGenerales: Record<string, string>
  respuestas: Record<string, string>
  calificacion: ResultadoSuma
}

function dominioDeItem(def: Definicion): Map<string, string> {
  const m = new Map<string, string>()
  if (def.calificacion.tipo !== 'suma') return m
  for (const cat of def.calificacion.agrupacion) for (const dom of cat.dominios) for (const dim of dom.dimensiones) for (const it of dim.items) m.set(it, dom.id)
  return m
}

/** Una respuesta de la Guía III que califica exactamente con el nivel del perfil. */
function respuestaGr3(perfil: PerfilGr3, indice: number): EnvioGr3 {
  const cal = GR3.calificacion
  if (cal.tipo !== 'suma') throw new Error('La Guía III debía ser de suma')
  const opciones = GR3.escalas.escala5!.opciones.map((o) => o.valor)
  const dominios = dominioDeItem(GR3)
  const datosGenerales = { grupo: GRUPOS_ENSAYO[perfil.letra], tipo_puesto: perfil.tipo_puesto, antiguedad: perfil.antiguedad }
  for (let intento = 0; intento < 2000; intento++) {
    const r = azar(SEMILLA + indice * 7919 + intento)
    const base = INTENSIDAD[perfil.nivel] + (r() - 0.5) * 0.6
    const respuestas: Record<string, string> = {}
    for (const s of GR3.secciones) {
      let visible = true
      if (s.filtro) {
        const valor = s.filtro.id === 'filtro_clientes' ? perfil.clientes : perfil.jefatura
        respuestas[s.filtro.id] = valor
        visible = valor === 'si'
      }
      if (!visible) continue
      for (const p of s.preguntas) {
        const deseado = base + (SESGO[dominios.get(p.id) ?? ''] ?? 0) + (r() - 0.5) * 2
        const puntaje = Math.max(0, Math.min(4, Math.round(deseado)))
        const fila = cal.valores.find((f) => f.items.includes(p.id))
        if (!fila) throw new Error(`El ítem ${p.id} no tiene fila de valores`)
        respuestas[p.id] = opciones[fila.puntajes.indexOf(puntaje)]
      }
    }
    const c = calificar(GR3, { datosGenerales, respuestas }, CATALOGOS_GR3)
    if (!c.ok) throw new Error(`Respuesta inválida (Guía III, ${indice}): ${c.errores.map((e) => e.mensaje).join('; ')}`)
    if (c.resultado.tipo === 'suma' && c.resultado.cfinal.nivel.id === perfil.nivel) {
      return { datosGenerales, respuestas, calificacion: c.resultado }
    }
  }
  throw new Error(`No se encontró una respuesta de nivel ${perfil.nivel} para el perfil ${indice}`)
}

export const ENVIOS_GR3: readonly EnvioGr3[] = PERFILES_GR3.map(respuestaGr3)

/**
 * Lo que Charles contesta a mano por `/c` en la Guía III (guion CR06): «Algunas
 * veces» en todo y «No» en los dos filtros. «Algunas veces» vale 2 en los dos
 * sentidos de la tabla 3.1: 64 ítems × 2 = 128, nivel Alto.
 */
export function respuestaManualGr3(letra: LetraGrupo): EnvioGr3 {
  const datosGenerales = { grupo: GRUPOS_ENSAYO[letra], tipo_puesto: 'profesional', antiguedad: '1_a_3' }
  const respuestas: Record<string, string> = {}
  for (const s of GR3.secciones) {
    if (s.filtro) { respuestas[s.filtro.id] = 'no'; continue }
    for (const p of s.preguntas) respuestas[p.id] = 'algunas_veces'
  }
  const c = calificar(GR3, { datosGenerales, respuestas }, CATALOGOS_GR3)
  if (!c.ok || c.resultado.tipo !== 'suma') throw new Error('La respuesta manual de la Guía III no califica')
  return { datosGenerales, respuestas, calificacion: c.resultado }
}

/** El informe que darían estas respuestas (lo mismo que calcula el panel con lo guardado). */
export function informeDe(envios: readonly EnvioGr3[]): InformeGr3 {
  return informeGr3(GR3, envios.map((e) => ({ datos_generales: e.datosGenerales, calificacion: e.calificacion })), CATALOGOS_GR3)
}

/* ─── Guía I ─────────────────────────────────────────────────────────────── */

export interface PerfilGr1 {
  nombre: string
  puesto: string
  grupo: string
  /** Ids con «Sí»; todo lo demás visible va «No». */
  si: string[]
  /** Por qué camino sale el resultado (para el resumen y el guion). */
  camino: string
}

/** 10 personas inventadas, con nombres evidentes de prueba. 4 requieren valoración clínica. */
export const PERFILES_GR1: readonly PerfilGr1[] = [
  { nombre: 'Prueba Uno', puesto: 'Abogado (prueba)', grupo: 'litigio', si: [], camino: 'a) todo «No» en la Sección I' },
  { nombre: 'Prueba Dos', puesto: 'Pasante (prueba)', grupo: 'litigio', si: [], camino: 'a) todo «No» en la Sección I' },
  { nombre: 'Prueba Tres', puesto: 'Asistente (prueba)', grupo: 'corresponsalia', si: [], camino: 'a) todo «No» en la Sección I' },
  { nombre: 'Prueba Cuatro', puesto: 'Abogada (prueba)', grupo: 'litigio', si: ['I.2', 'II.1'], camino: 'b.1) un «Sí» en la Sección II' },
  { nombre: 'Prueba Cinco', puesto: 'Consultor (prueba)', grupo: 'consultoria', si: ['I.5', 'III.1', 'III.4', 'III.5', 'IV.2'], camino: 'b.2) tres «Sí» en la Sección III' },
  { nombre: 'Prueba Seis', puesto: 'Recepcionista (prueba)', grupo: 'recepcion', si: ['I.6', 'III.2', 'III.6', 'IV.1', 'IV.3'], camino: 'b.3) dos «Sí» en la Sección IV' },
  { nombre: 'Prueba Siete', puesto: 'Gerente (prueba)', grupo: 'gerencias', si: ['I.1', 'I.3', 'II.2', 'III.1', 'III.2', 'III.3', 'III.7', 'IV.1', 'IV.4', 'IV.5'], camino: 'b.1, b.2 y b.3 a la vez' },
  { nombre: 'Prueba Ocho', puesto: 'Analista (prueba)', grupo: 'finanzas', si: ['I.2', 'III.3', 'III.5', 'IV.2'], camino: 'b) Sí en la Sección I, pero sin llegar a ningún supuesto' },
  { nombre: 'Prueba Nueve', puesto: 'Archivista (prueba)', grupo: 'recepcion', si: [], camino: 'a) todo «No» en la Sección I' },
  { nombre: 'Prueba Diez', puesto: 'Auxiliar (prueba)', grupo: 'corresponsalia', si: ['I.4'], camino: 'b) Sí en la Sección I y todo lo demás «No»' },
]

/** Las dos personas que Charles contesta a mano por `/c` (no las siembra el `.sql`). */
export const PERSONAS_MANUALES_GR1 = [
  { nombre: 'Prueba Once', puesto: 'Abogado (prueba)', grupo: 'litigio', si: ['I.2', 'II.1'], camino: 'b.1) a mano por /c' },
  { nombre: 'Prueba Doce', puesto: 'Pasante (prueba)', grupo: 'consultoria', si: [], camino: 'a) a mano por /c' },
] as const satisfies readonly PerfilGr1[]

export interface EnvioGr1 {
  nombre: string
  datosGenerales: Record<string, string>
  respuestas: Record<string, string>
  calificacion: ResultadoConteo
  consentimientoTexto: string
  consentimientoVersion: string
}

/** Las respuestas de una persona, como las arma la pantalla: lo oculto no va. */
export function respuestaGr1(p: PerfilGr1): EnvioGr1 {
  const algunaI = p.si.some((id) => id.startsWith('I.'))
  const respuestas: Record<string, string> = {}
  for (const s of GR1.secciones) {
    if (s.id !== 'I' && !algunaI) continue
    for (const q of s.preguntas) respuestas[q.id] = p.si.includes(q.id) ? 'si' : 'no'
  }
  const datosGenerales = { nombre: p.nombre, puesto: p.puesto, grupo: p.grupo }
  const c = calificar(GR1, { datosGenerales, respuestas, consentimiento: true }, CATALOGOS_GR1)
  if (!c.ok || c.resultado.tipo !== 'conteo') throw new Error(`Respuesta inválida (Guía I, ${p.nombre})`)
  // Igual que `procesarEnvio()` de `envio.ts`.
  const consentimiento = GR1.textos.consentimiento!
  return {
    nombre: p.nombre,
    datosGenerales,
    respuestas,
    calificacion: c.resultado,
    consentimientoTexto: `${consentimiento.texto}\n☑ ${consentimiento.aceptacion}\nNombre escrito: ${p.nombre}`,
    consentimientoVersion: `${GR1.clave}@${GR1.version}/${VERSION_CONSENTIMIENTO}`,
  }
}

export const ENVIOS_GR1: readonly EnvioGr1[] = PERFILES_GR1.map(respuestaGr1)

/** La lista que Charles pega en el panel («Pegar la lista del personal»): 10 + 2. */
export function listaPersonal(): string {
  const etiqueta = (v: string) => CATALOGOS_GR1.grupos.find((g) => g.valor === v)?.etiqueta ?? v
  return [...PERFILES_GR1, ...PERSONAS_MANUALES_GR1].map((p) => `${p.nombre}; ${p.puesto}; ${etiqueta(p.grupo)};`).join('\n')
}

/* ─── Credenciales ───────────────────────────────────────────────────────── */

export interface Credenciales {
  /** Nombre (de PERFILES_GR1) → token del link. */
  links: Map<string, string>
  /** Códigos canónicos en el orden en que se pegaron, sin repetir. */
  codigos: string[]
  /** Links de personas que no siembra el `.sql` (las de `/c`). */
  linksSobrantes: { nombre: string; link: string }[]
}

/**
 * Lee el archivo de credenciales tal como sale del panel:
 *   - Guía I: lo que copia «Copiar todos (nombre y link)» (`nombre<TAB>link`);
 *   - Guía III: los códigos de «Ver los códigos» (separados por « · ») o
 *     tecleados de la hoja, con o sin guiones, uno o varios por renglón.
 * Renglones vacíos y los que empiezan con `#` se ignoran. Lanza con el número
 * de renglón si algo no se entiende.
 */
export function leerCredenciales(texto: string): Credenciales {
  const links = new Map<string, string>()
  const linksSobrantes: { nombre: string; link: string }[] = []
  const codigos: string[] = []
  const porNombre = new Map(PERFILES_GR1.map((p) => [comparable(p.nombre), p.nombre]))
  texto.split(/\r?\n/).forEach((crudo, i) => {
    const renglon = crudo.trim()
    if (renglon === '' || renglon.startsWith('#')) return
    const link = renglon.match(/(\S*\/c\/([A-Za-z0-9_-]+))\s*$/)
    if (link) {
      const nombre = renglon.slice(0, renglon.length - link[0].length).replace(/[\s\t,;:]+$/, '').trim()
      if (nombre === '') throw new Error(`Renglón ${i + 1}: un link sin nombre. Copia con «Copiar todos (nombre y link)».`)
      const propio = porNombre.get(comparable(nombre))
      if (!propio) { linksSobrantes.push({ nombre, link: link[1] }); return }
      if (links.has(propio)) throw new Error(`Renglón ${i + 1}: «${propio}» viene dos veces.`)
      links.set(propio, link[2])
      return
    }
    for (const pedazo of renglon.split(/[\s·•,;|]+/).filter(Boolean)) {
      const c = normalizarCodigo(pedazo)
      if (!c) throw new Error(`Renglón ${i + 1}: «${pedazo.slice(0, 20)}» no es un link ni un código.`)
      if (!codigos.includes(c)) codigos.push(c)
    }
  })
  return { links, codigos, linksSobrantes }
}

/* ─── El .sql ────────────────────────────────────────────────────────────── */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Literal de SQL con dólares; revienta si el contenido trae la marca (no debería). */
function lit(texto: string, marca = 'v'): string {
  const d = `$${marca}$`
  if (texto.includes(d) || texto.includes('$ensayo$')) throw new Error(`El texto trae la marca ${d}`)
  return `${d}${texto}${d}`
}
const json = (valor: unknown) => `${lit(JSON.stringify(valor), 'j')}::jsonb`

function candado(nombre: string, variable: string, definicionId: string, catalogos: Catalogos): string {
  return `
  -- ${nombre}
  select a.estado, a.definicion_id, a.catalogos, o.es_demo
    into v_estado, v_definicion, v_catalogos, v_demo
    from public.cuest_aplicaciones a
    join public.organizaciones o on o.id = a.org_id
   where a.id = ${variable}
     for share of a;
  if not found then
    raise exception 'ENSAYO ABORTADO: la aplicación de la ${nombre} (%) no existe. No se escribió nada.', ${variable};
  end if;
  if v_demo is distinct from true then
    raise exception 'ENSAYO ABORTADO: la organización de la ${nombre} NO es de demostración (es_demo no es true). No se escribió nada.';
  end if;
  if v_definicion <> ${lit(definicionId)} then
    raise exception 'ENSAYO ABORTADO: la aplicación % no es de la ${nombre} (es %). No se escribió nada.', ${variable}, v_definicion;
  end if;
  if v_estado <> 'abierta' then
    raise exception 'ENSAYO ABORTADO: la aplicación de la ${nombre} está «%», no abierta. No se escribió nada.', v_estado;
  end if;
  if v_catalogos <> ${json(catalogos)} then
    raise exception 'ENSAYO ABORTADO: la aplicación de la ${nombre} no se creó con el preajuste «César Roel Abogados». No se escribió nada.';
  end if;
  if exists (select 1 from public.cuest_respuestas r where r.aplicacion_id = ${variable}) then
    raise exception 'ENSAYO ABORTADO: la aplicación de la ${nombre} ya tiene respuestas (no se siembra dos veces). No se escribió nada.';
  end if;`
}

export interface Entrada {
  gr1: string
  gr3: string
  credenciales: Credenciales
}

export interface Armado {
  sql: string
  /** Códigos que el `.sql` no usa: son los de `/c`. */
  codigosSobrantes: string[]
}

/**
 * El `.sql` del ensayo: un solo bloque `do` (una transacción) con los candados
 * primero y luego 10 + 12 llamadas a `cuest_enviar()`; al final, un `select`
 * con lo que quedó (el editor de Supabase no enseña los `raise notice`).
 */
export function armarSql(e: Entrada, fecha: string): Armado {
  if (!UUID.test(e.gr1) || !UUID.test(e.gr3)) throw new Error('Los ids de las aplicaciones deben ser uuid.')
  if (e.gr1.toLowerCase() === e.gr3.toLowerCase()) throw new Error('El id de la Guía I y el de la Guía III son el mismo.')
  const faltan = PERFILES_GR1.filter((p) => !e.credenciales.links.has(p.nombre)).map((p) => p.nombre)
  if (faltan.length > 0) throw new Error(`Faltan los links de: ${faltan.join(', ')}.`)
  if (e.credenciales.codigos.length < ENVIOS_GR3.length) {
    throw new Error(`Hacen falta ${ENVIOS_GR3.length} códigos de la Guía III y hay ${e.credenciales.codigos.length}.`)
  }
  const codigos = e.credenciales.codigos.slice(0, ENVIOS_GR3.length)

  const envios1 = ENVIOS_GR1.map((x) => `
  perform public.cuest_enviar(v_gr1, ${lit(e.credenciales.links.get(x.nombre)!, 'c')},
    ${json(x.datosGenerales)},
    ${json(x.respuestas)},
    ${json(x.calificacion)},
    ${lit(x.consentimientoTexto, 't')}, ${lit(x.consentimientoVersion, 't')});`).join('')
  const envios3 = ENVIOS_GR3.map((x, i) => `
  perform public.cuest_enviar(v_gr3, ${lit(codigos[i], 'c')},
    ${json(x.datosGenerales)},
    ${json(x.respuestas)},
    ${json(x.calificacion)});`).join('')

  const sql = `-- ============================================================================
-- TW-CESARROEL · B5 · ENSAYO en la organización de DEMOSTRACIÓN
-- Generado el ${fecha} por supabase/pruebas/b5_ensayo/generar.ts (semilla ${SEMILLA}).
--
-- ⚠️ CONTIENE CREDENCIALES DE UN SOLO USO. No se sube al repositorio, no se
-- comparte. Después de pegarlo en el editor SQL de Supabase, se borra.
--
-- Qué hace: ${ENVIOS_GR1.length} respuestas de la Guía I y ${ENVIOS_GR3.length} de la Guía III, todas
-- por public.cuest_enviar() (la misma función que usa /c), con la calificación
-- de src/lib/cuestionarios/calificador.ts. Antes de enviar nada comprueba que
-- las dos aplicaciones sean de una organización con es_demo = true, estén
-- abiertas, sean de la guía correcta, con el preajuste César Roel, y no
-- tengan respuestas. Todo va en un solo bloque: si algo falla, no queda nada.
-- ============================================================================

do $ensayo$
declare
  v_gr1        uuid := ${lit(e.gr1)};
  v_gr3        uuid := ${lit(e.gr3)};
  v_estado     text;
  v_definicion text;
  v_catalogos  jsonb;
  v_demo       boolean;
  v_n1         integer;
  v_n3         integer;
  v_avance     record;
begin
  -- ── Candados (antes de cualquier envío) ──────────────────────────────────
${candado('Guía I', 'v_gr1', 'nom035-gr1@1', CATALOGOS_GR1)}
${candado('Guía III', 'v_gr3', 'nom035-gr3@1', CATALOGOS_GR3)}

  -- ── Guía I: ${ENVIOS_GR1.length} personas de prueba ──────────────────────────────────────${envios1}

  -- ── Guía III: ${ENVIOS_GR3.length} respuestas anónimas (el folio lo pone cuest_enviar) ─────${envios3}

  -- ── Lo que entró ─────────────────────────────────────────────────────────
  select count(*) into v_n1 from public.cuest_respuestas where aplicacion_id = v_gr1;
  select count(*) into v_n3 from public.cuest_respuestas where aplicacion_id = v_gr3;
  if v_n1 <> ${ENVIOS_GR1.length} or v_n3 <> ${ENVIOS_GR3.length} then
    raise exception 'ENSAYO ABORTADO: entraron % y % respuestas (se esperaban ${ENVIOS_GR1.length} y ${ENVIOS_GR3.length}). No se escribió nada.', v_n1, v_n3;
  end if;
  raise notice 'ENSAYO: entraron % respuestas en la Guía I y % en la Guía III.', v_n1, v_n3;
  -- cuest_avance() pide la sesión de un socio o consultor: desde el editor SQL
  -- (sin sesión) no devuelve filas, y se dice.
  for v_avance in select 'Guía I' as guia, * from public.cuest_avance(v_gr1)
                  union all select 'Guía III', * from public.cuest_avance(v_gr3) loop
    raise notice 'cuest_avance (%): convocados %, participantes %, contestaron %, códigos %, usados %.',
      v_avance.guia, v_avance.total_convocado, v_avance.participantes, v_avance.contestaron, v_avance.codigos, v_avance.codigos_usados;
  end loop;
  if not found then
    raise notice 'cuest_avance: sin filas (el editor SQL no tiene la sesión de un socio). Ver la tabla de abajo.';
  end if;
end
$ensayo$;

-- Resumen visible en el editor SQL (los mismos números que cuest_avance).
select g.guia,
       a.estado,
       a.total_convocado as convocados,
       (select count(*) from public.cuest_participantes p where p.aplicacion_id = a.id) as participantes,
       (select count(*) from public.cuest_codigos c where c.aplicacion_id = a.id) as codigos,
       (select count(*) from public.cuest_codigos c where c.aplicacion_id = a.id and c.usado) as codigos_usados,
       (select count(*) from public.cuest_respuestas r where r.aplicacion_id = a.id) as contestaron
  from (values ('Guía I', ${lit(e.gr1)}::uuid), ('Guía III', ${lit(e.gr3)}::uuid)) as g(guia, id)
  join public.cuest_aplicaciones a on a.id = g.id;
`
  return { sql, codigosSobrantes: e.credenciales.codigos.slice(ENVIOS_GR3.length) }
}

/* ─── Resumen para la consola y el guion ─────────────────────────────────── */

const ETIQUETA_LETRA = (l: LetraGrupo) => `${l} = ${CATALOGOS_GR3.grupos.find((g) => g.valor === GRUPOS_ENSAYO[l])?.etiqueta}`

/** Qué grupos se verían (con su número) y cuáles se ocultan, y por qué. */
export function gruposVisibles(envios: readonly EnvioGr3[]): string {
  const inf = informeDe(envios)
  if (!inf.publicable) return 'nada (menos de 5 respuestas)'
  const corte = inf.cortes.find((c) => c.campo === 'grupo')
  const visibles = new Set(corte?.grupos.map((g) => g.valor) ?? [])
  const partes: string[] = []
  const ocultos: string[] = []
  for (const g of CATALOGOS_GR3.grupos) {
    const n = envios.filter((e) => e.datosGenerales.grupo === g.valor).length
    if (n === 0) continue
    const letra = (Object.keys(GRUPOS_ENSAYO) as LetraGrupo[]).find((l) => GRUPOS_ENSAYO[l] === g.valor) ?? g.valor
    if (visibles.has(g.valor)) partes.push(`${letra} (${n})`)
    else ocultos.push(`${letra} (${n}${n >= 5 ? ', por complemento' : ''})`)
  }
  return `visibles ${partes.join(', ') || 'ninguno'} · ocultos ${ocultos.join(', ') || 'ninguno'}`
}

export function resumen(): string {
  const l: string[] = []
  const semilla = informeDe(ENVIOS_GR3)
  l.push(`Guía III · ${ENVIOS_GR3.length} respuestas del .sql (grupos ${(['A', 'B', 'C'] as const).map(ETIQUETA_LETRA).join(' · ')}):`)
  ENVIOS_GR3.forEach((x, i) => l.push(`  ${String(i + 1).padStart(2)}. ${PERFILES_GR3[i].letra} · final ${x.calificacion.cfinal.valor} (${x.calificacion.cfinal.nivel.etiqueta})`))
  if (semilla.publicable) {
    l.push(`  Distribución: ${semilla.distribucion.map((d) => `${d.nivel.etiqueta} ${d.numero}`).join(' · ')}`)
    l.push(`  Grupos: ${gruposVisibles(ENVIOS_GR3)}`)
    l.push(`  Centro: final ${semilla.centro.final.nivel.etiqueta}; Medio o más: ${renglonesMedioOMas(GR3, semilla.centro).map((r) => `${r.nombre} (${r.nivel.etiqueta})`).join(', ')}`)
  }
  l.push('  Con las 2 que Charles contesta por /c («Algunas veces» en todo, filtros «No»: Alto):')
  for (const [quien, letras] of ESCENARIOS_MANUALES) {
    l.push(`    ${quien.padEnd(18)} → ${gruposVisibles([...ENVIOS_GR3, ...letras.map(respuestaManualGr3)])}`)
  }
  l.push('')
  l.push(`Guía I · ${ENVIOS_GR1.length} personas del .sql:`)
  for (const [i, x] of ENVIOS_GR1.entries()) l.push(`  ${x.nombre.padEnd(14)} ${x.calificacion.etiqueta.padEnd(28)} ${PERFILES_GR1[i].camino}`)
  const req = ENVIOS_GR1.filter((x) => x.calificacion.requiereValoracion).length
  l.push(`  Requieren: ${req} de ${ENVIOS_GR1.length}. Con Prueba Once (requiere) y Prueba Doce (no) por /c: ${req + 1} de ${ENVIOS_GR1.length + 2} → ${req + 1} constancias.`)
  return l.join('\n')
}

/** Dónde puede caer cada una de las 2 respuestas manuales de la Guía III. */
export const ESCENARIOS_MANUALES: readonly [string, LetraGrupo[]][] = [
  ['1 en B y 1 en C', ['B', 'C']],
  ['las 2 en A', ['A', 'A']],
  ['las 2 en B', ['B', 'B']],
  ['las 2 en C', ['C', 'C']],
  ['1 en A y 1 en B', ['A', 'B']],
  ['1 en A y 1 en C', ['A', 'C']],
]
