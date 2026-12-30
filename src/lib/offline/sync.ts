/**
 * El vaciado de la cola: lo que pasa cuando vuelve la señal.
 *
 * Se dispara solo —al recuperar la red, al volver la app al frente, y cada
 * treinta segundos mientras quede algo— y también a mano desde el indicador de
 * conexión.
 */

import type { QueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { esFalloDeRed, mensajeDeError } from '@/lib/supabase/errores'
import { refrescarSubidas, sincronizarAdjuntos, leerSubidas } from './adjuntos'
import { marcarFallo, pendientes, quitarDeCola, refrescarCola } from './cola'
import { ejecutarOperacion } from './mutate'

export type ResultadoSincronia = {
  enviadas: number
  fallidas: number
  /** Binarios que llegaron al bucket en esta tanda [F02·B2b]. */
  adjuntos: number
}

/** Una sola sincronía a la vez: dos en paralelo mandarían la misma fila dos veces. */
let sincronizando = false

export async function sincronizar(cliente: QueryClient): Promise<ResultadoSincronia> {
  const vacio: ResultadoSincronia = { enviadas: 0, fallidas: 0, adjuntos: 0 }

  if (sincronizando) return vacio
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return vacio

  sincronizando = true
  let enviadas = 0
  let fallidas = 0

  try {
    // ⚠️ Sin sesión NO se reproduce nada, y no es una optimización.
    //
    // Esta función corre al montar la app, y las políticas de la base son todas
    // `TO authenticated`. Si el token todavía no está listo —o caducó mientras
    // el teléfono estaba sin señal—, cada operación saldría como anónima, el
    // RLS la rechazaría con un 42501 legítimo y `marcarFallo` la daría por
    // perdida para siempre. No es que el servidor la haya rechazado: es que no
    // llegó a presentarse. Se queda en la cola y se intenta al siguiente aviso.
    const { data: { session } } = await createClient().auth.getSession()
    if (!session) return vacio

    // ⚠️ Si quedó algo a medias de una sesión anterior, la lista en memoria está
    // vacía hasta que se lee de IndexedDB. Sin esto, la primera sincronía tras
    // abrir la app no subiría los adjuntos pendientes.
    await refrescarSubidas()

    // ⚠️ En serie y en orden. Ver `cola.ts`: el paralelo rompe la secuencia.
    for (const operacion of pendientes()) {
      try {
        await ejecutarOperacion(operacion)
        await quitarDeCola(operacion.id)
        enviadas++
      } catch (error) {
        if (esFalloDeRed(error)) {
          // Se cortó otra vez a media cola. Lo que queda espera su turno: no se
          // marca como fallido, porque no falló nada.
          break
        }
        await marcarFallo(operacion, mensajeDeError(error))
        fallidas++
      }
    }

    // ⚠️ **Los binarios van DESPUÉS de los datos, y siempre en este orden.**
    // Una foto de 4 MB no puede retrasar el envío de treinta hallazgos de texto,
    // y la fila del adjunto tiene que estar en el servidor antes de que llegue
    // su archivo. Además, `sellar_tarea_hecha()` exige la fila —no el binario—
    // para dar por hecha una tarea con evidencia obligatoria (F02·B2b).
    const { subidas } = await sincronizarAdjuntos()

    // Lo que subió cambió el servidor, y lo que se rechazó sigue pintado como si hubiera
    // quedado: en los dos casos la caché deja de ser verdad y se relee.
    //
    // ⚠️ **Pero no con algo todavía por salir** (se cortó a media cola, o se guardó
    // mientras se vaciaba): lo pendiente sólo existe en la caché, y releer lo quitaría de
    // la pantalla. No hace falta apuntarlo: cuando eso salga o se rechace, se pasa por
    // aquí otra vez con la cola vacía [F06·B2 · T50].
    const algoCambio = enviadas > 0 || fallidas > 0 || subidas > 0
    if (algoCambio && pendientes().length === 0) await cliente.invalidateQueries()

    return { enviadas, fallidas, adjuntos: subidas }
  } finally {
    sincronizando = false
  }
}

/** Deja la sincronía andando sola. Devuelve cómo detenerla. */
export function iniciarSincronizacion(cliente: QueryClient): () => void {
  void refrescarCola().then(() => sincronizar(cliente))

  const intentar = () => {
    void sincronizar(cliente)
  }

  const alVolverAlFrente = () => {
    // ⚠️ `visibilitychange` y no `focus`: en un teléfono la app no pierde el
    // foco al bloquear la pantalla, se oculta. Volver del bolsillo con señal
    // otra vez es el caso más común de todos.
    if (document.visibilityState === 'visible') intentar()
  }

  window.addEventListener('online', intentar)
  document.addEventListener('visibilitychange', alVolverAlFrente)

  const temporizador = window.setInterval(() => {
    if (pendientes().length > 0 || leerSubidas().length > 0) intentar()
  }, 30_000)

  return () => {
    window.removeEventListener('online', intentar)
    document.removeEventListener('visibilitychange', alVolverAlFrente)
    window.clearInterval(temporizador)
  }
}
