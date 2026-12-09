'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Aviso, Button, Input, Select } from '@/components/ui'
import { llamarPanel } from './llamar'

interface Opcion { id: string; nombre: string }

/**
 * Crear una aplicación en borrador [TW-CESARROEL · B3]: organización,
 * cuestionario del registro, periodo y juego de catálogos (preajuste en
 * código; no hay editor). La identidad y los catálogos requeridos los pone el
 * servidor desde la definición.
 */
export default function CrearAplicacion(props: {
  organizaciones: { id: string; razon_social: string }[]
  cuestionarios: Opcion[]
  preajustes: Opcion[]
}) {
  const router = useRouter()
  const [abierto, setAbierto] = useState(false)
  const [org, setOrg] = useState('')
  const [cuestionario, setCuestionario] = useState(props.cuestionarios[0]?.id ?? '')
  const [preajuste, setPreajuste] = useState(props.preajustes[0]?.id ?? '')
  const [inicio, setInicio] = useState('')
  const [fin, setFin] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!abierto) {
    return (
      <div>
        <Button variante="primario" onClick={() => setAbierto(true)}>Nueva aplicación</Button>
      </div>
    )
  }

  const crear = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!org) { setError('Elige la organización.'); return }
    setEnviando(true)
    setError(null)
    const r = await llamarPanel({
      accion: 'crear',
      org_id: org,
      definicion_id: cuestionario,
      preajuste,
      periodo_inicio: inicio || null,
      periodo_fin: fin || null,
    })
    setEnviando(false)
    if (!r.ok) { setError(r.motivo); return }
    const id = 'id' in r.cuerpo ? r.cuerpo.id : undefined
    if (id) router.push(`/cumplimiento/cuestionarios/${id}`)
    else router.refresh()
  }

  return (
    <form
      onSubmit={crear}
      style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 16, border: '1px solid var(--borde)', borderRadius: 8, background: 'var(--superficie)', maxWidth: 560 }}
    >
      <h3 style={{ margin: 0, fontSize: 16 }}>Nueva aplicación (borrador)</h3>
      <Select etiqueta="Organización" value={org} onChange={(e) => setOrg(e.target.value)} marcador="Elige la organización" required>
        {props.organizaciones.map((o) => <option key={o.id} value={o.id}>{o.razon_social}</option>)}
      </Select>
      <Select etiqueta="Cuestionario" value={cuestionario} onChange={(e) => setCuestionario(e.target.value)} required>
        {props.cuestionarios.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
      </Select>
      <Select etiqueta="Catálogos (grupos, puestos, antigüedad)" value={preajuste} onChange={(e) => setPreajuste(e.target.value)} required
        ayuda="Salen de un preajuste en código. Una vez abierta la aplicación ya no cambian.">
        {props.preajustes.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
      </Select>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <Input etiqueta="Inicio del periodo" type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
        <Input etiqueta="Fin del periodo" type="date" value={fin} onChange={(e) => setFin(e.target.value)} />
      </div>
      {error && <Aviso>{error}</Aviso>}
      <div style={{ display: 'flex', gap: 8 }}>
        <Button type="submit" variante="primario" cargando={enviando}>Crear borrador</Button>
        <Button variante="fantasma" onClick={() => { setAbierto(false); setError(null) }}>Cancelar</Button>
      </div>
    </form>
  )
}
