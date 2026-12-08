'use client'

import type { Catalogos, CampoGeneral, Definicion } from '@/lib/cuestionarios/esquema'
import { seccionesEnPantalla } from '@/lib/cuestionarios/flujo'
import type { Borrador } from '@/lib/cuestionarios/flujo'
import OpcionesPregunta from './OpcionesPregunta'
import { Tarjeta } from './MarcoCuestionario'
import { textosPantalla } from './textosPantalla'

/**
 * El motor de render de un cuestionario [TW-CESARROEL · B2, D14].
 *
 * Recibe la definición, los catálogos de la aplicación y el borrador, y avisa
 * cada cambio. **No sabe de rutas, de sesión, de tokens ni de envíos**: la
 * pantalla pública `/c/[token]` lo monta hoy y el portal del cliente puede
 * montarlo mañana. Sirve para cualquier definición del registro.
 *
 * Todo el texto de la norma —títulos, aviso, instrucciones, preguntas, opciones,
 * filtros, notas, cierre y pie— sale de `def`. Lo único propio son los
 * encabezados de bloque de `textosPantalla`, pintados aparte.
 *
 * Los saltos los decide `seccionesEnPantalla` (la misma regla del calificador):
 * una sección cuya condición no se cumple no se pinta; si tiene filtro, el
 * filtro sí, con su indicación.
 */
export default function FormularioCuestionario({
  def,
  catalogos,
  borrador,
  alCambiar,
  mostrarAviso = true,
}: {
  def: Definicion
  catalogos: Catalogos
  borrador: Borrador
  alCambiar: (siguiente: Borrador) => void
  /** `false` si la pantalla ya enseñó `def.textos.aviso` antes (Guía I). */
  mostrarAviso?: boolean
}) {
  const responder = (id: string, valor: string) =>
    alCambiar({ ...borrador, respuestas: { ...borrador.respuestas, [id]: valor } })
  const dato = (id: string, valor: string) =>
    alCambiar({ ...borrador, datosGenerales: { ...borrador.datosGenerales, [id]: valor } })

  const secciones = seccionesEnPantalla(def, borrador.respuestas)
  const siNo = def.escalas.si_no?.opciones ?? []

  return (
    <div>
      <Tarjeta>
        <p className="mono" style={{ fontSize: 13, color: 'var(--texto-dim)', marginBottom: 4 }}>{def.codigoFormato}</p>
        <h1 style={{ fontSize: 21, lineHeight: 1.3, fontWeight: 700 }}>{def.titulo}</h1>
        {mostrarAviso && <TextoAviso texto={def.textos.aviso} />}
      </Tarjeta>

      {def.datosGenerales.length > 0 && (
        <Tarjeta>
          <h2 style={estiloBloque}>{textosPantalla.bloques.datosGenerales}</h2>
          {def.datosGenerales.map((campo) => (
            <CampoDato
              key={campo.id}
              campo={campo}
              catalogos={catalogos}
              valor={borrador.datosGenerales[campo.id]}
              alCambiar={(v) => dato(campo.id, v)}
            />
          ))}
          {def.textos.notaDatosGenerales && <p style={estiloNota}>{def.textos.notaDatosGenerales}</p>}
        </Tarjeta>
      )}

      <Tarjeta>
        <h2 style={estiloBloque}>{textosPantalla.bloques.instrucciones}</h2>
        <p style={{ fontSize: 16.5, lineHeight: 1.55 }}>{def.textos.instrucciones}</p>
      </Tarjeta>

      {secciones.map(({ seccion, preguntasVisibles }) => {
        const opciones = def.escalas[seccion.tipoRespuesta]?.opciones ?? []
        const filtro = seccion.filtro
        return (
          <Tarjeta key={seccion.id}>
            {seccion.titulo && (
              <h2 style={{ fontSize: 19, lineHeight: 1.35, fontWeight: 700, marginBottom: 8 }}>{seccion.titulo}</h2>
            )}
            {seccion.introduccion && (
              <p style={{ fontSize: 16.5, lineHeight: 1.55, marginBottom: 8, color: 'var(--texto-dim)' }}>{seccion.introduccion}</p>
            )}

            {filtro && (
              <div style={{ background: 'var(--superficie-2)', borderRadius: 10, padding: '4px 10px 10px', marginBottom: 8 }}>
                <OpcionesPregunta
                  id={filtro.id}
                  texto={filtro.texto}
                  opciones={siNo}
                  valor={borrador.respuestas[filtro.id]}
                  alElegir={(v) => responder(filtro.id, v)}
                />
                <p style={estiloNota}>{filtro.indicacion}</p>
              </div>
            )}

            {preguntasVisibles && seccion.preguntas.map((p) => (
              <OpcionesPregunta
                key={p.id}
                id={p.id}
                numero={p.numero}
                texto={p.texto}
                opciones={opciones}
                valor={borrador.respuestas[p.id]}
                alElegir={(v) => responder(p.id, v)}
              />
            ))}
          </Tarjeta>
        )
      })}

      {def.textos.cierre && (
        <Tarjeta>
          <p style={{ fontSize: 16.5, lineHeight: 1.55 }}>{def.textos.cierre}</p>
        </Tarjeta>
      )}
    </div>
  )
}

/** El ℹ del inicio del formato. El símbolo es de la pantalla; el texto, de la definición. */
export function TextoAviso({ texto }: { texto: string }) {
  return (
    <p style={{ display: 'flex', gap: 8, marginTop: 12, fontSize: 15.5, lineHeight: 1.55, background: 'var(--superficie-2)', borderRadius: 10, padding: '10px 12px' }}>
      <span aria-hidden="true" style={{ color: 'var(--cyan-tinta)', fontWeight: 700 }}>ℹ</span>
      <span>{texto}</span>
    </p>
  )
}

/** El ⚠ de confidencialidad del pie del formato. */
export function PieConfidencialidad({ texto }: { texto: string }) {
  return (
    <p style={{ display: 'flex', gap: 8, fontSize: 13.5, lineHeight: 1.5, color: 'var(--texto-dim)', margin: '8px 4px 16px' }}>
      <span aria-hidden="true" style={{ color: 'var(--advertencia)', fontWeight: 700 }}>⚠</span>
      <span>{texto}</span>
    </p>
  )
}

function CampoDato({
  campo,
  catalogos,
  valor,
  alCambiar,
}: {
  campo: CampoGeneral
  catalogos: Catalogos
  valor: string | undefined
  alCambiar: (valor: string) => void
}) {
  if (campo.tipo === 'texto') {
    const idInput = `dg-${campo.id}`
    return (
      <div style={{ marginBottom: 14 }}>
        <label htmlFor={idInput} style={{ display: 'block', fontSize: 17, fontWeight: 500, marginBottom: 6 }}>{campo.etiqueta}</label>
        <input
          id={idInput}
          type="text"
          value={valor ?? ''}
          maxLength={200}
          autoComplete="off"
          onChange={(e) => alCambiar(e.target.value)}
          style={estiloInput}
        />
      </div>
    )
  }
  // Un catálogo que no llegó degrada a lista vacía, no revienta la pantalla.
  const opciones = 'catalogo' in campo.opciones ? (catalogos[campo.opciones.catalogo] ?? []) : campo.opciones.opciones
  return (
    <OpcionesPregunta
      id={`dg-${campo.id}`}
      texto={campo.etiqueta}
      opciones={opciones}
      valor={valor}
      alElegir={alCambiar}
      columnasMin={220}
    />
  )
}

const estiloBloque: React.CSSProperties = {
  fontSize: 14,
  fontWeight: 700,
  letterSpacing: '0.04em',
  textTransform: 'uppercase',
  color: 'var(--texto-dim)',
  marginBottom: 10,
}

const estiloNota: React.CSSProperties = { fontSize: 14.5, lineHeight: 1.5, color: 'var(--texto-dim)', marginTop: 6 }

export const estiloInput: React.CSSProperties = {
  width: '100%',
  minHeight: 50,
  padding: '10px 12px',
  fontSize: 17,
  border: '2px solid var(--borde-fuerte)',
  borderRadius: 10,
  background: 'var(--superficie)',
  color: 'var(--texto)',
}
