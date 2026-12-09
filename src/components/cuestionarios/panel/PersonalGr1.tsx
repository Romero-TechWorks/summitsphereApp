'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Aviso, Badge, Button, Textarea } from '@/components/ui'
import { AVISO_LINKS_PRUEBA } from '@/lib/cuestionarios/dominio'
import { llamarPanel } from './llamar'

interface Participante {
  id: string
  nombre: string
  puesto: string | null
  grupo: string | null
  contacto: string | null
  estado: string
}

/**
 * Guía I: el personal y sus links [TW-CESARROEL · B3, D8, D12].
 *
 * ⚠️ **Sólo se monta para el lector de la Guía I** de la organización (la
 * página lo decide con `cuest_soy_lector_gr1`), y la API lo vuelve a comprobar.
 * Se ve quién contestó y quién no; **nunca sus respuestas** (eso es B4).
 *
 * ⚠️ Los links en claro llegan una sola vez, en la respuesta de la API, y viven
 * sólo en el estado de este componente: al salir de la página se pierden. En la
 * base sólo queda su hash. «Regenerar link» reemplaza el hash: el anterior deja
 * de servir.
 */
export default function PersonalGr1(props: {
  aplicacionId: string
  estado: string
  participantes: Participante[]
  grupos: { valor: string; etiqueta: string }[]
}) {
  const router = useRouter()
  const [lista, setLista] = useState('')
  const [enviando, setEnviando] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [erroresLista, setErroresLista] = useState<{ renglon: number; motivo: string }[]>([])
  const [links, setLinks] = useState<{ nombre: string; link: string }[]>([])
  const [copiado, setCopiado] = useState<string | null>(null)
  /** Fuera de producción los links son de prueba (`lib/cuestionarios/dominio.ts`). */
  const [prueba, setPrueba] = useState(false)

  const etiquetaGrupo = (valor: string | null) => props.grupos.find((g) => g.valor === valor)?.etiqueta ?? valor ?? '—'

  const cargar = async () => {
    setEnviando('cargar')
    setError(null)
    setErroresLista([])
    const r = await llamarPanel({ accion: 'cargar_personal', aplicacion_id: props.aplicacionId, lista })
    setEnviando(null)
    if (!r.ok) {
      setError(r.motivo)
      setErroresLista(r.errores ?? [])
      return
    }
    if ('personas' in r.cuerpo) {
      setLinks(r.cuerpo.personas)
      setPrueba(r.cuerpo.prueba)
    }
    setLista('')
    router.refresh()
  }

  const regenerar = async (p: Participante) => {
    setEnviando(p.id)
    setError(null)
    const r = await llamarPanel({ accion: 'regenerar_link', aplicacion_id: props.aplicacionId, participante_id: p.id })
    setEnviando(null)
    if (!r.ok) { setError(r.motivo); return }
    if ('link' in r.cuerpo) {
      const nuevo = { nombre: p.nombre, link: r.cuerpo.link }
      setLinks((antes) => [...antes.filter((l) => l.nombre !== p.nombre), nuevo])
      setPrueba(r.cuerpo.prueba)
    }
  }

  const copiar = async (texto: string, cual: string) => {
    try {
      await navigator.clipboard.writeText(texto)
      setCopiado(cual)
    } catch {
      setError('El navegador no dejó copiar. Selecciona el texto y cópialo a mano.')
    }
  }

  const contestaron = props.participantes.filter((p) => p.estado === 'contesto').length
  const editable = props.estado !== 'cerrada'

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h3 style={{ margin: 0, fontSize: 16 }}>Personal de la Guía I y sus links</h3>
      <p style={{ margin: 0, fontSize: 13, color: 'var(--texto-dim)' }}>
        Sólo tú ves esta sección: eres la persona designada para la Guía I de esta organización.
        {' '}{props.participantes.length} persona(s) · {contestaron} contestaron.
      </p>

      {links.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 12, border: '2px solid var(--advertencia)', borderRadius: 8 }}>
          {prueba && <Aviso><strong>{AVISO_LINKS_PRUEBA}.</strong> Este no es el sitio de producción.</Aviso>}
          <Aviso tono="advertencia">
            Copia estos links ahora: <strong>no se vuelven a ver</strong>. Si sales de esta página sin copiarlos, usa
            «Regenerar link» (el anterior deja de servir). Cada link sirve para un solo envío.
          </Aviso>
          <div>
            <Button
              variante="primario"
              onClick={() => copiar(links.map((l) => `${l.nombre}\t${l.link}`).join('\n'), 'todos')}
            >
              {copiado === 'todos' ? 'Copiados' : 'Copiar todos (nombre y link)'}
            </Button>
          </div>
          <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 6 }}>
            {links.map((l) => (
              <li key={l.nombre} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: 13 }}>
                <span style={{ fontWeight: 600, minWidth: 160 }}>{l.nombre}</span>
                <code style={{ fontFamily: 'var(--fuente-mono)', wordBreak: 'break-all', flex: '1 1 280px' }}>{l.link}</code>
                <Button tamano="sm" variante="fantasma" onClick={() => copiar(l.link, l.link)}>
                  {copiado === l.link ? 'Copiado' : 'Copiar'}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {props.participantes.length > 0 && (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ textAlign: 'left', color: 'var(--texto-dim)' }}>
                <th style={{ padding: '6px 8px 6px 0' }}>Nombre</th>
                <th style={{ padding: '6px 8px 6px 0' }}>Puesto</th>
                <th style={{ padding: '6px 8px 6px 0' }}>Grupo</th>
                <th style={{ padding: '6px 8px 6px 0' }}>Contacto</th>
                <th style={{ padding: '6px 8px 6px 0' }}>Estado</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {props.participantes.map((p) => (
                <tr key={p.id} style={{ borderTop: '1px solid var(--borde)' }}>
                  <td style={{ padding: '6px 8px 6px 0' }}>{p.nombre}</td>
                  <td style={{ padding: '6px 8px 6px 0' }}>{p.puesto ?? '—'}</td>
                  <td style={{ padding: '6px 8px 6px 0' }}>{etiquetaGrupo(p.grupo)}</td>
                  <td style={{ padding: '6px 8px 6px 0' }}>{p.contacto ?? '—'}</td>
                  <td style={{ padding: '6px 8px 6px 0' }}>
                    {p.estado === 'contesto' ? <Badge tono="exito">Contestó</Badge> : <Badge>Pendiente</Badge>}
                  </td>
                  <td style={{ padding: '6px 0', textAlign: 'right' }}>
                    {p.estado !== 'contesto' && editable && (
                      <Button tamano="sm" variante="fantasma" cargando={enviando === p.id} onClick={() => regenerar(p)}>
                        Regenerar link
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {props.estado === 'borrador' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 720 }}>
          <Textarea
            etiqueta="Pegar la lista del personal"
            value={lista}
            onChange={(e) => setLista(e.target.value)}
            rows={6}
            placeholder={'Ana Pérez, Abogada, litigio, ana@ejemplo.com\nBeto Ruiz; Pasante; Corresponsalía; 55 1234 5678'}
            ayuda={`Un renglón por persona: nombre, puesto, grupo, contacto. Separa con tabulador (copiado de Excel), «;» o «,». Grupos: ${props.grupos.map((g) => g.etiqueta).join(' · ')}.`}
          />
          <div>
            <Button variante="primario" cargando={enviando === 'cargar'} disabled={lista.trim() === ''} onClick={cargar}>
              Cargar y generar links
            </Button>
          </div>
        </div>
      ) : (
        <p style={{ margin: 0, fontSize: 13, color: 'var(--texto-dim)' }}>
          La aplicación ya no es borrador: no se agregan personas (los convocados no cambian).
        </p>
      )}

      {error && <Aviso>{error}</Aviso>}
      {erroresLista.length > 0 && (
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: 'var(--error)' }}>
          {erroresLista.map((e) => <li key={`${e.renglon}-${e.motivo}`}>{e.renglon > 0 ? `Renglón ${e.renglon}: ` : ''}{e.motivo}</li>)}
        </ul>
      )}
    </section>
  )
}
