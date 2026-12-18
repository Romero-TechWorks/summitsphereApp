'use client'

import { useRef, useState, useTransition } from 'react'
import { Aviso, Button, Input, Select } from '@/components/ui'
import type { Catalogos, Definicion } from '@/lib/cuestionarios/esquema'
import type { DatosCentro, DatosConstancia } from '@/lib/cuestionarios/informes/documentos'
import type { PersonaGr1 } from '@/lib/cuestionarios/informes/gr1'
import { FORMATO_GR1, FORMATO_GR3, TEXTOS_INFORMES } from '@/lib/cuestionarios/informes/textos'
import type { Firma } from '@/lib/cuestionarios/informes/textos'
import ConstanciaCanalizacion from './ConstanciaCanalizacion'
import CuestionarioContestado from './CuestionarioContestado'
import InformeCentroTrabajo from './InformeCentroTrabajo'
import { CSS_DOCUMENTO, cssFuentes, documentoParaImprimir } from './estiloRoel'
import type { DatosPie } from './estiloRoel'

export type DocumentoImprimible =
  | { tipo: 'centro'; datos: DatosCentro }
  | { tipo: 'constancias'; organizacion: string; constancias: DatosConstancia[] }
  | {
      tipo: 'contestados'
      definicion: Definicion
      catalogos: Catalogos
      /** Sólo nombres: las respuestas llegan con `cargar`, de quien se elija (B4 it. 2). */
      personas: { id: string; nombre: string }[]
      /** Server Function ligada a la aplicación; `null` = todas. */
      cargar: (personaId: string | null) => Promise<PersonaGr1[] | null>
    }

const TODAS = '__todas__'
const NINGUNA = ''

function firmasDe(tipo: DocumentoImprimible['tipo']): readonly Firma[] {
  return tipo === 'centro' ? FORMATO_GR3.firmas : FORMATO_GR1.firmas
}

/**
 * La mesa de impresión de un documento de César Roel [TW-CESARROEL · B4, D5].
 *
 * Arriba, un formulario que **no sale en el PDF** ni se guarda en la base:
 * código `SGI-INF-AAAA-##`, emisión, versión y los nombres de las firmas
 * (Elaboró y Evaluó prellenados con Manuel García; los demás en blanco).
 * Abajo, la vista previa. «Imprimir» copia el documento ya pintado a una
 * ventana `about:blank` con su CSS (`estiloRoel.ts`) y abre el diálogo de
 * Chrome: así el armazón del panel no entra en la hoja y el pie con
 * «Página N de M» sale de `@page`. Nada de esto toca la URL ni la caché.
 */
export default function MesaImpresion(props: { documento: DocumentoImprimible; tituloVentana: string }) {
  const doc = props.documento
  const firmas = firmasDe(doc.tipo)
  const [pie, setPie] = useState<DatosPie>({
    codigo: doc.tipo === 'contestados' ? doc.definicion.codigoFormato : '',
    emision: '',
    version: '',
  })
  const [nombres, setNombres] = useState<Record<string, string>>(() =>
    Object.fromEntries(firmas.map((f) => [f.clave, TEXTOS_INFORMES.firmasPrellenadas.includes(f.clave) ? TEXTOS_INFORMES.firmaPrellenada : ''])),
  )
  // Contestados: nadie elegido de entrada, para que no viaje nada sin pedirlo.
  const [persona, setPersona] = useState(doc.tipo === 'contestados' ? NINGUNA : TODAS)
  const [aviso, setAviso] = useState<string | null>(null)
  const [cargadas, setCargadas] = useState<PersonaGr1[]>([])
  const [cargando, iniciarCarga] = useTransition()
  const vista = useRef<HTMLDivElement>(null)

  const personas: { id: string; nombre: string }[] =
    doc.tipo === 'constancias' ? doc.constancias : doc.tipo === 'contestados' ? doc.personas : []

  /** Se llama directo desde el clic: así el navegador no bloquea la ventana. */
  const imprimir = () => {
    setAviso(null)
    const cuerpo = vista.current?.innerHTML ?? ''
    if (!cuerpo) return
    const ventana = window.open('', '_blank')
    if (!ventana) {
      setAviso('El navegador bloqueó la ventana de impresión. Permite las ventanas emergentes para este sitio y vuelve a intentarlo.')
      return
    }
    ventana.opener = null
    ventana.document.open()
    ventana.document.write(documentoParaImprimir({ titulo: props.tituloVentana, cuerpo, pie, origen: window.location.origin }))
    ventana.document.close()
    const lanzar = () => {
      void ventana.document.fonts.ready.then(() => {
        ventana.focus()
        ventana.print()
      })
    }
    if (ventana.document.readyState === 'complete') lanzar()
    else ventana.addEventListener('load', lanzar, { once: true })
  }

  const visibles = persona === TODAS ? null : persona

  const elegir = (valor: string) => {
    setPersona(valor)
    setAviso(null)
    if (doc.tipo !== 'contestados') return
    setCargadas([])
    if (valor === NINGUNA) return
    iniciarCarga(async () => {
      const r = await doc.cargar(valor === TODAS ? null : valor)
      if (r === null) setAviso('No se pudieron cargar las respuestas. Recarga la página o vuelve a entrar.')
      else setCargadas(r)
    })
  }
  const sinDocumento = doc.tipo === 'contestados' && (persona === NINGUNA || cargando || cargadas.length === 0)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <section style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 14, border: '1px solid var(--borde)', borderRadius: 8, background: 'var(--superficie)' }}>
        <h3 style={{ margin: 0, fontSize: 15 }}>Datos para imprimir (no se guardan ni salen de esta pantalla)</h3>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Input etiqueta="Código" placeholder="SGI-INF-AAAA-##" value={pie.codigo} maxLength={60} onChange={(e) => setPie({ ...pie, codigo: e.target.value })} style={{ maxWidth: 200 }} />
          <Input etiqueta="Emisión" placeholder="05-Oct-2026" value={pie.emision} maxLength={40} onChange={(e) => setPie({ ...pie, emision: e.target.value })} style={{ maxWidth: 160 }} />
          <Input etiqueta="Versión" placeholder="0" value={pie.version} maxLength={20} onChange={(e) => setPie({ ...pie, version: e.target.value })} style={{ maxWidth: 100 }} />
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {firmas.map((f) => (
            <Input
              key={f.clave}
              etiqueta={`${f.titulo} (${f.area})`}
              placeholder="En blanco: línea para escribir a mano"
              value={nombres[f.clave] ?? ''}
              maxLength={120}
              onChange={(e) => setNombres({ ...nombres, [f.clave]: e.target.value })}
              style={{ maxWidth: 260 }}
            />
          ))}
        </div>
        {(personas.length > 1 || doc.tipo === 'contestados') && (
          <Select etiqueta="Persona" value={persona} onChange={(e) => elegir(e.target.value)} style={{ maxWidth: 360 }}>
            {doc.tipo === 'contestados' && <option value={NINGUNA}>Elige a quién imprimir…</option>}
            <option value={TODAS}>Todas ({personas.length}), una por hoja</option>
            {personas.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </Select>
        )}
        <p style={{ margin: 0, fontSize: 12, color: 'var(--texto-dim)' }}>
          En el diálogo de Chrome: destino «Guardar como PDF», tamaño Carta, márgenes «Predeterminados» y sin
          «Encabezados y pies de página» (el pie del despacho ya va en el documento).
        </p>
        <div data-imprimir=""><Button variante="primario" onClick={imprimir} disabled={sinDocumento}>Imprimir / guardar PDF</Button></div>
        {cargando && <p style={{ margin: 0, fontSize: 13 }}>Cargando respuestas…</p>}
        {aviso && <Aviso>{aviso}</Aviso>}
      </section>

      <style dangerouslySetInnerHTML={{ __html: cssFuentes() + CSS_DOCUMENTO }} />
      <div style={{ overflowX: 'auto' }}>
        <div
          ref={vista}
          data-vista-documento=""
          style={{ background: '#fff', color: '#000', width: '8.5in', maxWidth: 'none', padding: '2cm 2cm 2cm 2.2cm', boxShadow: '0 1px 6px rgba(0,0,0,.25)', margin: '0 auto' }}
        >
          {doc.tipo === 'centro' && <InformeCentroTrabajo datos={doc.datos} firmas={nombres} />}
          {doc.tipo === 'constancias' &&
            doc.constancias
              .filter((c) => visibles === null || c.id === visibles)
              .map((c) => <ConstanciaCanalizacion key={c.id} organizacion={doc.organizacion} datos={c} firmas={nombres} />)}
          {doc.tipo === 'contestados' &&
            cargadas.map((p) => <CuestionarioContestado key={p.id} definicion={doc.definicion} catalogos={doc.catalogos} persona={p} firmas={nombres} />)}
        </div>
      </div>
    </div>
  )
}
