import Link from 'next/link'
import { Aviso, EncabezadoPagina } from '@/components/ui'

/**
 * El marco de las páginas de resultados y documentos dentro del panel de
 * Summit [TW-CESARROEL · B4]: «volver» a la aplicación, título y contenido.
 * Los documentos de César Roel NO dependen de esto (D14): se montan dentro.
 */
export default function MarcoResultados(props: { aplicacionId: string; titulo: string; meta?: React.ReactNode; ancho?: number; children: React.ReactNode }) {
  return (
    <div className="contenido-pagina" style={{ display: 'flex', flexDirection: 'column', gap: 22, maxWidth: props.ancho ?? 980 }}>
      <div>
        <Link href={`/cumplimiento/cuestionarios/${props.aplicacionId}`} prefetch={false} style={{ fontSize: 13, color: 'var(--texto-dim)' }}>
          ← La aplicación
        </Link>
        <EncabezadoPagina titulo={props.titulo} meta={props.meta} />
      </div>
      {props.children}
    </div>
  )
}

/** Cuando no se pudo leer: el motivo, siempre (nunca un «error» a secas). */
export function ErrorLectura({ aplicacionId, motivo }: { aplicacionId: string; motivo: string }) {
  return (
    <MarcoResultados aplicacionId={aplicacionId} titulo="Resultados">
      <Aviso>No se pudieron leer los resultados: {motivo}. Revisa la conexión y recarga.</Aviso>
    </MarcoResultados>
  )
}
