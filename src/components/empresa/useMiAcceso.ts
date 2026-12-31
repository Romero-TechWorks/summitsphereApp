'use client'

import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '@/lib/query/keys'
import { obtenerUsuarioActual } from '@/lib/queries/usuarios'
import { clavesEmpresa, obtenerMiAcceso } from '@/lib/queries/empresa'

/**
 * La empresa de quien tiene la sesión, si es una persona de un cliente. Al personal de Summit
 * no le cuesta ninguna consulta. ⚠️ Sólo decide qué se pinta: quién puede, lo decide la base.
 */
export function useMiAcceso() {
  const { data: usuario, isPending: sinUsuario } = useQuery({ queryKey: queryKeys.usuario.actual(), queryFn: obtenerUsuarioActual })
  const esCliente = usuario?.rol === 'cliente'
  const acceso = useQuery({ queryKey: clavesEmpresa.acceso(), queryFn: obtenerMiAcceso, enabled: esCliente })

  return {
    acceso: esCliente ? acceso.data ?? null : null,
    administra: esCliente && acceso.data?.rol_cliente === 'administrador',
    cargando: sinUsuario || (esCliente && acceso.isPending),
    error: esCliente ? acceso.error : null,
  }
}
