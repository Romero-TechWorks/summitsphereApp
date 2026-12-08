/**
 * El cliente `service_role` adaptado a lo que usan `credencial.ts` y
 * `envio.ts` [TW-CESARROEL · B2]. Sólo servidor.
 *
 * Por qué un adaptador y no el cliente tal cual: la lógica se prueba con node
 * contra un cliente simulado (`ClienteBd`), y comprobar que el cliente tipado
 * de supabase-js encaja en esa interfaz revienta al compilador (TS2589). Aquí
 * se cruza una sola vez, con las tres tablas que se leen.
 */
import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import type { Json } from '@/types/database'
import type { ClienteBd } from './credencial.ts'
import type { DependenciasEnvio } from './envio.ts'

type TablaLeida = 'cuest_participantes' | 'cuest_codigos' | 'cuest_aplicaciones'
const TABLAS: readonly string[] = ['cuest_participantes', 'cuest_codigos', 'cuest_aplicaciones'] satisfies TablaLeida[]

type Admin = ReturnType<typeof createAdminClient>

function adaptar(admin: Admin): ClienteBd {
  return {
    from(tabla) {
      if (!TABLAS.includes(tabla)) throw new Error('Tabla no permitida para cuestionarios públicos')
      return {
        select(columnas) {
          return {
            eq(columna, valor) {
              return {
                maybeSingle: async () => {
                  const { data, error } = await admin
                    .from(tabla as TablaLeida)
                    .select(columnas)
                    .eq(columna as 'id', valor)
                    .maybeSingle()
                  return { data: data as unknown, error }
                },
              }
            },
          }
        },
      }
    },
  }
}

/** Cliente de lectura para resolver un token. Lanza si falta la configuración. */
export function clienteCuestionarios(): ClienteBd {
  return adaptar(createAdminClient())
}

/** Cliente de lectura y `cuest_enviar`, para la API. Lanza si falta la configuración. */
export function basesEnvio(): Pick<DependenciasEnvio, 'cliente' | 'enviar'> {
  const admin = createAdminClient()
  return {
    cliente: adaptar(admin),
    enviar: async (args) => {
      const { data, error } = await admin.rpc('cuest_enviar', {
        ...args,
        // Sale de `calificar()`: objetos planos de números y textos, JSON puro.
        p_calificacion: args.p_calificacion as Json,
      })
      return { data, error: error ? { code: error.code } : null }
    },
  }
}
