/**
 * Catálogos de César Roel Abogados [TW-CESARROEL · B0, movido aquí en B3].
 *
 * Copiados de los datos generales de `docs/fuentes/guia-I-texto.md` y
 * `guia-III-texto.md`. Es el **preajuste** con que el panel de Summit crea una
 * aplicación de este cliente (`../preajustes.ts`); la aplicación guarda su
 * propia copia en `cuest_aplicaciones.catalogos`. No hay editor de catálogos.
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
