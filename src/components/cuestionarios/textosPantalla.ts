/**
 * Textos PROPIOS de la pantalla de cuestionarios [TW-CESARROEL · B2].
 *
 * ⚠️ **Aquí no va texto de la norma.** Títulos, instrucciones, preguntas,
 * opciones, consentimiento y notas salen de la definición
 * (`src/lib/cuestionarios/definiciones/`), idénticos a la fuente. Este archivo
 * es lo que la plataforma agrega alrededor: botones, avisos, errores y
 * encabezados de bloque. Se cambia aquí, en un solo lugar.
 */
export const textosPantalla = {
  /**
   * ⚠️ PENDIENTE: César Roel Abogados no ha entregado su aviso de privacidad
   * para personal. Cuando llegue, su texto reemplaza a este marcador —y sube
   * `VERSION_CONSENTIMIENTO` en `src/lib/cuestionarios/envio.ts`—.
   */
  avisoPrivacidad: {
    titulo: 'Aviso de privacidad',
    texto: 'Aviso de privacidad pendiente de César Roel Abogados',
  },

  pasos: {
    continuar: 'Continuar',
    regresar: 'Regresar',
  },

  consentimiento: {
    titulo: 'Consentimiento',
    nombreEscrito: 'Escriba su nombre completo',
    falta: 'Para continuar, marque la casilla y escriba su nombre.',
  },

  bloques: {
    datosGenerales: 'Datos generales',
    instrucciones: 'Instrucciones',
    elegir: 'Elija una opción',
  },

  avance: (contestadas: number, total: number) => `${contestadas} de ${total} contestadas`,

  envio: {
    enviar: 'Enviar respuestas',
    enviando: 'Enviando…',
    faltan: (n: number) => (n === 1 ? 'Falta 1 respuesta para poder enviar.' : `Faltan ${n} respuestas para poder enviar.`),
    faltaVerificacion: 'Espere a que termine la comprobación de seguridad.',
    borrar: 'Borrar lo que llevo',
    confirmarBorrar: '¿Borrar todo lo que lleva contestado en este teléfono? No se puede deshacer.',
    guardadoLocal: 'Lo que contesta se guarda en este teléfono hasta que lo envíe.',
    sinGuardadoLocal: 'Este navegador no deja guardar el avance: si cierra la página, se pierde lo contestado.',
  },

  errores: {
    datos: 'Revise que todas las preguntas estén contestadas e inténtelo de nuevo.',
    verificacion: 'No se pudo completar la comprobación de seguridad. Inténtelo de nuevo.',
    envio: 'No se pudo enviar. Lo contestado sigue guardado en este teléfono: inténtelo de nuevo en unos minutos.',
  },

  /** El MISMO mensaje para un link falso, uno ya usado o una aplicación cerrada. */
  noDisponible: {
    titulo: 'Este link no está disponible',
    texto: 'El link o código no es válido, ya se usó o el cuestionario ya no está abierto. Si cree que es un error, comuníquelo a quien se lo entregó.',
  },

  /** Fallo del servidor al cargar: no es un link malo, y no se dice que lo sea. */
  errorCarga: {
    titulo: 'No se pudo cargar el cuestionario',
    texto: 'Hubo un problema de nuestro lado. Inténtelo de nuevo en unos minutos con el mismo link.',
  },

  acuse: {
    titulo: 'Respuestas recibidas',
    folio: 'Folio de acuse',
    fecha: 'Fecha',
    linkUsado: 'Este link ya no sirve: cada link o código se usa una sola vez. Puede guardar el folio como comprobante.',
  },

  pie: {
    plataforma: 'Plataforma',
  },
} as const
