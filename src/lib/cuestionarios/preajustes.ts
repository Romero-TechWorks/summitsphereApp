/**
 * Preajustes de catálogos para crear una aplicación [TW-CESARROEL · B3].
 *
 * No hay editor de catálogos: el panel ofrece estos, que viven en código. Al
 * crear la aplicación se copian **sólo los catálogos que la definición usa**
 * (`catalogosRequeridos`), que es lo que la FK compuesta de
 * `cuest_aplicaciones` compara con `cuest_definiciones`.
 */
import { catalogosRequeridos } from './calificador.ts'
import { catalogosCesarRoel } from './catalogos/cesar-roel.ts'
import type { Catalogos, Definicion } from './esquema.ts'

export interface Preajuste {
  id: string
  nombre: string
  catalogos: Catalogos
}

export const preajustes: readonly Preajuste[] = [
  { id: 'cesar-roel', nombre: 'César Roel Abogados', catalogos: catalogosCesarRoel },
]

export function obtenerPreajuste(id: string): Preajuste | null {
  return preajustes.find((p) => p.id === id) ?? null
}

/**
 * Los catálogos del preajuste que la definición necesita, o `null` si al
 * preajuste le falta alguno (o alguno está vacío).
 */
export function catalogosParaDefinicion(preajuste: Preajuste, def: Definicion): Catalogos | null {
  const salida: Catalogos = {}
  for (const nombre of catalogosRequeridos(def)) {
    const opciones = preajuste.catalogos[nombre]
    if (!opciones || opciones.length === 0) return null
    salida[nombre] = opciones
  }
  return salida
}
