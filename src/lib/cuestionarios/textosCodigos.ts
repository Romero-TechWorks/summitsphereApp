/**
 * Textos que recibe el personal con su código de la Guía III
 * [TW-CESARROEL · B3]: los recortes de la hoja imprimible y la pantalla `/c`
 * («Escriba su código»).
 *
 * ⚠️ **Un solo archivo, para que Charles los apruebe** y se cambien en un solo
 * lugar. No es texto de la norma (ése sale de la definición del cuestionario):
 * es lo que la plataforma pone alrededor. Mismo trato de «usted» que
 * `src/components/cuestionarios/textosPantalla.ts`.
 *
 * `sitio` es el dominio sin protocolo (p. ej. `app.summit-sphere.com`).
 */
export const textosCodigos = {
  hoja: {
    /** Título de la ventana (no se imprime). */
    tituloVentana: 'Códigos para la Guía de Referencia III',
    /** Arriba de cada recorte. */
    encabezado: 'Cuestionario NOM-035 · Guía de Referencia III',
    rotuloCodigo: 'Su código',
    /** Las instrucciones en 4 pasos. */
    pasos: (sitio: string): readonly string[] => [
      'Escanee el código QR con la cámara de su teléfono, o entre a ' + sitio + '/c y escriba su código.',
      'Conteste todas las preguntas con sinceridad: no hay respuestas buenas ni malas.',
      'Es anónimo: el código no lleva su nombre y nadie registra qué código recibió.',
      'Al terminar, toque «Enviar respuestas». El código sirve una sola vez.',
    ],
    rotuloLink: 'O abra este link:',
    pie: 'Plataforma de Summit-Sphere',
    /** Sólo en pantalla, arriba de la hoja; no se imprime. */
    avisoPantalla:
      'Esta hoja no se guarda en ningún lado: imprímala ahora. Si cierra esta ventana sin imprimir, use «Reponer códigos no usados» para generar otros.',
    botonImprimir: 'Imprimir',
  },

  /** La pantalla pública `/c`, para quien teclea el código. */
  teclear: {
    titulo: 'Escriba su código',
    explicacion: 'Es el código de 12 letras y números que viene en su papel. Puede escribirlo con o sin guiones.',
    etiquetaCampo: 'Código',
    ejemplo: 'XXXX-XXXX-XXXX',
    boton: 'Continuar',
    invalido: 'Ese código no tiene el formato correcto. Revise que tenga 12 letras y números, como viene en su papel.',
  },
} as const
