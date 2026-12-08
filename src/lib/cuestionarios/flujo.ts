/**
 * Lógica pura de la pantalla de contestar [TW-CESARROEL · B2].
 *
 * Qué se muestra, cuánto lleva y cuándo se puede enviar. **Las reglas son las
 * del calificador**: la visibilidad sale de `preguntasVisibles` y «se puede
 * enviar» es «`validarRespuestas` no da errores». Así la pantalla y el servidor
 * nunca discrepan: lo que el botón deja enviar es lo que la API acepta.
 *
 * Sin I/O, sin React y sin nada de la NOM-035: sirve para cualquier definición.
 */
import { preguntasVisibles, validarRespuestas } from './calificador.ts'
import type { Catalogos, Definicion, Seccion } from './esquema.ts'

/** Lo que lleva contestado quien llena el cuestionario. */
export interface Borrador {
  datosGenerales: Record<string, string>
  respuestas: Record<string, string>
}

export const BORRADOR_VACIO: Borrador = { datosGenerales: {}, respuestas: {} }

/** Una sección tal como se pinta: si sus preguntas se ven o se saltan. */
export interface SeccionEnPantalla {
  seccion: Seccion
  /** `false`: la condición no se cumple y sus preguntas no se muestran. */
  preguntasVisibles: boolean
}

/**
 * Las secciones a pintar, en orden. Una sección condicionada **sin filtro**
 * desaparece entera (título e introducción incluidos) si no se cumple su
 * condición; una con filtro deja siempre el filtro a la vista.
 */
export function seccionesEnPantalla(def: Definicion, respuestas: Record<string, string>): SeccionEnPantalla[] {
  return def.secciones
    .map((seccion) => ({ seccion, preguntasVisibles: preguntasVisibles(def, respuestas, seccion) }))
    .filter((s) => s.preguntasVisibles || Boolean(s.seccion.filtro))
}

/**
 * Quita las respuestas de preguntas que hoy no se muestran (un filtro que pasó
 * de «Sí» a «No»). En pantalla se conservan —si vuelve a «Sí», reaparecen—,
 * pero no se envían: el validador rechaza una pregunta oculta contestada.
 * También descarta datos generales vacíos y ids que la definición no tiene.
 */
export function limpiarBorrador(def: Definicion, borrador: Borrador): Borrador {
  const respuestas: Record<string, string> = {}
  for (const s of def.secciones) {
    if (s.filtro) {
      const v = borrador.respuestas[s.filtro.id]
      if (v !== undefined) respuestas[s.filtro.id] = v
    }
  }
  for (const s of def.secciones) {
    if (!preguntasVisibles(def, respuestas, s)) continue
    for (const p of s.preguntas) {
      const v = borrador.respuestas[p.id]
      if (v !== undefined) respuestas[p.id] = v
    }
  }
  // Una condición `alguna_en_seccion` depende de preguntas (no de filtros):
  // con lo copiado arriba ya se resolvió en orden, porque cada sección se
  // evalúa con lo que ya está en `respuestas`. Se repite hasta estabilizar por
  // si una definición encadena condiciones en otro orden.
  for (let i = 0; i < def.secciones.length; i++) {
    let cambio = false
    for (const s of def.secciones) {
      if (!preguntasVisibles(def, respuestas, s)) continue
      for (const p of s.preguntas) {
        const v = borrador.respuestas[p.id]
        if (v !== undefined && respuestas[p.id] === undefined) { respuestas[p.id] = v; cambio = true }
      }
    }
    if (!cambio) break
  }

  const datosGenerales: Record<string, string> = {}
  for (const campo of def.datosGenerales) {
    const v = borrador.datosGenerales[campo.id]
    if (v !== undefined && v.trim() !== '') datosGenerales[campo.id] = v
  }
  return { datosGenerales, respuestas }
}

export interface Avance {
  contestadas: number
  total: number
  /** 0 a 100, entero. */
  porcentaje: number
}

/**
 * Cuánto lleva: datos generales obligatorios, filtros y preguntas **visibles**.
 * Al saltarse una sección, el total baja: la barra mide lo que de verdad falta.
 */
export function avance(def: Definicion, borrador: Borrador): Avance {
  const limpio = limpiarBorrador(def, borrador)
  let total = 0
  let contestadas = 0
  for (const campo of def.datosGenerales) {
    if (!campo.obligatorio) continue
    total++
    if ((limpio.datosGenerales[campo.id] ?? '').trim() !== '') contestadas++
  }
  for (const { seccion, preguntasVisibles: visible } of seccionesEnPantalla(def, limpio.respuestas)) {
    const ids = [
      ...(seccion.filtro ? [seccion.filtro.id] : []),
      ...(visible ? seccion.preguntas.map((p) => p.id) : []),
    ]
    total += ids.length
    contestadas += ids.filter((id) => limpio.respuestas[id] !== undefined).length
  }
  return { contestadas, total, porcentaje: total === 0 ? 0 : Math.floor((contestadas * 100) / total) }
}

/**
 * Si el botón de enviar se activa: el borrador limpio pasa la misma validación
 * que hará el servidor, y el consentimiento —si la definición lo pide— está
 * dado. Turnstile lo añade la pantalla aparte.
 */
export function puedeEnviar(def: Definicion, catalogos: Catalogos, borrador: Borrador, consentimiento: boolean): boolean {
  const limpio = limpiarBorrador(def, borrador)
  const errores = validarRespuestas(
    def,
    { ...limpio, ...(def.textos.consentimiento ? { consentimiento } : {}) },
    catalogos,
  )
  return errores.length === 0
}
