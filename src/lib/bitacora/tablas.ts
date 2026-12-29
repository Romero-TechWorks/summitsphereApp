/**
 * Cómo se nombra cada tabla de la bitácora, y en qué grupo del filtro cae [F06·B5].
 *
 * ⚠️ Una tabla nueva con trigger de bitácora se añade aquí y en `c_campos` de
 * `bitacora_legible()`. `traducir.test.ts` compara esta lista con las migraciones.
 */

export type TablaBitacora = {
  el: 'el' | 'la'
  nombre: string
  grupo: ClaveGrupo
  /** Las que no tienen nombre propio se llaman como esto a lo que apuntan. */
  nombrada?: string
  /** De quién cuelga: el campo y cómo se dice. */
  de?: { campo: string; el: 'el' | 'la'; nombre: string }
  /** Se «agrega» y se «quita», en vez de registrarse y eliminarse. */
  enlaza?: true
  /** El tipo que entiende `enlaceDe()` del buscador, si tiene pantalla. */
  enlace?: 'organizacion' | 'proyecto' | 'documento' | 'auditoria' | 'hallazgo' | 'accion' | 'obligacion'
}

/** El filtro «Qué». El orden es el del desplegable. */
export const GRUPOS = [
  { clave: 'hallazgos', etiqueta: 'Hallazgos, acciones y mejora' },
  { clave: 'auditorias', etiqueta: 'Auditorías' },
  { clave: 'documentos', etiqueta: 'Documentos y archivos' },
  { clave: 'sistema', etiqueta: 'Requisitos, procesos, riesgos e indicadores' },
  { clave: 'cumplimiento', etiqueta: 'Cumplimiento y vencimientos' },
  { clave: 'capacitacion', etiqueta: 'Capacitación' },
  { clave: 'clientes', etiqueta: 'Clientes y proyectos' },
  { clave: 'cuestionarios', etiqueta: 'Cuestionarios NOM-035' },
  { clave: 'cuentas', etiqueta: 'Cuentas y accesos' },
  { clave: 'firma', etiqueta: 'Configuración y catálogos de normas' },
] as const

export type ClaveGrupo = (typeof GRUPOS)[number]['clave']

const auditoria = { campo: 'auditoria_id', el: 'la', nombre: 'auditoría' } as const
const proyecto = { campo: 'proyecto_id', el: 'el', nombre: 'proyecto' } as const
const documento = { campo: 'documento_id', el: 'el', nombre: 'documento' } as const

export const TABLAS: Readonly<Record<string, TablaBitacora>> = {
  hallazgos: { el: 'el', nombre: 'hallazgo', grupo: 'hallazgos', enlace: 'hallazgo' },
  acciones: { el: 'la', nombre: 'acción', grupo: 'hallazgos', enlace: 'accion' },
  planes_mejora: { el: 'el', nombre: 'plan de mejora', grupo: 'hallazgos' },
  cambios_sgc: { el: 'el', nombre: 'cambio del SGC', grupo: 'hallazgos' },
  cambios_sgc_documentos: { el: 'el', nombre: 'documento', grupo: 'hallazgos', nombrada: 'documento_id', de: { campo: 'cambio_id', el: 'el', nombre: 'cambio del SGC' }, enlaza: true },
  quejas: { el: 'la', nombre: 'queja o sugerencia', grupo: 'hallazgos' },

  auditorias: { el: 'la', nombre: 'auditoría', grupo: 'auditorias', enlace: 'auditoria' },
  auditoria_normas: { el: 'la', nombre: 'norma', grupo: 'auditorias', nombrada: 'norma_id', de: auditoria, enlaza: true },
  auditoria_sitios: { el: 'el', nombre: 'sitio', grupo: 'auditorias', nombrada: 'sitio_id', de: auditoria, enlaza: true },
  auditoria_procesos: { el: 'el', nombre: 'proceso', grupo: 'auditorias', nombrada: 'proceso_id', de: auditoria, enlaza: true },
  auditoria_equipo: { el: 'el', nombre: 'integrante', grupo: 'auditorias', nombrada: 'usuario_id', de: auditoria, enlaza: true },
  auditoria_agenda: { el: 'el', nombre: 'punto de agenda', grupo: 'auditorias', de: auditoria, enlaza: true },
  auditoria_items: { el: 'el', nombre: 'punto de verificación', grupo: 'auditorias', de: auditoria, enlaza: true },
  programa_auditorias: { el: 'el', nombre: 'programa anual', grupo: 'auditorias' },
  programa_procesos: { el: 'el', nombre: 'proceso', grupo: 'auditorias', nombrada: 'proceso_id', de: { campo: 'programa_id', el: 'el', nombre: 'programa anual' }, enlaza: true },

  documentos: { el: 'el', nombre: 'documento', grupo: 'documentos', enlace: 'documento' },
  documento_versiones: { el: 'la', nombre: 'versión', grupo: 'documentos', de: documento },
  documento_clausulas: { el: 'la', nombre: 'cláusula', grupo: 'documentos', nombrada: 'clausula_id', de: documento, enlaza: true },
  adjuntos: { el: 'el', nombre: 'archivo', grupo: 'documentos' },

  requisitos: { el: 'el', nombre: 'requisito', grupo: 'sistema', nombrada: 'clausula_id', de: proyecto },
  procesos: { el: 'el', nombre: 'proceso', grupo: 'sistema' },
  riesgos: { el: 'el', nombre: 'riesgo u oportunidad', grupo: 'sistema' },
  indicadores: { el: 'el', nombre: 'indicador', grupo: 'sistema' },
  mediciones: { el: 'la', nombre: 'medición', grupo: 'sistema', de: { campo: 'indicador_id', el: 'el', nombre: 'indicador' } },

  obligaciones: { el: 'la', nombre: 'obligación', grupo: 'cumplimiento', enlace: 'obligacion' },
  vencimientos: { el: 'el', nombre: 'vencimiento', grupo: 'cumplimiento' },

  sesiones: { el: 'la', nombre: 'sesión', grupo: 'capacitacion', de: { campo: 'curso_id', el: 'el', nombre: 'curso' } },
  asistentes: { el: 'el', nombre: 'asistente', grupo: 'capacitacion', de: { campo: 'sesion_id', el: 'la', nombre: 'sesión' }, enlaza: true },
  dnc: { el: 'el', nombre: 'renglón del programa de capacitación', grupo: 'capacitacion', de: { campo: 'curso_id', el: 'el', nombre: 'curso' } },
  cursos: { el: 'el', nombre: 'curso', grupo: 'capacitacion' },
  proveedores_capacitacion: { el: 'el', nombre: 'proveedor de capacitación', grupo: 'capacitacion' },

  organizaciones: { el: 'la', nombre: 'empresa', grupo: 'clientes', enlace: 'organizacion' },
  sitios: { el: 'el', nombre: 'sitio', grupo: 'clientes' },
  sitio_areas: { el: 'el', nombre: 'área', grupo: 'clientes', de: { campo: 'sitio_id', el: 'el', nombre: 'sitio' } },
  contactos: { el: 'el', nombre: 'contacto', grupo: 'clientes' },
  proyectos: { el: 'el', nombre: 'proyecto', grupo: 'clientes', enlace: 'proyecto' },
  proyecto_normas: { el: 'la', nombre: 'norma', grupo: 'clientes', nombrada: 'norma_id', de: proyecto, enlaza: true },
  proyecto_sitios: { el: 'el', nombre: 'sitio', grupo: 'clientes', nombrada: 'sitio_id', de: proyecto, enlaza: true },
  tareas_etapa: { el: 'la', nombre: 'tarea', grupo: 'clientes', de: proyecto },

  cuest_aplicaciones: { el: 'la', nombre: 'aplicación de cuestionarios NOM-035', grupo: 'cuestionarios' },
  cuest_lectores_gr1: { el: 'la', nombre: 'lista de quién lee la Guía I', grupo: 'cuestionarios' },

  usuarios: { el: 'la', nombre: 'cuenta de', grupo: 'cuentas' },
  usuarios_organizaciones: { el: 'la', nombre: 'asignación de', grupo: 'cuentas', nombrada: 'usuario_id' },
  soportes_autorizados: { el: 'el', nombre: 'permiso de soporte para', grupo: 'cuentas' },
  accesos_cortados: { el: 'el', nombre: 'corte de accesos de', grupo: 'cuentas', nombrada: 'usuario_id' },
  push_suscripciones: { el: 'el', nombre: 'aparato que recibe avisos', grupo: 'cuentas' },

  config_firma: { el: 'la', nombre: 'configuración de la firma', grupo: 'firma' },
  normas: { el: 'la', nombre: 'norma', grupo: 'firma' },
  norma_clausulas: { el: 'la', nombre: 'cláusula', grupo: 'firma', de: { campo: 'norma_id', el: 'la', nombre: 'norma' } },
  noms: { el: 'la', nombre: 'NOM', grupo: 'firma' },
  nom_requisitos: { el: 'el', nombre: 'requisito', grupo: 'firma', de: { campo: 'nom_id', el: 'la', nombre: 'NOM' } },
  obligacion_tipos: { el: 'el', nombre: 'tipo de obligación', grupo: 'firma' },
}

/** Lo que no viene de un trigger: los inicios de sesión se anotan con `auth`. */
const SIN_TRIGGER: Readonly<Record<string, ClaveGrupo>> = { auth: 'cuentas' }

/** Las tablas de un grupo, para el filtro de la base. Un grupo desconocido no filtra. */
export function tablasDelGrupo(grupo: string | null): string[] | null {
  if (!grupo || !GRUPOS.some((g) => g.clave === grupo)) return null
  return [
    ...Object.keys(TABLAS).filter((t) => TABLAS[t].grupo === grupo),
    ...Object.keys(SIN_TRIGGER).filter((t) => SIN_TRIGGER[t] === grupo),
  ]
}
