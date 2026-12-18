/**
 * Los textos de los documentos de B4 [TW-CESARROEL · B4, D5]. **Un solo
 * archivo**, en dos partes:
 *
 * 1. `FORMATO_GR3`, `FORMATO_GR1` y `LEYENDA_PROPIEDAD`: copiados **tal cual**
 *    de `docs/fuentes/guia-III-texto.md` §4, `guia-I-texto.md` §1–3 y del pie del
 *    `estilo/SGI-P-CA-01 …pdf` de TW-CESARROEL. No se corrigen.
 *    `pruebas/informes.test.ts` comprueba que cada uno esté en su fuente.
 * 2. `TEXTOS_INFORMES`: textos propios de la app (títulos, avisos). Ésos sí se
 *    pueden redactar.
 *
 * El texto de los reactivos, criterios, acciones y del pie ⚠ NO vive aquí:
 * sale de la definición (`definiciones/`), que ya está probada contra la fuente.
 */

/** Pie de los documentos del despacho (SGI-P-CA-01), tal cual. */
export const LEYENDA_PROPIEDAD =
  'Este documento es propiedad intelectual de CÉSAR ROEL ABOGADOS queda prohibida su reproducción total o parcial, modificación, cesión o entrega a terceros por personas no autorizadas expresamente.  El personal que sea sorprendido infringiendo estos términos será sancionado conforme al Reglamento Interior de Trabajo.'

export interface Firma {
  clave: string
  /** «Elaboró», «Revisó»… */
  titulo: string
  /** El renglón de abajo en el formato: «Consultora externa»… */
  area: string
}

/** SGI-F-RH-25 §4 (Guía III). */
export const FORMATO_GR3 = {
  seccion: '4. RESULTADOS DEL CENTRO DE TRABAJO',
  participacion: ['Personal convocado', 'Cuestionarios recibidos', 'Participación', 'Periodo de aplicación'],
  /** Primera celda de la tabla de distribución. */
  distribucion: 'Nivel de la calificación final',
  /** Encabezados de nivel de esa tabla (el formato dice «Nulo», no «Nulo o despreciable»). */
  nivelesCortos: { nulo: 'Nulo', bajo: 'Bajo', medio: 'Medio', alto: 'Alto', muy_alto: 'Muy alto' } as Readonly<Record<string, string>>,
  numero: 'Número de trabajadores',
  porcentaje: '% del total',
  tablaAcciones: ['Categoría / dominio con nivel Medio o superior', 'Nivel', 'Acción y folio del Programa de intervención (SGI-F-CA-16)'],
  firmas: [
    { clave: 'elaboro', titulo: 'Elaboró', area: 'Consultora externa' },
    { clave: 'reviso', titulo: 'Revisó', area: 'Recursos Humanos' },
    { clave: 'aprobo', titulo: 'Aprobó', area: 'Dirección General' },
  ] as readonly Firma[],
} as const

/** SGI-F-RH-24 §1–3 (Guía I). */
export const FORMATO_GR1 = {
  seccionDatos: '1. CONSENTIMIENTO Y DATOS DEL TRABAJADOR',
  seccionInstrucciones: '2. INSTRUCCIONES',
  seccionEvaluacion: '3. EVALUACIÓN (USO EXCLUSIVO DE LA CONSULTORA EXTERNA)',
  criteriosTitulo: 'Criterios de la Guía de Referencia I',
  criterioColumna: 'Criterio',
  folio: 'Folio (lo asigna la plataforma)',
  fechaAplicacion: 'Fecha de aplicación',
  consentimiento: 'Consentimiento',
  numeroColumna: 'No.',
  preguntaColumna: 'Pregunta',
  resultado: 'Resultado',
  canalizacion: 'Canalización',
  canalizacionTexto: 'Comunicado a (persona designada): ______________________   Fecha: __/__/____   Institución o médico: ______________________',
  firmas: [
    { clave: 'evaluo', titulo: 'Evaluó', area: 'Consultora externa' },
    { clave: 'recibe', titulo: 'Recibe para canalización', area: 'Persona designada por la Dirección' },
  ] as readonly Firma[],
} as const

/** Textos propios de la app (no son de la norma). */
export const TEXTOS_INFORMES = {
  /** Prellenado de Elaboró y Evaluó (decisión de Charles, 2026-12-17). Se puede cambiar al imprimir. */
  firmaPrellenada: 'Manuel García',
  firmasPrellenadas: ['elaboro', 'evaluo'] as readonly string[],
  confidencial: 'Confidencial',
  tituloCentro: 'Informe de resultados del centro de trabajo',
  tituloConstancia: 'Constancia de canalización a valoración clínica',
  subtituloGr3: 'NOM-035-STPS-2018 · Guía de Referencia III · SGI-F-RH-25',
  subtituloGr1: 'NOM-035-STPS-2018 · Guía de Referencia I · SGI-F-RH-24',
  sinMedioOMas: 'Ninguna categoría ni dominio tiene nivel Medio o superior.',
  folioPrograma: 'Folio: ______________________',
  menosDeCinco: 'Hay menos de 5 respuestas: no se muestra ningún resultado (ni el número exacto). El informe del centro de trabajo no se puede generar.',
  soloCerrada: 'Los resultados de la Guía III se ven cuando la aplicación esté cerrada. Mientras siga abierta, sólo la participación.',
  /** Nota del método bajo la tabla de categorías y dominios (decisión de Charles, B4 it. 2). */
  notaMetodo: 'Nivel del centro de trabajo: promedio de las calificaciones individuales de la categoría o dominio, clasificado con los rangos de la Guía de Referencia III',
  gruposOcultos: 'Los grupos con menos de 5 respuestas no se muestran (y, si hiciera falta para que no se deduzcan por resta, tampoco el más chico de los demás).',
} as const
