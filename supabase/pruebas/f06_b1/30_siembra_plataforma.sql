-- Datos sembrados ANTES de 20261227130000_empresas_de_plataforma.sql [F06·B1 · T34].
-- Corre como postgres, sobre lo que dejó 20_comprobaciones.sql. Dos empresas más, P y
-- Q, con expediente completo y personal asignado: todavía son de consultoría, y
-- 40_comprobaciones_plataforma.sql las convierte.
\set ON_ERROR_STOP 1

insert into prueba.personas values
  ('consultor_p',  'consultor', true, false),   -- sin asignar a nada: sólo entra con soporte
  ('socio_2',      'socio',     true, false),
  ('cli_p_resp',   'cliente',   true, false),
  ('cli_p_colab',  'cliente',   true, false),
  ('cli_p_admin',  'cliente',   true, false),   -- la nombra asignar_primer_administrador()
  ('cli_p_otra',   'cliente',   true, false),
  ('cli_q_admin',  'cliente',   true, false),
  ('cli_r_1',      'cliente',   true, false),
  ('cli_r_2',      'cliente',   true, false);
insert into auth.users (id, email, aud, role, raw_user_meta_data)
select prueba.id(clave), clave || '@prueba.local', 'authenticated', 'authenticated', jsonb_build_object('nombre', clave)
  from prueba.personas p where not exists (select 1 from auth.users u where u.id = prueba.id(p.clave));
update public.usuarios u set rol = p.rol from prueba.personas p where u.id = prueba.id(p.clave) and u.rol <> p.rol;

-- El segundo factor de todo el personal, menos `sin_asignar`: uno a medias no cuenta.
insert into auth.mfa_factors (id, user_id, factor_type, status, created_at, updated_at)
select prueba.id('factor:' || clave), prueba.id(clave), 'totp',
       (case when clave = 'sin_asignar' then 'unverified' else 'verified' end)::auth.factor_status, now(), now()
  from prueba.personas where rol <> 'cliente';

select prueba.sembrar_empresa('P', false);
select prueba.sembrar_empresa('Q', false);

insert into public.usuarios_organizaciones (usuario_id, org_id, papel, rol_cliente, contacto_id)
select prueba.id(p), prueba.id(e), papel, r, case when p = 'cli_p_colab' then prueba.id('P:contacto') end from (values
  ('consultor', 'P', 'lider', null),        ('auditor', 'P', 'auditor', null),
  ('lectura', 'P', 'lectura', null),        ('administracion', 'P', 'apoyo', null),
  ('consultor', 'Q', 'lider', null),
  ('cli_p_resp', 'P', 'lectura', 'responsable'), ('cli_p_colab', 'P', 'lectura', 'colaborador')) v(p, e, papel, r);

insert into public.cuest_lectores_gr1 (org_id, usuario_id) values
  (prueba.id('P'), prueba.id('consultor')), (prueba.id('P'), prueba.id('consultor_p')), (prueba.id('P'), prueba.id('socio'));
-- Como anota el panel de cuestionarios: sin `org_id`. Una, de una aplicación ya borrada.
insert into public.cuest_aplicaciones (id, org_id, definicion_id, catalogos)
select prueba.id('P:borrada'), prueba.id('P'), definicion_id, catalogos from public.cuest_aplicaciones where id = prueba.id('P:gr1');
delete from public.cuest_aplicaciones where id = prueba.id('P:borrada');
insert into public.audit_logs (tabla, registro_id, operacion, contexto)
select 'cuest_aplicaciones', prueba.id(x), 'UPDATE', 'panel ' || x from unnest(array['A:gr1','P:gr1','P:borrada']) x;

insert into public.notificaciones (usuario_id, org_id, categoria, titulo, clave_evento)
select prueba.id(clave), prueba.id('P'), 'accion_por_vencer', 'Aviso de P', 'viejo-p:' || clave from prueba.personas;

-- Vencen en 3 días: el cron avisaría de las dos. `auditor` sólo responde en P.
insert into public.acciones (id, org_id, hallazgo_id, consecutivo, folio, descripcion, responsable_id, responsable_contacto_id, fecha_compromiso)
select prueba.id('P:acc:' || n), prueba.id('P'), prueba.id('P:h:' || h), ord, 'x', n || ' P', prueba.id(r), prueba.id(c),
       (now() at time zone 'America/Mexico_City')::date + 3
  from (values (1, 'de emitido', 'emitido', 'auditor', null), (2, 'suelta', null, 'consultor', 'P:contacto'),
               (3, 'de oculto', 'oculto', null, null)) v(ord, n, h, r, c);
insert into public.vencimientos (id, org_id, nombre, vence_en, responsable_id)
values (prueba.id('P:ven:cron'), prueba.id('P'), 'Vence P', (now() at time zone 'America/Mexico_City')::date + 7, prueba.id('auditor'));
insert into public.adjuntos (org_id, accion_id, ruta, nombre)
values (prueba.id('P'), prueba.id('P:acc:de emitido'), prueba.id('P') || '/2026/foto.jpg', 'INTERNO');

-- Una fila vieja cruzada: un cambio de A que dice venir de una acción de B. Su id va al
-- final a propósito: el sondeo copia la primera fila de cada tabla, y ésta ya no entra.
insert into public.cambios_sgc (id, org_id, nombre, accion_origen_id)
values ('ffffffff-0000-4000-8000-000000000001', prueba.id('A'), 'Cruzado', prueba.id('B:acc:ajena'));

-- La foto compara la bitácora hasta aquí.
update prueba.corte set audit_id = (select max(id) from public.audit_logs);

-- ─── Ayudas de esta prueba ─────────────────────────────────────────────────

-- Cuántas filas de UNA empresa alcanza quien la corre, en todo lo que lleva `org_id`,
-- la vista, el buscador, las funciones de cuestionarios y Storage.
create function prueba.alcanza(e text) returns table (objeto text, n bigint) language plpgsql as $$
declare
  t regclass;
  o uuid := prueba.id(e);
begin
  for t in select x from prueba.tablas() x loop
    objeto := t::text;
    if t = 'storage.objects'::regclass then
      select count(*) into n from storage.objects where name like o || '/%';
    elsif t = 'organizaciones'::regclass then
      select count(*) into n from public.organizaciones where id = o;
    elsif exists (select 1 from pg_attribute where attrelid = t and attname = 'org_id' and not attisdropped) then
      begin
        execute format('select count(*) from %s where org_id = $1', t) into n using o;
      exception when insufficient_privilege then n := 0; end;
    else continue; end if;
    return next;
  end loop;
  objeto := 'mis_organizaciones()';   select count(*) into n from public.mis_organizaciones() m where m = o; return next;
  objeto := 'buscar_global()';        select count(*) into n from public.buscar_global('emitido', 100) b where b.org_id = o; return next;
  objeto := 'cuest_avance()';         select count(*) into n from public.cuest_avance(prueba.id(e || ':gr3')); return next;
  objeto := 'cuest_respuestas_gr3()'; select count(*) into n from public.cuest_respuestas_gr3(prueba.id(e || ':gr3')); return next;
  objeto := 'bitácora de cuestionarios'; select count(*) into n from public.audit_logs
    where tabla like 'cuest%' and (org_id = o or coalesce(despues, antes) ->> 'org_id' = o::text or contexto like 'panel ' || e || ':%'); return next;
end $$;

-- Lo que consigue escribir en ella: vacío = nada. Nada queda escrito.
create function prueba.escribe(e text) returns table (objeto text, operacion text, resultado text) language plpgsql as $$
declare
  t      regclass;
  o      uuid := prueba.id(e);
  n      bigint;
  v_col  text;
  donde  text;
  v_fila jsonb;
begin
  for t in select x from prueba.tablas() x where (select relkind from pg_class where oid = x) = 'r' loop
    objeto := t::text;
    if t = 'storage.objects'::regclass then donde := format('name like %L', o || '/%');
    elsif t = 'organizaciones'::regclass then donde := format('id = %L', o);
    elsif exists (select 1 from pg_attribute where attrelid = t and attname = 'org_id' and not attisdropped) then donde := format('org_id = %L', o);
    else continue; end if;
    select quote_ident(attname) into v_col from pg_attribute
     where attrelid = t and attnum > 0 and not attisdropped and attgenerated = '' and attidentity = ''
     order by has_column_privilege('authenticated', t, attname, 'UPDATE') desc, attnum limit 1;
    foreach operacion in array array['update','delete','insert'] loop
      -- Copiar la ficha es dar de alta otra empresa, y eso el socio sí puede.
      continue when operacion = 'insert' and t = 'organizaciones'::regclass;
      begin
        if operacion = 'insert' then
          v_fila := prueba.muestra(t, o);
          if v_fila is null then raise exception '0' using errcode = 'ZZ001'; end if;
          execute format('insert into %s (%s) select %s from jsonb_populate_record(null::%s, $1)',
                         t, prueba.columnas(t), prueba.columnas(t), t) using v_fila;
        else
          execute case operacion when 'update' then format('update %s set %s = %s where %s', t, v_col, v_col, donde)
                                 else format('delete from %s where %s', t, donde) end;
        end if;
        get diagnostics n = row_count;
        raise exception '%', n using errcode = 'ZZ001';
      exception when sqlstate 'ZZ001' then resultado := sqlerrm;
                when others           then resultado := '0'; end;
      if resultado <> '0' then return next; end if;
    end loop;
  end loop;
end $$;

create function prueba.lo_que_alcanza(p_clave text, e text) returns text language sql as $$
  select prueba.ve(p_clave, 'aal2', format('select coalesce(string_agg(objeto || ''='' || n, '','' order by objeto), ''nada'') from prueba.alcanza(%L) where n > 0', e)) $$;
create function prueba.lo_que_alcanza_aal1(p_clave text, e text) returns text language sql as $$
  select prueba.ve(p_clave, 'aal1', format('select coalesce(string_agg(objeto || ''='' || n, '','' order by objeto), ''nada'') from prueba.alcanza(%L) where n > 0', e)) $$;
-- Cuántos archivos de esa empresa ve al pedirle a Storage esa operación.
create function prueba.archivos(p_clave text, e text, p_operacion text) returns text language plpgsql as $$
declare v text;
begin
  perform set_config('storage.operation', p_operacion, false);
  v := prueba.ve(p_clave, 'aal2', format('select count(*)::text from storage.objects where name like %L', prueba.id(e) || '/%'));
  perform set_config('storage.operation', '', false);
  return v;
end $$;
create function prueba.lo_que_escribe(p_clave text, e text) returns text language sql as $$
  select prueba.ve(p_clave, 'aal2', format('select coalesce(string_agg(objeto || '' '' || operacion || ''='' || resultado, '','' order by objeto), ''nada'') from prueba.escribe(%L)', e)) $$;

-- Con la llave de servicio, como /api/users.
create function prueba.servicio(p_sql text) returns text language plpgsql as $$
declare v text;
begin
  perform set_config('request.jwt.claims', '{"role":"service_role"}', false), set_config('role', 'service_role', false);
  begin
    execute p_sql into v;
  exception when others then v := sqlstate || ' ' || sqlerrm; end;
  perform prueba.salir();
  return v;
end $$;

-- Lo intenta esa persona (o `service_role`) y tiene que fallar por ese motivo.
create function prueba.rechaza(p_nombre text, p_clave text, p_aal text, p_sql text, p_motivo text) returns text language plpgsql as $$
declare v text := case when p_clave = 'service_role' then prueba.servicio(p_sql) else prueba.ve(p_clave, p_aal, p_sql) end;
begin
  return case when v ~ ('^[0-9A-Z]{5} .*(' || p_motivo || ')') then 'OK    ' else 'FALLA ' end || p_nombre || '  [' || left(coalesce(v, 'sin error'), 90) || ']';
end $$;

-- Lo que una persona del cliente recibe de las diez consultas de T33.
create function prueba.consultas(p_filtro text) returns text language sql as $$
  select string_agg(p.clave || ' ' || a.aal || ' ' || f || ' ' || prueba.lista(p.clave, a.aal, f), E'\n' order by p.clave, a.aal, f)
    from prueba.personas p, (values ('aal1'), ('aal2')) a(aal),
         unnest(array['cliente_mi_acceso','cliente_avance','cliente_hallazgos','cliente_acciones','cliente_vencimientos',
                      'cliente_semaforo_nom','cliente_visitas','cliente_documentos','cliente_informes','cliente_dc3_pendientes']) f
   where p.clave like p_filtro $$;

grant select on all tables in schema prueba to authenticated, service_role;
grant execute on all functions in schema prueba to anon, authenticated, service_role;
