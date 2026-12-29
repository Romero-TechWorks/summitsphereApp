/**
 * Cómo se lee cada campo y cada valor de la bitácora [F06·B5].
 *
 * ⚠️ Qué valores salen de la base lo decide `c_campos`, en `bitacora_legible()`
 * (`20261228120000_bitacora_legible.sql`), no este archivo. Un campo nuevo se añade
 * en los dos: la prueba `traducir.test.ts` falla si aquí falta su nombre.
 *
 * Las etiquetas de los valores son las de los catálogos de cada módulo. Sólo están
 * escritas aquí las que ningún módulo tiene todavía.
 *
 * Los `import` llevan ruta relativa y `.ts` para que `node --test` los abra.
 */

import { etiquetaRol } from '../auth/roles.ts'
import {
  ESTADOS_ORGANIZACION, ESTADOS_PROYECTO, ESTADOS_TAREA, ETAPAS_PROYECTO, etiquetaDe, PAPELES_CONTACTO,
  PAPELES_EQUIPO, TAMANOS_ORGANIZACION, TIPOS_PROYECTO, TIPOS_SITIO, type Opcion,
} from '../cartera/catalogos.ts'
import {
  ESTADOS_DOCUMENTO, ESTADOS_REQUISITO, ESTADOS_VERSION, FRECUENCIAS_INDICADOR, ORIGENES_ADJUNTO, ORIGENES_MARKDOWN,
  SENTIDOS_INDICADOR, TIPOS_DOCUMENTO, TIPOS_PROCESO, TIPOS_RIESGO, TRATAMIENTOS_RIESGO,
} from '../sistemas/catalogos.ts'
import {
  ESTADOS_AUDITORIA, ESTADOS_HALLAZGO, ESTADOS_PROGRAMA, FUENTES_NC, PAPELES_AUDITOR, TIPOS_AUDITORIA, TIPOS_HALLAZGO,
  VEREDICTOS_ITEM,
} from '../auditorias/catalogos.ts'
import {
  ESTADOS_ACCION, ESTADOS_CAMBIO_SGC, ESTADOS_PLAN_MEJORA, METODOS_CAUSA, RESULTADOS_EFICACIA, TIPOS_ACCION, TIPOS_QUEJA,
} from '../acciones/catalogos.ts'
import {
  AUTORIDADES_NOM, ESTADOS_CUMPLIMIENTO, ESTADOS_VENCIMIENTO, FRECUENCIAS, NATURALEZAS, TIPOS_NOM,
} from '../cumplimiento/catalogos.ts'
import { ESTADOS_SESION, MODALIDADES, nombreDeMes, TIPOS_CURSO } from '../capacitacion/catalogos.ts'
import { fechaCorta, instanteCorto } from './fechas.ts'

/** Con su artículo: «cambió **el estado** del hallazgo». Sin él, el encabezado del detalle. */
const CAMPOS: Readonly<Record<string, string>> = {
  accion_id: 'la acción',
  accion_origen_id: 'la acción de origen',
  aceptada: 'la aceptación del auditado',
  aceptada_motivo: 'el motivo de la aceptación o el rechazo',
  activa: 'la casilla de activa',
  activo: 'la casilla de activo',
  alcance: 'el alcance',
  ambito: 'el ámbito',
  anio: 'el año',
  aplica: 'si aplica',
  aplica_si: 'cuándo aplica',
  aprobado_en: 'la fecha de aprobación',
  aprobado_por_id: 'quién aprobó',
  aprobo_id: 'quién aprobó',
  archivo_nombre: 'el nombre del archivo',
  archivo_ruta: 'el archivo',
  archivo_tamano: 'el tamaño del archivo',
  archivo_tipo: 'el tipo de archivo',
  area_id: 'el área',
  asistente_id: 'el asistente',
  asistio: 'la asistencia',
  auditable: 'si es auditable',
  auditado: 'el auditado',
  auditor_id: 'el auditor',
  auditor_lider_id: 'el auditor líder',
  auditoria_id: 'la auditoría',
  auditorias_requeridas: 'las auditorías requeridas',
  autoridad: 'la autoridad',
  autorizado_en: 'la fecha de autorización',
  autorizado_por_id: 'quién autorizó',
  avance_pct: 'el avance',
  avatar_url: 'la foto',
  avisos_conversion: 'los avisos de conversión',
  calificacion: 'la calificación',
  cambio_id: 'el cambio del SGC',
  cambio_sgc_id: 'el cambio del SGC',
  cancelada: 'la cancelación',
  causa: 'la causa',
  causa_analisis: 'el análisis de causa',
  causa_fecha: 'la fecha del análisis de causa',
  causa_metodo: 'el método del análisis de causa',
  causa_participantes: 'los participantes del análisis de causa',
  causa_raiz: 'la causa raíz',
  cerrada_en: 'la fecha de cierre',
  cerrada_por_id: 'quién cerró',
  cerrado_en: 'la fecha de cierre',
  cerrado_por_id: 'quién cerró',
  certificaciones: 'las certificaciones',
  clausula_id: 'la cláusula',
  clave: 'la clave',
  cliente_nombre: 'el nombre del cliente',
  cliente_tipo: 'el tipo de cliente',
  codigo: 'el código',
  comentario: 'el comentario',
  conclusiones: 'las conclusiones',
  consecuencia: 'la consecuencia',
  consecutivo_cliente: 'el consecutivo del cliente',
  contacto: 'el contacto',
  contacto_id: 'el contacto',
  control_cambios: 'el control de cambios',
  correo: 'el correo',
  cp: 'el código postal',
  criterios: 'los criterios',
  cumplido: 'la casilla de cumplido',
  curp: 'la CURP',
  curso_id: 'el curso',
  dc3_recibido_en: 'la fecha de recepción de la DC-3',
  descripcion: 'la descripción',
  detalle: 'el detalle',
  detectado_en: 'la fecha de detección',
  direccion: 'la dirección',
  dnc_id: 'el renglón del programa',
  documento_id: 'el documento',
  dueno_contacto_id: 'el dueño del proceso',
  duracion_horas: 'la duración en horas',
  eficacia_evidencia: 'la evidencia de eficacia',
  eficacia_fecha_programada: 'la fecha para verificar la eficacia',
  eficacia_resultado: 'el resultado de la eficacia',
  eficacia_verificada_en: 'la fecha de verificación de la eficacia',
  eficacia_verificada_por_id: 'quién verificó la eficacia',
  elaborado_por_id: 'quién elaboró',
  elaboro_id: 'quién elaboró',
  elemento: 'el elemento',
  emitido_en: 'la fecha de emisión',
  entidad: 'el estado de la República',
  entradas: 'las entradas',
  es_demo: 'la marca de datos de prueba',
  es_dev: 'la marca de cuenta de pruebas',
  estado: 'el estado',
  estado_cumplimiento: 'el cumplimiento',
  etapa: 'la etapa',
  evidencia_esperada: 'la evidencia esperada',
  evidencia_objetiva: 'la evidencia objetiva',
  exige_evidencia: 'si exige evidencia',
  fecha: 'la fecha',
  fecha_aprobacion: 'la fecha de aprobación',
  fecha_compromiso: 'la fecha compromiso',
  fecha_compromiso_original: 'la fecha compromiso original',
  fecha_elaboracion: 'la fecha de elaboración',
  fecha_fin: 'la fecha de término',
  fecha_fin_estimada: 'la fecha estimada de término',
  fecha_fin_real: 'la fecha real de término',
  fecha_inicio: 'la fecha de inicio',
  fecha_revision: 'la fecha de revisión',
  fecha_vigencia: 'la fecha de vigencia',
  folio: 'el folio',
  folio_cliente: 'el folio del cliente',
  folio_dc3: 'el folio de la DC-3',
  formula: 'la fórmula',
  frecuencia: 'la frecuencia',
  frecuencia_verificacion: 'la frecuencia de verificación',
  fuente: 'la fuente',
  fuente_detalle: 'el detalle de la fuente',
  fuente_nc: 'la fuente de la NC',
  giro: 'el giro',
  hallazgo_id: 'el hallazgo',
  hora_fin: 'la hora de término',
  hora_inicio: 'la hora de inicio',
  impacto: 'el impacto',
  indicador_id: 'el indicador',
  informe_emitido_en: 'la emisión del informe',
  instructor: 'el instructor',
  item_id: 'el punto de verificación',
  justificacion: 'la justificación',
  lider_id: 'el líder',
  logotipo_url: 'el logotipo',
  markdown: 'el texto del documento',
  max_trabajadores: 'el máximo de trabajadores',
  mes: 'el mes',
  meses: 'los meses',
  meta: 'la meta',
  metodologia: 'la metodología',
  min_trabajadores: 'el mínimo de trabajadores',
  modalidad: 'la modalidad',
  modulos_activos: 'los módulos encendidos',
  moneda: 'la moneda',
  monitoreo: 'el monitoreo',
  monto: 'el monto',
  motivo: 'el motivo',
  motivo_anulacion: 'el motivo de anulación',
  motivo_cambio: 'el motivo del cambio',
  motivo_cancelacion: 'el motivo de cancelación',
  motivo_reprogramacion: 'el motivo de reprogramación',
  municipio: 'el municipio',
  naturaleza: 'la naturaleza',
  nc_origen_id: 'la NC de origen',
  nc_previas: 'las NC del año anterior',
  nivel: 'el nivel',
  nom_id: 'la NOM',
  nom_requisito_id: 'el requisito de la NOM',
  nombre: 'el nombre',
  nombre_comercial: 'el nombre comercial',
  norma_id: 'la norma',
  nota: 'la nota',
  notas: 'las notas',
  nuevo_riesgo: 'si hay un riesgo nuevo',
  nuevo_riesgo_desc: 'la descripción del riesgo nuevo',
  num_trabajadores: 'el número de trabajadores',
  numeral: 'el numeral',
  numero: 'el número',
  objetivo: 'el objetivo',
  obligacion: 'la obligación',
  obligacion_id: 'la obligación',
  observacion: 'la observación',
  observaciones: 'las observaciones',
  ocupacion: 'la ocupación',
  orden: 'el orden',
  origen: 'el origen',
  origen_markdown: 'el origen del texto',
  padre_id: 'la cláusula superior',
  papel: 'el papel',
  participantes: 'los participantes',
  periodicidad: 'la periodicidad',
  periodo: 'el periodo',
  persona_correo: 'el correo de la persona',
  persona_nombre: 'la persona',
  plan: 'el plan',
  plan_mejora_id: 'el plan de mejora',
  plantillas: 'las plantillas',
  plazos_default: 'los plazos por defecto',
  pregunta: 'la pregunta',
  preferencias_aviso: 'las preferencias de avisos',
  principal: 'si es el contacto principal',
  probabilidad: 'la probabilidad',
  procede: 'si procede',
  proceso_id: 'el proceso',
  programa_de: 'el programa',
  programa_id: 'el programa anual',
  proveedor_id: 'el proveedor',
  proxima_verificacion: 'la próxima verificación',
  proyecto_id: 'el proyecto',
  puesto: 'el puesto',
  puntos: 'los puntos',
  razon_social: 'la razón social',
  recursos: 'los recursos',
  registro_stps: 'el registro ante la STPS',
  renueva_id: 'el vencimiento que renueva',
  requiere_acciones: 'si requiere acciones',
  requiere_cambio_sgc: 'si requiere un cambio del SGC',
  requiere_cambio_sgc_desc: 'la descripción del cambio del SGC',
  requiere_mas_informacion: 'si requiere más información',
  requiere_recursos: 'si requiere recursos',
  requiere_recursos_desc: 'la descripción de los recursos',
  requisito_incumplido: 'el requisito incumplido',
  responsable_contacto_id: 'el responsable del cliente',
  responsable_id: 'el responsable',
  resumen: 'el resumen',
  revisado_por_id: 'quién revisó',
  reviso_id: 'quién revisó',
  rfc: 'el RFC',
  riesgo_id: 'el riesgo',
  riesgos: 'los riesgos',
  rol: 'el rol',
  rol_cliente: 'el rol en la empresa',
  ruta: 'el archivo',
  salidas: 'las salidas',
  sede: 'la sede',
  sentido: 'el sentido',
  sesion_id: 'la sesión',
  sitio_id: 'el sitio',
  solicitante_nombre: 'quién lo pidió',
  subido_desde: 'desde dónde se subió',
  tamano: 'el tamaño',
  tarea_etapa_id: 'la tarea',
  telefono: 'el teléfono',
  tema: 'el tema',
  temario: 'el temario',
  tipo: 'el tipo',
  tipo_id: 'el tipo',
  tipo_mime: 'el tipo de archivo',
  tipo_servicio: 'el tipo de servicio',
  titulo: 'el título',
  tratamiento: 'el tratamiento',
  unidad: 'la unidad',
  usuario_id: 'la persona',
  valor: 'el valor',
  vence_en: 'la fecha de vencimiento',
  vencimiento_id: 'el vencimiento',
  veredicto: 'el veredicto',
  version: 'la versión',
  version_vigente_id: 'la versión vigente',
  vigencia_meses: 'la vigencia en meses',
  vigente: 'la casilla de vigente',
}

/** Nunca `undefined`: uno que no se conoce se dice con su nombre crudo. */
export function campoConArticulo(campo: string): string {
  return Object.hasOwn(CAMPOS, campo) ? CAMPOS[campo] : `el campo «${campo}»`
}

/** `Estado`, para el detalle. */
export function campoComoTitulo(campo: string): string {
  const texto = campoConArticulo(campo).replace(/^(el|la|los|las) /, '')
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

export function conoceCampo(campo: string): boolean {
  return Object.hasOwn(CAMPOS, campo)
}

// ─────────────────────────────────────────────────────────────── valores ──

const op = (...pares: [string, string][]): readonly Opcion[] => pares.map(([valor, etiqueta]) => ({ valor, etiqueta }))

// Las que todavía no tiene ningún módulo. Cuando una pantalla las necesite, se mudan
// a su catálogo y aquí se importan.
const TIPOS_SERVICIO = op(['consultoria', 'Consultoría'], ['plataforma', 'Plataforma'])
const ROLES_CLIENTE = op(['administrador', 'Administrador'], ['responsable', 'Responsable'], ['colaborador', 'Colaborador'],
  ['dueno_proceso', 'Dueño de proceso'], ['auditor_interno', 'Auditor interno'], ['auditor_externo', 'Auditor externo'])
const ESTADOS_SOPORTE = op(['pendiente', 'Pendiente'], ['autorizado', 'Autorizado'], ['rechazado', 'Rechazado'], ['revocado', 'Revocado'])
const ESTADOS_QUEJA = op(['abierta', 'Abierta'], ['en_proceso', 'En proceso'], ['cerrada', 'Cerrada'])
const AMBITOS_CAMBIO = op(['sgc', 'SGC'], ['procesos', 'Procesos'], ['otro', 'Otro'])
const ORIGENES_CAMBIO = op(['accion_correctiva', 'Acción correctiva'], ['solicitud_documento', 'Solicitud de documento'],
  ['sugerencia_cliente', 'Sugerencia del cliente'], ['otro', 'Otro'])
const TIPOS_CLIENTE_NC = op(['interno', 'Interno'], ['externo', 'Externo'])

const VALORES: Readonly<Record<string, readonly Opcion[]>> = {
  'organizaciones.estado': ESTADOS_ORGANIZACION,
  'organizaciones.tamano': TAMANOS_ORGANIZACION,
  'organizaciones.tipo_servicio': TIPOS_SERVICIO,
  'sitios.tipo': TIPOS_SITIO,
  'contactos.papel': PAPELES_CONTACTO,
  'usuarios_organizaciones.papel': PAPELES_EQUIPO,
  'usuarios_organizaciones.rol_cliente': ROLES_CLIENTE,
  'soportes_autorizados.estado': ESTADOS_SOPORTE,
  'proyectos.tipo': TIPOS_PROYECTO,
  'proyectos.etapa': ETAPAS_PROYECTO,
  'proyectos.estado': ESTADOS_PROYECTO,
  'tareas_etapa.etapa': ETAPAS_PROYECTO,
  'tareas_etapa.estado': ESTADOS_TAREA,
  'procesos.tipo': TIPOS_PROCESO,
  'documentos.tipo': TIPOS_DOCUMENTO,
  'documentos.estado': ESTADOS_DOCUMENTO,
  'documento_versiones.estado': ESTADOS_VERSION,
  'documento_versiones.origen_markdown': ORIGENES_MARKDOWN,
  'adjuntos.subido_desde': ORIGENES_ADJUNTO,
  'requisitos.estado': ESTADOS_REQUISITO,
  'riesgos.tipo': TIPOS_RIESGO,
  'riesgos.tratamiento': TRATAMIENTOS_RIESGO,
  'indicadores.sentido': SENTIDOS_INDICADOR,
  'indicadores.frecuencia': FRECUENCIAS_INDICADOR,
  'programa_auditorias.estado': ESTADOS_PROGRAMA,
  'auditorias.tipo': TIPOS_AUDITORIA,
  'auditorias.estado': ESTADOS_AUDITORIA,
  'auditoria_equipo.papel': PAPELES_AUDITOR,
  'auditoria_items.veredicto': VEREDICTOS_ITEM,
  'hallazgos.tipo': TIPOS_HALLAZGO,
  'hallazgos.estado': ESTADOS_HALLAZGO,
  'hallazgos.fuente_nc': FUENTES_NC,
  'hallazgos.causa_metodo': METODOS_CAUSA,
  'hallazgos.cliente_tipo': TIPOS_CLIENTE_NC,
  'acciones.tipo': TIPOS_ACCION,
  'acciones.estado': ESTADOS_ACCION,
  'acciones.eficacia_resultado': RESULTADOS_EFICACIA,
  'planes_mejora.estado': ESTADOS_PLAN_MEJORA,
  'cambios_sgc.estado': ESTADOS_CAMBIO_SGC,
  'cambios_sgc.ambito': AMBITOS_CAMBIO,
  'cambios_sgc.origen': ORIGENES_CAMBIO,
  'quejas.tipo': TIPOS_QUEJA,
  'quejas.estado': ESTADOS_QUEJA,
  'noms.autoridad': AUTORIDADES_NOM,
  'noms.tipo': TIPOS_NOM,
  'obligaciones.naturaleza': NATURALEZAS,
  'obligaciones.frecuencia_verificacion': FRECUENCIAS,
  'obligaciones.estado_cumplimiento': ESTADOS_CUMPLIMIENTO,
  'vencimientos.estado': ESTADOS_VENCIMIENTO,
  'cursos.tipo': TIPOS_CURSO,
  'cursos.modalidad': MODALIDADES,
  'sesiones.estado': ESTADOS_SESION,
}

const VACIO = 'vacío'

/**
 * Un valor de la bitácora, legible. `valor` es lo que mandó la base: nulo, texto,
 * número, sí o no, `{sin_nombre}` u `{oculto}`.
 */
export function valorLegible(tabla: string, campo: string, valor: unknown): string {
  if (valor === null || valor === undefined || valor === '') return VACIO
  if (typeof valor === 'boolean') return valor ? 'Sí' : 'No'
  if (typeof valor === 'object') return 'oculto' in valor ? 'no se muestra' : 'un registro que ya no está'

  if (tabla === 'dnc' && campo === 'mes' && typeof valor === 'number') return nombreDeMes(valor) || String(valor)
  if (campo === 'avance_pct') return `${valor} %`
  if (typeof valor !== 'string') return String(valor)

  if (tabla === 'usuarios' && campo === 'rol') return etiquetaRol(valor)
  const catalogo = Object.hasOwn(VALORES, `${tabla}.${campo}`) ? VALORES[`${tabla}.${campo}`] : null
  if (catalogo) return etiquetaDe(catalogo, valor)
  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) return fechaCorta(valor)
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(valor)) return instanteCorto(valor)
  if (/^hora_/.test(campo)) return valor.slice(0, 5)
  return valor
}

export function estaVacio(valor: unknown): boolean {
  return valor === null || valor === undefined || valor === ''
}
