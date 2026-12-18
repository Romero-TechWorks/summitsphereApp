'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Aviso, Button, Input } from '@/components/ui'
import { AVISO_LINKS_PRUEBA } from '@/lib/cuestionarios/dominio'
import { llamarPanel } from './llamar'

/**
 * Guía III: los códigos y su hoja imprimible [TW-CESARROEL · B3, D10, D12].
 *
 * ⚠️ **Sin vínculo con ninguna persona** ni registro de a quién se dio: aquí no
 * hay nombres. Los códigos en claro y la hoja llegan una sola vez en la
 * respuesta de la API y viven sólo en el estado de este componente. La hoja se
 * escribe en una ventana nueva (`about:blank`): **no se guarda** en la base, ni
 * en la caché, ni tiene URL.
 *
 * «Reponer códigos no usados» invalida los no usados y genera la misma
 * cantidad nuevos (por si se perdió la hoja o se cerró sin imprimir), en tandas
 * de hasta 500: mientras queden viejos, el botón sigue la serie y manda los ids
 * de los ya repuestos (`excluir`) para no reponerlos otra vez. Esos ids no son
 * secretos (no son el código ni su hash) y viven sólo en este estado.
 */
export default function CodigosGr3(props: {
  aplicacionId: string
  estado: string
  codigos: number
  usados: number
}) {
  const router = useRouter()
  const [cantidad, setCantidad] = useState('')
  const [enviando, setEnviando] = useState<null | 'generar' | 'reponer'>(null)
  const [confirmarReponer, setConfirmarReponer] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [hoja, setHoja] = useState<{ codigos: string[]; html: string; prueba: boolean; invalidados?: number; quedan?: number; aviso?: string } | null>(null)
  /** Ids de los ya repuestos en la serie en curso (se vacía al terminarla). */
  const [repuestos, setRepuestos] = useState<string[]>([])
  const [avisoVentana, setAvisoVentana] = useState<string | null>(null)

  const noUsados = props.codigos - props.usados

  const pedir = async (peticion: Parameters<typeof llamarPanel>[0], cual: 'generar' | 'reponer') => {
    setEnviando(cual)
    setError(null)
    setAvisoVentana(null)
    const r = await llamarPanel(peticion)
    setEnviando(null)
    setConfirmarReponer(false)
    if (!r.ok) { setError(r.motivo); return }
    if ('html' in r.cuerpo) {
      const b = r.cuerpo
      setHoja({ codigos: b.codigos, html: b.html, prueba: b.prueba, invalidados: b.invalidados, quedan: b.quedan, aviso: b.aviso })
      if (cual === 'reponer') {
        // Serie en curso mientras queden viejos; terminada, la próxima «Reponer» es otra.
        setRepuestos((b.quedan ?? 0) > 0 ? [...repuestos, ...(b.nuevos_ids ?? [])] : [])
      }
    }
    setCantidad('')
    router.refresh()
  }

  /** Se llama directo desde el clic: así el navegador no bloquea la ventana. */
  const abrirHoja = () => {
    if (!hoja) return
    const ventana = window.open('', '_blank')
    if (!ventana) {
      setAvisoVentana('El navegador bloqueó la ventana de la hoja. Permite las ventanas emergentes para este sitio y vuelve a intentarlo.')
      return
    }
    ventana.opener = null
    ventana.document.open()
    ventana.document.write(hoja.html)
    ventana.document.close()
  }

  const n = Number(cantidad)
  const cantidadValida = Number.isInteger(n) && n >= 1 && n <= 500

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h3 style={{ margin: 0, fontSize: 16 }}>Códigos de la Guía III</h3>
      <p style={{ margin: 0, fontSize: 13, color: 'var(--texto-dim)' }}>
        {props.codigos} código(s) · {props.usados} usado(s) · {noUsados} sin usar. Los códigos no llevan nombre: se
        reparten al azar, en papel, sin anotar quién recibió cuál.
      </p>

      {hoja && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 12, border: '2px solid var(--advertencia)', borderRadius: 8 }}>
          {hoja.prueba && <Aviso><strong>{AVISO_LINKS_PRUEBA}.</strong> Este no es el sitio de producción.</Aviso>}
          {hoja.aviso && <Aviso>{hoja.aviso}</Aviso>}
          <Aviso tono="advertencia">
            La hoja <strong>no se guarda</strong>: ábrela e imprímela ahora (carta, desde Chrome). Estos códigos no se
            vuelven a ver; si se pierde la hoja, usa «Reponer códigos no usados».
            {hoja.invalidados !== undefined ? ` Se invalidaron ${hoja.invalidados} código(s) anteriores sin usar.` : ''}
            {hoja.quedan ? ` Faltan ${hoja.quedan} por reponer: imprime esta hoja y sigue con «Reponer los siguientes».` : ''}
          </Aviso>
          <div><Button variante="primario" onClick={abrirHoja}>Abrir hoja para imprimir ({hoja.codigos.length})</Button></div>
          {avisoVentana && <Aviso>{avisoVentana}</Aviso>}
          <details>
            <summary style={{ cursor: 'pointer', fontSize: 13 }}>Ver los códigos</summary>
            <p style={{ fontFamily: 'var(--fuente-mono)', fontSize: 13, lineHeight: 1.8, margin: '8px 0 0' }}>
              {hoja.codigos.join(' · ')}
            </p>
          </details>
        </div>
      )}

      {props.estado === 'borrador' && (
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <Input
            etiqueta="¿Cuántos códigos?"
            type="number"
            min={1}
            max={500}
            step={1}
            value={cantidad}
            onChange={(e) => setCantidad(e.target.value)}
            style={{ maxWidth: 140 }}
          />
          <Button
            variante="primario"
            cargando={enviando === 'generar'}
            disabled={!cantidadValida}
            onClick={() => pedir({ accion: 'generar_codigos', aplicacion_id: props.aplicacionId, cantidad: n }, 'generar')}
          >
            Generar códigos y hoja
          </Button>
        </div>
      )}

      {(enviando === 'reponer' || repuestos.length > 0 || (confirmarReponer && noUsados > 500)) && (
        // [B4, menor de B3] La serie de tandas vive sólo en este estado: si se
        // recarga o se cierra, se pierde qué ya se repuso.
        <Aviso tono="advertencia">
          <strong>No recargues ni cierres esta página</strong> hasta terminar de reponer todas las tandas: lo ya
          repuesto se recuerda sólo aquí.
        </Aviso>
      )}

      {props.estado !== 'cerrada' && repuestos.length > 0 && (
        <div>
          <Button
            variante="peligro"
            cargando={enviando === 'reponer'}
            onClick={() => pedir({ accion: 'reponer_codigos', aplicacion_id: props.aplicacionId, excluir: repuestos }, 'reponer')}
          >
            Reponer los siguientes (hasta 500)
          </Button>
        </div>
      )}

      {props.estado !== 'cerrada' && noUsados > 0 && repuestos.length === 0 && (
        confirmarReponer ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <Aviso tono="advertencia">
              Los {noUsados} código(s) sin usar dejan de servir y se generan {noUsados} nuevos con su hoja. Los papeles
              ya repartidos con códigos sin usar quedarán inútiles.
              {noUsados > 500 ? ' Se hace en tandas de hasta 500: una hoja por tanda.' : ''}
            </Aviso>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button variante="peligro" cargando={enviando === 'reponer'} onClick={() => pedir({ accion: 'reponer_codigos', aplicacion_id: props.aplicacionId }, 'reponer')}>
                Sí, reponer
              </Button>
              <Button variante="fantasma" onClick={() => setConfirmarReponer(false)}>Cancelar</Button>
            </div>
          </div>
        ) : (
          <div><Button variante="secundario" onClick={() => setConfirmarReponer(true)}>Reponer códigos no usados…</Button></div>
        )
      )}

      {error && <Aviso>{error}</Aviso>}
    </section>
  )
}
