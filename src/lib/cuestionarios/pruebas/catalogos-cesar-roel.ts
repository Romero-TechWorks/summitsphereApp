/**
 * Catálogos de César Roel Abogados para las pruebas [TW-CESARROEL · B0].
 *
 * Copiados de los datos generales de `docs/fuentes/guia-I-texto.md` y
 * `guia-III-texto.md`. En la aplicación vivirán como catálogos del cliente, no
 * en la definición del cuestionario.
 */
import type { Catalogos } from '../esquema.ts'

export const catalogosCesarRoel: Catalogos = {
  grupos: [
    { valor: 'litigio', etiqueta: 'Litigio, Amparos y Asistentes' },
    { valor: 'corresponsalia', etiqueta: 'Corresponsalía' },
    { valor: 'consultoria', etiqueta: 'Consultoría y Contact Center' },
    { valor: 'recepcion', etiqueta: 'Recepción y Archivo' },
    { valor: 'finanzas', etiqueta: 'Finanzas, Recursos Humanos y TI' },
    { valor: 'gerencias', etiqueta: 'Gerencias y Dirección' },
  ],
  tipos_puesto: [
    { valor: 'operativo', etiqueta: 'Operativo / apoyo' },
    { valor: 'profesional', etiqueta: 'Profesional o técnico (abogado, pasante)' },
    { valor: 'supervisor', etiqueta: 'Supervisor, coordinador o gerente' },
  ],
  antiguedad: [
    { valor: 'menos_1', etiqueta: 'Menos de 1 año' },
    { valor: '1_a_3', etiqueta: '1 a 3 años' },
    { valor: 'mas_3', etiqueta: 'Más de 3 años' },
  ],
}
