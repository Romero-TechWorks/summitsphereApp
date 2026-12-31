/**
 * Los destinos de la aplicación, en un solo sitio.
 *
 * El Sidebar (escritorio) y la BottomNav (móvil) leen de aquí. ⚠️ Tenerlo dos
 * veces es cómo terminan divergiendo: se agrega un dominio al menú lateral, se
 * olvida el de abajo, y en el teléfono —que es donde trabaja el auditor— la
 * pantalla nueva no existe.
 *
 * **Los dominios son pestañas, no carpetas** (docs/03_ARQUITECTURA.md §2.1).
 * Agregar una sección es una pestaña más dentro de su dominio, no un destino
 * nuevo aquí.
 */

import type { ComponentType } from 'react'
import {
  IconoInicio,
  IconoCartera,
  IconoSistemas,
  IconoAuditorias,
  IconoCumplimiento,
  IconoCapacitacion,
  IconoAcciones,
  IconoAdmin,
  IconoEquipo,
} from '@/components/ui/Iconos'

export type Destino = {
  href: string
  etiqueta: string
  /** Cómo se llama en la barra inferior, donde caben ~10 caracteres. */
  etiquetaCorta: string
  Icono: ComponentType<{ size?: number }>
  /** Fase en la que la pantalla existe de verdad. */
  fase: number
  /** Si aparece en la barra inferior del teléfono. Son cinco y no hay un sexto. */
  enBarraInferior: boolean
}

export const DESTINOS: readonly Destino[] = [
  { href: '/',              etiqueta: 'Inicio',       etiquetaCorta: 'Inicio',   Icono: IconoInicio,        fase: 0, enBarraInferior: true  },
  { href: '/cartera',       etiqueta: 'Cartera',      etiquetaCorta: 'Cartera',  Icono: IconoCartera,       fase: 1, enBarraInferior: true  },
  { href: '/sistemas',      etiqueta: 'Sistemas',     etiquetaCorta: 'Sistemas', Icono: IconoSistemas,      fase: 2, enBarraInferior: false },
  { href: '/auditorias',    etiqueta: 'Auditorías',   etiquetaCorta: 'Auditar',  Icono: IconoAuditorias,    fase: 3, enBarraInferior: true  },
  { href: '/acciones',      etiqueta: 'Acciones',     etiquetaCorta: 'Acciones', Icono: IconoAcciones,      fase: 4, enBarraInferior: true  },
  { href: '/cumplimiento',  etiqueta: 'Cumplimiento', etiquetaCorta: 'Cumplir',  Icono: IconoCumplimiento,  fase: 5, enBarraInferior: true  },
  { href: '/capacitacion',  etiqueta: 'Capacitación', etiquetaCorta: 'Cursos',   Icono: IconoCapacitacion,  fase: 5, enBarraInferior: false },
  { href: '/admin',         etiqueta: 'Admin',        etiquetaCorta: 'Admin',    Icono: IconoAdmin,         fase: 6, enBarraInferior: false },
] as const

/** La empresa de quien es cliente [F06·B2]. No es de Summit: por eso no está en `DESTINOS`. */
export const DESTINO_EMPRESA: Destino = {
  href: '/empresa', etiqueta: 'Mi empresa', etiquetaCorta: 'Empresa', Icono: IconoEquipo, fase: 6, enBarraInferior: true,
}

/**
 * Los destinos de quien tiene la sesión. Al administrador de una empresa cliente, su empresa le sale
 * en el lugar de la Cartera, que para él está vacía: así la barra del teléfono sigue teniendo cinco.
 * Lo demás de su menú lo decide `F06-T39`.
 */
export function destinosDe(administraEmpresa: boolean): readonly Destino[] {
  return administraEmpresa ? DESTINOS.map((d) => (d.href === '/cartera' ? DESTINO_EMPRESA : d)) : DESTINOS
}

/**
 * Si un destino está activo según la ruta actual.
 *
 * `/` sólo casa exacto: sin esto, Inicio se quedaría marcado en todas las
 * pantallas porque toda ruta empieza con `/`.
 */
export function estaActivo(href: string, ruta: string): boolean {
  if (href === '/') return ruta === '/'
  return ruta === href || ruta.startsWith(`${href}/`)
}
