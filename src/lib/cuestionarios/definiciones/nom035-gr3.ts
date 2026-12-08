/**
 * SGI-F-RH-25 · NOM-035 Guía de Referencia III [TW-CESARROEL · B0].
 *
 * ⚠️ **Texto idéntico a `docs/fuentes/guia-III-texto.md`** de TW-CESARROEL (y
 * éste al .docx). No se corrige. Las tablas 3.1 a 3.4 están copiadas celda por
 * celda: las listas de ítems pasan por `celda()` tal como aparecen en el formato.
 *
 * Anónimo (D12): no se guarda código, IP ni hora. Grupos, tipos de puesto y
 * antigüedad salen de catálogos de la aplicación, no de aquí.
 */
import type { Definicion } from '../esquema.ts'

/** `'1, 3'` → `['1', '3']`: la celda «Ítems» del formato, sin reescribirla. */
const celda = (texto: string): string[] => texto.split(',').map((t) => t.trim())

export const nom035Gr3 = {
  clave: 'nom035-gr3',
  version: '1',
  titulo: 'Cuestionario NOM-035 Guía de Referencia III – Factores de riesgo psicosocial y entorno organizacional',
  codigoFormato: 'SGI-F-RH-25',
  identidad: 'anonimo',
  textos: {
    aviso:
      'Cuestionario de la Guía de Referencia III de la NOM-035-STPS-2018 (numerales 7.1 b), 7.2 y 7.3): identifica los factores de riesgo psicosocial y evalúa el entorno organizacional en centros de trabajo de más de 50 trabajadores. Es ANÓNIMO: no escriba su nombre. Las respuestas las custodia la consultora externa y el despacho solo recibe resultados agregados; ningún resultado se presenta por grupo cuando éste tenga menos de 5 respuestas. Debe contestarse completo, no por secciones.',
    notaDatosGenerales:
      'Por anonimato se piden solo estos datos. La Guía de Referencia V sugiere otros (sexo, edad, estado civil, escolaridad), pero en un centro de este tamaño combinados identifican a la persona.',
    instrucciones:
      'Lea cada pregunta y marque una sola opción: Siempre, Casi siempre, Algunas veces, Casi nunca o Nunca. Responda según su experiencia en el trabajo; no hay respuestas correctas o incorrectas. Conteste todas las preguntas, salvo las secciones con filtro cuando su respuesta al filtro sea «No».',
    cierre:
      'Gracias por su participación. Si algún tema le afecta de forma inmediata, puede reportarlo en la línea ética (SGI-P-SGI-04); este cuestionario no sustituye un reporte.',
    notaAcciones: 'Resumen de los criterios de la Guía de Referencia III; ante cualquier duda prevalece el texto publicado en el DOF.',
    pieConfidencialidad:
      'Cuestionarios contestados: CONFIDENCIALES, en custodia exclusiva de la consultora externa como encargada; el despacho no tiene acceso a respuestas individuales. Informe de resultados: uso interno, agregado, sin grupos de menos de 5 respuestas. Se aplica al menos cada dos años (NOM-035-STPS-2018). Retención: la que fije el contrato de encargo (propuesta: 5 años). Texto de los reactivos conforme a la NOM-035-STPS-2018 (DOF 23-Oct-2018), Guía de Referencia III.',
  },
  datosGenerales: [
    { tipo: 'opcion_unica', id: 'grupo', etiqueta: 'Grupo de trabajo', obligatorio: true, opciones: { catalogo: 'grupos' } },
    { tipo: 'opcion_unica', id: 'tipo_puesto', etiqueta: 'Tipo de puesto', obligatorio: true, opciones: { catalogo: 'tipos_puesto' } },
    { tipo: 'opcion_unica', id: 'antiguedad', etiqueta: 'Antigüedad en el despacho', obligatorio: true, opciones: { catalogo: 'antiguedad' } },
  ],
  escalas: {
    si_no: { opciones: [{ valor: 'si', etiqueta: 'Sí' }, { valor: 'no', etiqueta: 'No' }] },
    escala5: {
      opciones: [
        { valor: 'siempre', etiqueta: 'Siempre' },
        { valor: 'casi_siempre', etiqueta: 'Casi siempre' },
        { valor: 'algunas_veces', etiqueta: 'Algunas veces' },
        { valor: 'casi_nunca', etiqueta: 'Casi nunca' },
        { valor: 'nunca', etiqueta: 'Nunca' },
      ],
    },
  },
  secciones: [
    {
      id: 'ambiente',
      introduccion: 'Para responder las preguntas siguientes considere las condiciones ambientales de su centro de trabajo.',
      tipoRespuesta: 'escala5',
      preguntas: [
        { id: '1', numero: '1', texto: 'El espacio donde trabajo me permite realizar mis actividades de manera segura e higiénica' },
        { id: '2', numero: '2', texto: 'Mi trabajo me exige hacer mucho esfuerzo físico' },
        { id: '3', numero: '3', texto: 'Me preocupa sufrir un accidente en mi trabajo' },
        { id: '4', numero: '4', texto: 'Considero que en mi trabajo se aplican las normas de seguridad y salud en el trabajo' },
        { id: '5', numero: '5', texto: 'Considero que las actividades que realizo son peligrosas' },
      ],
    },
    {
      id: 'cantidad_ritmo',
      introduccion: 'Para responder a las preguntas siguientes piense en la cantidad y ritmo de trabajo que tiene.',
      tipoRespuesta: 'escala5',
      preguntas: [
        { id: '6', numero: '6', texto: 'Por la cantidad de trabajo que tengo debo quedarme tiempo adicional a mi turno' },
        { id: '7', numero: '7', texto: 'Por la cantidad de trabajo que tengo debo trabajar sin parar' },
        { id: '8', numero: '8', texto: 'Considero que es necesario mantener un ritmo de trabajo acelerado' },
      ],
    },
    {
      id: 'esfuerzo_mental',
      introduccion: 'Las preguntas siguientes están relacionadas con el esfuerzo mental que le exige su trabajo.',
      tipoRespuesta: 'escala5',
      preguntas: [
        { id: '9', numero: '9', texto: 'Mi trabajo exige que esté muy concentrado' },
        { id: '10', numero: '10', texto: 'Mi trabajo requiere que memorice mucha información' },
        { id: '11', numero: '11', texto: 'En mi trabajo tengo que tomar decisiones difíciles muy rápido' },
        { id: '12', numero: '12', texto: 'Mi trabajo exige que atienda varios asuntos al mismo tiempo' },
      ],
    },
    {
      id: 'responsabilidades',
      introduccion: 'Las preguntas siguientes están relacionadas con las actividades que realiza en su trabajo y las responsabilidades que tiene.',
      tipoRespuesta: 'escala5',
      preguntas: [
        { id: '13', numero: '13', texto: 'En mi trabajo soy responsable de cosas de mucho valor' },
        { id: '14', numero: '14', texto: 'Respondo ante mi jefe por los resultados de toda mi área de trabajo' },
        { id: '15', numero: '15', texto: 'En el trabajo me dan órdenes contradictorias' },
        { id: '16', numero: '16', texto: 'Considero que en mi trabajo me piden hacer cosas innecesarias' },
      ],
    },
    {
      id: 'jornada',
      introduccion: 'Las preguntas siguientes están relacionadas con su jornada de trabajo.',
      tipoRespuesta: 'escala5',
      preguntas: [
        { id: '17', numero: '17', texto: 'Trabajo horas extras más de tres veces a la semana' },
        { id: '18', numero: '18', texto: 'Mi trabajo me exige laborar en días de descanso, festivos o fines de semana' },
        { id: '19', numero: '19', texto: 'Considero que el tiempo en el trabajo es mucho y perjudica mis actividades familiares o personales' },
        { id: '20', numero: '20', texto: 'Debo atender asuntos de trabajo cuando estoy en casa' },
        { id: '21', numero: '21', texto: 'Pienso en las actividades familiares o personales cuando estoy en mi trabajo' },
        { id: '22', numero: '22', texto: 'Pienso que mis responsabilidades familiares afectan mi trabajo' },
      ],
    },
    {
      id: 'decisiones',
      introduccion: 'Las preguntas siguientes están relacionadas con las decisiones que puede tomar en su trabajo.',
      tipoRespuesta: 'escala5',
      preguntas: [
        { id: '23', numero: '23', texto: 'Mi trabajo permite que desarrolle nuevas habilidades' },
        { id: '24', numero: '24', texto: 'En mi trabajo puedo aspirar a un mejor puesto' },
        { id: '25', numero: '25', texto: 'Durante mi jornada de trabajo puedo tomar pausas cuando las necesito' },
        { id: '26', numero: '26', texto: 'Puedo decidir cuánto trabajo realizo durante la jornada laboral' },
        { id: '27', numero: '27', texto: 'Puedo decidir la velocidad a la que realizo mis actividades en mi trabajo' },
        { id: '28', numero: '28', texto: 'Puedo cambiar el orden de las actividades que realizo en mi trabajo' },
      ],
    },
    {
      id: 'cambios',
      introduccion: 'Las preguntas siguientes están relacionadas con cualquier tipo de cambio que ocurra en su trabajo (considere los últimos cambios realizados).',
      tipoRespuesta: 'escala5',
      preguntas: [
        { id: '29', numero: '29', texto: 'Los cambios que se presentan en mi trabajo dificultan mi labor' },
        { id: '30', numero: '30', texto: 'Cuando se presentan cambios en mi trabajo se tienen en cuenta mis ideas o aportaciones' },
      ],
    },
    {
      id: 'capacitacion',
      introduccion: 'Las preguntas siguientes están relacionadas con la capacitación e información que se le proporciona sobre su trabajo.',
      tipoRespuesta: 'escala5',
      preguntas: [
        { id: '31', numero: '31', texto: 'Me informan con claridad cuáles son mis funciones' },
        { id: '32', numero: '32', texto: 'Me explican claramente los resultados que debo obtener en mi trabajo' },
        { id: '33', numero: '33', texto: 'Me explican claramente los objetivos de mi trabajo' },
        { id: '34', numero: '34', texto: 'Me informan con quién puedo resolver problemas o asuntos de trabajo' },
        { id: '35', numero: '35', texto: 'Me permiten asistir a capacitaciones relacionadas con mi trabajo' },
        { id: '36', numero: '36', texto: 'Recibo capacitación útil para hacer mi trabajo' },
      ],
    },
    {
      id: 'jefes',
      introduccion: 'Las preguntas siguientes están relacionadas con el o los jefes con quien tiene contacto.',
      tipoRespuesta: 'escala5',
      preguntas: [
        { id: '37', numero: '37', texto: 'Mi jefe ayuda a organizar mejor el trabajo' },
        { id: '38', numero: '38', texto: 'Mi jefe tiene en cuenta mis puntos de vista y opiniones' },
        { id: '39', numero: '39', texto: 'Mi jefe me comunica a tiempo la información relacionada con el trabajo' },
        { id: '40', numero: '40', texto: 'La orientación que me da mi jefe me ayuda a realizar mejor mi trabajo' },
        { id: '41', numero: '41', texto: 'Mi jefe ayuda a solucionar los problemas que se presentan en el trabajo' },
      ],
    },
    {
      id: 'companeros',
      introduccion: 'Las preguntas siguientes se refieren a las relaciones con sus compañeros.',
      tipoRespuesta: 'escala5',
      preguntas: [
        { id: '42', numero: '42', texto: 'Puedo confiar en mis compañeros de trabajo' },
        { id: '43', numero: '43', texto: 'Entre compañeros solucionamos los problemas de trabajo de forma respetuosa' },
        { id: '44', numero: '44', texto: 'En mi trabajo me hacen sentir parte del grupo' },
        { id: '45', numero: '45', texto: 'Cuando tenemos que realizar trabajo de equipo los compañeros colaboran' },
        { id: '46', numero: '46', texto: 'Mis compañeros de trabajo me ayudan cuando tengo dificultades' },
      ],
    },
    {
      id: 'rendimiento',
      introduccion: 'Las preguntas siguientes están relacionadas con la información que recibe sobre su rendimiento en el trabajo, el reconocimiento, el sentido de pertenencia y la estabilidad que le ofrece su trabajo.',
      tipoRespuesta: 'escala5',
      preguntas: [
        { id: '47', numero: '47', texto: 'Me informan sobre lo que hago bien en mi trabajo' },
        { id: '48', numero: '48', texto: 'La forma como evalúan mi trabajo en mi centro de trabajo me ayuda a mejorar mi desempeño' },
        { id: '49', numero: '49', texto: 'En mi centro de trabajo me pagan a tiempo mi salario' },
        { id: '50', numero: '50', texto: 'El pago que recibo es el que merezco por el trabajo que realizo' },
        { id: '51', numero: '51', texto: 'Si obtengo los resultados esperados en mi trabajo me recompensan o reconocen' },
        { id: '52', numero: '52', texto: 'Las personas que hacen bien el trabajo pueden crecer laboralmente' },
        { id: '53', numero: '53', texto: 'Considero que mi trabajo es estable' },
        { id: '54', numero: '54', texto: 'En mi trabajo existe continua rotación de personal' },
        { id: '55', numero: '55', texto: 'Siento orgullo de laborar en este centro de trabajo' },
        { id: '56', numero: '56', texto: 'Me siento comprometido con mi trabajo' },
      ],
    },
    {
      id: 'violencia',
      introduccion: 'Las preguntas siguientes están relacionadas con actos de violencia laboral (malos tratos, acoso, hostigamiento, acoso psicológico).',
      tipoRespuesta: 'escala5',
      preguntas: [
        { id: '57', numero: '57', texto: 'En mi trabajo puedo expresarme libremente sin interrupciones' },
        { id: '58', numero: '58', texto: 'Recibo críticas constantes a mi persona y/o trabajo' },
        { id: '59', numero: '59', texto: 'Recibo burlas, calumnias, difamaciones, humillaciones o ridiculizaciones' },
        { id: '60', numero: '60', texto: 'Se ignora mi presencia o se me excluye de las reuniones de trabajo y en la toma de decisiones' },
        { id: '61', numero: '61', texto: 'Se manipulan las situaciones de trabajo para hacerme parecer un mal trabajador' },
        { id: '62', numero: '62', texto: 'Se ignoran mis éxitos laborales y se atribuyen a otros trabajadores' },
        { id: '63', numero: '63', texto: 'Me bloquean o impiden las oportunidades que tengo para obtener ascenso o mejora en mi trabajo' },
        { id: '64', numero: '64', texto: 'He presenciado actos de violencia en mi centro de trabajo' },
      ],
    },
    {
      id: 'clientes',
      introduccion: 'Las preguntas siguientes están relacionadas con la atención a clientes y usuarios.',
      tipoRespuesta: 'escala5',
      filtro: {
        id: 'filtro_clientes',
        texto: 'En mi trabajo debo brindar servicio a clientes o usuarios:',
        indicacion: 'Si su respuesta fue «Sí», responda las preguntas siguientes. Si su respuesta fue «No», pase a las preguntas de la sección siguiente.',
      },
      condicion: { tipo: 'respuesta', pregunta: 'filtro_clientes', valor: 'si' },
      preguntas: [
        { id: '65', numero: '65', texto: 'Atiendo clientes o usuarios muy enojados' },
        { id: '66', numero: '66', texto: 'Mi trabajo me exige atender personas muy necesitadas de ayuda o enfermas' },
        { id: '67', numero: '67', texto: 'Para hacer mi trabajo debo demostrar sentimientos distintos a los míos' },
        { id: '68', numero: '68', texto: 'Mi trabajo me exige atender situaciones de violencia' },
      ],
    },
    {
      id: 'jefatura',
      titulo: 'Jefatura de otros trabajadores',
      tipoRespuesta: 'escala5',
      filtro: {
        id: 'filtro_jefatura',
        texto: 'Soy jefe de otros trabajadores:',
        indicacion: 'Si su respuesta fue «Sí», responda las preguntas siguientes. Si su respuesta fue «No», ha concluido el cuestionario. Las preguntas siguientes están relacionadas con las actitudes de las personas que supervisa.',
      },
      condicion: { tipo: 'respuesta', pregunta: 'filtro_jefatura', valor: 'si' },
      preguntas: [
        { id: '69', numero: '69', texto: 'Comunican tarde los asuntos de trabajo' },
        { id: '70', numero: '70', texto: 'Dificultan el logro de los resultados del trabajo' },
        { id: '71', numero: '71', texto: 'Cooperan poco cuando se necesita' },
        { id: '72', numero: '72', texto: 'Ignoran las sugerencias para mejorar su trabajo' },
      ],
    },
  ],
  calificacion: {
    tipo: 'suma',
    // 3.1 Valor de las opciones de respuesta (puntajes en el orden de `escala5`).
    valores: [
      {
        sentido: 'directo',
        puntajes: [0, 1, 2, 3, 4],
        items: celda('1, 4, 23, 24, 25, 26, 27, 28, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 55, 56, 57'),
      },
      {
        sentido: 'inverso',
        puntajes: [4, 3, 2, 1, 0],
        items: celda('2, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 29, 54, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72'),
      },
    ],
    // 3.2 Agrupación de ítems (las celdas vacías del formato son combinadas).
    agrupacion: [
      {
        id: 'ambiente_trabajo',
        nombre: 'Ambiente de trabajo',
        dominios: [
          {
            id: 'condiciones_ambiente',
            nombre: 'Condiciones en el ambiente de trabajo',
            dimensiones: [
              { nombre: 'Condiciones peligrosas e inseguras', items: celda('1, 3') },
              { nombre: 'Condiciones deficientes e insalubres', items: celda('2, 4') },
              { nombre: 'Trabajos peligrosos', items: celda('5') },
            ],
          },
        ],
      },
      {
        id: 'factores_actividad',
        nombre: 'Factores propios de la actividad',
        dominios: [
          {
            id: 'carga_trabajo',
            nombre: 'Carga de trabajo',
            dimensiones: [
              { nombre: 'Cargas cuantitativas', items: celda('6, 12') },
              { nombre: 'Ritmos de trabajo acelerado', items: celda('7, 8') },
              { nombre: 'Carga mental', items: celda('9, 10, 11') },
              { nombre: 'Cargas psicológicas emocionales', items: celda('65, 66, 67, 68') },
              { nombre: 'Cargas de alta responsabilidad', items: celda('13, 14') },
              { nombre: 'Cargas contradictorias o inconsistentes', items: celda('15, 16') },
            ],
          },
          {
            id: 'falta_control',
            nombre: 'Falta de control sobre el trabajo',
            dimensiones: [
              { nombre: 'Falta de control y autonomía sobre el trabajo', items: celda('25, 26, 27, 28') },
              { nombre: 'Limitada o nula posibilidad de desarrollo', items: celda('23, 24') },
              { nombre: 'Insuficiente participación y manejo del cambio', items: celda('29, 30') },
              { nombre: 'Limitada o inexistente capacitación', items: celda('35, 36') },
            ],
          },
        ],
      },
      {
        id: 'organizacion_tiempo',
        nombre: 'Organización del tiempo de trabajo',
        dominios: [
          {
            id: 'jornada_trabajo',
            nombre: 'Jornada de trabajo',
            dimensiones: [{ nombre: 'Jornadas de trabajo extensas', items: celda('17, 18') }],
          },
          {
            id: 'interferencia_trabajo_familia',
            nombre: 'Interferencia en la relación trabajo-familia',
            dimensiones: [
              { nombre: 'Influencia del trabajo fuera del centro laboral', items: celda('19, 20') },
              { nombre: 'Influencia de las responsabilidades familiares', items: celda('21, 22') },
            ],
          },
        ],
      },
      {
        id: 'liderazgo_relaciones',
        nombre: 'Liderazgo y relaciones en el trabajo',
        dominios: [
          {
            id: 'liderazgo',
            nombre: 'Liderazgo',
            dimensiones: [
              { nombre: 'Escasa claridad de funciones', items: celda('31, 32, 33, 34') },
              { nombre: 'Características del liderazgo', items: celda('37, 38, 39, 40, 41') },
            ],
          },
          {
            id: 'relaciones_trabajo',
            nombre: 'Relaciones en el trabajo',
            dimensiones: [
              { nombre: 'Relaciones sociales en el trabajo', items: celda('42, 43, 44, 45, 46') },
              { nombre: 'Deficiente relación con los colaboradores que supervisa', items: celda('69, 70, 71, 72') },
            ],
          },
          {
            id: 'violencia',
            nombre: 'Violencia',
            dimensiones: [{ nombre: 'Violencia laboral', items: celda('57, 58, 59, 60, 61, 62, 63, 64') }],
          },
        ],
      },
      {
        id: 'entorno_organizacional',
        nombre: 'Entorno organizacional',
        dominios: [
          {
            id: 'reconocimiento_desempeno',
            nombre: 'Reconocimiento del desempeño',
            dimensiones: [
              { nombre: 'Escasa o nula retroalimentación del desempeño', items: celda('47, 48') },
              { nombre: 'Escaso o nulo reconocimiento y compensación', items: celda('49, 50, 51, 52') },
            ],
          },
          {
            id: 'pertenencia_estabilidad',
            nombre: 'Insuficiente sentido de pertenencia e inestabilidad',
            dimensiones: [
              { nombre: 'Limitado sentido de pertenencia', items: celda('55, 56') },
              { nombre: 'Inestabilidad laboral', items: celda('53, 54') },
            ],
          },
        ],
      },
    ],
    // 3.3 Niveles de riesgo. Cortes = límite inferior (incluido) de Bajo, Medio, Alto y Muy alto.
    niveles: {
      escala: [
        { id: 'nulo', etiqueta: 'Nulo o despreciable' },
        { id: 'bajo', etiqueta: 'Bajo' },
        { id: 'medio', etiqueta: 'Medio' },
        { id: 'alto', etiqueta: 'Alto' },
        { id: 'muy_alto', etiqueta: 'Muy alto' },
      ],
      final: [50, 75, 99, 140],
      categorias: {
        ambiente_trabajo: [5, 9, 11, 14],
        factores_actividad: [15, 30, 45, 60],
        organizacion_tiempo: [5, 7, 10, 13],
        liderazgo_relaciones: [14, 29, 42, 58],
        entorno_organizacional: [10, 14, 18, 23],
      },
      dominios: {
        condiciones_ambiente: [5, 9, 11, 14],
        carga_trabajo: [15, 21, 27, 37],
        falta_control: [11, 16, 21, 25],
        jornada_trabajo: [1, 2, 4, 6],
        interferencia_trabajo_familia: [4, 6, 8, 10],
        liderazgo: [9, 12, 16, 20],
        relaciones_trabajo: [10, 13, 17, 21],
        violencia: [7, 10, 13, 16],
        reconocimiento_desempeno: [6, 10, 14, 18],
        pertenencia_estabilidad: [4, 6, 8, 10],
      },
    },
    // 3.4 Criterios para la toma de acciones.
    acciones: {
      muy_alto:
        'Analizar cada categoría y dominio para establecer acciones de intervención mediante un Programa de intervención que incluya evaluaciones específicas y campañas de sensibilización; revisar la política de prevención de riesgos psicosociales y los programas de prevención, y reforzar su aplicación y difusión.',
      alto:
        'Analizar cada categoría y dominio para establecer acciones de intervención mediante un Programa de intervención, que puede incluir una evaluación específica y campañas de sensibilización; revisar la política y los programas de prevención, y reforzar su aplicación y difusión.',
      medio:
        'Revisar la política de prevención de riesgos psicosociales y los programas de prevención, y reforzar su aplicación y difusión mediante un Programa de intervención.',
      bajo:
        'Dar mayor difusión a la política de prevención de riesgos psicosociales y a los programas de prevención de los factores de riesgo psicosocial, promoción del entorno organizacional favorable y prevención de la violencia laboral.',
      nulo: 'No requiere medidas adicionales.',
    },
  },
} satisfies Definicion
