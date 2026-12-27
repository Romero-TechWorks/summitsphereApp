-- El sondeo: qué puede hacer una persona con CADA tabla, vista y Storage [F06·B1].
-- Recorre el catálogo: una tabla nueva entra sola. Nada queda escrito: cada
-- intento corre en un subbloque que se deshace.
\set ON_ERROR_STOP 1

create table prueba.corte as select max(id) as audit_id from public.audit_logs;

create function prueba.tablas() returns setof regclass language sql stable as $$
  select c.oid::regclass from pg_class c
   where (c.relnamespace = 'public'::regnamespace and c.relkind in ('r','v')) or c.oid = 'storage.objects'::regclass
   order by c.oid::regclass::text
$$;

create function prueba.columnas(t regclass) returns text language sql stable as $$
  select string_agg(quote_ident(attname), ', ' order by attnum) from pg_attribute
   where attrelid = t and attnum > 0 and not attisdropped and attgenerated = '' and attidentity = ''
$$;

-- Una fila real de esa empresa (o del catálogo), con id nuevo. DEFINER: el que
-- sondea no la puede leer, y de eso se trata.
create function prueba.muestra(t regclass, p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v      jsonb;
  cuando text := '';
begin
  if t = 'usuarios_organizaciones'::regclass then
    cuando := format(' and usuario_id = %L', prueba.id('consultor'));
  end if;
  if t = 'storage.objects'::regclass then
    cuando := format(' and name like %L', p_org || '/%');
  elsif t = 'organizaciones'::regclass then
    cuando := format(' and id = %L', p_org);
  elsif exists (select 1 from pg_attribute where attrelid = t and attname = 'org_id') then
    cuando := cuando || format(' and org_id = %L', p_org);
  end if;
  execute format('select to_jsonb(x) from %s x where true %s order by to_jsonb(x)::text limit 1', t, cuando) into v;
  if v ? 'id' and exists (select 1 from pg_attribute where attrelid = t and attname = 'id' and atttypid = 'uuid'::regtype) then
    v := v || jsonb_build_object('id', gen_random_uuid());
  end if;
  return v;
end $$;

create function prueba.sondear() returns table (tabla text, operacion text, resultado text) language plpgsql as $$
declare
  t      regclass;
  n      bigint;
  v_col  text;
  v_fila jsonb;
  e      text;
begin
  for t in select prueba.tablas() loop
    tabla := t::text;

    operacion := 'select';
    begin
      -- La bitácora crece con la propia migración: se compara lo que ya existía.
      if t = 'public.audit_logs'::regclass then
        execute 'select count(*) from public.audit_logs where id <= (select audit_id from prueba.corte)' into n;
      else
        execute format('select count(*) from %s', t) into n;
      end if;
      resultado := n;
    exception when others then resultado := sqlstate; end;
    return next;

    continue when (select relkind from pg_class where oid = t) = 'v';

    select quote_ident(attname) into v_col from pg_attribute
     where attrelid = t and attnum > 0 and not attisdropped and attgenerated = '' and attidentity = ''
     order by has_column_privilege('authenticated', t, attname, 'UPDATE') desc, attnum limit 1;
    foreach operacion in array array['update','delete'] loop
      begin
        execute case operacion when 'update' then format('update %s set %s = %s', t, v_col, v_col)
                               else format('delete from %s', t) end;
        get diagnostics n = row_count;
        raise exception '%', n using errcode = 'ZZ001';
      exception when sqlstate 'ZZ001' then resultado := sqlerrm;
                when others           then resultado := sqlstate; end;
      return next;
    end loop;

    foreach e in array array['A','B','D'] loop
      operacion := 'insert ' || e;
      v_fila := prueba.muestra(t, prueba.id(e));
      begin
        if v_fila is null then raise exception 'sin muestra' using errcode = 'ZZ002'; end if;
        execute format('insert into %s (%s) select %s from jsonb_populate_record(null::%s, $1)',
                       t, prueba.columnas(t), prueba.columnas(t), t) using v_fila;
        raise exception 'entra' using errcode = 'ZZ001';
      exception when sqlstate 'ZZ001' or sqlstate 'ZZ002' then resultado := sqlerrm;
                when others                               then resultado := sqlstate; end;
      return next;
    end loop;
  end loop;

  tabla := 'buscar_global()'; operacion := 'select';
  select count(*) into n from public.buscar_global('emitido vigente'::text, 100);
  resultado := n;
  return next;
  select count(*) into n from public.buscar_global('empresa', 100);
  operacion := 'select 2'; resultado := n;
  return next;
end $$;

-- Ponerse en el lugar de alguien, como lo hace PostgREST.
create function prueba.como(p_clave text, p_aal text default 'aal2') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', prueba.id(p_clave)::text, false),
          set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', prueba.id(p_clave), 'aal', p_aal)::text, false);
  perform set_config('role', 'authenticated', false);
end $$;
create function prueba.salir() returns void language plpgsql as $$
begin
  perform set_config('role', 'none', false);
  perform set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claims', '', false);
end $$;

create function prueba.sondeo_de(p_clave text) returns table (quien text, tabla text, operacion text, resultado text)
language plpgsql as $$
declare
  filas jsonb;
begin
  perform prueba.como(p_clave);
  select jsonb_agg(to_jsonb(s)) into filas from prueba.sondear() s;
  perform prueba.salir();
  return query select p_clave, f ->> 'tabla', f ->> 'operacion', f ->> 'resultado' from jsonb_array_elements(filas) f;
end $$;

-- Lo que devuelve una consulta de UN valor corrida por esa persona, o su sqlstate.
create function prueba.ve(p_clave text, p_aal text, p_sql text) returns text language plpgsql as $$
declare
  v text;
begin
  perform prueba.como(p_clave, p_aal);
  begin
    execute p_sql into v;
  exception when others then v := sqlstate || ' ' || sqlerrm; end;
  perform prueba.salir();
  return v;
end $$;

grant usage on schema prueba to anon, authenticated, service_role;
grant select on all tables in schema prueba to authenticated;
grant execute on all functions in schema prueba to anon, authenticated, service_role;
