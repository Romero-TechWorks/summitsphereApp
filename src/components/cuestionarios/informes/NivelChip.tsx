/**
 * El nivel de riesgo en color, para el panel de Summit [TW-CESARROEL · B4].
 * Colores de la Guía de Referencia V (azul, verde, amarillo, naranja, rojo).
 *
 * El color **nunca es la única señal**: siempre va la etiqueta escrita. Y el
 * id viene de la base: un nivel desconocido degrada a gris con su texto, no
 * tumba la tabla (CLAUDE.md, trampas heredadas).
 */
const COLORES: Readonly<Record<string, { fondo: string; texto: string }>> = {
  nulo: { fondo: '#9bd7f0', texto: '#0b3a4d' },
  bajo: { fondo: '#8fd19e', texto: '#123d1c' },
  medio: { fondo: '#ffe066', texto: '#4a3b00' },
  alto: { fondo: '#ffa94d', texto: '#4a2300' },
  muy_alto: { fondo: '#f03e3e', texto: '#ffffff' },
}

export default function NivelChip({ id, etiqueta }: { id: string; etiqueta: string }) {
  const c = COLORES[id] ?? { fondo: '#d5e0ec', texto: '#0d1f35' }
  return (
    <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 999, fontSize: 12, fontWeight: 600, background: c.fondo, color: c.texto, whiteSpace: 'nowrap' }}>
      {etiqueta}
    </span>
  )
}
