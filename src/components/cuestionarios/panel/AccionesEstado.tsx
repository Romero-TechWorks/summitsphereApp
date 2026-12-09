'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Aviso, Button, Input } from '@/components/ui'
import { llamarPanel } from './llamar'

/**
 * Abrir, cerrar y borrar una aplicación [TW-CESARROEL · B3].
 *
 * - **Abrir** (borrador): exige al menos una persona o un código y fija
 *   `total_convocado`, que teclea Summit (por omisión, cuántas personas o
 *   códigos hay). Después ya no cambian catálogos ni convocados (trigger B1).
 * - **Cerrar** (abierta): pide confirmación; fija `conservar_hasta` = hoy + 5
 *   años. Una cerrada no se reabre.
 * - **Borrar**: sólo un borrador.
 */
export default function AccionesEstado(props: {
  aplicacionId: string
  estado: string
  identidad: string
  convocables: number
}) {
  const router = useRouter()
  const [total, setTotal] = useState(String(props.convocables || ''))
  const [confirmando, setConfirmando] = useState<null | 'cerrar' | 'borrar'>(null)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const hacer = async (peticion: Parameters<typeof llamarPanel>[0], despues: 'refrescar' | 'lista') => {
    setEnviando(true)
    setError(null)
    const r = await llamarPanel(peticion)
    setEnviando(false)
    setConfirmando(null)
    if (!r.ok) { setError(r.motivo); return }
    if (despues === 'lista') router.push('/cumplimiento/cuestionarios')
    else router.refresh()
  }

  const unidad = props.identidad === 'nominativo' ? 'personas con link' : 'códigos'

  if (props.estado === 'borrador') {
    const n = Number(total)
    const totalValido = Number.isInteger(n) && n >= 1
    return (
      <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h3 style={{ margin: 0, fontSize: 16 }}>Abrir la aplicación</h3>
        <p style={{ margin: 0, fontSize: 13, color: 'var(--texto-dim)' }}>
          Hay {props.convocables} {unidad}. Al abrirla ya no cambian los catálogos ni el total de convocados.
        </p>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <Input
            etiqueta="Total de convocados"
            type="number"
            min={1}
            step={1}
            value={total}
            onChange={(e) => setTotal(e.target.value)}
            ayuda="Lo usa la participación. Por omisión, cuántas personas o códigos hay."
            style={{ maxWidth: 160 }}
          />
          <Button
            variante="primario"
            cargando={enviando}
            disabled={props.convocables < 1 || !totalValido}
            onClick={() => hacer({ accion: 'abrir', aplicacion_id: props.aplicacionId, total_convocado: n }, 'refrescar')}
          >
            Abrir
          </Button>
        </div>
        {props.convocables < 1 && (
          <Aviso tono="info">Para abrirla hace falta al menos {props.identidad === 'nominativo' ? 'una persona con su link' : 'un código'}.</Aviso>
        )}
        {confirmando === 'borrar' ? (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13 }}>¿Borrar este borrador con sus {unidad}? No se puede deshacer.</span>
            <Button variante="peligro" cargando={enviando} onClick={() => hacer({ accion: 'borrar', aplicacion_id: props.aplicacionId }, 'lista')}>Sí, borrar</Button>
            <Button variante="fantasma" onClick={() => setConfirmando(null)}>Cancelar</Button>
          </div>
        ) : (
          <div><Button variante="fantasma" onClick={() => setConfirmando('borrar')}>Borrar borrador</Button></div>
        )}
        {error && <Aviso>{error}</Aviso>}
      </section>
    )
  }

  if (props.estado === 'abierta') {
    return (
      <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h3 style={{ margin: 0, fontSize: 16 }}>Cerrar la aplicación</h3>
        {confirmando === 'cerrar' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <Aviso tono="advertencia">
              Al cerrarla ya no entra ninguna respuesta, los links y códigos pendientes dejan de servir y no se puede
              reabrir. Sus datos se conservan 5 años desde hoy.
            </Aviso>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button variante="peligro" cargando={enviando} onClick={() => hacer({ accion: 'cerrar', aplicacion_id: props.aplicacionId, confirmo: true }, 'refrescar')}>
                Sí, cerrar
              </Button>
              <Button variante="fantasma" onClick={() => setConfirmando(null)}>Cancelar</Button>
            </div>
          </div>
        ) : (
          <div><Button variante="secundario" onClick={() => setConfirmando('cerrar')}>Cerrar aplicación…</Button></div>
        )}
        {error && <Aviso>{error}</Aviso>}
      </section>
    )
  }

  return null
}
