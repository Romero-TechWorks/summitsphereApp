import type { Agregado, InformeGr3 } from '@/lib/cuestionarios/informes/gr3'
import type { PersonaGr1 } from '@/lib/cuestionarios/informes/gr1'
import { porcentajeTexto, promedioTexto } from '@/lib/cuestionarios/informes/formato'
import { TEXTOS_INFORMES } from '@/lib/cuestionarios/informes/textos'
import NivelChip from './NivelChip'

/**
 * Las tablas del panel de resultados (marca de Summit) [TW-CESARROEL · B4].
 * Puras: reciben los agregados ya filtrados por el mínimo de 5 (`gr3.ts`) o la
 * lista de la Guía I que sólo llega al lector (`lecturas.ts`).
 */

const tabla: React.CSSProperties = { width: '100%', borderCollapse: 'collapse', fontSize: 13 }
const th: React.CSSProperties = { textAlign: 'left', padding: '6px 8px', borderBottom: '1px solid var(--borde)', color: 'var(--texto-dim)', fontWeight: 600, fontSize: 12 }
const td: React.CSSProperties = { padding: '6px 8px', borderBottom: '1px solid var(--borde)', verticalAlign: 'top' }
const num: React.CSSProperties = { ...td, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }

function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <h3 style={{ margin: 0, fontSize: 16 }}>{titulo}</h3>
      <div style={{ overflowX: 'auto' }}>{children}</div>
    </section>
  )
}

/** Guía III publicable: calificación final, distribución, categorías y dominios, y cortes. */
export function PanelGr3({ informe }: { informe: Extract<InformeGr3, { publicable: true }> }) {
  const c = informe.centro
  return (
    <>
      <Seccion titulo="Resultado del centro de trabajo (promedios)">
        <p style={{ margin: 0, fontSize: 14 }}>
          Calificación final promedio: <strong>{promedioTexto(c.final.promedio)}</strong>{' '}
          <NivelChip id={c.final.nivel.id} etiqueta={c.final.nivel.etiqueta} />
        </p>
        <table style={tabla}>
          <thead><tr><th style={th}>Categoría / dominio</th><th style={{ ...th, textAlign: 'right' }}>Promedio</th><th style={th}>Nivel</th></tr></thead>
          <tbody>
            {c.categorias.map((cat) => (
              <FilasCategoria key={cat.id} agregado={c} categoria={cat.id} />
            ))}
          </tbody>
        </table>
      </Seccion>

      <Seccion titulo="Distribución por nivel de la calificación final">
        <table style={tabla}>
          <thead><tr><th style={th}>Nivel</th><th style={{ ...th, textAlign: 'right' }}>Trabajadores</th><th style={{ ...th, textAlign: 'right' }}>% del total</th></tr></thead>
          <tbody>
            {informe.distribucion.map((d) => (
              <tr key={d.nivel.id}>
                <td style={td}><NivelChip id={d.nivel.id} etiqueta={d.nivel.etiqueta} /></td>
                <td style={num}>{d.numero}</td>
                <td style={num}>{porcentajeTexto(d.porcentaje)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Seccion>

      {informe.cortes.map((corte) => (
        <Seccion key={corte.campo} titulo={`Por ${corte.etiqueta.toLowerCase()}`}>
          {corte.grupos.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13, color: 'var(--texto-dim)' }}>Ningún grupo de este corte se puede mostrar.</p>
          ) : (
            <table style={tabla}>
              <thead>
                <tr>
                  <th style={th}>{corte.etiqueta}</th>
                  <th style={{ ...th, textAlign: 'right' }}>Respuestas</th>
                  <th style={th}>Calificación final</th>
                  {c.categorias.map((cat) => <th key={cat.id} style={th}>{cat.nombre}</th>)}
                </tr>
              </thead>
              <tbody>
                {corte.grupos.map((g) => (
                  <tr key={g.valor}>
                    <td style={td}>{g.etiqueta}</td>
                    <td style={num}>{g.agregado.respuestas}</td>
                    <td style={td}>{promedioTexto(g.agregado.final.promedio)} <NivelChip id={g.agregado.final.nivel.id} etiqueta={g.agregado.final.nivel.etiqueta} /></td>
                    {g.agregado.categorias.map((cat) => (
                      <td key={cat.id} style={td}>{promedioTexto(cat.promedio)} <NivelChip id={cat.nivel.id} etiqueta={cat.nivel.etiqueta} /></td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {corte.hayOcultos && <p style={{ margin: 0, fontSize: 12, color: 'var(--texto-dim)' }}>{TEXTOS_INFORMES.gruposOcultos}</p>}
        </Seccion>
      ))}
    </>
  )
}

function FilasCategoria({ agregado, categoria }: { agregado: Agregado; categoria: string }) {
  const cat = agregado.categorias.find((x) => x.id === categoria)
  if (!cat) return null
  return (
    <>
      <tr>
        <td style={{ ...td, fontWeight: 600 }}>{cat.nombre}</td>
        <td style={num}>{promedioTexto(cat.promedio)}</td>
        <td style={td}><NivelChip id={cat.nivel.id} etiqueta={cat.nivel.etiqueta} /></td>
      </tr>
      {agregado.dominios.filter((d) => d.categoria === categoria).map((d) => (
        <tr key={d.id}>
          <td style={{ ...td, paddingLeft: 24 }}>{d.nombre}</td>
          <td style={num}>{promedioTexto(d.promedio)}</td>
          <td style={td}><NivelChip id={d.nivel.id} etiqueta={d.nivel.etiqueta} /></td>
        </tr>
      ))}
    </>
  )
}

/** Guía I con nombre: sólo llega aquí si quien mira es su lector. */
export function PanelGr1({ personas }: { personas: PersonaGr1[] }) {
  const requieren = personas.filter((p) => p.resultado.requiereValoracion).length
  return (
    <Seccion titulo={`Guía I por persona · ${requieren} de ${personas.length} requieren valoración clínica`}>
      {personas.length === 0 ? (
        <p style={{ margin: 0, fontSize: 13, color: 'var(--texto-dim)' }}>Todavía no contesta nadie.</p>
      ) : (
        <table style={tabla}>
          <thead><tr><th style={th}>Nombre</th><th style={th}>Resultado</th></tr></thead>
          <tbody>
            {personas.map((p) => (
              <tr key={p.id}>
                <td style={td}>{p.nombre}</td>
                <td style={td}>
                  <NivelChip id={p.resultado.requiereValoracion ? 'muy_alto' : 'bajo'} etiqueta={p.resultado.etiqueta} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Seccion>
  )
}
