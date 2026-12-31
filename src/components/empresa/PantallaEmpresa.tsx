'use client'

import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useEnLinea } from '@/lib/offline/estado'
import { clavesEmpresa } from '@/lib/queries/empresa'
import { mensajeDeError } from '@/lib/supabase/errores'
import Aviso from '@/components/ui/Aviso'
import EncabezadoPagina from '@/components/ui/EncabezadoPagina'
import EstadoVacio from '@/components/ui/EstadoVacio'
import Pestanas, { usePestana, type Pestana } from '@/components/ui/Pestanas'
import Skeleton from '@/components/ui/Skeleton'
import PanelGente from './PanelGente'
import { useMiAcceso } from './useMiAcceso'

/** Las demás pestañas de la empresa las agrega `F06-T39`. */
const PESTANAS: readonly Pestana[] = [{ clave: 'gente', etiqueta: 'Gente' }]

/**
 * `/empresa` — hoy sólo la ve el administrador de una empresa cliente [F06·B2]. A los demás
 * se les dice: una pantalla en blanco parece rota.
 */
export default function PantallaEmpresa() {
  const { acceso, administra, cargando, error } = useMiAcceso()
  const activa = usePestana(PESTANAS)
  useRecargarAlVolver()

  if (cargando) {
    return (
      <div className="contenido-pagina" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {[0, 1, 2].map((i) => <Skeleton key={i} alto={44} radio={4} />)}
      </div>
    )
  }

  return (
    <div className="contenido-pagina">
      <EncabezadoPagina titulo={acceso?.empresa ?? 'Mi empresa'} />
      {error && !acceso ? (
        <Aviso tono="error">No se pudo leer tu empresa: {mensajeDeError(error)}</Aviso>
      ) : !administra ? (
        <EstadoVacio
          titulo="Esta pantalla es del administrador de la empresa"
          descripcion="Si necesitas que alguien entre o deje de entrar a la app, pídeselo a quien la administra en tu empresa."
        />
      ) : acceso?.falta_segundo_factor ? (
        <EstadoVacio
          titulo="Falta tu segundo factor"
          descripcion="Para ver y cambiar quién entra a la app, sal y vuelve a entrar: te va a pedir el código de tu teléfono."
        />
      ) : (
        <>
          <Pestanas pestanas={PESTANAS} />
          {activa === 'gente' && <PanelGente />}
        </>
      )}
    </div>
  )
}

/**
 * Al volver la señal se piden otra vez los datos, no la página: un formulario a medias sigue
 * ahí. ⚠️ React Query no lo hace si la pantalla se abrió ya sin señal: supone que la había, y
 * al volver no nota ningún cambio.
 */
function useRecargarAlVolver() {
  const cliente = useQueryClient()
  const enLinea = useEnLinea()
  const antes = useRef(enLinea)
  useEffect(() => {
    if (enLinea && !antes.current) {
      void cliente.invalidateQueries({ queryKey: clavesEmpresa.acceso() })
      void cliente.invalidateQueries({ queryKey: clavesEmpresa.todo() })
    }
    antes.current = enLinea
  }, [enLinea, cliente])
}
