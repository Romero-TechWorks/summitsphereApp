-- La baja, el alta y el cambio de una fila de esa tabla, y si cada uno dejó su renglón
-- exacto en la bitácora [F06·B1 · T36]. La llama scripts/verificar_aislamiento.mjs dentro
-- de una transacción que se deshace. Corre como postgres, después de las migraciones.
\set ON_ERROR_STOP 1

-- Se borra una fila que ya existe y se vuelve a meter: así no choca con ningún código
-- único. Luego se cambia CADA columna que se deje. `p_apaga`: los candados que impiden
-- borrar esa tabla; el rastro se comprueba sin ellos. `p_quien`: una persona sembrada, o
-- `service_role`, que no trae sesión y deja el autor vacío. `p_cual`: con cuáles filas, si
-- la bitácora no las anota todas igual.
-- ⚠️ Las filas van por su contenido y no por su `id`: hay `id` al azar, y cada corrida
-- probaría otra fila.
create function prueba.rastro(t regclass, p_org uuid, p_apaga text[], p_quien text, p_cual text default 'true') returns jsonb
language plpgsql set search_path = public as $$
declare
  autor   uuid  := case when p_quien <> 'service_role' then prueba.id(p_quien) end;
  tiene   boolean := exists (select 1 from pg_attribute where attrelid = t and attname = 'org_id');
  cols    text  := prueba.columnas(t);
  mal     jsonb := '[]';
  bien    jsonb := '{"DELETE":0,"INSERT":0,"UPDATE":0}';
  motivo  text  := 'no hay filas';
  fila    jsonb;
  f       jsonb;
  u       jsonb;
  m       bigint;
  c       record;
  valor   text;
  x       text;
  n       int;
begin
  perform set_config('request.jwt.claim.sub', coalesce(autor::text, ''), true),
          set_config('request.jwt.claims', case when autor is null then '{"role":"service_role"}' else json_build_object('role', 'authenticated', 'sub', autor, 'aal', 'aal2')::text end, true);
  foreach x in array p_apaga loop execute format('alter table %s disable trigger %I', t, x); end loop;

  <<filas>>
  for fila in execute format('select to_jsonb(x) from %s x where (%s) %s order by (to_jsonb(x) - ''id'')::text, to_jsonb(x)::text', t, p_cual, case when tiene then format('and org_id = %L', p_org) else '' end) loop
    begin
      m := (select max(id) from audit_logs);
      execute format('delete from %s x where to_jsonb(x) = $1', t) using fila;
      get diagnostics n = row_count;
      if n <> 1 then raise exception 'no se dejó borrar'; end if;
      x := prueba.renglon(t, 'DELETE', m, autor, fila, null);
      m := (select max(id) from audit_logs);
      execute format('insert into %1$s (%2$s) select %2$s from jsonb_populate_record(null::%1$s, $1) returning to_jsonb(%3$I)', t, cols, (select relname from pg_class where oid = t))
         into f using fila;
      valor := prueba.renglon(t, 'INSERT', m, autor, null, f);
    exception when others then motivo := sqlerrm; continue filas; end;

    if x is null then bien := jsonb_set(bien, '{DELETE}', '1'); else mal := mal || to_jsonb('la baja: ' || x); end if;
    if valor is null then bien := jsonb_set(bien, '{INSERT}', '1'); else mal := mal || to_jsonb('el alta: ' || valor); end if;

    for c in select a.attname, a.atttypid::regtype::text as tipo, y.typcategory as cat from pg_attribute a join pg_type y on y.oid = a.atttypid
              where a.attrelid = t and a.attnum > 0 and not a.attisdropped and a.attgenerated = '' and a.attidentity = '' and a.attname not in ('id', 'org_id', 'actualizado_en') order by a.attnum loop
      -- Otro valor de su tipo; si un `check` no lo acepta, el que tenga otra fila; o nada.
      foreach valor in array array[
          case c.cat when 'S' then format('coalesce(x.%I, '''') || ''x''', c.attname) when 'N' then format('coalesce(x.%I, 0) + 1', c.attname)
                     when 'D' then format('coalesce(x.%I, now()::%s) + interval ''1 day''', c.attname, c.tipo) when 'B' then format('not coalesce(x.%I, false)', c.attname) else 'null' end,
          format('(select y.%1$I from %2$s y where y.%1$I is distinct from x.%1$I order by y.%1$I::text limit 1)', c.attname, t), 'null'] loop
        begin
          m := (select max(id) from audit_logs);
          execute format('update %s x set %I = (%s)::%s where to_jsonb(x) = $1 returning to_jsonb(x)', t, c.attname, valor, c.tipo) into u using f;
          -- Si el cambio se la lleva a otra empresa, son dos renglones: lo prueba «mudanzas».
          if u is null or u -> c.attname is not distinct from f -> c.attname or u -> 'org_id' is distinct from f -> 'org_id' then raise exception 'sin cambio'; end if;
          x := prueba.renglon(t, 'UPDATE', m, autor, f, u);
          if x is null then bien := jsonb_set(bien, '{UPDATE}', to_jsonb((bien ->> 'UPDATE')::int + 1)); else mal := mal || to_jsonb(format('el cambio de %s: %s', c.attname, x)); end if;
          raise exception 'deshacer' using errcode = 'ZZ002';
        exception when sqlstate 'ZZ002' then exit;
                  when others then null; end;
      end loop;
    end loop;
    -- Una versión aprobada, por ejemplo, no se deja cambiar: se sigue con otra fila.
    if bien ->> 'UPDATE' <> '0' or mal <> '[]' then return jsonb_build_object('bien', bien, 'mal', mal); end if;
    motivo := 'ninguna fila se dejó cambiar';
  end loop;
  return jsonb_build_object('bien', bien, 'mal', mal, 'motivo', motivo);
end $$;

-- Lo que la bitácora debe guardar de una fila. Del teléfono de aviso de un cliente, sólo de
-- quién es y si está activo; si cambia de dueño, basta con que uno de los dos sea cliente.
create function prueba.anotado(t regclass, p_fila jsonb, p_otra jsonb) returns jsonb
language sql set search_path = public as $$
  select case when p_fila is not null and t = 'push_suscripciones'::regclass
                   and exists (select 1 from usuarios u where u.rol = 'cliente' and u.id::text in (p_fila ->> 'usuario_id', p_otra ->> 'usuario_id'))
              then jsonb_build_object('id', p_fila -> 'id', 'usuario_id', p_fila -> 'usuario_id', 'activa', p_fila -> 'activa')
              else p_fila end
$$;

-- Nulo si hay UN renglón con esa operación, su autor, su empresa y la fila exacta de antes
-- y de después. Si no, qué hay.
create function prueba.renglon(t regclass, p_op text, p_desde bigint, p_autor uuid, p_antes jsonb, p_despues jsonb) returns text
language plpgsql set search_path = public as $$
declare
  fila  jsonb := coalesce(p_despues, p_antes);
  -- La de lectores de la Guía I se anota sin empresa, a propósito.
  o     text  := case t::text when 'organizaciones' then fila ->> 'id' when 'cuest_lectores_gr1' then null else fila ->> 'org_id' end;
  n     int;
  otros text;
  v_antes   jsonb := prueba.anotado(t, p_antes, p_despues);
  v_despues jsonb := prueba.anotado(t, p_despues, p_antes);
begin
  p_antes := v_antes; p_despues := v_despues;
  select count(*) filter (where antes is not distinct from p_antes and despues is not distinct from p_despues and usuario_id is not distinct from p_autor
                            and org_id is not distinct from o::uuid and registro_id is not distinct from fila ->> 'id'),
         string_agg(format('antes %s, después %s, autor %s, empresa %s', case when antes is null then 'vacío' when antes = p_antes then 'bien' else 'distinto' end,
                           case when despues is null then 'vacío' when despues = p_despues then 'bien' else 'distinto' end,
                           case when usuario_id is not distinct from p_autor then 'bien' else 'mal' end, case when org_id is not distinct from o::uuid then 'bien' else 'mal' end), '; ')
    into n, otros
    from audit_logs where id > p_desde and tabla = t::text and operacion = p_op;
  return case when n = 1 then null when otros is null then 'no deja renglón' else n || ' renglones correctos (' || left(otros, 120) || ')' end;
end $$;

-- Cambia de una vez todo lo que el historial de un hallazgo vigila, como esa persona o como
-- `service_role`, y dice qué campos dejaron UN renglón exacto: su empresa, su autor, lo de
-- antes y lo de después. La llama scripts/verificar_aislamiento.mjs, y se deshace.
create function prueba.historial(p_quien text, p_cambio text) returns text
language plpgsql set search_path = public as $$
declare
  h     uuid := prueba.id('A:h:suelto');
  autor uuid := case when p_quien <> 'service_role' then prueba.id(p_quien) end;
  a     jsonb := (select to_jsonb(x) from hallazgos x where id = h);
  d     jsonb;
  v     text;
  viejos uuid[] := array(select id from hallazgos_historial where hallazgo_id = h);
begin
  p_cambio := format('update public.hallazgos set %s where id = %L returning ''cambió''', p_cambio, h);
  v := case when autor is null then prueba.servicio(p_cambio) else prueba.ve(p_quien, 'aal2', p_cambio) end;
  if v is distinct from 'cambió' then return 'no se dejó cambiar: ' || coalesce(v, 'cero filas'); end if;
  d := (select to_jsonb(x) from hallazgos x where id = h);
  return (select string_agg(campo, ', ' order by campo) from (
            select campo from hallazgos_historial x
             where hallazgo_id = h and x.id <> all (viejos) and org_id = prueba.id('A') and hecho_por is not distinct from autor
               and antes is not distinct from a ->> campo and despues is not distinct from d ->> campo and antes is distinct from despues
             group by campo having count(*) = 1) y);
end $$;
