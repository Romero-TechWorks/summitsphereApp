export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      accesos_cortados: {
        Row: {
          cortado_en: string
          cortado_por: string | null
          levantado_en: string | null
          levantado_por: string | null
          org_id: string
          usuario_id: string
        }
        Insert: {
          cortado_en?: string
          cortado_por?: string | null
          levantado_en?: string | null
          levantado_por?: string | null
          org_id: string
          usuario_id: string
        }
        Update: {
          cortado_en?: string
          cortado_por?: string | null
          levantado_en?: string | null
          levantado_por?: string | null
          org_id?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "accesos_cortados_cortado_por_fkey"
            columns: ["cortado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "accesos_cortados_levantado_por_fkey"
            columns: ["levantado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "accesos_cortados_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "accesos_cortados_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      acciones: {
        Row: {
          actualizado_en: string
          avance_pct: number
          cambio_sgc_id: string | null
          cerrada_en: string | null
          cerrada_por_id: string | null
          consecutivo: number
          consecutivo_cliente: number | null
          creado_en: string
          creado_por: string | null
          descripcion: string
          eficacia_evidencia: string | null
          eficacia_fecha_programada: string | null
          eficacia_resultado: string | null
          eficacia_verificada_en: string | null
          eficacia_verificada_por_id: string | null
          estado: string
          fecha_compromiso: string
          fecha_compromiso_original: string | null
          folio: string
          folio_cliente: string | null
          hallazgo_id: string | null
          id: string
          meses: Json | null
          monitoreo: string | null
          motivo_cambio: string | null
          motivo_reprogramacion: string | null
          org_id: string
          plan_mejora_id: string | null
          proceso_id: string | null
          responsable_contacto_id: string | null
          responsable_id: string | null
          tipo: string
        }
        Insert: {
          actualizado_en?: string
          avance_pct?: number
          cambio_sgc_id?: string | null
          cerrada_en?: string | null
          cerrada_por_id?: string | null
          consecutivo: number
          consecutivo_cliente?: number | null
          creado_en?: string
          creado_por?: string | null
          descripcion: string
          eficacia_evidencia?: string | null
          eficacia_fecha_programada?: string | null
          eficacia_resultado?: string | null
          eficacia_verificada_en?: string | null
          eficacia_verificada_por_id?: string | null
          estado?: string
          fecha_compromiso: string
          fecha_compromiso_original?: string | null
          folio: string
          folio_cliente?: string | null
          hallazgo_id?: string | null
          id?: string
          meses?: Json | null
          monitoreo?: string | null
          motivo_cambio?: string | null
          motivo_reprogramacion?: string | null
          org_id: string
          plan_mejora_id?: string | null
          proceso_id?: string | null
          responsable_contacto_id?: string | null
          responsable_id?: string | null
          tipo?: string
        }
        Update: {
          actualizado_en?: string
          avance_pct?: number
          cambio_sgc_id?: string | null
          cerrada_en?: string | null
          cerrada_por_id?: string | null
          consecutivo?: number
          consecutivo_cliente?: number | null
          creado_en?: string
          creado_por?: string | null
          descripcion?: string
          eficacia_evidencia?: string | null
          eficacia_fecha_programada?: string | null
          eficacia_resultado?: string | null
          eficacia_verificada_en?: string | null
          eficacia_verificada_por_id?: string | null
          estado?: string
          fecha_compromiso?: string
          fecha_compromiso_original?: string | null
          folio?: string
          folio_cliente?: string | null
          hallazgo_id?: string | null
          id?: string
          meses?: Json | null
          monitoreo?: string | null
          motivo_cambio?: string | null
          motivo_reprogramacion?: string | null
          org_id?: string
          plan_mejora_id?: string | null
          proceso_id?: string | null
          responsable_contacto_id?: string | null
          responsable_id?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "acciones_cambio_sgc_id_fkey"
            columns: ["cambio_sgc_id"]
            isOneToOne: false
            referencedRelation: "cambios_sgc"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acciones_cerrada_por_id_fkey"
            columns: ["cerrada_por_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acciones_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acciones_eficacia_verificada_por_id_fkey"
            columns: ["eficacia_verificada_por_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acciones_hallazgo_id_fkey"
            columns: ["hallazgo_id"]
            isOneToOne: false
            referencedRelation: "hallazgos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acciones_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acciones_plan_mejora_id_fkey"
            columns: ["plan_mejora_id"]
            isOneToOne: false
            referencedRelation: "planes_mejora"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acciones_proceso_id_fkey"
            columns: ["proceso_id"]
            isOneToOne: false
            referencedRelation: "procesos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acciones_responsable_contacto_id_fkey"
            columns: ["responsable_contacto_id"]
            isOneToOne: false
            referencedRelation: "contactos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acciones_responsable_id_fkey"
            columns: ["responsable_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      adjuntos: {
        Row: {
          accion_id: string | null
          asistente_id: string | null
          creado_en: string
          creado_por: string | null
          documento_id: string | null
          hallazgo_id: string | null
          id: string
          item_id: string | null
          nombre: string
          obligacion_id: string | null
          org_id: string
          ruta: string
          sesion_id: string | null
          subido_desde: string
          tamano: number | null
          tarea_etapa_id: string | null
          tipo_mime: string | null
          titulo: string | null
          vencimiento_id: string | null
        }
        Insert: {
          accion_id?: string | null
          asistente_id?: string | null
          creado_en?: string
          creado_por?: string | null
          documento_id?: string | null
          hallazgo_id?: string | null
          id?: string
          item_id?: string | null
          nombre: string
          obligacion_id?: string | null
          org_id: string
          ruta: string
          sesion_id?: string | null
          subido_desde?: string
          tamano?: number | null
          tarea_etapa_id?: string | null
          tipo_mime?: string | null
          titulo?: string | null
          vencimiento_id?: string | null
        }
        Update: {
          accion_id?: string | null
          asistente_id?: string | null
          creado_en?: string
          creado_por?: string | null
          documento_id?: string | null
          hallazgo_id?: string | null
          id?: string
          item_id?: string | null
          nombre?: string
          obligacion_id?: string | null
          org_id?: string
          ruta?: string
          sesion_id?: string | null
          subido_desde?: string
          tamano?: number | null
          tarea_etapa_id?: string | null
          tipo_mime?: string | null
          titulo?: string | null
          vencimiento_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "adjuntos_accion_id_fkey"
            columns: ["accion_id"]
            isOneToOne: false
            referencedRelation: "acciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "adjuntos_asistente_id_fkey"
            columns: ["asistente_id"]
            isOneToOne: false
            referencedRelation: "asistentes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "adjuntos_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "adjuntos_documento_id_fkey"
            columns: ["documento_id"]
            isOneToOne: false
            referencedRelation: "documentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "adjuntos_hallazgo_id_fkey"
            columns: ["hallazgo_id"]
            isOneToOne: false
            referencedRelation: "hallazgos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "adjuntos_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "auditoria_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "adjuntos_obligacion_id_fkey"
            columns: ["obligacion_id"]
            isOneToOne: false
            referencedRelation: "obligaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "adjuntos_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "adjuntos_sesion_id_fkey"
            columns: ["sesion_id"]
            isOneToOne: false
            referencedRelation: "sesiones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "adjuntos_tarea_etapa_id_fkey"
            columns: ["tarea_etapa_id"]
            isOneToOne: false
            referencedRelation: "tareas_etapa"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "adjuntos_vencimiento_id_fkey"
            columns: ["vencimiento_id"]
            isOneToOne: false
            referencedRelation: "vencimientos"
            referencedColumns: ["id"]
          },
        ]
      }
      asistentes: {
        Row: {
          actualizado_en: string
          asistio: boolean
          calificacion: number | null
          creado_en: string
          creado_por: string | null
          curp: string | null
          dc3_recibido_en: string | null
          folio_dc3: string | null
          id: string
          nombre: string
          notas: string | null
          ocupacion: string | null
          org_id: string
          puesto: string | null
          sesion_id: string
        }
        Insert: {
          actualizado_en?: string
          asistio?: boolean
          calificacion?: number | null
          creado_en?: string
          creado_por?: string | null
          curp?: string | null
          dc3_recibido_en?: string | null
          folio_dc3?: string | null
          id?: string
          nombre: string
          notas?: string | null
          ocupacion?: string | null
          org_id: string
          puesto?: string | null
          sesion_id: string
        }
        Update: {
          actualizado_en?: string
          asistio?: boolean
          calificacion?: number | null
          creado_en?: string
          creado_por?: string | null
          curp?: string | null
          dc3_recibido_en?: string | null
          folio_dc3?: string | null
          id?: string
          nombre?: string
          notas?: string | null
          ocupacion?: string | null
          org_id?: string
          puesto?: string | null
          sesion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "asistentes_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asistentes_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asistentes_sesion_id_fkey"
            columns: ["sesion_id"]
            isOneToOne: false
            referencedRelation: "sesiones"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          antes: Json | null
          contexto: string | null
          creado_en: string
          despues: Json | null
          id: number
          operacion: string
          org_id: string | null
          registro_id: string | null
          tabla: string
          usuario_id: string | null
        }
        Insert: {
          antes?: Json | null
          contexto?: string | null
          creado_en?: string
          despues?: Json | null
          id?: never
          operacion: string
          org_id?: string | null
          registro_id?: string | null
          tabla: string
          usuario_id?: string | null
        }
        Update: {
          antes?: Json | null
          contexto?: string | null
          creado_en?: string
          despues?: Json | null
          id?: never
          operacion?: string
          org_id?: string | null
          registro_id?: string | null
          tabla?: string
          usuario_id?: string | null
        }
        Relationships: []
      }
      auditoria_agenda: {
        Row: {
          actualizado_en: string
          auditado: string | null
          auditor_id: string | null
          auditoria_id: string
          contacto_id: string | null
          creado_en: string
          creado_por: string | null
          cumplido: boolean
          fecha: string
          hora_fin: string | null
          hora_inicio: string | null
          id: string
          nota: string | null
          orden: number
          org_id: string
          proceso_id: string | null
          sitio_id: string | null
          tema: string
        }
        Insert: {
          actualizado_en?: string
          auditado?: string | null
          auditor_id?: string | null
          auditoria_id: string
          contacto_id?: string | null
          creado_en?: string
          creado_por?: string | null
          cumplido?: boolean
          fecha: string
          hora_fin?: string | null
          hora_inicio?: string | null
          id?: string
          nota?: string | null
          orden?: number
          org_id: string
          proceso_id?: string | null
          sitio_id?: string | null
          tema: string
        }
        Update: {
          actualizado_en?: string
          auditado?: string | null
          auditor_id?: string | null
          auditoria_id?: string
          contacto_id?: string | null
          creado_en?: string
          creado_por?: string | null
          cumplido?: boolean
          fecha?: string
          hora_fin?: string | null
          hora_inicio?: string | null
          id?: string
          nota?: string | null
          orden?: number
          org_id?: string
          proceso_id?: string | null
          sitio_id?: string | null
          tema?: string
        }
        Relationships: [
          {
            foreignKeyName: "auditoria_agenda_auditor_id_fkey"
            columns: ["auditor_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditoria_agenda_auditoria_id_fkey"
            columns: ["auditoria_id"]
            isOneToOne: false
            referencedRelation: "auditorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditoria_agenda_contacto_id_fkey"
            columns: ["contacto_id"]
            isOneToOne: false
            referencedRelation: "contactos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditoria_agenda_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditoria_agenda_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditoria_agenda_proceso_id_fkey"
            columns: ["proceso_id"]
            isOneToOne: false
            referencedRelation: "procesos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditoria_agenda_sitio_id_fkey"
            columns: ["sitio_id"]
            isOneToOne: false
            referencedRelation: "sitios"
            referencedColumns: ["id"]
          },
        ]
      }
      auditoria_equipo: {
        Row: {
          auditoria_id: string
          creado_en: string
          creado_por: string | null
          org_id: string
          papel: string
          usuario_id: string
        }
        Insert: {
          auditoria_id: string
          creado_en?: string
          creado_por?: string | null
          org_id: string
          papel?: string
          usuario_id: string
        }
        Update: {
          auditoria_id?: string
          creado_en?: string
          creado_por?: string | null
          org_id?: string
          papel?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "auditoria_equipo_auditoria_id_fkey"
            columns: ["auditoria_id"]
            isOneToOne: false
            referencedRelation: "auditorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditoria_equipo_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditoria_equipo_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditoria_equipo_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      auditoria_items: {
        Row: {
          actualizado_en: string
          auditoria_id: string
          clausula_id: string | null
          creado_en: string
          creado_por: string | null
          evaluado_en: string | null
          evaluado_por: string | null
          id: string
          nota: string | null
          orden: number
          org_id: string
          pregunta: string
          proceso_id: string | null
          veredicto: string
        }
        Insert: {
          actualizado_en?: string
          auditoria_id: string
          clausula_id?: string | null
          creado_en?: string
          creado_por?: string | null
          evaluado_en?: string | null
          evaluado_por?: string | null
          id?: string
          nota?: string | null
          orden?: number
          org_id: string
          pregunta: string
          proceso_id?: string | null
          veredicto?: string
        }
        Update: {
          actualizado_en?: string
          auditoria_id?: string
          clausula_id?: string | null
          creado_en?: string
          creado_por?: string | null
          evaluado_en?: string | null
          evaluado_por?: string | null
          id?: string
          nota?: string | null
          orden?: number
          org_id?: string
          pregunta?: string
          proceso_id?: string | null
          veredicto?: string
        }
        Relationships: [
          {
            foreignKeyName: "auditoria_items_auditoria_id_fkey"
            columns: ["auditoria_id"]
            isOneToOne: false
            referencedRelation: "auditorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditoria_items_clausula_id_fkey"
            columns: ["clausula_id"]
            isOneToOne: false
            referencedRelation: "norma_clausulas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditoria_items_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditoria_items_evaluado_por_fkey"
            columns: ["evaluado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditoria_items_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditoria_items_proceso_id_fkey"
            columns: ["proceso_id"]
            isOneToOne: false
            referencedRelation: "procesos"
            referencedColumns: ["id"]
          },
        ]
      }
      auditoria_normas: {
        Row: {
          auditoria_id: string
          creado_en: string
          creado_por: string | null
          norma_id: string
          org_id: string
        }
        Insert: {
          auditoria_id: string
          creado_en?: string
          creado_por?: string | null
          norma_id: string
          org_id: string
        }
        Update: {
          auditoria_id?: string
          creado_en?: string
          creado_por?: string | null
          norma_id?: string
          org_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "auditoria_normas_auditoria_id_fkey"
            columns: ["auditoria_id"]
            isOneToOne: false
            referencedRelation: "auditorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditoria_normas_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditoria_normas_norma_id_fkey"
            columns: ["norma_id"]
            isOneToOne: false
            referencedRelation: "normas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditoria_normas_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      auditoria_procesos: {
        Row: {
          auditoria_id: string
          creado_en: string
          creado_por: string | null
          org_id: string
          proceso_id: string
        }
        Insert: {
          auditoria_id: string
          creado_en?: string
          creado_por?: string | null
          org_id: string
          proceso_id: string
        }
        Update: {
          auditoria_id?: string
          creado_en?: string
          creado_por?: string | null
          org_id?: string
          proceso_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "auditoria_procesos_auditoria_id_fkey"
            columns: ["auditoria_id"]
            isOneToOne: false
            referencedRelation: "auditorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditoria_procesos_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditoria_procesos_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditoria_procesos_proceso_id_fkey"
            columns: ["proceso_id"]
            isOneToOne: false
            referencedRelation: "procesos"
            referencedColumns: ["id"]
          },
        ]
      }
      auditoria_sitios: {
        Row: {
          auditoria_id: string
          creado_en: string
          creado_por: string | null
          org_id: string
          sitio_id: string
        }
        Insert: {
          auditoria_id: string
          creado_en?: string
          creado_por?: string | null
          org_id: string
          sitio_id: string
        }
        Update: {
          auditoria_id?: string
          creado_en?: string
          creado_por?: string | null
          org_id?: string
          sitio_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "auditoria_sitios_auditoria_id_fkey"
            columns: ["auditoria_id"]
            isOneToOne: false
            referencedRelation: "auditorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditoria_sitios_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditoria_sitios_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditoria_sitios_sitio_id_fkey"
            columns: ["sitio_id"]
            isOneToOne: false
            referencedRelation: "sitios"
            referencedColumns: ["id"]
          },
        ]
      }
      auditorias: {
        Row: {
          actualizado_en: string
          alcance: string | null
          auditor_lider_id: string | null
          cerrada_en: string | null
          cerrada_por_id: string | null
          conclusiones: string | null
          creado_en: string
          creado_por: string | null
          criterios: string | null
          estado: string
          fecha_fin: string | null
          fecha_inicio: string | null
          folio: string | null
          id: string
          informe_emitido_en: string | null
          metodologia: string | null
          objetivo: string | null
          org_id: string
          programa_id: string | null
          proyecto_id: string | null
          tipo: string
          titulo: string
        }
        Insert: {
          actualizado_en?: string
          alcance?: string | null
          auditor_lider_id?: string | null
          cerrada_en?: string | null
          cerrada_por_id?: string | null
          conclusiones?: string | null
          creado_en?: string
          creado_por?: string | null
          criterios?: string | null
          estado?: string
          fecha_fin?: string | null
          fecha_inicio?: string | null
          folio?: string | null
          id?: string
          informe_emitido_en?: string | null
          metodologia?: string | null
          objetivo?: string | null
          org_id: string
          programa_id?: string | null
          proyecto_id?: string | null
          tipo?: string
          titulo: string
        }
        Update: {
          actualizado_en?: string
          alcance?: string | null
          auditor_lider_id?: string | null
          cerrada_en?: string | null
          cerrada_por_id?: string | null
          conclusiones?: string | null
          creado_en?: string
          creado_por?: string | null
          criterios?: string | null
          estado?: string
          fecha_fin?: string | null
          fecha_inicio?: string | null
          folio?: string | null
          id?: string
          informe_emitido_en?: string | null
          metodologia?: string | null
          objetivo?: string | null
          org_id?: string
          programa_id?: string | null
          proyecto_id?: string | null
          tipo?: string
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "auditorias_auditor_lider_id_fkey"
            columns: ["auditor_lider_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditorias_cerrada_por_id_fkey"
            columns: ["cerrada_por_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditorias_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditorias_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditorias_programa_id_fkey"
            columns: ["programa_id"]
            isOneToOne: false
            referencedRelation: "programa_auditorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditorias_proyecto_id_fkey"
            columns: ["proyecto_id"]
            isOneToOne: false
            referencedRelation: "proyectos"
            referencedColumns: ["id"]
          },
        ]
      }
      bitacora_proyecto: {
        Row: {
          creado_en: string
          creado_por: string | null
          detalle: string | null
          fecha: string
          id: string
          org_id: string
          participantes: string[]
          proyecto_id: string
          tipo: string
          titulo: string
        }
        Insert: {
          creado_en?: string
          creado_por?: string | null
          detalle?: string | null
          fecha: string
          id?: string
          org_id: string
          participantes?: string[]
          proyecto_id: string
          tipo?: string
          titulo: string
        }
        Update: {
          creado_en?: string
          creado_por?: string | null
          detalle?: string | null
          fecha?: string
          id?: string
          org_id?: string
          participantes?: string[]
          proyecto_id?: string
          tipo?: string
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "bitacora_proyecto_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bitacora_proyecto_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bitacora_proyecto_proyecto_id_fkey"
            columns: ["proyecto_id"]
            isOneToOne: false
            referencedRelation: "proyectos"
            referencedColumns: ["id"]
          },
        ]
      }
      cambios_sgc: {
        Row: {
          accion_origen_id: string | null
          actualizado_en: string
          alcance: string | null
          ambito: string
          autorizado_en: string | null
          autorizado_por_id: string | null
          creado_en: string
          creado_por: string | null
          descripcion: string | null
          elaborado_por_id: string | null
          estado: string
          fecha: string | null
          id: string
          justificacion: string | null
          nombre: string
          numero: string | null
          org_id: string
          origen: string
          proyecto_id: string | null
          recursos: string | null
          revisado_por_id: string | null
          riesgos: string | null
        }
        Insert: {
          accion_origen_id?: string | null
          actualizado_en?: string
          alcance?: string | null
          ambito?: string
          autorizado_en?: string | null
          autorizado_por_id?: string | null
          creado_en?: string
          creado_por?: string | null
          descripcion?: string | null
          elaborado_por_id?: string | null
          estado?: string
          fecha?: string | null
          id?: string
          justificacion?: string | null
          nombre: string
          numero?: string | null
          org_id: string
          origen?: string
          proyecto_id?: string | null
          recursos?: string | null
          revisado_por_id?: string | null
          riesgos?: string | null
        }
        Update: {
          accion_origen_id?: string | null
          actualizado_en?: string
          alcance?: string | null
          ambito?: string
          autorizado_en?: string | null
          autorizado_por_id?: string | null
          creado_en?: string
          creado_por?: string | null
          descripcion?: string | null
          elaborado_por_id?: string | null
          estado?: string
          fecha?: string | null
          id?: string
          justificacion?: string | null
          nombre?: string
          numero?: string | null
          org_id?: string
          origen?: string
          proyecto_id?: string | null
          recursos?: string | null
          revisado_por_id?: string | null
          riesgos?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cambios_sgc_accion_origen_fkey"
            columns: ["accion_origen_id"]
            isOneToOne: false
            referencedRelation: "acciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cambios_sgc_autorizado_por_id_fkey"
            columns: ["autorizado_por_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cambios_sgc_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cambios_sgc_elaborado_por_id_fkey"
            columns: ["elaborado_por_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cambios_sgc_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cambios_sgc_proyecto_id_fkey"
            columns: ["proyecto_id"]
            isOneToOne: false
            referencedRelation: "proyectos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cambios_sgc_revisado_por_id_fkey"
            columns: ["revisado_por_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      cambios_sgc_documentos: {
        Row: {
          cambio_id: string
          creado_en: string
          documento_id: string
          id: string
          nota: string | null
          org_id: string
        }
        Insert: {
          cambio_id: string
          creado_en?: string
          documento_id: string
          id?: string
          nota?: string | null
          org_id: string
        }
        Update: {
          cambio_id?: string
          creado_en?: string
          documento_id?: string
          id?: string
          nota?: string | null
          org_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cambios_sgc_documentos_cambio_id_fkey"
            columns: ["cambio_id"]
            isOneToOne: false
            referencedRelation: "cambios_sgc"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cambios_sgc_documentos_documento_id_fkey"
            columns: ["documento_id"]
            isOneToOne: false
            referencedRelation: "documentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cambios_sgc_documentos_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      config_firma: {
        Row: {
          actualizado_en: string
          actualizado_por: string | null
          correo: string | null
          direccion: string | null
          id: number
          logotipo_url: string | null
          modulos_activos: string[]
          plantillas: Json
          plazos_default: Json
          razon_social: string
          rfc: string | null
          telefono: string | null
        }
        Insert: {
          actualizado_en?: string
          actualizado_por?: string | null
          correo?: string | null
          direccion?: string | null
          id?: number
          logotipo_url?: string | null
          modulos_activos?: string[]
          plantillas?: Json
          plazos_default?: Json
          razon_social?: string
          rfc?: string | null
          telefono?: string | null
        }
        Update: {
          actualizado_en?: string
          actualizado_por?: string | null
          correo?: string | null
          direccion?: string | null
          id?: number
          logotipo_url?: string | null
          modulos_activos?: string[]
          plantillas?: Json
          plazos_default?: Json
          razon_social?: string
          rfc?: string | null
          telefono?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "config_firma_actualizado_por_fkey"
            columns: ["actualizado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      contactos: {
        Row: {
          activo: boolean
          actualizado_en: string
          correo: string | null
          creado_en: string
          creado_por: string | null
          id: string
          nombre: string
          notas: string | null
          org_id: string
          papel: string
          principal: boolean
          puesto: string | null
          sitio_id: string | null
          telefono: string | null
        }
        Insert: {
          activo?: boolean
          actualizado_en?: string
          correo?: string | null
          creado_en?: string
          creado_por?: string | null
          id?: string
          nombre: string
          notas?: string | null
          org_id: string
          papel?: string
          principal?: boolean
          puesto?: string | null
          sitio_id?: string | null
          telefono?: string | null
        }
        Update: {
          activo?: boolean
          actualizado_en?: string
          correo?: string | null
          creado_en?: string
          creado_por?: string | null
          id?: string
          nombre?: string
          notas?: string | null
          org_id?: string
          papel?: string
          principal?: boolean
          puesto?: string | null
          sitio_id?: string | null
          telefono?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contactos_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contactos_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contactos_sitio_id_fkey"
            columns: ["sitio_id"]
            isOneToOne: false
            referencedRelation: "sitios"
            referencedColumns: ["id"]
          },
        ]
      }
      correos_cambiados: {
        Row: {
          desde: string | null
          usuario_id: string
        }
        Insert: {
          desde?: string | null
          usuario_id: string
        }
        Update: {
          desde?: string | null
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "correos_cambiados_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: true
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      cuest_aplicaciones: {
        Row: {
          actualizado_en: string
          catalogos: Json
          catalogos_requeridos: string[]
          conservar_hasta: string | null
          creado_en: string
          creado_por: string | null
          definicion_id: string
          estado: string
          id: string
          identidad: string
          minimo_grupo: number
          org_id: string
          periodo_fin: string | null
          periodo_inicio: string | null
          total_convocado: number
        }
        Insert: {
          actualizado_en?: string
          catalogos?: Json
          catalogos_requeridos: string[]
          conservar_hasta?: string | null
          creado_en?: string
          creado_por?: string | null
          definicion_id: string
          estado?: string
          id?: string
          identidad: string
          minimo_grupo?: number
          org_id: string
          periodo_fin?: string | null
          periodo_inicio?: string | null
          total_convocado?: number
        }
        Update: {
          actualizado_en?: string
          catalogos?: Json
          catalogos_requeridos?: string[]
          conservar_hasta?: string | null
          creado_en?: string
          creado_por?: string | null
          definicion_id?: string
          estado?: string
          id?: string
          identidad?: string
          minimo_grupo?: number
          org_id?: string
          periodo_fin?: string | null
          periodo_inicio?: string | null
          total_convocado?: number
        }
        Relationships: [
          {
            foreignKeyName: "cuest_aplicaciones_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cuest_aplicaciones_definicion_id_identidad_catalogos_reque_fkey"
            columns: ["definicion_id", "identidad", "catalogos_requeridos"]
            isOneToOne: false
            referencedRelation: "cuest_definiciones"
            referencedColumns: ["id", "identidad", "catalogos_requeridos"]
          },
          {
            foreignKeyName: "cuest_aplicaciones_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      cuest_codigos: {
        Row: {
          aplicacion_id: string
          codigo_hash: string
          id: string
          identidad: string
          org_id: string
          usado: boolean
        }
        Insert: {
          aplicacion_id: string
          codigo_hash: string
          id?: string
          identidad?: string
          org_id: string
          usado?: boolean
        }
        Update: {
          aplicacion_id?: string
          codigo_hash?: string
          id?: string
          identidad?: string
          org_id?: string
          usado?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "cuest_codigos_aplicacion_id_org_id_identidad_fkey"
            columns: ["aplicacion_id", "org_id", "identidad"]
            isOneToOne: false
            referencedRelation: "cuest_aplicaciones"
            referencedColumns: ["id", "org_id", "identidad"]
          },
        ]
      }
      cuest_definiciones: {
        Row: {
          catalogos_requeridos: string[]
          id: string
          identidad: string
        }
        Insert: {
          catalogos_requeridos: string[]
          id: string
          identidad: string
        }
        Update: {
          catalogos_requeridos?: string[]
          id?: string
          identidad?: string
        }
        Relationships: []
      }
      cuest_lectores_gr1: {
        Row: {
          creado_en: string
          id: string
          org_id: string
          usuario_id: string
        }
        Insert: {
          creado_en?: string
          id?: string
          org_id: string
          usuario_id: string
        }
        Update: {
          creado_en?: string
          id?: string
          org_id?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cuest_lectores_gr1_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cuest_lectores_gr1_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      cuest_participantes: {
        Row: {
          aplicacion_id: string
          contacto: string | null
          creado_en: string
          estado: string
          grupo: string | null
          id: string
          identidad: string
          nombre: string
          org_id: string
          puesto: string | null
          token_hash: string
        }
        Insert: {
          aplicacion_id: string
          contacto?: string | null
          creado_en?: string
          estado?: string
          grupo?: string | null
          id?: string
          identidad?: string
          nombre: string
          org_id: string
          puesto?: string | null
          token_hash: string
        }
        Update: {
          aplicacion_id?: string
          contacto?: string | null
          creado_en?: string
          estado?: string
          grupo?: string | null
          id?: string
          identidad?: string
          nombre?: string
          org_id?: string
          puesto?: string | null
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "cuest_participantes_aplicacion_id_org_id_identidad_fkey"
            columns: ["aplicacion_id", "org_id", "identidad"]
            isOneToOne: false
            referencedRelation: "cuest_aplicaciones"
            referencedColumns: ["id", "org_id", "identidad"]
          },
        ]
      }
      cuest_respuestas: {
        Row: {
          aplicacion_id: string
          calificacion: Json
          consentimiento_fecha: string | null
          consentimiento_texto: string | null
          consentimiento_version: string | null
          datos_generales: Json
          definicion_id: string
          fecha: string
          folio: string
          id: string
          identidad: string
          org_id: string
          participante_id: string | null
          respuestas: Json
        }
        Insert: {
          aplicacion_id: string
          calificacion: Json
          consentimiento_fecha?: string | null
          consentimiento_texto?: string | null
          consentimiento_version?: string | null
          datos_generales: Json
          definicion_id: string
          fecha: string
          folio: string
          id?: string
          identidad: string
          org_id: string
          participante_id?: string | null
          respuestas: Json
        }
        Update: {
          aplicacion_id?: string
          calificacion?: Json
          consentimiento_fecha?: string | null
          consentimiento_texto?: string | null
          consentimiento_version?: string | null
          datos_generales?: Json
          definicion_id?: string
          fecha?: string
          folio?: string
          id?: string
          identidad?: string
          org_id?: string
          participante_id?: string | null
          respuestas?: Json
        }
        Relationships: [
          {
            foreignKeyName: "cuest_respuestas_aplicacion_id_org_id_identidad_definicion_fkey"
            columns: ["aplicacion_id", "org_id", "identidad", "definicion_id"]
            isOneToOne: false
            referencedRelation: "cuest_aplicaciones"
            referencedColumns: ["id", "org_id", "identidad", "definicion_id"]
          },
          {
            foreignKeyName: "cuest_respuestas_participante_id_aplicacion_id_fkey"
            columns: ["participante_id", "aplicacion_id"]
            isOneToOne: false
            referencedRelation: "cuest_participantes"
            referencedColumns: ["id", "aplicacion_id"]
          },
        ]
      }
      cursos: {
        Row: {
          activo: boolean
          actualizado_en: string
          clave: string | null
          creado_en: string
          creado_por: string | null
          duracion_horas: number | null
          es_demo: boolean
          id: string
          modalidad: string
          nom_id: string | null
          nombre: string
          temario: string | null
          tipo: string
        }
        Insert: {
          activo?: boolean
          actualizado_en?: string
          clave?: string | null
          creado_en?: string
          creado_por?: string | null
          duracion_horas?: number | null
          es_demo?: boolean
          id?: string
          modalidad?: string
          nom_id?: string | null
          nombre: string
          temario?: string | null
          tipo?: string
        }
        Update: {
          activo?: boolean
          actualizado_en?: string
          clave?: string | null
          creado_en?: string
          creado_por?: string | null
          duracion_horas?: number | null
          es_demo?: boolean
          id?: string
          modalidad?: string
          nom_id?: string | null
          nombre?: string
          temario?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "cursos_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cursos_nom_id_fkey"
            columns: ["nom_id"]
            isOneToOne: false
            referencedRelation: "noms"
            referencedColumns: ["id"]
          },
        ]
      }
      dnc: {
        Row: {
          actualizado_en: string
          anio: number
          cancelada: boolean
          creado_en: string
          creado_por: string | null
          curso_id: string
          id: string
          mes: number
          motivo_cancelacion: string | null
          notas: string | null
          org_id: string
          participantes: number | null
          sitio_id: string | null
        }
        Insert: {
          actualizado_en?: string
          anio: number
          cancelada?: boolean
          creado_en?: string
          creado_por?: string | null
          curso_id: string
          id?: string
          mes: number
          motivo_cancelacion?: string | null
          notas?: string | null
          org_id: string
          participantes?: number | null
          sitio_id?: string | null
        }
        Update: {
          actualizado_en?: string
          anio?: number
          cancelada?: boolean
          creado_en?: string
          creado_por?: string | null
          curso_id?: string
          id?: string
          mes?: number
          motivo_cancelacion?: string | null
          notas?: string | null
          org_id?: string
          participantes?: number | null
          sitio_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "dnc_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dnc_curso_id_fkey"
            columns: ["curso_id"]
            isOneToOne: false
            referencedRelation: "cursos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dnc_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dnc_sitio_id_fkey"
            columns: ["sitio_id"]
            isOneToOne: false
            referencedRelation: "sitios"
            referencedColumns: ["id"]
          },
        ]
      }
      documento_clausulas: {
        Row: {
          clausula_id: string
          creado_en: string
          creado_por: string | null
          documento_id: string
          org_id: string
        }
        Insert: {
          clausula_id: string
          creado_en?: string
          creado_por?: string | null
          documento_id: string
          org_id: string
        }
        Update: {
          clausula_id?: string
          creado_en?: string
          creado_por?: string | null
          documento_id?: string
          org_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "documento_clausulas_clausula_id_fkey"
            columns: ["clausula_id"]
            isOneToOne: false
            referencedRelation: "norma_clausulas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documento_clausulas_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documento_clausulas_documento_id_fkey"
            columns: ["documento_id"]
            isOneToOne: false
            referencedRelation: "documentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documento_clausulas_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      documento_versiones: {
        Row: {
          actualizado_en: string
          aprobo_id: string | null
          archivo_nombre: string | null
          archivo_ruta: string | null
          archivo_tamano: number | null
          archivo_tipo: string | null
          avisos_conversion: string[]
          control_cambios: string | null
          creado_en: string
          creado_por: string | null
          documento_id: string
          elaboro_id: string | null
          estado: string
          fecha_aprobacion: string | null
          fecha_elaboracion: string | null
          fecha_vigencia: string | null
          id: string
          markdown: string | null
          org_id: string
          origen_markdown: string | null
          reviso_id: string | null
          version: string
        }
        Insert: {
          actualizado_en?: string
          aprobo_id?: string | null
          archivo_nombre?: string | null
          archivo_ruta?: string | null
          archivo_tamano?: number | null
          archivo_tipo?: string | null
          avisos_conversion?: string[]
          control_cambios?: string | null
          creado_en?: string
          creado_por?: string | null
          documento_id: string
          elaboro_id?: string | null
          estado?: string
          fecha_aprobacion?: string | null
          fecha_elaboracion?: string | null
          fecha_vigencia?: string | null
          id?: string
          markdown?: string | null
          org_id: string
          origen_markdown?: string | null
          reviso_id?: string | null
          version: string
        }
        Update: {
          actualizado_en?: string
          aprobo_id?: string | null
          archivo_nombre?: string | null
          archivo_ruta?: string | null
          archivo_tamano?: number | null
          archivo_tipo?: string | null
          avisos_conversion?: string[]
          control_cambios?: string | null
          creado_en?: string
          creado_por?: string | null
          documento_id?: string
          elaboro_id?: string | null
          estado?: string
          fecha_aprobacion?: string | null
          fecha_elaboracion?: string | null
          fecha_vigencia?: string | null
          id?: string
          markdown?: string | null
          org_id?: string
          origen_markdown?: string | null
          reviso_id?: string | null
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "documento_versiones_aprobo_id_fkey"
            columns: ["aprobo_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documento_versiones_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documento_versiones_documento_id_fkey"
            columns: ["documento_id"]
            isOneToOne: false
            referencedRelation: "documentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documento_versiones_elaboro_id_fkey"
            columns: ["elaboro_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documento_versiones_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documento_versiones_reviso_id_fkey"
            columns: ["reviso_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      documentos: {
        Row: {
          actualizado_en: string
          codigo: string
          creado_en: string
          creado_por: string | null
          estado: string
          id: string
          org_id: string
          proceso_id: string | null
          proyecto_id: string | null
          tipo: string
          titulo: string
          version_vigente_id: string | null
        }
        Insert: {
          actualizado_en?: string
          codigo: string
          creado_en?: string
          creado_por?: string | null
          estado?: string
          id?: string
          org_id: string
          proceso_id?: string | null
          proyecto_id?: string | null
          tipo?: string
          titulo: string
          version_vigente_id?: string | null
        }
        Update: {
          actualizado_en?: string
          codigo?: string
          creado_en?: string
          creado_por?: string | null
          estado?: string
          id?: string
          org_id?: string
          proceso_id?: string | null
          proyecto_id?: string | null
          tipo?: string
          titulo?: string
          version_vigente_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "documentos_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_proceso_id_fkey"
            columns: ["proceso_id"]
            isOneToOne: false
            referencedRelation: "procesos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_proyecto_id_fkey"
            columns: ["proyecto_id"]
            isOneToOne: false
            referencedRelation: "proyectos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_version_vigente_fkey"
            columns: ["version_vigente_id"]
            isOneToOne: false
            referencedRelation: "documento_versiones"
            referencedColumns: ["id"]
          },
        ]
      }
      hallazgos: {
        Row: {
          aceptada: boolean | null
          aceptada_motivo: string | null
          actualizado_en: string
          auditoria_id: string | null
          cambio_sgc_id: string | null
          causa_analisis: Json | null
          causa_fecha: string | null
          causa_metodo: string | null
          causa_participantes: string | null
          causa_raiz: string | null
          cerrado_en: string | null
          cerrado_por_id: string | null
          clausula_id: string
          cliente_tipo: string | null
          consecutivo: number
          creado_en: string
          creado_por: string | null
          descripcion: string
          detectado_en: string | null
          estado: string
          evidencia_objetiva: string
          fecha_compromiso: string | null
          folio: string
          fuente_detalle: string | null
          fuente_nc: string
          id: string
          item_id: string | null
          motivo_anulacion: string | null
          motivo_cambio: string | null
          nc_origen_id: string | null
          nuevo_riesgo: boolean
          nuevo_riesgo_desc: string | null
          org_id: string
          proceso_id: string | null
          requiere_acciones: boolean
          requiere_cambio_sgc: boolean
          requiere_cambio_sgc_desc: string | null
          requiere_mas_informacion: boolean
          requiere_recursos: boolean
          requiere_recursos_desc: string | null
          requisito_incumplido: string | null
          responsable_contacto_id: string | null
          riesgo_id: string | null
          sitio_id: string | null
          tipo: string
        }
        Insert: {
          aceptada?: boolean | null
          aceptada_motivo?: string | null
          actualizado_en?: string
          auditoria_id?: string | null
          cambio_sgc_id?: string | null
          causa_analisis?: Json | null
          causa_fecha?: string | null
          causa_metodo?: string | null
          causa_participantes?: string | null
          causa_raiz?: string | null
          cerrado_en?: string | null
          cerrado_por_id?: string | null
          clausula_id: string
          cliente_tipo?: string | null
          consecutivo: number
          creado_en?: string
          creado_por?: string | null
          descripcion: string
          detectado_en?: string | null
          estado?: string
          evidencia_objetiva: string
          fecha_compromiso?: string | null
          folio: string
          fuente_detalle?: string | null
          fuente_nc?: string
          id?: string
          item_id?: string | null
          motivo_anulacion?: string | null
          motivo_cambio?: string | null
          nc_origen_id?: string | null
          nuevo_riesgo?: boolean
          nuevo_riesgo_desc?: string | null
          org_id: string
          proceso_id?: string | null
          requiere_acciones?: boolean
          requiere_cambio_sgc?: boolean
          requiere_cambio_sgc_desc?: string | null
          requiere_mas_informacion?: boolean
          requiere_recursos?: boolean
          requiere_recursos_desc?: string | null
          requisito_incumplido?: string | null
          responsable_contacto_id?: string | null
          riesgo_id?: string | null
          sitio_id?: string | null
          tipo?: string
        }
        Update: {
          aceptada?: boolean | null
          aceptada_motivo?: string | null
          actualizado_en?: string
          auditoria_id?: string | null
          cambio_sgc_id?: string | null
          causa_analisis?: Json | null
          causa_fecha?: string | null
          causa_metodo?: string | null
          causa_participantes?: string | null
          causa_raiz?: string | null
          cerrado_en?: string | null
          cerrado_por_id?: string | null
          clausula_id?: string
          cliente_tipo?: string | null
          consecutivo?: number
          creado_en?: string
          creado_por?: string | null
          descripcion?: string
          detectado_en?: string | null
          estado?: string
          evidencia_objetiva?: string
          fecha_compromiso?: string | null
          folio?: string
          fuente_detalle?: string | null
          fuente_nc?: string
          id?: string
          item_id?: string | null
          motivo_anulacion?: string | null
          motivo_cambio?: string | null
          nc_origen_id?: string | null
          nuevo_riesgo?: boolean
          nuevo_riesgo_desc?: string | null
          org_id?: string
          proceso_id?: string | null
          requiere_acciones?: boolean
          requiere_cambio_sgc?: boolean
          requiere_cambio_sgc_desc?: string | null
          requiere_mas_informacion?: boolean
          requiere_recursos?: boolean
          requiere_recursos_desc?: string | null
          requisito_incumplido?: string | null
          responsable_contacto_id?: string | null
          riesgo_id?: string | null
          sitio_id?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "hallazgos_auditoria_id_fkey"
            columns: ["auditoria_id"]
            isOneToOne: false
            referencedRelation: "auditorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hallazgos_cambio_sgc_id_fkey"
            columns: ["cambio_sgc_id"]
            isOneToOne: false
            referencedRelation: "cambios_sgc"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hallazgos_cerrado_por_id_fkey"
            columns: ["cerrado_por_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hallazgos_clausula_id_fkey"
            columns: ["clausula_id"]
            isOneToOne: false
            referencedRelation: "norma_clausulas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hallazgos_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hallazgos_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "auditoria_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hallazgos_nc_origen_id_fkey"
            columns: ["nc_origen_id"]
            isOneToOne: false
            referencedRelation: "hallazgos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hallazgos_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hallazgos_proceso_id_fkey"
            columns: ["proceso_id"]
            isOneToOne: false
            referencedRelation: "procesos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hallazgos_responsable_contacto_id_fkey"
            columns: ["responsable_contacto_id"]
            isOneToOne: false
            referencedRelation: "contactos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hallazgos_riesgo_id_fkey"
            columns: ["riesgo_id"]
            isOneToOne: false
            referencedRelation: "riesgos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hallazgos_sitio_id_fkey"
            columns: ["sitio_id"]
            isOneToOne: false
            referencedRelation: "sitios"
            referencedColumns: ["id"]
          },
        ]
      }
      hallazgos_historial: {
        Row: {
          antes: string | null
          campo: string
          despues: string | null
          hallazgo_id: string
          hecho_en: string
          hecho_por: string | null
          id: string
          motivo: string | null
          org_id: string
        }
        Insert: {
          antes?: string | null
          campo: string
          despues?: string | null
          hallazgo_id: string
          hecho_en?: string
          hecho_por?: string | null
          id?: string
          motivo?: string | null
          org_id: string
        }
        Update: {
          antes?: string | null
          campo?: string
          despues?: string | null
          hallazgo_id?: string
          hecho_en?: string
          hecho_por?: string | null
          id?: string
          motivo?: string | null
          org_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hallazgos_historial_hallazgo_id_fkey"
            columns: ["hallazgo_id"]
            isOneToOne: false
            referencedRelation: "hallazgos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hallazgos_historial_hecho_por_fkey"
            columns: ["hecho_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hallazgos_historial_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      indicadores: {
        Row: {
          activo: boolean
          actualizado_en: string
          creado_en: string
          creado_por: string | null
          formula: string | null
          frecuencia: string
          id: string
          meta: number | null
          nombre: string
          org_id: string
          proceso_id: string | null
          responsable_id: string | null
          sentido: string
          unidad: string | null
        }
        Insert: {
          activo?: boolean
          actualizado_en?: string
          creado_en?: string
          creado_por?: string | null
          formula?: string | null
          frecuencia?: string
          id?: string
          meta?: number | null
          nombre: string
          org_id: string
          proceso_id?: string | null
          responsable_id?: string | null
          sentido?: string
          unidad?: string | null
        }
        Update: {
          activo?: boolean
          actualizado_en?: string
          creado_en?: string
          creado_por?: string | null
          formula?: string | null
          frecuencia?: string
          id?: string
          meta?: number | null
          nombre?: string
          org_id?: string
          proceso_id?: string | null
          responsable_id?: string | null
          sentido?: string
          unidad?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "indicadores_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "indicadores_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "indicadores_proceso_id_fkey"
            columns: ["proceso_id"]
            isOneToOne: false
            referencedRelation: "procesos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "indicadores_responsable_id_fkey"
            columns: ["responsable_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      mediciones: {
        Row: {
          comentario: string | null
          creado_en: string
          creado_por: string | null
          id: string
          indicador_id: string
          org_id: string
          periodo: string
          valor: number
        }
        Insert: {
          comentario?: string | null
          creado_en?: string
          creado_por?: string | null
          id?: string
          indicador_id: string
          org_id: string
          periodo: string
          valor: number
        }
        Update: {
          comentario?: string | null
          creado_en?: string
          creado_por?: string | null
          id?: string
          indicador_id?: string
          org_id?: string
          periodo?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "mediciones_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mediciones_indicador_id_fkey"
            columns: ["indicador_id"]
            isOneToOne: false
            referencedRelation: "indicadores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mediciones_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      nom_requisitos: {
        Row: {
          activa: boolean
          actualizado_en: string
          aplica_si: string | null
          creado_en: string
          creado_por: string | null
          descripcion: string
          elemento: string
          es_demo: boolean
          evidencia_esperada: string | null
          id: string
          max_trabajadores: number | null
          min_trabajadores: number | null
          nom_id: string
          numeral: string | null
          orden: number
        }
        Insert: {
          activa?: boolean
          actualizado_en?: string
          aplica_si?: string | null
          creado_en?: string
          creado_por?: string | null
          descripcion: string
          elemento: string
          es_demo?: boolean
          evidencia_esperada?: string | null
          id?: string
          max_trabajadores?: number | null
          min_trabajadores?: number | null
          nom_id: string
          numeral?: string | null
          orden?: number
        }
        Update: {
          activa?: boolean
          actualizado_en?: string
          aplica_si?: string | null
          creado_en?: string
          creado_por?: string | null
          descripcion?: string
          elemento?: string
          es_demo?: boolean
          evidencia_esperada?: string | null
          id?: string
          max_trabajadores?: number | null
          min_trabajadores?: number | null
          nom_id?: string
          numeral?: string | null
          orden?: number
        }
        Relationships: [
          {
            foreignKeyName: "nom_requisitos_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nom_requisitos_nom_id_fkey"
            columns: ["nom_id"]
            isOneToOne: false
            referencedRelation: "noms"
            referencedColumns: ["id"]
          },
        ]
      }
      noms: {
        Row: {
          actualizado_en: string
          autoridad: string
          clave: string
          creado_en: string
          creado_por: string | null
          es_demo: boolean
          id: string
          nombre: string
          periodicidad: string | null
          tipo: string | null
          vigente: boolean
        }
        Insert: {
          actualizado_en?: string
          autoridad?: string
          clave: string
          creado_en?: string
          creado_por?: string | null
          es_demo?: boolean
          id?: string
          nombre: string
          periodicidad?: string | null
          tipo?: string | null
          vigente?: boolean
        }
        Update: {
          actualizado_en?: string
          autoridad?: string
          clave?: string
          creado_en?: string
          creado_por?: string | null
          es_demo?: boolean
          id?: string
          nombre?: string
          periodicidad?: string | null
          tipo?: string | null
          vigente?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "noms_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      norma_clausulas: {
        Row: {
          activa: boolean
          actualizado_en: string
          auditable: boolean
          creado_en: string
          es_demo: boolean
          id: string
          norma_id: string
          numero: string
          orden: number
          padre_id: string | null
          resumen: string | null
          titulo: string
        }
        Insert: {
          activa?: boolean
          actualizado_en?: string
          auditable?: boolean
          creado_en?: string
          es_demo?: boolean
          id?: string
          norma_id: string
          numero: string
          orden?: number
          padre_id?: string | null
          resumen?: string | null
          titulo: string
        }
        Update: {
          activa?: boolean
          actualizado_en?: string
          auditable?: boolean
          creado_en?: string
          es_demo?: boolean
          id?: string
          norma_id?: string
          numero?: string
          orden?: number
          padre_id?: string | null
          resumen?: string | null
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "norma_clausulas_norma_id_fkey"
            columns: ["norma_id"]
            isOneToOne: false
            referencedRelation: "normas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "norma_clausulas_padre_id_fkey"
            columns: ["padre_id"]
            isOneToOne: false
            referencedRelation: "norma_clausulas"
            referencedColumns: ["id"]
          },
        ]
      }
      normas: {
        Row: {
          activa: boolean
          actualizado_en: string
          clave: string
          creado_en: string
          es_demo: boolean
          id: string
          nombre: string
          titulo: string | null
          version: string | null
        }
        Insert: {
          activa?: boolean
          actualizado_en?: string
          clave: string
          creado_en?: string
          es_demo?: boolean
          id?: string
          nombre: string
          titulo?: string | null
          version?: string | null
        }
        Update: {
          activa?: boolean
          actualizado_en?: string
          clave?: string
          creado_en?: string
          es_demo?: boolean
          id?: string
          nombre?: string
          titulo?: string | null
          version?: string | null
        }
        Relationships: []
      }
      notificaciones: {
        Row: {
          categoria: string
          clave_evento: string | null
          creado_en: string
          cuerpo: string | null
          enlace: string | null
          id: string
          leida_en: string | null
          org_id: string
          registro_id: string | null
          titulo: string
          usuario_id: string
        }
        Insert: {
          categoria: string
          clave_evento?: string | null
          creado_en?: string
          cuerpo?: string | null
          enlace?: string | null
          id?: string
          leida_en?: string | null
          org_id: string
          registro_id?: string | null
          titulo: string
          usuario_id: string
        }
        Update: {
          categoria?: string
          clave_evento?: string | null
          creado_en?: string
          cuerpo?: string | null
          enlace?: string | null
          id?: string
          leida_en?: string | null
          org_id?: string
          registro_id?: string | null
          titulo?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notificaciones_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notificaciones_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      obligacion_tipos: {
        Row: {
          activo: boolean
          actualizado_en: string
          clave: string
          creado_en: string
          creado_por: string | null
          descripcion: string | null
          es_demo: boolean
          id: string
          nombre: string
          orden: number
        }
        Insert: {
          activo?: boolean
          actualizado_en?: string
          clave: string
          creado_en?: string
          creado_por?: string | null
          descripcion?: string | null
          es_demo?: boolean
          id?: string
          nombre: string
          orden?: number
        }
        Update: {
          activo?: boolean
          actualizado_en?: string
          clave?: string
          creado_en?: string
          creado_por?: string | null
          descripcion?: string | null
          es_demo?: boolean
          id?: string
          nombre?: string
          orden?: number
        }
        Relationships: [
          {
            foreignKeyName: "obligacion_tipos_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      obligaciones: {
        Row: {
          actualizado_en: string
          aplica: boolean | null
          area_id: string | null
          creado_en: string
          creado_por: string | null
          documento_id: string | null
          elemento: string | null
          estado_cumplimiento: string
          evaluado_en: string | null
          evaluado_por_id: string | null
          evidencia_esperada: string | null
          frecuencia_verificacion: string | null
          fuente: string | null
          id: string
          justificacion: string | null
          naturaleza: string[]
          nom_id: string | null
          nom_requisito_id: string | null
          obligacion: string
          observacion: string | null
          orden: number
          org_id: string
          proxima_verificacion: string | null
          responsable_id: string | null
          sitio_id: string | null
          tipo_id: string | null
        }
        Insert: {
          actualizado_en?: string
          aplica?: boolean | null
          area_id?: string | null
          creado_en?: string
          creado_por?: string | null
          documento_id?: string | null
          elemento?: string | null
          estado_cumplimiento?: string
          evaluado_en?: string | null
          evaluado_por_id?: string | null
          evidencia_esperada?: string | null
          frecuencia_verificacion?: string | null
          fuente?: string | null
          id?: string
          justificacion?: string | null
          naturaleza?: string[]
          nom_id?: string | null
          nom_requisito_id?: string | null
          obligacion: string
          observacion?: string | null
          orden?: number
          org_id: string
          proxima_verificacion?: string | null
          responsable_id?: string | null
          sitio_id?: string | null
          tipo_id?: string | null
        }
        Update: {
          actualizado_en?: string
          aplica?: boolean | null
          area_id?: string | null
          creado_en?: string
          creado_por?: string | null
          documento_id?: string | null
          elemento?: string | null
          estado_cumplimiento?: string
          evaluado_en?: string | null
          evaluado_por_id?: string | null
          evidencia_esperada?: string | null
          frecuencia_verificacion?: string | null
          fuente?: string | null
          id?: string
          justificacion?: string | null
          naturaleza?: string[]
          nom_id?: string | null
          nom_requisito_id?: string | null
          obligacion?: string
          observacion?: string | null
          orden?: number
          org_id?: string
          proxima_verificacion?: string | null
          responsable_id?: string | null
          sitio_id?: string | null
          tipo_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "obligaciones_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "sitio_areas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obligaciones_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obligaciones_documento_id_fkey"
            columns: ["documento_id"]
            isOneToOne: false
            referencedRelation: "documentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obligaciones_evaluado_por_id_fkey"
            columns: ["evaluado_por_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obligaciones_nom_id_fkey"
            columns: ["nom_id"]
            isOneToOne: false
            referencedRelation: "noms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obligaciones_nom_requisito_id_fkey"
            columns: ["nom_requisito_id"]
            isOneToOne: false
            referencedRelation: "nom_requisitos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obligaciones_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obligaciones_responsable_id_fkey"
            columns: ["responsable_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obligaciones_sitio_id_fkey"
            columns: ["sitio_id"]
            isOneToOne: false
            referencedRelation: "sitios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obligaciones_tipo_id_fkey"
            columns: ["tipo_id"]
            isOneToOne: false
            referencedRelation: "obligacion_tipos"
            referencedColumns: ["id"]
          },
        ]
      }
      organizaciones: {
        Row: {
          actualizado_en: string
          creado_en: string
          creado_por: string | null
          es_demo: boolean
          estado: string
          giro: string | null
          id: string
          logotipo_url: string | null
          nombre_comercial: string | null
          notas: string | null
          razon_social: string
          rfc: string | null
          tamano: string | null
          tipo_servicio: string
        }
        Insert: {
          actualizado_en?: string
          creado_en?: string
          creado_por?: string | null
          es_demo?: boolean
          estado?: string
          giro?: string | null
          id?: string
          logotipo_url?: string | null
          nombre_comercial?: string | null
          notas?: string | null
          razon_social: string
          rfc?: string | null
          tamano?: string | null
          tipo_servicio?: string
        }
        Update: {
          actualizado_en?: string
          creado_en?: string
          creado_por?: string | null
          es_demo?: boolean
          estado?: string
          giro?: string | null
          id?: string
          logotipo_url?: string | null
          nombre_comercial?: string | null
          notas?: string | null
          razon_social?: string
          rfc?: string | null
          tamano?: string | null
          tipo_servicio?: string
        }
        Relationships: [
          {
            foreignKeyName: "organizaciones_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      planes_mejora: {
        Row: {
          actualizado_en: string
          alcance: string | null
          anio: number
          aprobado_en: string | null
          aprobado_por_id: string | null
          creado_en: string
          creado_por: string | null
          elaborado_por_id: string | null
          estado: string
          id: string
          objetivo: string | null
          org_id: string
          programa_de: string | null
        }
        Insert: {
          actualizado_en?: string
          alcance?: string | null
          anio: number
          aprobado_en?: string | null
          aprobado_por_id?: string | null
          creado_en?: string
          creado_por?: string | null
          elaborado_por_id?: string | null
          estado?: string
          id?: string
          objetivo?: string | null
          org_id: string
          programa_de?: string | null
        }
        Update: {
          actualizado_en?: string
          alcance?: string | null
          anio?: number
          aprobado_en?: string | null
          aprobado_por_id?: string | null
          creado_en?: string
          creado_por?: string | null
          elaborado_por_id?: string | null
          estado?: string
          id?: string
          objetivo?: string | null
          org_id?: string
          programa_de?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "planes_mejora_aprobado_por_id_fkey"
            columns: ["aprobado_por_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planes_mejora_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planes_mejora_elaborado_por_id_fkey"
            columns: ["elaborado_por_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planes_mejora_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      preferencias_tablero: {
        Row: {
          actualizado_en: string
          orden: string[]
          usuario_id: string
        }
        Insert: {
          actualizado_en?: string
          orden?: string[]
          usuario_id: string
        }
        Update: {
          actualizado_en?: string
          orden?: string[]
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "preferencias_tablero_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: true
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      procesos: {
        Row: {
          activo: boolean
          actualizado_en: string
          codigo: string | null
          creado_en: string
          creado_por: string | null
          dueno_contacto_id: string | null
          entradas: string | null
          id: string
          nombre: string
          objetivo: string | null
          orden: number
          org_id: string
          salidas: string | null
          tipo: string
        }
        Insert: {
          activo?: boolean
          actualizado_en?: string
          codigo?: string | null
          creado_en?: string
          creado_por?: string | null
          dueno_contacto_id?: string | null
          entradas?: string | null
          id?: string
          nombre: string
          objetivo?: string | null
          orden?: number
          org_id: string
          salidas?: string | null
          tipo?: string
        }
        Update: {
          activo?: boolean
          actualizado_en?: string
          codigo?: string | null
          creado_en?: string
          creado_por?: string | null
          dueno_contacto_id?: string | null
          entradas?: string | null
          id?: string
          nombre?: string
          objetivo?: string | null
          orden?: number
          org_id?: string
          salidas?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "procesos_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "procesos_dueno_contacto_id_fkey"
            columns: ["dueno_contacto_id"]
            isOneToOne: false
            referencedRelation: "contactos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "procesos_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      programa_auditorias: {
        Row: {
          actualizado_en: string
          alcance: string | null
          anio: number
          aprobado_en: string | null
          aprobado_por_id: string | null
          creado_en: string
          creado_por: string | null
          criterios: string | null
          estado: string
          id: string
          nombre: string
          objetivo: string | null
          org_id: string
        }
        Insert: {
          actualizado_en?: string
          alcance?: string | null
          anio: number
          aprobado_en?: string | null
          aprobado_por_id?: string | null
          creado_en?: string
          creado_por?: string | null
          criterios?: string | null
          estado?: string
          id?: string
          nombre: string
          objetivo?: string | null
          org_id: string
        }
        Update: {
          actualizado_en?: string
          alcance?: string | null
          anio?: number
          aprobado_en?: string | null
          aprobado_por_id?: string | null
          creado_en?: string
          creado_por?: string | null
          criterios?: string | null
          estado?: string
          id?: string
          nombre?: string
          objetivo?: string | null
          org_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "programa_auditorias_aprobado_por_id_fkey"
            columns: ["aprobado_por_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programa_auditorias_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programa_auditorias_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      programa_procesos: {
        Row: {
          actualizado_en: string
          auditorias_requeridas: number | null
          creado_en: string
          creado_por: string | null
          id: string
          meses: Json
          nc_previas: number
          nota: string | null
          orden: number
          org_id: string
          proceso_id: string
          programa_id: string
          puntos: number | null
          valor: number
        }
        Insert: {
          actualizado_en?: string
          auditorias_requeridas?: number | null
          creado_en?: string
          creado_por?: string | null
          id?: string
          meses?: Json
          nc_previas?: number
          nota?: string | null
          orden?: number
          org_id: string
          proceso_id: string
          programa_id: string
          puntos?: number | null
          valor: number
        }
        Update: {
          actualizado_en?: string
          auditorias_requeridas?: number | null
          creado_en?: string
          creado_por?: string | null
          id?: string
          meses?: Json
          nc_previas?: number
          nota?: string | null
          orden?: number
          org_id?: string
          proceso_id?: string
          programa_id?: string
          puntos?: number | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "programa_procesos_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programa_procesos_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programa_procesos_proceso_id_fkey"
            columns: ["proceso_id"]
            isOneToOne: false
            referencedRelation: "procesos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programa_procesos_programa_id_fkey"
            columns: ["programa_id"]
            isOneToOne: false
            referencedRelation: "programa_auditorias"
            referencedColumns: ["id"]
          },
        ]
      }
      proveedores_capacitacion: {
        Row: {
          activo: boolean
          actualizado_en: string
          contacto: string | null
          correo: string | null
          creado_en: string
          creado_por: string | null
          es_demo: boolean
          id: string
          nombre: string
          notas: string | null
          razon_social: string | null
          registro_stps: string | null
          rfc: string | null
          telefono: string | null
        }
        Insert: {
          activo?: boolean
          actualizado_en?: string
          contacto?: string | null
          correo?: string | null
          creado_en?: string
          creado_por?: string | null
          es_demo?: boolean
          id?: string
          nombre: string
          notas?: string | null
          razon_social?: string | null
          registro_stps?: string | null
          rfc?: string | null
          telefono?: string | null
        }
        Update: {
          activo?: boolean
          actualizado_en?: string
          contacto?: string | null
          correo?: string | null
          creado_en?: string
          creado_por?: string | null
          es_demo?: boolean
          id?: string
          nombre?: string
          notas?: string | null
          razon_social?: string | null
          registro_stps?: string | null
          rfc?: string | null
          telefono?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "proveedores_capacitacion_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      proyecto_normas: {
        Row: {
          creado_en: string
          creado_por: string | null
          norma_id: string
          org_id: string
          proyecto_id: string
        }
        Insert: {
          creado_en?: string
          creado_por?: string | null
          norma_id: string
          org_id: string
          proyecto_id: string
        }
        Update: {
          creado_en?: string
          creado_por?: string | null
          norma_id?: string
          org_id?: string
          proyecto_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "proyecto_normas_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proyecto_normas_norma_id_fkey"
            columns: ["norma_id"]
            isOneToOne: false
            referencedRelation: "normas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proyecto_normas_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proyecto_normas_proyecto_id_fkey"
            columns: ["proyecto_id"]
            isOneToOne: false
            referencedRelation: "proyectos"
            referencedColumns: ["id"]
          },
        ]
      }
      proyecto_sitios: {
        Row: {
          creado_en: string
          creado_por: string | null
          org_id: string
          proyecto_id: string
          sitio_id: string
        }
        Insert: {
          creado_en?: string
          creado_por?: string | null
          org_id: string
          proyecto_id: string
          sitio_id: string
        }
        Update: {
          creado_en?: string
          creado_por?: string | null
          org_id?: string
          proyecto_id?: string
          sitio_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "proyecto_sitios_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proyecto_sitios_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proyecto_sitios_proyecto_id_fkey"
            columns: ["proyecto_id"]
            isOneToOne: false
            referencedRelation: "proyectos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proyecto_sitios_sitio_id_fkey"
            columns: ["sitio_id"]
            isOneToOne: false
            referencedRelation: "sitios"
            referencedColumns: ["id"]
          },
        ]
      }
      proyectos: {
        Row: {
          actualizado_en: string
          creado_en: string
          creado_por: string | null
          estado: string
          etapa: string
          fecha_fin_estimada: string | null
          fecha_fin_real: string | null
          fecha_inicio: string | null
          id: string
          lider_id: string | null
          moneda: string
          monto: number | null
          nombre: string
          objetivo: string | null
          org_id: string
          tipo: string
        }
        Insert: {
          actualizado_en?: string
          creado_en?: string
          creado_por?: string | null
          estado?: string
          etapa?: string
          fecha_fin_estimada?: string | null
          fecha_fin_real?: string | null
          fecha_inicio?: string | null
          id?: string
          lider_id?: string | null
          moneda?: string
          monto?: number | null
          nombre: string
          objetivo?: string | null
          org_id: string
          tipo?: string
        }
        Update: {
          actualizado_en?: string
          creado_en?: string
          creado_por?: string | null
          estado?: string
          etapa?: string
          fecha_fin_estimada?: string | null
          fecha_fin_real?: string | null
          fecha_inicio?: string | null
          id?: string
          lider_id?: string | null
          moneda?: string
          monto?: number | null
          nombre?: string
          objetivo?: string | null
          org_id?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "proyectos_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proyectos_lider_id_fkey"
            columns: ["lider_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proyectos_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      push_suscripciones: {
        Row: {
          activa: boolean
          auth: string
          creado_en: string
          descripcion: string | null
          endpoint: string
          fallos: number
          id: string
          p256dh: string
          ultimo_envio_en: string | null
          usuario_id: string
        }
        Insert: {
          activa?: boolean
          auth: string
          creado_en?: string
          descripcion?: string | null
          endpoint: string
          fallos?: number
          id?: string
          p256dh: string
          ultimo_envio_en?: string | null
          usuario_id: string
        }
        Update: {
          activa?: boolean
          auth?: string
          creado_en?: string
          descripcion?: string | null
          endpoint?: string
          fallos?: number
          id?: string
          p256dh?: string
          ultimo_envio_en?: string | null
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_suscripciones_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      quejas: {
        Row: {
          actualizado_en: string
          avance_pct: number
          cambio_sgc_id: string | null
          cerrada_en: string | null
          cliente_nombre: string | null
          consecutivo: number
          contacto_id: string | null
          creado_en: string
          creado_por: string | null
          descripcion: string
          estado: string
          fecha: string
          folio: string
          hallazgo_id: string | null
          id: string
          observaciones: string | null
          org_id: string
          plan_mejora_id: string | null
          procede: boolean | null
          proceso_id: string | null
          responsable_id: string | null
          tipo: string
        }
        Insert: {
          actualizado_en?: string
          avance_pct?: number
          cambio_sgc_id?: string | null
          cerrada_en?: string | null
          cliente_nombre?: string | null
          consecutivo: number
          contacto_id?: string | null
          creado_en?: string
          creado_por?: string | null
          descripcion: string
          estado?: string
          fecha?: string
          folio: string
          hallazgo_id?: string | null
          id?: string
          observaciones?: string | null
          org_id: string
          plan_mejora_id?: string | null
          procede?: boolean | null
          proceso_id?: string | null
          responsable_id?: string | null
          tipo?: string
        }
        Update: {
          actualizado_en?: string
          avance_pct?: number
          cambio_sgc_id?: string | null
          cerrada_en?: string | null
          cliente_nombre?: string | null
          consecutivo?: number
          contacto_id?: string | null
          creado_en?: string
          creado_por?: string | null
          descripcion?: string
          estado?: string
          fecha?: string
          folio?: string
          hallazgo_id?: string | null
          id?: string
          observaciones?: string | null
          org_id?: string
          plan_mejora_id?: string | null
          procede?: boolean | null
          proceso_id?: string | null
          responsable_id?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "quejas_cambio_sgc_id_fkey"
            columns: ["cambio_sgc_id"]
            isOneToOne: false
            referencedRelation: "cambios_sgc"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quejas_contacto_id_fkey"
            columns: ["contacto_id"]
            isOneToOne: false
            referencedRelation: "contactos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quejas_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quejas_hallazgo_id_fkey"
            columns: ["hallazgo_id"]
            isOneToOne: false
            referencedRelation: "hallazgos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quejas_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quejas_plan_mejora_id_fkey"
            columns: ["plan_mejora_id"]
            isOneToOne: false
            referencedRelation: "planes_mejora"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quejas_proceso_id_fkey"
            columns: ["proceso_id"]
            isOneToOne: false
            referencedRelation: "procesos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quejas_responsable_id_fkey"
            columns: ["responsable_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      requisitos: {
        Row: {
          actualizado_en: string
          clausula_id: string
          creado_en: string
          creado_por: string | null
          estado: string
          evaluado_en: string | null
          evaluado_por: string | null
          id: string
          justificacion: string | null
          observaciones: string | null
          org_id: string
          proyecto_id: string
          responsable_id: string | null
        }
        Insert: {
          actualizado_en?: string
          clausula_id: string
          creado_en?: string
          creado_por?: string | null
          estado?: string
          evaluado_en?: string | null
          evaluado_por?: string | null
          id?: string
          justificacion?: string | null
          observaciones?: string | null
          org_id: string
          proyecto_id: string
          responsable_id?: string | null
        }
        Update: {
          actualizado_en?: string
          clausula_id?: string
          creado_en?: string
          creado_por?: string | null
          estado?: string
          evaluado_en?: string | null
          evaluado_por?: string | null
          id?: string
          justificacion?: string | null
          observaciones?: string | null
          org_id?: string
          proyecto_id?: string
          responsable_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "requisitos_clausula_id_fkey"
            columns: ["clausula_id"]
            isOneToOne: false
            referencedRelation: "norma_clausulas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requisitos_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requisitos_evaluado_por_fkey"
            columns: ["evaluado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requisitos_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requisitos_proyecto_id_fkey"
            columns: ["proyecto_id"]
            isOneToOne: false
            referencedRelation: "proyectos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requisitos_responsable_id_fkey"
            columns: ["responsable_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      riesgos: {
        Row: {
          actualizado_en: string
          causa: string | null
          consecuencia: string | null
          creado_en: string
          creado_por: string | null
          descripcion: string
          fecha_revision: string | null
          id: string
          impacto: number
          nivel: number | null
          org_id: string
          plan: string | null
          probabilidad: number
          proceso_id: string | null
          responsable_id: string | null
          tipo: string
          tratamiento: string | null
        }
        Insert: {
          actualizado_en?: string
          causa?: string | null
          consecuencia?: string | null
          creado_en?: string
          creado_por?: string | null
          descripcion: string
          fecha_revision?: string | null
          id?: string
          impacto?: number
          nivel?: number | null
          org_id: string
          plan?: string | null
          probabilidad?: number
          proceso_id?: string | null
          responsable_id?: string | null
          tipo?: string
          tratamiento?: string | null
        }
        Update: {
          actualizado_en?: string
          causa?: string | null
          consecuencia?: string | null
          creado_en?: string
          creado_por?: string | null
          descripcion?: string
          fecha_revision?: string | null
          id?: string
          impacto?: number
          nivel?: number | null
          org_id?: string
          plan?: string | null
          probabilidad?: number
          proceso_id?: string | null
          responsable_id?: string | null
          tipo?: string
          tratamiento?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "riesgos_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "riesgos_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "riesgos_proceso_id_fkey"
            columns: ["proceso_id"]
            isOneToOne: false
            referencedRelation: "procesos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "riesgos_responsable_id_fkey"
            columns: ["responsable_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      sesiones: {
        Row: {
          actualizado_en: string
          creado_en: string
          creado_por: string | null
          curso_id: string
          dnc_id: string | null
          duracion_horas: number | null
          estado: string
          fecha_fin: string
          fecha_inicio: string
          id: string
          instructor: string | null
          motivo_cancelacion: string | null
          notas: string | null
          org_id: string
          proveedor_id: string | null
          sede: string | null
          sitio_id: string | null
        }
        Insert: {
          actualizado_en?: string
          creado_en?: string
          creado_por?: string | null
          curso_id: string
          dnc_id?: string | null
          duracion_horas?: number | null
          estado?: string
          fecha_fin: string
          fecha_inicio: string
          id?: string
          instructor?: string | null
          motivo_cancelacion?: string | null
          notas?: string | null
          org_id: string
          proveedor_id?: string | null
          sede?: string | null
          sitio_id?: string | null
        }
        Update: {
          actualizado_en?: string
          creado_en?: string
          creado_por?: string | null
          curso_id?: string
          dnc_id?: string | null
          duracion_horas?: number | null
          estado?: string
          fecha_fin?: string
          fecha_inicio?: string
          id?: string
          instructor?: string | null
          motivo_cancelacion?: string | null
          notas?: string | null
          org_id?: string
          proveedor_id?: string | null
          sede?: string | null
          sitio_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sesiones_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sesiones_curso_id_fkey"
            columns: ["curso_id"]
            isOneToOne: false
            referencedRelation: "cursos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sesiones_dnc_id_fkey"
            columns: ["dnc_id"]
            isOneToOne: false
            referencedRelation: "dnc"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sesiones_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sesiones_proveedor_id_fkey"
            columns: ["proveedor_id"]
            isOneToOne: false
            referencedRelation: "proveedores_capacitacion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sesiones_sitio_id_fkey"
            columns: ["sitio_id"]
            isOneToOne: false
            referencedRelation: "sitios"
            referencedColumns: ["id"]
          },
        ]
      }
      sitio_areas: {
        Row: {
          activa: boolean
          actualizado_en: string
          creado_en: string
          creado_por: string | null
          id: string
          nombre: string
          orden: number
          org_id: string
          sitio_id: string
        }
        Insert: {
          activa?: boolean
          actualizado_en?: string
          creado_en?: string
          creado_por?: string | null
          id?: string
          nombre: string
          orden?: number
          org_id: string
          sitio_id: string
        }
        Update: {
          activa?: boolean
          actualizado_en?: string
          creado_en?: string
          creado_por?: string | null
          id?: string
          nombre?: string
          orden?: number
          org_id?: string
          sitio_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sitio_areas_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sitio_areas_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sitio_areas_sitio_id_fkey"
            columns: ["sitio_id"]
            isOneToOne: false
            referencedRelation: "sitios"
            referencedColumns: ["id"]
          },
        ]
      }
      sitios: {
        Row: {
          activo: boolean
          actualizado_en: string
          cp: string | null
          creado_en: string
          creado_por: string | null
          direccion: string | null
          entidad: string | null
          id: string
          municipio: string | null
          nombre: string
          notas: string | null
          num_trabajadores: number | null
          org_id: string
          tipo: string
        }
        Insert: {
          activo?: boolean
          actualizado_en?: string
          cp?: string | null
          creado_en?: string
          creado_por?: string | null
          direccion?: string | null
          entidad?: string | null
          id?: string
          municipio?: string | null
          nombre: string
          notas?: string | null
          num_trabajadores?: number | null
          org_id: string
          tipo?: string
        }
        Update: {
          activo?: boolean
          actualizado_en?: string
          cp?: string | null
          creado_en?: string
          creado_por?: string | null
          direccion?: string | null
          entidad?: string | null
          id?: string
          municipio?: string | null
          nombre?: string
          notas?: string | null
          num_trabajadores?: number | null
          org_id?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "sitios_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sitios_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      soportes_autorizados: {
        Row: {
          estado: string
          id: string
          motivo: string
          org_id: string
          persona_correo: string
          persona_id: string
          persona_nombre: string
          respondido_en: string | null
          respondido_por: string | null
          revocado_en: string | null
          revocado_por: string | null
          solicitado_en: string
          solicitado_por: string
          solicitante_correo: string
          solicitante_nombre: string
          vence_en: string | null
        }
        Insert: {
          estado?: string
          id?: string
          motivo: string
          org_id: string
          persona_correo: string
          persona_id: string
          persona_nombre: string
          respondido_en?: string | null
          respondido_por?: string | null
          revocado_en?: string | null
          revocado_por?: string | null
          solicitado_en?: string
          solicitado_por: string
          solicitante_correo: string
          solicitante_nombre: string
          vence_en?: string | null
        }
        Update: {
          estado?: string
          id?: string
          motivo?: string
          org_id?: string
          persona_correo?: string
          persona_id?: string
          persona_nombre?: string
          respondido_en?: string | null
          respondido_por?: string | null
          revocado_en?: string | null
          revocado_por?: string | null
          solicitado_en?: string
          solicitado_por?: string
          solicitante_correo?: string
          solicitante_nombre?: string
          vence_en?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "soportes_autorizados_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "soportes_autorizados_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "soportes_autorizados_respondido_por_fkey"
            columns: ["respondido_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "soportes_autorizados_revocado_por_fkey"
            columns: ["revocado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "soportes_autorizados_solicitado_por_fkey"
            columns: ["solicitado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      tareas_etapa: {
        Row: {
          actualizado_en: string
          creado_en: string
          creado_por: string | null
          detalle: string | null
          estado: string
          etapa: string
          exige_evidencia: boolean
          fecha_compromiso: string | null
          hecha_en: string | null
          hecha_por: string | null
          id: string
          orden: number
          org_id: string
          proyecto_id: string
          responsable_id: string | null
          titulo: string
        }
        Insert: {
          actualizado_en?: string
          creado_en?: string
          creado_por?: string | null
          detalle?: string | null
          estado?: string
          etapa: string
          exige_evidencia?: boolean
          fecha_compromiso?: string | null
          hecha_en?: string | null
          hecha_por?: string | null
          id?: string
          orden?: number
          org_id: string
          proyecto_id: string
          responsable_id?: string | null
          titulo: string
        }
        Update: {
          actualizado_en?: string
          creado_en?: string
          creado_por?: string | null
          detalle?: string | null
          estado?: string
          etapa?: string
          exige_evidencia?: boolean
          fecha_compromiso?: string | null
          hecha_en?: string | null
          hecha_por?: string | null
          id?: string
          orden?: number
          org_id?: string
          proyecto_id?: string
          responsable_id?: string | null
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "tareas_etapa_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tareas_etapa_hecha_por_fkey"
            columns: ["hecha_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tareas_etapa_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tareas_etapa_proyecto_id_fkey"
            columns: ["proyecto_id"]
            isOneToOne: false
            referencedRelation: "proyectos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tareas_etapa_responsable_id_fkey"
            columns: ["responsable_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      usuarios: {
        Row: {
          activo: boolean
          actualizado_en: string
          avatar_url: string | null
          certificaciones: string[]
          correo: string
          creado_en: string
          es_dev: boolean
          id: string
          nombre: string
          preferencias_aviso: Json
          rol: string
          telefono: string | null
        }
        Insert: {
          activo?: boolean
          actualizado_en?: string
          avatar_url?: string | null
          certificaciones?: string[]
          correo: string
          creado_en?: string
          es_dev?: boolean
          id: string
          nombre: string
          preferencias_aviso?: Json
          rol?: string
          telefono?: string | null
        }
        Update: {
          activo?: boolean
          actualizado_en?: string
          avatar_url?: string | null
          certificaciones?: string[]
          correo?: string
          creado_en?: string
          es_dev?: boolean
          id?: string
          nombre?: string
          preferencias_aviso?: Json
          rol?: string
          telefono?: string | null
        }
        Relationships: []
      }
      usuarios_organizaciones: {
        Row: {
          contacto_id: string | null
          creado_en: string
          creado_por: string | null
          org_id: string
          papel: string
          rol_cliente: string | null
          usuario_id: string
        }
        Insert: {
          contacto_id?: string | null
          creado_en?: string
          creado_por?: string | null
          org_id: string
          papel?: string
          rol_cliente?: string | null
          usuario_id: string
        }
        Update: {
          contacto_id?: string | null
          creado_en?: string
          creado_por?: string | null
          org_id?: string
          papel?: string
          rol_cliente?: string | null
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "usuarios_organizaciones_contacto_id_fkey"
            columns: ["contacto_id"]
            isOneToOne: false
            referencedRelation: "contactos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "usuarios_organizaciones_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "usuarios_organizaciones_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "usuarios_organizaciones_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      vencimientos: {
        Row: {
          actualizado_en: string
          area_id: string | null
          creado_en: string
          creado_por: string | null
          documento_id: string | null
          emitido_en: string | null
          estado: string
          id: string
          nombre: string
          notas: string | null
          obligacion_id: string | null
          org_id: string
          renueva_id: string | null
          responsable_id: string | null
          sitio_id: string | null
          tipo_id: string | null
          vence_en: string
          vigencia_meses: number | null
        }
        Insert: {
          actualizado_en?: string
          area_id?: string | null
          creado_en?: string
          creado_por?: string | null
          documento_id?: string | null
          emitido_en?: string | null
          estado?: string
          id?: string
          nombre: string
          notas?: string | null
          obligacion_id?: string | null
          org_id: string
          renueva_id?: string | null
          responsable_id?: string | null
          sitio_id?: string | null
          tipo_id?: string | null
          vence_en: string
          vigencia_meses?: number | null
        }
        Update: {
          actualizado_en?: string
          area_id?: string | null
          creado_en?: string
          creado_por?: string | null
          documento_id?: string | null
          emitido_en?: string | null
          estado?: string
          id?: string
          nombre?: string
          notas?: string | null
          obligacion_id?: string | null
          org_id?: string
          renueva_id?: string | null
          responsable_id?: string | null
          sitio_id?: string | null
          tipo_id?: string | null
          vence_en?: string
          vigencia_meses?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "vencimientos_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "sitio_areas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vencimientos_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vencimientos_documento_id_fkey"
            columns: ["documento_id"]
            isOneToOne: false
            referencedRelation: "documentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vencimientos_obligacion_id_fkey"
            columns: ["obligacion_id"]
            isOneToOne: false
            referencedRelation: "obligaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vencimientos_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vencimientos_renueva_id_fkey"
            columns: ["renueva_id"]
            isOneToOne: false
            referencedRelation: "vencimientos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vencimientos_responsable_id_fkey"
            columns: ["responsable_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vencimientos_sitio_id_fkey"
            columns: ["sitio_id"]
            isOneToOne: false
            referencedRelation: "sitios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vencimientos_tipo_id_fkey"
            columns: ["tipo_id"]
            isOneToOne: false
            referencedRelation: "obligacion_tipos"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      indice_busqueda_global: {
        Row: {
          actualizado_en: string | null
          auditoria_id: string | null
          detalle: string | null
          documento: unknown
          estado: string | null
          folio: string | null
          id: string | null
          org_id: string | null
          organizacion: string | null
          tipo: string | null
          titulo: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      acceso_cortado: { Args: { p_usuario: string }; Returns: boolean }
      acceso_de_cliente: {
        Args: never
        Returns: {
          contacto_id: string
          falta_segundo_factor: boolean
          org_id: string
          rol_cliente: string
        }[]
      }
      armar_resumen_diario: {
        Args: never
        Returns: {
          cuerpo: string
          titulo: string
          usuario_id: string
        }[]
      }
      asignar_primer_administrador: {
        Args: { p_correo: string; p_cuenta: string; p_org: string }
        Returns: undefined
      }
      aviso_permitido: {
        Args: { p_escribir: boolean; p_org: string }
        Returns: boolean
      }
      bitacora_legible: {
        Args: {
          p_antes_de?: number
          p_con_ruido?: boolean
          p_desde?: string
          p_hasta?: string
          p_org?: string
          p_persona?: string
          p_tablas?: string[]
        }
        Returns: {
          auditoria_id: string
          autor: string
          cambios: Json
          contexto: string
          creado_en: string
          empresa: string
          id: number
          mudanza: string
          operacion: string
          org_id: string
          partes: Json
          registro: string
          registro_id: string
          tabla: string
          usuario_id: string
          vivo: boolean
        }[]
      }
      buscar_global: {
        Args: { p_consulta: string; p_limite?: number }
        Returns: {
          actualizado_en: string
          auditoria_id: string
          detalle: string
          estado: string
          folio: string
          id: string
          org_id: string
          organizacion: string
          rango: number
          tipo: string
          titulo: string
        }[]
      }
      cambiar_correo_de_acceso: {
        Args: { p_correo: string; p_socio: string; p_usuario: string }
        Returns: {
          activo: boolean
          actualizado_en: string
          avatar_url: string | null
          certificaciones: string[]
          correo: string
          creado_en: string
          es_dev: boolean
          id: string
          nombre: string
          preferencias_aviso: Json
          rol: string
          telefono: string | null
        }
        SetofOptions: {
          from: "*"
          to: "usuarios"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      cerrar_sesiones: { Args: { p_cuenta: string }; Returns: undefined }
      cliente_accesos_cortados: {
        Args: never
        Returns: {
          activo: boolean
          correo: string
          cortado_en: string
          cuenta: string
          nombre: string
          rol_cliente: string
        }[]
      }
      cliente_acciones: {
        Args: never
        Returns: {
          avance_pct: number
          descripcion: string
          estado: string
          fecha_compromiso: string
          folio: string
          id: string
        }[]
      }
      cliente_avance: {
        Args: never
        Returns: {
          documentado: number
          evidenciado: number
          implementado: number
          no_aplica: number
          no_iniciado: number
          nombre: string
          norma: string
          total: number
        }[]
      }
      cliente_bitacora_gente: {
        Args: never
        Returns: {
          antes: string
          autor: string
          cuando: string
          despues: string
          hecho: string
          id: number
          persona: string
        }[]
      }
      cliente_cambiar_correo: {
        Args: { p_correo: string; p_cuenta: string }
        Returns: undefined
      }
      cliente_cambiar_rol: {
        Args: { p_cuenta: string; p_rol: string }
        Returns: undefined
      }
      cliente_dar_de_alta: {
        Args: { p_correo: string; p_nombre: string; p_rol: string }
        Returns: string
      }
      cliente_dar_de_baja: { Args: { p_cuenta: string }; Returns: undefined }
      cliente_dc3_pendientes: {
        Args: never
        Returns: {
          curso: string
          fecha: string
          pendientes: number
        }[]
      }
      cliente_devolver_acceso: {
        Args: { p_correo: string; p_cuenta: string }
        Returns: undefined
      }
      cliente_documentos: {
        Args: never
        Returns: {
          codigo: string
          fecha_aprobacion: string
          fecha_vigencia: string
          id: string
          tipo: string
          titulo: string
          version: string
        }[]
      }
      cliente_gente: {
        Args: never
        Returns: {
          activo: boolean
          correo: string
          cortada: boolean
          cuenta: string
          nombre: string
          puede_correo: boolean
          rol_cliente: string
          sin_contrasena: boolean
          soy_yo: boolean
        }[]
      }
      cliente_hallazgos: {
        Args: never
        Returns: {
          abierto: boolean
          descripcion: string
          fecha_compromiso: string
          folio: string
          id: string
          tipo: string
        }[]
      }
      cliente_informes: {
        Args: never
        Returns: {
          auditoria_id: string
          fecha_emision: string
          folio: string
          titulo: string
        }[]
      }
      cliente_mi_acceso: {
        Args: never
        Returns: {
          empresa: string
          falta_segundo_factor: boolean
          rol_cliente: string
        }[]
      }
      cliente_reactivar: { Args: { p_cuenta: string }; Returns: undefined }
      cliente_responder_soporte: {
        Args: { p_autoriza: boolean; p_id: string }
        Returns: undefined
      }
      cliente_revocar_soporte: { Args: { p_id: string }; Returns: undefined }
      cliente_semaforo_nom: {
        Args: never
        Returns: {
          cumple: number
          en_proceso: number
          no_cumple: number
          nom: string
          nombre: string
          parcial: number
          sin_evaluar: number
          total: number
        }[]
      }
      cliente_soportes: {
        Args: never
        Returns: {
          estado: string
          id: string
          motivo: string
          persona: string
          persona_correo: string
          respondido_en: string
          revocado_en: string
          solicitado_en: string
          solicitante: string
          solicitante_correo: string
          vence_en: string
        }[]
      }
      cliente_vencimientos: {
        Args: never
        Returns: {
          estado: string
          id: string
          nombre: string
          sitio: string
          vence_en: string
        }[]
      }
      cliente_visitas: {
        Args: never
        Returns: {
          fecha_fin: string
          fecha_inicio: string
          id: string
          tipo: string
          titulo: string
        }[]
      }
      correr_avisos_programados: {
        Args: never
        Returns: {
          categoria: string
          cuerpo: string
          enlace: string
          titulo: string
          usuario_id: string
        }[]
      }
      cuentas_de_plataforma: { Args: never; Returns: string[] }
      cuest_avance: {
        Args: { p_aplicacion: string }
        Returns: {
          codigos: number
          codigos_usados: number
          contestaron: number
          participantes: number
          total_convocado: number
        }[]
      }
      cuest_bitacora_visible: {
        Args: { p_fila: Json; p_org: string; p_registro: string }
        Returns: boolean
      }
      cuest_catalogos_validos: {
        Args: { p_catalogos: Json; p_requeridos: string[] }
        Returns: boolean
      }
      cuest_enviar: {
        Args: {
          p_aplicacion: string
          p_calificacion: Json
          p_consentimiento_texto?: string
          p_consentimiento_version?: string
          p_credencial: string
          p_datos_generales: Json
          p_respuestas: Json
        }
        Returns: string
      }
      cuest_hash_credencial: { Args: { p_credencial: string }; Returns: string }
      cuest_organizaciones: { Args: never; Returns: string[] }
      cuest_respuestas_gr3: {
        Args: { p_aplicacion: string }
        Returns: {
          calificacion: Json
          datos_generales: Json
          fecha: string
          folio: string
          respuestas: Json
        }[]
      }
      cuest_soy_lector_gr1: { Args: { p_org: string }; Returns: boolean }
      dearmor: { Args: { "": string }; Returns: string }
      dias_por_vencer: { Args: never; Returns: number }
      empresa_para_manejar_gente: {
        Args: { p_con_cuenta?: boolean; p_cuenta?: string }
        Returns: string
      }
      empresa_que_administro: { Args: never; Returns: string }
      empresas_para_nombrar: {
        Args: { p_cuenta: string }
        Returns: {
          correo: string
          empresa: string
          motivo: string
          org_id: string
        }[]
      }
      es_conexion_directa: { Args: never; Returns: boolean }
      es_gente_de: {
        Args: { p_cuenta: string; p_org: string }
        Returns: boolean
      }
      es_socio: { Args: never; Returns: boolean }
      gen_random_uuid: { Args: never; Returns: string }
      gen_salt: { Args: { "": string }; Returns: string }
      generar_lista_verificacion: {
        Args: { p_auditoria: string }
        Returns: number
      }
      generar_obligaciones_de_nom: {
        Args: { p_nom: string; p_org: string; p_sitio: string }
        Returns: number
      }
      ha_sido_administrador: {
        Args: { p_cuenta: string; p_org: string }
        Returns: boolean
      }
      hallazgos_para_cliente: { Args: { p_org: string }; Returns: string[] }
      levantar_corte: {
        Args: { p_contexto: string; p_org: string; p_usuario: string }
        Returns: undefined
      }
      meses_de_programa_validos: { Args: { p: Json }; Returns: boolean }
      mi_acceso_cortado: { Args: never; Returns: boolean }
      mi_cuenta_activa: { Args: never; Returns: boolean }
      mis_organizaciones: { Args: never; Returns: string[] }
      motivo_sin_nombrar: { Args: { p_org: string }; Returns: string }
      org_de_la_ruta: { Args: { p_ruta: string }; Returns: string }
      organizaciones_de_storage: { Args: never; Returns: string[] }
      origen_en_otra_empresa: {
        Args: { p_antes: Json; p_despues: Json; p_tabla: unknown }
        Returns: boolean
      }
      pgp_armor_headers: {
        Args: { "": string }
        Returns: Record<string, unknown>[]
      }
      puedo_borrar_documento: {
        Args: { p_documento: string }
        Returns: boolean
      }
      puedo_borrar_org: { Args: { p_org: string }; Returns: boolean }
      puedo_borrar_proyecto: { Args: { p_proyecto: string }; Returns: boolean }
      puedo_editar_org: { Args: { p_org: string }; Returns: boolean }
      quedo_a_medias: { Args: { p_usuario: string }; Returns: boolean }
      quiere_aviso: {
        Args: { p_categoria: string; p_usuario: string }
        Returns: boolean
      }
      registrar_inicio_sesion: { Args: never; Returns: undefined }
      soporte_solicitar: {
        Args: { p_motivo: string; p_org: string; p_persona: string }
        Returns: string
      }
      soy_dev: { Args: never; Returns: boolean }
      soy_interno: { Args: never; Returns: boolean }
      tengo_soporte: { Args: { p_org: string }; Returns: boolean }
      texto_busqueda: { Args: { p_texto: string }; Returns: string }
      tiene_administrador_activo: { Args: { p_org: string }; Returns: boolean }
      tiene_segundo_factor: {
        Args: { p_hasta: string; p_persona: string }
        Returns: boolean
      }
      vaciar_accesos: { Args: { p_cuentas: string[] }; Returns: undefined }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const

