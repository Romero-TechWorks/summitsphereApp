'use client'

import { useQuery } from '@tanstack/react-query'
import { mensajeDeError } from '@/lib/supabase/errores'
import { clavesEmpresa, listarMovimientos, type Movimiento } from '@/lib/queries/empresa'
import { formatDate } from '@/lib/utils/dates'
import Aviso from '@/components/ui/Aviso'
import Lista, { Fila } from '@/components/ui/Lista'
import Skeleton from '@/components/ui/Skeleton'
import { etiquetaRolEmpresa } from './roles'

/** Quién dio de alta, de baja o cambió qué. Los últimos 200, como los entrega la base. */
export default function MovimientosGente() {
  const movimientos = useQuery({ queryKey: clavesEmpresa.movimientos(), queryFn: listarMovimientos, staleTime: 0, retry: false })

  return (
    <section style={{ marginTop: 32 }}>
      <h3 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 6px' }}>Qué ha cambiado</h3>
      {movimientos.isError ? (
        <Aviso tono="error">No se pudo leer: {mensajeDeError(movimientos.error)}</Aviso>
      ) : movimientos.isPending ? (
        <Skeleton alto={44} radio={4} />
      ) : movimientos.data.length === 0 ? (
        <p style={{ margin: 0, fontSize: 13, color: 'var(--texto-dim)' }}>Todavía no hay cambios en tu gente.</p>
      ) : (
        <Lista etiqueta="Cambios en la gente de la empresa">
          {movimientos.data.map((m) => (
            <Fila
              key={`${m.id}-${m.hecho}`}
              titulo={<span style={{ fontWeight: 500, overflowWrap: 'anywhere' }}>{fraseDe(m)}</span>}
              meta={<span>{formatDate(m.cuando)}</span>}
            />
          ))}
        </Lista>
      )}
    </section>
  )
}

function fraseDe(m: Movimiento): string {
  const quien = m.persona ?? 'alguien'
  switch (m.hecho) {
    case 'alta': return `${m.autor} dio de alta a ${quien} como ${etiquetaRolEmpresa(m.despues)}`
    case 'salida': return `${m.autor} quitó a ${quien} de la empresa`
    case 'rol': return `${m.autor} cambió el rol de ${quien}: de ${etiquetaRolEmpresa(m.antes)} a ${etiquetaRolEmpresa(m.despues)}`
    case 'baja': return `${m.autor} dio de baja a ${quien}`
    case 'reactivacion': return `${m.autor} reactivó a ${quien}`
    case 'correo': return `${m.autor} cambió el correo de ${quien}: de ${m.antes ?? '—'} a ${m.despues ?? '—'}`
    case 'nombre': return `${m.autor} cambió el nombre de ${m.antes ?? '—'} a ${m.despues ?? '—'}`
    case 'corte': return `Se cortó el acceso de ${quien}: la empresa cambió de servicio con Summit`
    case 'devuelto': return `${m.autor} le devolvió el acceso a ${quien}`
    default: return `${m.autor} cambió algo de ${quien}`
  }
}
