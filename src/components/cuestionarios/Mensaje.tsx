import { Tarjeta } from './MarcoCuestionario'

/** Un mensaje de pantalla completa: no disponible, error de carga. */
export default function Mensaje({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <Tarjeta>
      <h1 style={{ fontSize: 21, fontWeight: 700, marginBottom: 8 }}>{titulo}</h1>
      <p style={{ fontSize: 16.5, lineHeight: 1.55, color: 'var(--texto-dim)' }}>{texto}</p>
    </Tarjeta>
  )
}
