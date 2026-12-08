'use client'

import type { Opcion } from '@/lib/cuestionarios/esquema'

/**
 * Una pregunta y sus opciones: **una sola opción** (radios nativos con el mismo
 * `name`), botones grandes y táctiles [TW-CESARROEL · B2].
 *
 * `numero`, `texto` y las etiquetas de las opciones llegan de la definición y
 * se pintan tal cual: nada aquí reescribe el texto de la norma.
 */
export default function OpcionesPregunta({
  id,
  numero,
  texto,
  opciones,
  valor,
  alElegir,
  columnasMin = 112,
}: {
  id: string
  numero?: string
  texto: string
  opciones: readonly Opcion[]
  valor: string | undefined
  alElegir: (valor: string) => void
  /** Ancho mínimo de cada opción: con 5 opciones, 2-3 por renglón en teléfono y 5 en compu. */
  columnasMin?: number
}) {
  const nombre = `p-${id}`
  const contestada = valor !== undefined

  return (
    <fieldset
      style={{
        border: 'none',
        borderLeft: `4px solid ${contestada ? 'var(--verde)' : 'var(--borde)'}`,
        padding: '12px 0 12px 12px',
        margin: '0 0 6px',
      }}
    >
      <legend style={{ float: 'left', width: '100%', fontSize: 18, lineHeight: 1.4, fontWeight: 500, marginBottom: 10 }}>
        {numero && (
          <span className="mono" style={{ color: 'var(--texto-dim)', marginRight: 8, fontSize: 15 }}>{numero}</span>
        )}
        {texto}
      </legend>

      <div style={{ clear: 'both', display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(${columnasMin}px, 1fr))`, gap: 8 }}>
        {opciones.map((o) => {
          const elegida = valor === o.valor
          return (
            <label
              key={o.valor}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                minHeight: 52,
                padding: '8px 10px',
                borderRadius: 10,
                border: `2px solid ${elegida ? 'var(--verde-hondo)' : 'var(--borde-fuerte)'}`,
                background: elegida ? 'var(--verde)' : 'var(--superficie)',
                color: elegida ? 'var(--sobre-acento)' : 'var(--texto)',
                fontSize: 17,
                fontWeight: elegida ? 700 : 500,
                textAlign: 'center',
                cursor: 'pointer',
                userSelect: 'none',
              }}
            >
              <input
                type="radio"
                name={nombre}
                value={o.valor}
                checked={elegida}
                onChange={() => alElegir(o.valor)}
                style={{ width: 20, height: 20, accentColor: 'var(--navy)', flexShrink: 0 }}
              />
              <span>{o.etiqueta}</span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
