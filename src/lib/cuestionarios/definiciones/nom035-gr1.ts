/**
 * SGI-F-RH-24 · NOM-035 Guía de Referencia I [TW-CESARROEL · B0].
 *
 * ⚠️ **Texto idéntico a `docs/fuentes/guia-I-texto.md`** de TW-CESARROEL (y éste
 * al .docx), incluida la puntuación rara («Amenazas?, o»). No se corrige.
 *
 * Nominativo: el nombre lo ve solo la persona designada para la canalización
 * (D8). Los grupos de trabajo no van aquí: salen del catálogo `grupos`.
 */
import type { Definicion } from '../esquema.ts'

const siHuboAcontecimiento = { tipo: 'alguna_en_seccion', seccion: 'I', valor: 'si' } as const

export const nom035Gr1 = {
  clave: 'nom035-gr1',
  version: '1',
  titulo: 'Cuestionario NOM-035 Guía de Referencia I – Acontecimientos traumáticos severos',
  codigoFormato: 'SGI-F-RH-24',
  identidad: 'nominativo',
  textos: {
    aviso:
      'Cuestionario de la Guía de Referencia I de la NOM-035-STPS-2018 (numeral 5.5 y 7.1). Lo contesta TODO el personal. Es NOMINATIVO, porque quien resulte positivo debe ser canalizado a valoración clínica. Sus respuestas son CONFIDENCIALES: las custodia la consultora externa y el despacho solo recibe el resultado «requiere / no requiere valoración clínica» de la persona designada para la canalización. Ninguna respuesta se usa para fines de evaluación, disciplina o selección.',
    instrucciones:
      'Marque una «X» a la respuesta que se le indica. Conteste primero la Sección I. Si todas sus respuestas de la Sección I son «No», ha concluido el cuestionario. Si respondió «Sí» a alguna, conteste también las Secciones II, III y IV.',
    consentimiento: {
      texto:
        'Este cuestionario recaba datos personales sensibles (salud). Al firmar, otorgo mi consentimiento expreso para su tratamiento conforme al aviso de privacidad para personal de César Roel Abogados, con el único fin de identificar si requiero valoración clínica y, en su caso, canalizarme a atención.',
      aceptacion: 'Sí otorgo mi consentimiento',
    },
    pieConfidencialidad:
      'Cuestionario contestado: CONFIDENCIAL (datos personales sensibles), en custodia de la consultora externa como encargada. El despacho conserva solo la constancia de canalización. No se comunica al jefe inmediato. Retención: la que fije el contrato de encargo (propuesta: 5 años). Texto de los reactivos conforme a la NOM-035-STPS-2018 (DOF 23-Oct-2018), Guía de Referencia I.',
  },
  datosGenerales: [
    { tipo: 'texto', id: 'nombre', etiqueta: 'Nombre', obligatorio: true },
    { tipo: 'texto', id: 'puesto', etiqueta: 'Puesto', obligatorio: true },
    { tipo: 'opcion_unica', id: 'grupo', etiqueta: 'Grupo de trabajo', obligatorio: true, opciones: { catalogo: 'grupos' } },
  ],
  escalas: {
    si_no: { opciones: [{ valor: 'si', etiqueta: 'Sí' }, { valor: 'no', etiqueta: 'No' }] },
  },
  secciones: [
    {
      id: 'I',
      titulo: 'I. Acontecimiento traumático severo',
      introduccion:
        '¿Ha presenciado o sufrido alguna vez, durante o con motivo del trabajo un acontecimiento como los siguientes:',
      tipoRespuesta: 'si_no',
      preguntas: [
        { id: 'I.1', numero: 'I.1', texto: 'Accidente que tenga como consecuencia la muerte, la pérdida de un miembro o una lesión grave?' },
        { id: 'I.2', numero: 'I.2', texto: 'Asaltos?' },
        { id: 'I.3', numero: 'I.3', texto: 'Actos violentos que derivaron en lesiones graves?' },
        { id: 'I.4', numero: 'I.4', texto: 'Secuestro?' },
        { id: 'I.5', numero: 'I.5', texto: 'Amenazas?, o' },
        { id: 'I.6', numero: 'I.6', texto: 'Cualquier otro que ponga en riesgo su vida o salud, y/o la de otras personas?' },
      ],
    },
    {
      id: 'II',
      titulo: 'II. Recuerdos persistentes sobre el acontecimiento (durante el último mes)',
      tipoRespuesta: 'si_no',
      condicion: siHuboAcontecimiento,
      preguntas: [
        { id: 'II.1', numero: 'II.1', texto: '¿Ha tenido recuerdos recurrentes sobre el acontecimiento que le provocan malestares?' },
        { id: 'II.2', numero: 'II.2', texto: '¿Ha tenido sueños de carácter recurrente sobre el acontecimiento, que le producen malestar?' },
      ],
    },
    {
      id: 'III',
      titulo: 'III. Esfuerzo por evitar circunstancias parecidas o asociadas al acontecimiento (durante el último mes)',
      tipoRespuesta: 'si_no',
      condicion: siHuboAcontecimiento,
      preguntas: [
        { id: 'III.1', numero: 'III.1', texto: '¿Se ha esforzado por evitar todo tipo de sentimientos, conversaciones o situaciones que le puedan recordar el acontecimiento?' },
        { id: 'III.2', numero: 'III.2', texto: '¿Se ha esforzado por evitar todo tipo de actividades, lugares o personas que motivan recuerdos del acontecimiento?' },
        { id: 'III.3', numero: 'III.3', texto: '¿Ha tenido dificultad para recordar alguna parte importante del evento?' },
        { id: 'III.4', numero: 'III.4', texto: '¿Ha disminuido su interés en sus actividades cotidianas?' },
        { id: 'III.5', numero: 'III.5', texto: '¿Se ha sentido usted alejado o distante de los demás?' },
        { id: 'III.6', numero: 'III.6', texto: '¿Ha notado que tiene dificultad para expresar sus sentimientos?' },
        { id: 'III.7', numero: 'III.7', texto: '¿Ha tenido la impresión de que su vida se va a acortar, que va a morir antes que otras personas o que tiene un futuro limitado?' },
      ],
    },
    {
      id: 'IV',
      titulo: 'IV. Afectación (durante el último mes)',
      tipoRespuesta: 'si_no',
      condicion: siHuboAcontecimiento,
      preguntas: [
        { id: 'IV.1', numero: 'IV.1', texto: '¿Ha tenido usted dificultades para dormir?' },
        { id: 'IV.2', numero: 'IV.2', texto: '¿Ha estado particularmente irritable o le han dado arranques de coraje?' },
        { id: 'IV.3', numero: 'IV.3', texto: '¿Ha tenido dificultad para concentrarse?' },
        { id: 'IV.4', numero: 'IV.4', texto: '¿Ha estado nervioso o constantemente en alerta?' },
        { id: 'IV.5', numero: 'IV.5', texto: '¿Se ha sobresaltado fácilmente por cualquier cosa?' },
      ],
    },
  ],
  calificacion: {
    tipo: 'conteo',
    reglasResultado: {
      respuestaContada: 'si',
      // a) Si todo «No» en la Sección I, no requiere.
      puerta: { seccion: 'I', minimo: 1 },
      // b) 1, 2 y 3.
      supuestos: [
        { seccion: 'II', minimo: 1 },
        { seccion: 'III', minimo: 3 },
        { seccion: 'IV', minimo: 2 },
      ],
      criterios: [
        { clave: 'a)', texto: 'Si todas las respuestas de la Sección I son «No», no se contestan las demás secciones y el trabajador NO requiere valoración clínica.' },
        { clave: 'b)', texto: 'Si alguna respuesta de la Sección I es «Sí», se contestan las Secciones II, III y IV. El trabajador REQUIERE valoración clínica cuando se cumpla al menos uno de estos supuestos:' },
        { clave: '1', texto: 'Una respuesta «Sí» en cualquier pregunta de la Sección II.' },
        { clave: '2', texto: 'Tres o más respuestas «Sí» en la Sección III.' },
        { clave: '3', texto: 'Dos o más respuestas «Sí» en la Sección IV.' },
      ],
      etiquetas: { positivo: 'REQUIERE valoración clínica', negativo: 'No requiere valoración clínica' },
    },
  },
} satisfies Definicion
