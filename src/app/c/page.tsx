import MarcoCuestionario from '@/components/cuestionarios/MarcoCuestionario'
import TeclearCodigo from './TeclearCodigo'

/**
 * `/c`: para quien prefiere teclear el código de su papel en vez de escanear
 * el QR [TW-CESARROEL · B3]. Normaliza lo escrito (mayúsculas, sin guiones ni
 * espacios) y lleva a `/c/<código>`, la pantalla de B2.
 *
 * Sin sesión (excluida en el matcher de `src/proxy.ts` con `c$`) y fuera de la
 * caché del service worker (`next.config.mjs` y `limpiarCache.ts`). No consulta
 * la base: si el código existe lo decide `/c/<código>`, con su mensaje único.
 */
export default function PaginaTeclearCodigo() {
  return (
    <MarcoCuestionario>
      <TeclearCodigo />
    </MarcoCuestionario>
  )
}
