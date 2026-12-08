/**
 * Cuerpos de envío completos para la prueba de punta a punta de B2. Salen de
 * las definiciones del registro, así que siguen a la norma si cambia.
 *   node supabase/pruebas/b2_cuestionarios/cuerpos.ts <gr1|gr3> <token> [turnstile]
 */
import { definiciones } from '../../../src/lib/cuestionarios/definiciones/index.ts'

const [guia, token, turnstile] = process.argv.slice(2)
const def = definiciones[guia === 'gr1' ? 'nom035-gr1@1' : 'nom035-gr3@1']
const respuestas: Record<string, string> = {}

if (guia === 'gr1') {
  // Un «Sí» en la Sección I abre II-IV; 1 «Sí» en II basta para «REQUIERE».
  for (const s of def.secciones) for (const [i, p] of s.preguntas.entries()) respuestas[p.id] = i === 0 ? 'si' : 'no'
} else {
  for (const s of def.secciones) {
    if (s.filtro) { respuestas[s.filtro.id] = s.filtro.id === 'filtro_clientes' ? 'si' : 'no' }
    if (!s.filtro || respuestas[s.filtro.id] === 'si') for (const p of s.preguntas) respuestas[p.id] = 'algunas_veces'
  }
}

const cuerpo = {
  token,
  datosGenerales: guia === 'gr1'
    ? { nombre: 'Ana Prueba', puesto: 'Abogada', grupo: 'litigio' }
    : { grupo: 'litigio', tipo_puesto: 'operativo', antiguedad: 'mas_3' },
  respuestas,
  ...(guia === 'gr1' ? { consentimiento: { aceptado: true, nombre: 'Ana Prueba' } } : {}),
  ...(turnstile ? { turnstile } : {}),
}
process.stdout.write(JSON.stringify(cuerpo))
