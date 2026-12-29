-- ============================================================================
-- F06·B5 · Bitácora en lenguaje natural (T24)
--
-- `bitacora_legible()` es lo que lee `/admin?tab=bitacora`: páginas de 50 renglones de
-- `audit_logs`, con los nombres que hacen falta para decirlos en una frase. La frase la
-- arma `src/lib/bitacora/`.
--
-- ⚠️ No cambia qué se registra ni quién lo ve: la política de `audit_logs` sigue mandando.
--
-- La prueba: `bash supabase/pruebas/f06_b5/correr.sh`.
-- ============================================================================


-- ═══════════════════════════════════════════════════════════ Índice ══

-- Sólo el de la fecha. Medido con 200,000 renglones (`EXPLICA=1` en la prueba): sin
-- filtros, y por empresa, persona o tabla, ya alcanzan la llave primaria y los tres índices
-- que había. Por fechas viejas se recorría un índice completo, 27 ms contra 15 a 19, y eso
-- crece con la bitácora.
create index audit_logs_creado_en_idx on public.audit_logs (creado_en);


-- ═════════════════════════════════════════ Cuentas de plataforma ══

-- Las cuentas `cliente` de empresas de plataforma. Es DEFINER porque un socio sin soporte no
-- lee esas asignaciones, y sin saber de quién es la cuenta no se puede apartar lo suyo. Sólo
-- da identificadores, sólo a un socio y sólo de su partición. Una cuenta ya borrada se
-- reconoce por el renglón de su asignación.
create function public.cuentas_de_plataforma()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select u.id
    from public.usuarios u
   where public.es_socio() and u.rol = 'cliente' and u.es_dev = public.soy_dev()
     and exists (select 1 from public.usuarios_organizaciones uo
                   join public.organizaciones o on o.id = uo.org_id and o.tipo_servicio = 'plataforma'
                  where uo.usuario_id = u.id)
  union
  select (l.despues ->> 'usuario_id')::uuid
    from public.audit_logs l
    join public.organizaciones o on o.id = l.org_id and o.tipo_servicio = 'plataforma' and o.es_demo = public.soy_dev()
   where public.es_socio() and l.tabla = 'usuarios_organizaciones'
     and l.despues ->> 'rol_cliente' is not null and pg_input_is_valid(l.despues ->> 'usuario_id', 'uuid')
     and not exists (select 1 from public.usuarios u where u.id::text = l.despues ->> 'usuario_id')
$$;

comment on function public.cuentas_de_plataforma() is
  'Cuentas de clientes de plataforma, para que bitacora_legible() aparte su actividad propia. Sólo contesta a un socio. [F06·B5]';


-- ══════════════════════════════════════════════════════════ Función ══

-- ⚠️ SECURITY INVOKER: los renglones y los nombres salen con los permisos de quien
-- consulta. Con DEFINER se saltaría el soporte de las empresas de plataforma y la
-- partición de pruebas.
--
-- ⚠️ Nunca devuelve la fila entera. Un valor sale sólo si su tabla y su campo están en
-- `c_campos`; de lo demás se dice que cambió y nada más. Una columna nueva entra callada:
-- para que se lea, se añade aquí y a `src/lib/bitacora/campos.ts`.
--
-- ⚠️ Lo que hacen las cuentas `dev`, y lo que un cliente de plataforma hace con la suya, se
-- aparta al elegir los renglones: así las páginas siguen siendo de 50. En `audit_logs` está todo.
--
-- Páginas hacia atrás por `id`: `p_antes_de` es el `id` del último renglón recibido. Lo
-- que entra mientras se lee tiene un `id` mayor y sale al volver a la primera página.
create function public.bitacora_legible(
  p_antes_de  bigint  default null,
  p_org       uuid    default null,
  p_persona   uuid    default null,
  p_tablas    text[]  default null,
  p_desde     date    default null,   -- días de Ciudad de México, los dos incluidos
  p_hasta     date    default null,
  p_con_ruido boolean default false   -- mediciones e inicios de sesión
)
returns table (
  id           bigint,
  creado_en    timestamptz,
  tabla        text,
  registro_id  text,
  operacion    text,
  usuario_id   uuid,
  autor        text,     -- nulo con `usuario_id`: esa cuenta ya no está
  org_id       uuid,
  empresa      text,
  registro     text,     -- folio, título o nombre, como quedó en el renglón
  partes       jsonb,    -- { campo: nombre } de lo que hace falta para ubicarlo
  cambios      jsonb,    -- [{ campo, antes, despues }] o [{ campo, oculto: true }]
  contexto     text,
  mudanza      text,     -- 'salio' o 'entro', si cambió de empresa
  vivo         boolean,  -- el registro todavía existe en esa empresa
  auditoria_id uuid      -- de un hallazgo vivo, para su enlace
)
language plpgsql
stable
security invoker
set search_path = public
as $$
#variable_conflict use_column
declare
  -- Por tabla: `n`, con qué se nombra; `p`, de quién cuelga; `v`, qué más se puede leer.
  -- No están, a propósito: logotipos, `markdown`, rutas de archivo, plantillas, llaves de
  -- avisos, CURP, análisis de causa (es un objeto) y todo `cuest_*`.
  c_campos constant jsonb := '{
    "organizaciones": {"n":"razon_social","v":"nombre_comercial rfc giro tamano estado notas tipo_servicio"},
    "usuarios": {"n":"nombre","v":"correo telefono rol activo es_dev certificaciones"},
    "usuarios_organizaciones": {"p":"usuario_id","v":"papel rol_cliente contacto_id"},
    "config_firma": {"v":"razon_social rfc direccion telefono correo modulos_activos"},
    "sitios": {"n":"nombre","v":"tipo direccion municipio entidad cp num_trabajadores activo notas"},
    "sitio_areas": {"n":"nombre","p":"sitio_id","v":"activa"},
    "contactos": {"n":"nombre","v":"sitio_id puesto papel correo telefono principal activo notas"},
    "proyectos": {"n":"nombre","v":"tipo etapa estado objetivo monto moneda lider_id fecha_inicio fecha_fin_estimada fecha_fin_real"},
    "proyecto_normas": {"p":"norma_id proyecto_id"},
    "proyecto_sitios": {"p":"sitio_id proyecto_id"},
    "tareas_etapa": {"n":"titulo","p":"proyecto_id","v":"etapa detalle estado responsable_id fecha_compromiso exige_evidencia"},
    "normas": {"n":"clave","v":"nombre titulo version activa"},
    "norma_clausulas": {"n":"numero titulo","p":"norma_id","v":"resumen auditable activa padre_id"},
    "procesos": {"n":"nombre","v":"codigo tipo objetivo entradas salidas dueno_contacto_id activo"},
    "documentos": {"n":"codigo titulo","v":"tipo estado proceso_id proyecto_id version_vigente_id"},
    "documento_versiones": {"n":"version","p":"documento_id","v":"estado control_cambios elaboro_id reviso_id aprobo_id fecha_elaboracion fecha_aprobacion fecha_vigencia archivo_nombre origen_markdown"},
    "documento_clausulas": {"p":"clausula_id documento_id"},
    "adjuntos": {"n":"titulo nombre","p":"hallazgo_id accion_id documento_id tarea_etapa_id item_id obligacion_id vencimiento_id sesion_id asistente_id","v":"tipo_mime tamano subido_desde"},
    "requisitos": {"p":"clausula_id proyecto_id","v":"estado justificacion observaciones responsable_id"},
    "riesgos": {"n":"descripcion","v":"tipo causa consecuencia probabilidad impacto nivel tratamiento plan proceso_id responsable_id fecha_revision"},
    "indicadores": {"n":"nombre","v":"formula unidad meta sentido frecuencia proceso_id responsable_id activo"},
    "mediciones": {"n":"periodo","p":"indicador_id","v":"valor comentario"},
    "programa_auditorias": {"n":"nombre","v":"anio objetivo alcance criterios estado aprobado_en aprobado_por_id"},
    "programa_procesos": {"p":"proceso_id programa_id","v":"valor puntos nc_previas auditorias_requeridas meses nota"},
    "auditorias": {"n":"folio titulo","v":"tipo estado objetivo alcance criterios metodologia conclusiones programa_id proyecto_id auditor_lider_id fecha_inicio fecha_fin informe_emitido_en cerrada_en cerrada_por_id"},
    "auditoria_normas": {"p":"norma_id auditoria_id"},
    "auditoria_sitios": {"p":"sitio_id auditoria_id"},
    "auditoria_procesos": {"p":"proceso_id auditoria_id"},
    "auditoria_equipo": {"p":"usuario_id auditoria_id","v":"papel"},
    "auditoria_agenda": {"n":"tema","p":"auditoria_id","v":"fecha hora_inicio hora_fin auditado nota cumplido auditor_id contacto_id proceso_id sitio_id"},
    "auditoria_items": {"n":"pregunta","p":"auditoria_id","v":"veredicto nota clausula_id proceso_id"},
    "hallazgos": {"n":"folio","v":"tipo estado descripcion evidencia_objetiva requisito_incumplido clausula_id auditoria_id item_id proceso_id sitio_id responsable_contacto_id fecha_compromiso detectado_en motivo_cambio motivo_anulacion fuente_nc fuente_detalle cliente_tipo aceptada aceptada_motivo causa_raiz causa_metodo causa_participantes causa_fecha nc_origen_id nuevo_riesgo nuevo_riesgo_desc riesgo_id requiere_acciones requiere_mas_informacion requiere_cambio_sgc requiere_cambio_sgc_desc cambio_sgc_id requiere_recursos requiere_recursos_desc cerrado_en cerrado_por_id"},
    "acciones": {"n":"folio_cliente folio","v":"tipo estado descripcion avance_pct fecha_compromiso fecha_compromiso_original motivo_reprogramacion motivo_cambio responsable_id responsable_contacto_id hallazgo_id plan_mejora_id cambio_sgc_id proceso_id meses monitoreo eficacia_resultado eficacia_evidencia eficacia_fecha_programada eficacia_verificada_en eficacia_verificada_por_id cerrada_en cerrada_por_id"},
    "planes_mejora": {"n":"anio","v":"programa_de objetivo alcance estado elaborado_por_id aprobado_por_id aprobado_en"},
    "cambios_sgc": {"n":"numero nombre","v":"ambito descripcion justificacion origen alcance riesgos recursos estado fecha proyecto_id accion_origen_id elaborado_por_id revisado_por_id autorizado_por_id autorizado_en"},
    "cambios_sgc_documentos": {"p":"documento_id cambio_id","v":"nota"},
    "quejas": {"n":"folio","v":"tipo fecha estado descripcion cliente_nombre contacto_id procede observaciones avance_pct proceso_id responsable_id hallazgo_id cambio_sgc_id plan_mejora_id cerrada_en"},
    "noms": {"n":"clave","v":"nombre autoridad tipo periodicidad vigente"},
    "nom_requisitos": {"n":"numeral elemento","p":"nom_id","v":"descripcion evidencia_esperada aplica_si min_trabajadores max_trabajadores activa"},
    "obligacion_tipos": {"n":"nombre","v":"clave descripcion activo"},
    "obligaciones": {"n":"elemento","v":"obligacion fuente naturaleza frecuencia_verificacion aplica justificacion estado_cumplimiento observacion evidencia_esperada proxima_verificacion responsable_id sitio_id area_id tipo_id nom_id nom_requisito_id documento_id"},
    "vencimientos": {"n":"nombre","v":"estado emitido_en vence_en vigencia_meses notas responsable_id sitio_id area_id tipo_id obligacion_id documento_id renueva_id"},
    "proveedores_capacitacion": {"n":"nombre","v":"razon_social rfc registro_stps contacto correo telefono notas activo"},
    "cursos": {"n":"nombre","v":"clave tipo modalidad duracion_horas temario nom_id activo"},
    "dnc": {"n":"anio","p":"curso_id","v":"mes participantes sitio_id cancelada motivo_cancelacion notas"},
    "sesiones": {"n":"fecha_inicio","p":"curso_id","v":"fecha_fin duracion_horas instructor sede estado motivo_cancelacion notas proveedor_id sitio_id dnc_id"},
    "asistentes": {"n":"nombre","p":"sesion_id","v":"puesto ocupacion asistio calificacion folio_dc3 dc3_recibido_en notas"},
    "push_suscripciones": {"v":"descripcion activa"},
    "soportes_autorizados": {"n":"persona_nombre","v":"persona_correo solicitante_nombre motivo estado vence_en"},
    "accesos_cortados": {"p":"usuario_id"}
  }';
  -- A qué tabla apunta cada campo que guarda un identificador.
  c_apunta constant jsonb := '{
    "usuario_id":"usuarios","responsable_id":"usuarios","lider_id":"usuarios","auditor_id":"usuarios","auditor_lider_id":"usuarios",
    "cerrada_por_id":"usuarios","cerrado_por_id":"usuarios","eficacia_verificada_por_id":"usuarios","aprobado_por_id":"usuarios",
    "elaborado_por_id":"usuarios","revisado_por_id":"usuarios","autorizado_por_id":"usuarios",
    "elaboro_id":"usuarios","reviso_id":"usuarios","aprobo_id":"usuarios",
    "contacto_id":"contactos","responsable_contacto_id":"contactos","dueno_contacto_id":"contactos",
    "sitio_id":"sitios","area_id":"sitio_areas","proceso_id":"procesos","proyecto_id":"proyectos","tarea_etapa_id":"tareas_etapa",
    "norma_id":"normas","clausula_id":"norma_clausulas","padre_id":"norma_clausulas",
    "nom_id":"noms","nom_requisito_id":"nom_requisitos","tipo_id":"obligacion_tipos","obligacion_id":"obligaciones",
    "vencimiento_id":"vencimientos","renueva_id":"vencimientos","documento_id":"documentos","version_vigente_id":"documento_versiones",
    "indicador_id":"indicadores","riesgo_id":"riesgos","programa_id":"programa_auditorias","auditoria_id":"auditorias","item_id":"auditoria_items",
    "hallazgo_id":"hallazgos","nc_origen_id":"hallazgos","accion_id":"acciones","accion_origen_id":"acciones",
    "plan_mejora_id":"planes_mejora","cambio_sgc_id":"cambios_sgc","cambio_id":"cambios_sgc",
    "curso_id":"cursos","proveedor_id":"proveedores_capacitacion","dnc_id":"dnc","sesion_id":"sesiones","asistente_id":"asistentes"
  }';
  -- Los que se parten por `es_demo`, y todas las que no cuelgan de una empresa.
  c_catalogos constant text[] := array['normas','norma_clausulas','noms','nom_requisitos','obligacion_tipos','cursos','proveedores_capacitacion'];
  c_sin_org  constant text[] := c_catalogos || array['usuarios','push_suscripciones'];
  -- Lo que la base anota sola en cada guardado.
  c_tecnicos constant text[] := array['id','org_id','creado_en','creado_por','actualizado_en','actualizado_por','consecutivo',
                                      'evaluado_en','evaluado_por','evaluado_por_id','hecha_en','hecha_por'];
  -- Un archivo incrustado en un texto. Tampoco sale de un campo que sí se lee.
  c_incrustado constant text := '^\s*data:|data:[^\s,]*;base64';
  c_de_cuenta constant text[] := array['usuarios','usuarios_organizaciones','push_suscripciones','accesos_cortados','cuest_lectores_gr1'];
  v_dev   uuid[] := '{}';   -- cuentas de pruebas, también las borradas
  v_plat  uuid[];           -- cuentas de clientes de plataforma
  v_ids   bigint[];
  v_vivos jsonb := '{}';   -- 'tabla:id' → { n: nombre, org, aud }
  v_idos  jsonb := '{}';   -- 'tabla:id:org' → el nombre que quedó en la bitácora
  v_mas   jsonb;
  r       record;
begin
  if not public.es_socio() then
    raise exception 'Sólo un socio consulta la bitácora' using errcode = '42501';
  end if;

  -- A una cuenta de pruebas no se le aparta lo de pruebas: es lo único que ve.
  if not public.soy_dev() then
    select coalesce(array_agg(x.id), '{}') into v_dev
      from (select u.id from public.usuarios u where u.es_dev
            union
            select l.registro_id::uuid from public.audit_logs l
             where l.tabla = 'usuarios' and l.operacion = 'DELETE' and l.antes ->> 'es_dev' = 'true' and pg_input_is_valid(l.registro_id, 'uuid')) x;
  end if;
  select coalesce(array_agg(c), '{}') into v_plat from public.cuentas_de_plataforma() c;

  -- 1 · Qué renglones. Con `execute` se planea con los valores de esta llamada: un filtro
  -- vacío desaparece del plan en vez de estorbarle al índice.
  --
  -- Lo que no cuelga de una empresa no trae su partición, y la política se lo deja leer al
  -- socio real. Aquí se aparta:
  --   · un catálogo de pruebas, por su marca. También el renglón de antes de marcarlo.
  --   · de las cuentas `dev`, lo que hacen y lo que se les hace.
  --   · de los clientes de plataforma, sus inicios de sesión y lo que cambian en su cuenta. Lo
  --     que Summit o el sistema hace con ella trae otro autor, o ninguno, y sí sale.
  execute $q$
    select array_agg(x.id) from (
      select l.id
        from public.audit_logs l
       where ($1 is null or l.id < $1)
         and ($2 is null or l.org_id = $2)
         and ($3 is null or l.usuario_id = $3)
         and ($4 is null or l.tabla = any ($4))
         and ($5 is null or l.creado_en >= $5::timestamp at time zone 'America/Mexico_City')
         and ($6 is null or l.creado_en < ($6 + 1)::timestamp at time zone 'America/Mexico_City')
         and ($7 or (l.tabla <> 'mediciones' and l.operacion <> 'inicio_sesion'))
         and (l.org_id is not null or l.tabla <> all ($8)
              or (coalesce(l.despues, l.antes) ->> 'es_demo' is distinct from 'true'
                  and not exists (select 1 from public.audit_logs m
                                   where m.tabla = l.tabla and m.registro_id = l.registro_id and m.id > l.id
                                     and coalesce(m.despues, m.antes) ->> 'es_demo' = 'true')))
         and (l.usuario_id is null
              or (l.usuario_id <> all ($9)
                  and (l.usuario_id <> all ($10) or l.tabla <> all ('{auth,usuarios,usuarios_organizaciones,push_suscripciones}'))))
         and (l.tabla <> all ($11)
              or coalesce(case when l.tabla = 'usuarios' then l.registro_id else coalesce(l.despues, l.antes) ->> 'usuario_id' end
                          <> all ($9::text[]), true))
       order by l.id desc
       limit 50) x
  $q$ into v_ids using p_antes_de, p_org, p_persona, p_tablas, p_desde, p_hasta, coalesce(p_con_ruido, false),
                       c_catalogos, v_dev, v_plat, c_de_cuenta;
  if v_ids is null then return; end if;

  -- 2 · Los nombres de hoy, una consulta por tabla y sólo las que hagan falta. El nombre de
  -- la tabla sale de las dos constantes de arriba, nunca de un renglón.
  for r in
    select b.t, array_agg(distinct b.i::uuid) as ids
      from public.audit_logs l
      cross join lateral (
        select 'usuarios' as t, l.usuario_id::text as i
        union all
        select l.tabla, l.registro_id where c_campos ? l.tabla
        union all
        select c_apunta ->> f.campo, s.fila ->> f.campo
          from regexp_split_to_table(concat_ws(' ', c_campos -> l.tabla ->> 'p', c_campos -> l.tabla ->> 'v'), ' ') f(campo),
               (values (l.antes), (l.despues)) s(fila)
         where c_apunta ? f.campo) b
     where l.id = any (v_ids) and pg_input_is_valid(b.i, 'uuid') and b.t <> 'config_firma'
     group by b.t
  loop
    continue when not exists (select 1 from pg_attribute a
                               where a.attrelid = to_regclass('public.' || quote_ident(r.t)) and a.attname = 'id' and not a.attisdropped);
    execute format(
      'select jsonb_object_agg(%L || x.id, jsonb_build_object(''n'', concat_ws('' · '', %s), ''org'', %s, ''aud'', %s)) from public.%I x where x.id = any ($1)',
      r.t || ':',
      coalesce((select string_agg(format('nullif(btrim(x.%I::text), '''')', c), ', ' order by o)
                  from regexp_split_to_table(c_campos -> r.t ->> 'n', ' ') with ordinality z(c, o)), 'null')
        || case when r.t = 'sesiones' then ', (select c.nombre from public.cursos c where c.id = x.curso_id)' else '' end,
      case when r.t = any (c_sin_org) then 'null' when r.t = 'organizaciones' then 'x.id' else 'x.org_id' end,
      case when r.t = 'hallazgos' then 'x.auditoria_id' else 'null' end,
      r.t) into v_mas using r.ids;
    v_vivos := v_vivos || coalesce(v_mas, '{}');
  end loop;

  -- 3 · De lo que se borró, o ya no está en esa empresa, el nombre que quedó en su propio
  -- rastro. También lo filtra la política.
  --
  -- ⚠️ Un catálogo de pruebas no se le lee al socio real, pero su rastro sí: por eso, sin
  -- empresa, el nombre sale sólo si el último renglón es su baja y no era de pruebas. Si no
  -- hay baja, el registro existe y es que esta persona no puede leerlo.
  select coalesce(jsonb_object_agg(q.clave, q.nombre), '{}') into v_idos
    from (
      select m.t || ':' || m.i || ':' || coalesce(m.o::text, '') as clave,
             (select case when u.org_id is not null or (u.operacion = 'DELETE' and u.fila ->> 'es_demo' is distinct from 'true') then
                       (select string_agg(nullif(btrim(u.fila ->> z.c), ''), ' · ' order by z.o)
                          from regexp_split_to_table(c_campos -> m.t ->> 'n', ' ') with ordinality z(c, o)) end
                from (select a.org_id, a.operacion, f.fila
                        from public.audit_logs a
                        -- De una mudanza anotada en un solo renglón, sólo el lado de esta empresa.
                        cross join lateral (select coalesce(case when coalesce(a.despues ->> 'org_id' = a.org_id::text, true) then a.despues end,
                                                            case when coalesce(a.antes ->> 'org_id' = a.org_id::text, true) then a.antes end) as fila) f
                       where a.tabla = m.t and a.registro_id = m.i and a.org_id is not distinct from m.o and f.fila is not null
                       order by a.id desc limit 1) u) as nombre
        from (select distinct b.t, b.i, case when b.t = any (c_sin_org) then null else l.org_id end as o
                from public.audit_logs l
                cross join lateral (
                  select c_apunta ->> f.campo as t, s.fila ->> f.campo as i
                    from regexp_split_to_table(concat_ws(' ', c_campos -> l.tabla ->> 'p', c_campos -> l.tabla ->> 'v'), ' ') f(campo),
                         (values (l.antes), (l.despues)) s(fila)
                   where c_apunta ? f.campo
                  union
                  select l.tabla, l.registro_id where l.antes is null and l.despues is null and c_campos ? l.tabla) b
               where l.id = any (v_ids) and b.i is not null) m
       where v_vivos -> (m.t || ':' || m.i) is null
          or v_vivos -> (m.t || ':' || m.i) ->> 'org' is distinct from m.o::text) q
   where q.nombre is not null;

  -- 4 · Los renglones.
  return query
  select l.id, l.creado_en, l.tabla,
         case when l.tabla not like 'cuest\_%' then l.registro_id end,
         l.operacion, l.usuario_id,
         v_vivos -> ('usuarios:' || l.usuario_id) ->> 'n',
         l.org_id,
         (select coalesce(nullif(btrim(e.nombre_comercial), ''), e.razon_social) from public.organizaciones e where e.id = l.org_id),
         g.registro,
         coalesce((select jsonb_object_agg(f.campo, n.nombre)
                     from regexp_split_to_table(k.conf ->> 'p', ' ') f(campo)
                     cross join lateral (select case when k.fila ->> f.campo is not null then
                       case when v_vivos -> ((c_apunta ->> f.campo) || ':' || (k.fila ->> f.campo)) ->> 'org' is not distinct from
                                 case when c_apunta ->> f.campo = any (c_sin_org) then null else l.org_id::text end
                            then v_vivos -> ((c_apunta ->> f.campo) || ':' || (k.fila ->> f.campo)) ->> 'n' end end as hoy) h
                     cross join lateral (select left(coalesce(nullif(h.hoy, ''),
                       v_idos ->> ((c_apunta ->> f.campo) || ':' || (k.fila ->> f.campo) || ':'
                                   || case when c_apunta ->> f.campo = any (c_sin_org) then '' else coalesce(l.org_id::text, '') end)), 200) as nombre) n
                    where n.nombre is not null and n.nombre !~* c_incrustado), '{}'),
         coalesce(d.cambios, '[]'),
         case when (l.tabla not like 'cuest\_%' or l.contexto like 'Cuestionarios: %') and l.contexto !~* c_incrustado then left(l.contexto, 200) end,
         case when l.operacion = 'UPDATE' and e.antes is not null and e.despues is null then 'salio'
              when l.operacion = 'UPDATE' and e.antes is null and e.despues is not null then 'entro' end,
         coalesce(g.vivo, false),
         case when g.vivo then (g.hoy ->> 'aud')::uuid end
    from public.audit_logs l
    -- Antes de `20261227140000` una mudanza dejaba un solo renglón, con las dos empresas. El
    -- lado de la otra se descarta aquí, y desde este punto se lee como una mudanza de hoy.
    cross join lateral (select case when coalesce(l.antes ->> 'org_id' = l.org_id::text, true) then l.antes end as antes,
                               case when coalesce(l.despues ->> 'org_id' = l.org_id::text, true) then l.despues end as despues) e
    cross join lateral (select c_campos -> l.tabla as conf, coalesce(e.despues, e.antes) as fila,
                               l.operacion = 'UPDATE' and e.antes is not null and e.despues is not null as es_cambio) k
    cross join lateral (
      select h.hoy, h.vivo,
             (select case when x.nombre !~* c_incrustado then left(x.nombre, 200) end
                from (select case when k.fila is null
                                  then coalesce(case when h.vivo then h.hoy ->> 'n' end, v_idos ->> (l.tabla || ':' || l.registro_id || ':' || coalesce(l.org_id::text, '')))
                                  else (select string_agg(nullif(btrim(k.fila ->> z.c), ''), ' · ' order by z.o)
                                          from regexp_split_to_table(k.conf ->> 'n', ' ') with ordinality z(c, o)) end as nombre) x) as registro
        from (select v_vivos -> (l.tabla || ':' || l.registro_id) as hoy,
                     k.conf is not null and v_vivos ? (l.tabla || ':' || l.registro_id)
                       and v_vivos -> (l.tabla || ':' || l.registro_id) ->> 'org' is not distinct from l.org_id::text as vivo) h) g
    -- En un cambio, los campos distintos; en un alta o una baja, lo que identifica.
    cross join lateral (
      select jsonb_agg(jsonb_build_object('campo', c.campo)
                       || case when o.oculto then '{"oculto":true}'::jsonb
                               else (select jsonb_object_agg(s.lado, v.valor)
                                       from (values ('antes', e.antes, e.antes is not null), ('despues', e.despues, e.despues is not null)) s(lado, fila, hay)
                                       cross join lateral (select s.fila -> c.campo as j, s.fila ->> c.campo as t) w
                                       cross join lateral (
                                         select case when c_apunta ? c.campo then coalesce(
                                                  case when v_vivos -> ((c_apunta ->> c.campo) || ':' || w.t) ->> 'org' is not distinct from
                                                            case when c_apunta ->> c.campo = any (c_sin_org) then null else l.org_id::text end
                                                       then nullif(v_vivos -> ((c_apunta ->> c.campo) || ':' || w.t) ->> 'n', '') end,
                                                  v_idos ->> ((c_apunta ->> c.campo) || ':' || w.t || ':'
                                                              || case when c_apunta ->> c.campo = any (c_sin_org) then '' else coalesce(l.org_id::text, '') end))
                                                when jsonb_typeof(w.j) = 'array' then (select string_agg(e.x, ', ' order by e.o) from jsonb_array_elements_text(w.j) with ordinality e(x, o))
                                                else w.t end as texto) y
                                       cross join lateral (
                                         select case when w.t is null then 'null'::jsonb
                                                     when y.texto is null and c_apunta ? c.campo then '{"sin_nombre":true}'::jsonb
                                                     when y.texto ~* c_incrustado then '{"oculto":true}'::jsonb
                                                     when jsonb_typeof(w.j) in ('boolean', 'number') then w.j
                                                     when length(y.texto) > 200 then to_jsonb(left(y.texto, 199) || '…')
                                                     else coalesce(to_jsonb(y.texto), 'null') end as valor) v
                                      where s.hay) end
                       order by c.orden, c.campo) as cambios
        from (select x.campo, 0::bigint as orden
                from (select jsonb_object_keys(e.antes) as campo union select jsonb_object_keys(e.despues)) x
               where k.es_cambio and e.antes -> x.campo is distinct from e.despues -> x.campo and x.campo <> all (c_tecnicos)
              union all
              select z.campo, z.o
                from regexp_split_to_table(concat_ws(' ', k.conf ->> 'n', k.conf ->> 'p'), ' ') with ordinality z(campo, o)
               where not k.es_cambio and k.fila ->> z.campo is not null) c
        cross join lateral (
          select k.conf is null
                 or c.campo <> all (string_to_array(concat_ws(' ', k.conf ->> 'n', k.conf ->> 'p', k.conf ->> 'v'), ' '))
                 or jsonb_path_exists(jsonb_build_array(e.antes -> c.campo, e.despues -> c.campo), 'strict $[*] ? (@.type() == "object")')
                 or jsonb_path_exists(jsonb_build_array(e.antes -> c.campo, e.despues -> c.campo), 'strict $[*] ? (@.type() == "array")[*] ? (@.type() == "object" || @.type() == "array")')
                 as oculto) o) d
   where l.id = any (v_ids)
   order by l.id desc;
end
$$;

comment on function public.bitacora_legible(bigint, uuid, uuid, text[], date, date, boolean) is
  'La bitácora para leerla: 50 renglones por página, sólo lo que cambió y sin valores reservados. Sólo un socio, con sus permisos. [F06·B5]';


-- ═════════════════════════════════════════════════════════ Permisos ══

revoke all on function public.bitacora_legible(bigint, uuid, uuid, text[], date, date, boolean) from public, anon, authenticated, service_role;
grant execute on function public.bitacora_legible(bigint, uuid, uuid, text[], date, date, boolean) to authenticated;
revoke all on function public.cuentas_de_plataforma() from public, anon, authenticated, service_role;
grant execute on function public.cuentas_de_plataforma() to authenticated;
