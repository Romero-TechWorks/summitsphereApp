-- ============================================================================
-- F06·B2 · El administrador da de alta y de baja a su gente (T41)  ·  MIGRACIÓN 33
--
-- Summit nombra al administrador de una empresa de plataforma y nada más. Desde aquí, él maneja al
-- resto con las funciones `cliente_*` de la sección C: alta, baja, rol, correo y la bitácora de su gente.
--
-- ⚠️ Ninguna recibe la empresa: sale de la sesión, con `acceso_de_cliente()`. Y todas dan el mismo
-- texto para quien no existe, es de otra empresa o es personal de Summit.
--
-- No hay ruta de API con la llave de servicio: todo cabe en una transacción de la base, como
-- `cambiar_correo_de_acceso()`. Con una ruta, el alta quedaría a medias si se corta, y su renglón en la
-- bitácora saldría sin empresa: lo leería Summit.
--
-- ⚠️ Los bloqueos, en el orden de siempre: persona (`usuarios`), empresa, cuenta (`auth.users`).
--
-- También cierra lo que quedó de T47 y T48 (secciones A y D). Antes de aplicarla, `docs/09`, `G13`.
-- La prueba: `SOLO=gente bash supabase/pruebas/f06_b1/aislamiento.sh`.
-- ============================================================================


-- ═══════════════════════════════════════════════════ A · La bitácora ══

-- La de T35, con dos cambios:
--   · Lo que alguien de una empresa cliente cambia en `usuarios` —la ficha de su gente, o la suya— o en los
--     teléfonos de aviso lleva SU empresa. Esas tablas no tienen `org_id`, y un renglón sin empresa lo lee
--     cualquier socio: en plataforma, Summit vería el nombre y el correo de cada persona que se da de alta.
--   · Del teléfono de un cliente se anota de quién es y si está activo. Ni el aparato, ni su dirección, ni sus
--     llaves: en consultoría, o si quien lo quita es un socio al nombrar administrador, el renglón sí lo lee Summit.
create or replace function public.registrar_bitacora()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_antes    jsonb;
  v_despues  jsonb;
  v_fila     jsonb;
  v_org      uuid;
  v_registro text;
  v_contexto text := nullif(current_setting('app.contexto', true), '');
begin
  if tg_op <> 'INSERT' then v_antes   := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then v_despues := to_jsonb(new); end if;

  -- Si el dueño ya no existe, también se tapa: sólo se deja completo lo que se sabe que es del personal.
  if tg_table_name = 'push_suscripciones' and exists (
       select 1 from (values (v_antes), (v_despues)) f(fila)
        where f.fila is not null
          and not exists (select 1 from public.usuarios u where u.id::text = f.fila ->> 'usuario_id' and u.rol <> 'cliente')) then
    v_antes   := (select jsonb_object_agg(k, v_antes -> k)   from unnest(array['id','usuario_id','activa']) k where v_antes ? k);
    v_despues := (select jsonb_object_agg(k, v_despues -> k) from unnest(array['id','usuario_id','activa']) k where v_despues ? k);
  end if;

  if tg_op = 'UPDATE' and v_antes ->> 'org_id' is distinct from v_despues ->> 'org_id' then
    insert into public.audit_logs
      (tabla, registro_id, operacion, usuario_id, org_id, antes, despues, contexto)
    values
      (tg_table_name, v_antes ->> 'id', tg_op, auth.uid(), (v_antes ->> 'org_id')::uuid, v_antes, null,
       concat_ws(' · ', v_contexto, 'Salió hacia otra organización')),
      (tg_table_name, v_despues ->> 'id', tg_op, auth.uid(), (v_despues ->> 'org_id')::uuid, null, v_despues,
       concat_ws(' · ', v_contexto, 'Entró desde otra organización'));
    return new;
  end if;

  v_fila     := coalesce(v_despues, v_antes);
  v_registro := v_fila ->> 'id';

  -- La organización sale de la propia fila. Las tablas sin `org_id` —usuarios,
  -- config_firma— dejan la columna en null y entonces sólo el socio ve el
  -- registro en /admin?tab=bitacora.
  v_org := nullif(v_fila ->> 'org_id', '')::uuid;
  if tg_table_name = 'organizaciones' then
    v_org := v_registro::uuid;
  elsif tg_table_name in ('usuarios','push_suscripciones') and auth.uid() is not null then
    select uo.org_id into v_org
      from public.usuarios u
      join public.usuarios_organizaciones uo on uo.usuario_id = u.id and uo.rol_cliente is not null
     where u.id = auth.uid() and u.rol = 'cliente';
  end if;

  insert into public.audit_logs
    (tabla, registro_id, operacion, usuario_id, org_id, antes, despues, contexto)
  values
    (tg_table_name, v_registro, tg_op, auth.uid(), v_org, v_antes, v_despues, v_contexto);

  return coalesce(new, old);
end
$$;

-- Con la llave de servicio, por la API sólo entra lo que la app escribe hoy: la nota de `/api/users`
-- (`src/lib/api/usuarios.ts`) y la del panel de cuestionarios (`src/lib/cuestionarios/panelBd.ts`).
-- ⚠️ `motivo_sin_nombrar()`, `cuentas_de_plataforma()` y `cliente_bitacora_gente()` deciden con esta tabla:
-- un renglón inventado sobre asignaciones, cortes o empresas les cambiaría la respuesta. Ninguna de las dos
-- notas lleva empresa, ni `antes`, ni `despues`: con eso no engañan a ninguna de las tres.
-- Si la app estrena otra nota, se agrega aquí.
create or replace function public.impedir_bitacora_inventada()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if public.es_conexion_directa() then
    return new;
  end if;
  if new.org_id is not null or new.antes is not null or new.despues is not null
     or not exists (select 1 from public.usuarios u where u.id = new.usuario_id and u.rol <> 'cliente')
     or not coalesce(
          (new.tabla = 'usuarios' and new.operacion in ('INSERT','UPDATE') and pg_input_is_valid(new.registro_id, 'uuid')
             and new.contexto ~ '^(Alta de|Reactivación de|Baja de|Contraseña temporal nueva para) .+ — por .+$')
          or (new.tabla = 'cuest_aplicaciones' and new.operacion in ('INSERT','UPDATE','DELETE')
             and new.contexto like 'Cuestionarios: %'), false) then
    raise exception 'La bitácora la escribe la base: ese renglón no se puede agregar' using errcode = '42501';
  end if;
  new.creado_en := now();
  return new;
end
$$;

-- `current_user` es `postgres` dentro de las funciones de la base, y `service_role` por la API.
create trigger bitacora_inventada
  before insert on public.audit_logs
  for each row
  when (current_user <> 'postgres')
  execute function public.impedir_bitacora_inventada();

-- La de T24, más la segunda parte: quien ya no está en la empresa sigue contando, aunque su cuenta exista.
-- Antes, al quitarlo volvían a leerse sus inicios de sesión y su teléfono. ⚠️ También si después entró a una de
-- consultoría: no se separa lo de antes de lo de después, y se queda aparte todo.
create or replace function public.cuentas_de_plataforma()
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
     and not exists (select 1 from public.usuarios u where u.id::text = l.despues ->> 'usuario_id' and u.rol <> 'cliente')
$$;


-- ═══════════════════════════════════════════ B · Lo que usan las de abajo ══

-- INTERNA. ¿Esa cuenta es gente de esa empresa? Nunca alguien de Summit, ni quien está en dos empresas:
-- eso sólo pudo quedar de antes de F06·B1, y lo corrige Summit.
create or replace function public.es_gente_de(p_cuenta uuid, p_org uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
      from public.usuarios_organizaciones uo
      join public.usuarios u       on u.id = uo.usuario_id
      join public.organizaciones o on o.id = uo.org_id
     where uo.usuario_id = p_cuenta and uo.org_id = p_org
       and u.rol = 'cliente' and u.es_dev = o.es_demo
       and not exists (select 1 from public.usuarios_organizaciones x where x.usuario_id = p_cuenta and x.org_id <> p_org))
$$;

-- INTERNA. ¿Administra o administró esa empresa? Se busca en la bitácora: si sólo se viera el rol de hoy, un
-- administrador le quitaría el rol a otro, le cambiaría el correo y se lo devolvería.
create or replace function public.ha_sido_administrador(p_cuenta uuid, p_org uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.usuarios_organizaciones uo
                  where uo.usuario_id = p_cuenta and uo.org_id = p_org and uo.rol_cliente = 'administrador')
      or exists (select 1 from public.audit_logs l
                  where l.org_id = p_org and l.tabla = 'usuarios_organizaciones'
                    and ((l.antes ->> 'usuario_id' = p_cuenta::text and l.antes ->> 'rol_cliente' = 'administrador')
                      or (l.despues ->> 'usuario_id' = p_cuenta::text and l.despues ->> 'rol_cliente' = 'administrador')))
$$;

-- INTERNA. La empresa que administra quien llama, o un error. Con `p_cuenta`, además bloquea a esa
-- persona y a la empresa, y vuelve a mirar las dos cosas: la segunda de dos operaciones a la vez espera aquí y
-- ya ve lo que hizo la primera.
-- ⚠️ De esto depende que la empresa no se quede sin administrador activo: nadie se toca a sí mismo, y
-- quien llama sigue siéndolo después de esperar.
create or replace function public.empresa_para_manejar_gente(p_cuenta uuid default null, p_con_cuenta boolean default true)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_org uuid;
begin
  select acc.org_id into v_org from public.acceso_de_cliente() acc
   where acc.rol_cliente = 'administrador' and not acc.falta_segundo_factor;
  if v_org is null then
    raise exception 'Sólo el administrador de la empresa, con su segundo factor, maneja a su gente' using errcode = '42501';
  end if;

  if p_con_cuenta then
    if p_cuenta = auth.uid() then
      raise exception 'Tu propia cuenta no la puedes cambiar tú' using errcode = '42501';
    end if;
    -- Antes de bloquear: que nadie de fuera pueda detener una cuenta ajena.
    if not public.es_gente_de(p_cuenta, v_org) then
      raise exception 'Esa persona no está en tu empresa' using errcode = '23514';
    end if;
    perform 1 from public.usuarios u where u.id = p_cuenta for no key update;
  end if;
  perform 1 from public.organizaciones o where o.id = v_org for no key update;

  if not exists (select 1 from public.acceso_de_cliente() acc
                  where acc.org_id = v_org and acc.rol_cliente = 'administrador' and not acc.falta_segundo_factor) then
    raise exception 'Ya no eres administrador de la empresa' using errcode = '42501';
  end if;
  if p_con_cuenta and not public.es_gente_de(p_cuenta, v_org) then
    raise exception 'Esa persona no está en tu empresa' using errcode = '23514';
  end if;
  return v_org;
end
$$;

-- INTERNA. Cierra las sesiones de una cuenta y anula sus ligas, también lo que Auth tenga a medias. Conserva la
-- contraseña y el segundo factor. ⚠️ Quien la llama ya bloqueó a la persona y su renglón de `auth.users`.
-- Es la misma lista que en `cambiar_correo_de_acceso()`: si una cambia, la otra también.
create or replace function public.cerrar_sesiones(p_cuenta uuid)
returns void
language plpgsql security definer set search_path = public
-- Si el dueño no pudiera saltarse el RLS de `auth`, borraría cero filas sin avisar. Con esto da error.
set row_security = off
as $$
begin
  update auth.users
     set confirmation_token = '', recovery_token = '', reauthentication_token = '',
         email_change = '', email_change_token_new = '', email_change_token_current = '', email_change_confirm_status = 0
   where id = p_cuenta;
  delete from auth.one_time_tokens where user_id = p_cuenta;
  delete from auth.flow_state      where user_id = p_cuenta;
  delete from auth.refresh_tokens  where user_id = p_cuenta::text;
  delete from auth.sessions        where user_id = p_cuenta;
  if to_regclass('auth.oauth_authorizations') is not null then
    delete from auth.oauth_authorizations where user_id = p_cuenta;
  end if;
  insert into public.correos_cambiados (usuario_id, desde) values (p_cuenta, null)
  on conflict (usuario_id) do update set desde = null;
end
$$;


-- ═══════════════════════════════════ C · Lo que hace el administrador ══

-- Su gente, con el correo con el que entra cada quien, que es el que hay que confirmar.
create or replace function public.cliente_gente()
returns table (cuenta uuid, nombre text, correo text, rol_cliente text, activo boolean, cortada boolean,
               sin_contrasena boolean, soy_yo boolean, puede_correo boolean)
language sql stable security definer set search_path = public
as $$
  select u.id, u.nombre, a.email::text, uo.rol_cliente, u.activo, public.acceso_cortado(u.id),
         coalesce(a.encrypted_password, '') = '', u.id = auth.uid(),
         o.tipo_servicio = 'plataforma' and not public.ha_sido_administrador(u.id, o.id)
    from public.acceso_de_cliente() acc
    join public.organizaciones o           on o.id = acc.org_id
    join public.usuarios_organizaciones uo on uo.org_id = acc.org_id
    join public.usuarios u                 on u.id = uo.usuario_id
    join auth.users a                      on a.id = u.id
   where acc.rol_cliente = 'administrador' and not acc.falta_segundo_factor
     and public.es_gente_de(u.id, acc.org_id)
   order by u.activo desc, u.nombre, u.id
$$;

-- El alta. La cuenta nace SIN contraseña: la pone su dueño con «Olvidé mi contraseña», y nadie más la conoce.
-- ⚠️ El correo repetido y el mal escrito dan el mismo texto: así el rechazo no confirma que una cuenta exista.
create or replace function public.cliente_dar_de_alta(p_nombre text, p_correo text, p_rol text)
returns uuid
language plpgsql security definer set search_path = public
set row_security = off
as $$
declare
  c_no_sirve constant text := 'No se puede dar de alta con ese correo: revisa que esté bien escrito o usa otro';
  v_contexto text := current_setting('app.contexto', true);
  v_org      uuid := public.empresa_para_manejar_gente(p_con_cuenta => false);
  v_nombre   text := btrim(regexp_replace(coalesce(p_nombre, ''), '\s+', ' ', 'g'));
  v_correo   text := lower(btrim(coalesce(p_correo, '')));
  v_cuenta   uuid := gen_random_uuid();
  v_tipo     text;
  v_demo     boolean;
begin
  if v_nombre = '' or length(v_nombre) > 120 then
    raise exception 'Escribe el nombre de la persona, de hasta 120 letras' using errcode = '22023';
  end if;
  if p_rol is null or p_rol not in ('administrador','responsable','colaborador') then
    raise exception 'Elige qué va a poder hacer esa persona' using errcode = '22023';
  end if;
  if exists (select 1 from auth.users a where lower(a.email) = v_correo and public.es_gente_de(a.id, v_org)) then
    raise exception 'Esa persona ya está en tu lista. Si está dada de baja, reactívala' using errcode = '22023';
  end if;
  if length(v_correo) > 254 or v_correo !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
     or exists (select 1 from auth.users a where lower(a.email) = v_correo)
     or exists (select 1 from public.usuarios u where lower(u.correo) = v_correo) then
    raise exception '%', c_no_sirve using errcode = '22023';
  end if;
  select o.tipo_servicio, o.es_demo into v_tipo, v_demo from public.organizaciones o where o.id = v_org;

  perform set_config('app.contexto', 'Alta por el administrador de la empresa', true);
  begin
    -- Los códigos van vacíos y no nulos: GoTrue no sabe leer una cuenta con ellos en nulo.
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                            confirmation_token, recovery_token, reauthentication_token,
                            email_change, email_change_token_new, email_change_token_current, phone_change, phone_change_token)
    values ('00000000-0000-0000-0000-000000000000', v_cuenta, 'authenticated', 'authenticated', v_correo, '', now(),
            '{"provider":"email","providers":["email"]}', jsonb_build_object('nombre', v_nombre), now(), now(),
            '', '', '', '', '', '', '', '');
  exception when unique_violation then
    -- Alguien más lo tomó entre la revisión y la escritura.
    raise exception '%', c_no_sirve using errcode = '22023';
  end;
  insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
  values (v_cuenta::text, v_cuenta,
          jsonb_build_object('sub', v_cuenta, 'email', v_correo, 'email_verified', true, 'phone_verified', false),
          'email', now(), now());

  -- La ficha la acaba de crear `crear_perfil_usuario()`, con el rol «cliente».
  if v_demo then
    update public.usuarios set es_dev = true where id = v_cuenta;
  end if;
  insert into public.usuarios_organizaciones (usuario_id, org_id, papel, rol_cliente, creado_por)
  values (v_cuenta, v_org, 'lectura', p_rol, auth.uid());
  -- En plataforma, además, la primera contraseña sólo se pone desde la liga que llega a su correo: ni la llave
  -- de servicio puede ponérsela (`impedir_acceso_cortado()`). En consultoría Summit sí da contraseñas temporales.
  if v_tipo = 'plataforma' then
    perform public.levantar_corte(v_cuenta, v_org, 'Alta por el administrador de la empresa');
  end if;
  perform set_config('app.contexto', coalesce(v_contexto, ''), true);
  return v_cuenta;
end
$$;

-- La baja cierra la puerta (`banned_until`, lo mismo que hace `/api/users`), las sesiones y los avisos. No borra
-- nada. El dato deja de leerse en la siguiente consulta: `acceso_de_cliente()` mira `activo` cada vez.
create or replace function public.cliente_dar_de_baja(p_cuenta uuid)
returns void
language plpgsql security definer set search_path = public
set row_security = off
as $$
declare
  v_contexto text := current_setting('app.contexto', true);
begin
  perform public.empresa_para_manejar_gente(p_cuenta);
  if not exists (select 1 from public.usuarios u where u.id = p_cuenta and u.activo) then
    raise exception 'Esa persona ya está dada de baja' using errcode = '22023';
  end if;
  perform 1 from auth.users a where a.id = p_cuenta for update;

  perform set_config('app.contexto', 'Baja por el administrador de la empresa', true);
  update public.usuarios set activo = false where id = p_cuenta;
  delete from public.push_suscripciones where usuario_id = p_cuenta;
  perform set_config('app.contexto', coalesce(v_contexto, ''), true);
  update auth.users set banned_until = now() + interval '100 years', updated_at = now() where id = p_cuenta;
  perform public.cerrar_sesiones(p_cuenta);
end
$$;

-- Vuelve a entrar con su contraseña de siempre. Quien estaba cortada sigue cortada.
create or replace function public.cliente_reactivar(p_cuenta uuid)
returns void
language plpgsql security definer set search_path = public
set row_security = off
as $$
declare
  v_contexto text := current_setting('app.contexto', true);
begin
  perform public.empresa_para_manejar_gente(p_cuenta);
  if not exists (select 1 from public.usuarios u where u.id = p_cuenta and not u.activo) then
    raise exception 'Esa persona ya está activa' using errcode = '22023';
  end if;
  perform 1 from auth.users a where a.id = p_cuenta for update;

  perform set_config('app.contexto', 'Reactivación por el administrador de la empresa', true);
  update public.usuarios set activo = true where id = p_cuenta;
  perform set_config('app.contexto', coalesce(v_contexto, ''), true);
  update auth.users set banned_until = null, updated_at = now() where id = p_cuenta;
  -- Si Summit la dio de baja desde la ficha, sus sesiones siguen ahí: que no revivan.
  perform public.cerrar_sesiones(p_cuenta);
end
$$;

create or replace function public.cliente_cambiar_rol(p_cuenta uuid, p_rol text)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_contexto text := current_setting('app.contexto', true);
  v_org      uuid := public.empresa_para_manejar_gente(p_cuenta);
begin
  if p_rol is null or p_rol not in ('administrador','responsable','colaborador') then
    raise exception 'Elige qué va a poder hacer esa persona' using errcode = '22023';
  end if;
  perform set_config('app.contexto', 'Cambio de rol por el administrador de la empresa', true);
  update public.usuarios_organizaciones set rol_cliente = p_rol
   where usuario_id = p_cuenta and org_id = v_org and rol_cliente is distinct from p_rol;
  if not found then
    raise exception 'Esa persona ya tiene ese rol' using errcode = '22023';
  end if;
  perform set_config('app.contexto', coalesce(v_contexto, ''), true);
end
$$;

-- Con las garantías de `cambiar_correo_de_acceso()`, que sigue siendo la única de Summit.
create or replace function public.cliente_cambiar_correo(p_cuenta uuid, p_correo text)
returns void
language plpgsql security definer set search_path = public
set row_security = off
as $$
declare
  c_no_sirve constant text := 'No se puede usar ese correo: revisa que esté bien escrito o usa otro';
  v_contexto text := current_setting('app.contexto', true);
  v_org      uuid := public.empresa_para_manejar_gente(p_cuenta);
  v_nuevo    text := lower(btrim(coalesce(p_correo, '')));
  v_anterior text;
begin
  if not exists (select 1 from public.organizaciones o where o.id = v_org and o.tipo_servicio = 'plataforma') then
    raise exception 'El correo de acceso de tu gente lo cambia Summit: pídeselo' using errcode = '42501';
  end if;
  if public.ha_sido_administrador(p_cuenta, v_org) then
    raise exception 'El correo de quien administra la empresa, o la administró, no se cambia desde aquí' using errcode = '42501';
  end if;
  select a.email into v_anterior from auth.users a where a.id = p_cuenta for update;
  if v_nuevo = lower(v_anterior) then
    raise exception 'Ése ya es su correo de acceso' using errcode = '22023';
  end if;
  if length(v_nuevo) > 254 or v_nuevo !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
     or exists (select 1 from auth.users a where lower(a.email) = v_nuevo)
     or exists (select 1 from public.usuarios u where lower(u.correo) = v_nuevo and u.id <> p_cuenta) then
    raise exception '%', c_no_sirve using errcode = '22023';
  end if;

  begin
    update auth.users set email = v_nuevo, email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now() where id = p_cuenta;
  exception when unique_violation then
    raise exception '%', c_no_sirve using errcode = '22023';
  end;
  update auth.identities set identity_data = identity_data || jsonb_build_object('email', v_nuevo), updated_at = now()
   where user_id = p_cuenta and provider = 'email';
  perform public.cerrar_sesiones(p_cuenta);

  -- El anterior sale del correo de ACCESO, que la ficha podía no tener.
  perform set_config('app.contexto', format('Correo de acceso: de %s a %s', v_anterior, v_nuevo), true);
  update public.usuarios set correo = v_nuevo where id = p_cuenta;
  perform set_config('app.contexto', coalesce(v_contexto, ''), true);
end
$$;

-- La bitácora de su gente: los últimos 200 movimientos, sin la fila entera. Se traduce en la pantalla.
-- ⚠️ Lo que cambia Summit en la ficha de alguien no trae empresa. Sale sólo de quien hoy está aquí, y sólo desde que
-- entró: lo de antes puede ser de otra empresa.
-- ⚠️ Quién lo hizo se decide con la ficha que tenía EN ESE MOMENTO, que está en la bitácora. Con la de hoy, de quien se
-- fue saldría un nombre que otra empresa le cambió; y al volverse personal, lo suyo saldría firmado por Summit.
create or replace function public.cliente_bitacora_gente()
returns table (id bigint, cuando timestamptz, hecho text, persona text, autor text, antes text, despues text)
language sql stable security definer set search_path = public
as $$
  with mia as (
    select acc.org_id from public.acceso_de_cliente() acc
     where acc.rol_cliente = 'administrador' and not acc.falta_segundo_factor
  ), gente as (
    select uo.usuario_id, (select max(l.id) from public.audit_logs l
                            where l.org_id = mia.org_id and l.tabla = 'usuarios_organizaciones'
                              and l.antes is null and l.despues ->> 'usuario_id' = uo.usuario_id::text) as desde
      from mia join public.usuarios_organizaciones uo on uo.org_id = mia.org_id
     where public.es_gente_de(uo.usuario_id, mia.org_id)
  ), renglones as (
    select l.*, coalesce(case when l.tabla = 'usuarios' then l.registro_id end, l.despues ->> 'usuario_id', l.antes ->> 'usuario_id') as quien
      from mia join public.audit_logs l on l.org_id = mia.org_id
     where l.tabla in ('usuarios','usuarios_organizaciones','accesos_cortados')
    union all
    select l.*, l.registro_id
      from gente g join public.audit_logs l on l.tabla = 'usuarios' and l.registro_id = g.usuario_id::text and l.org_id is null and l.id > g.desde
  ), hechos as (
    select r.id, r.creado_en, r.usuario_id, r.quien, r.antes, r.despues, h.hecho, h.campo
      from renglones r
      cross join lateral (
        select 'alta', 'rol_cliente' where r.tabla = 'usuarios_organizaciones' and r.antes is null
        union all select 'salida', 'rol_cliente' where r.tabla = 'usuarios_organizaciones' and r.despues is null
        union all select 'rol', 'rol_cliente' where r.tabla = 'usuarios_organizaciones' and r.antes ->> 'rol_cliente' is distinct from r.despues ->> 'rol_cliente' and r.antes is not null and r.despues is not null
        union all select 'corte', null where r.tabla = 'accesos_cortados' and r.despues ->> 'levantado_en' is null and r.despues is not null
        -- El renglón que deja el alta no es otra cosa: es el alta.
        union all select 'devuelto', null where r.tabla = 'accesos_cortados' and r.despues ->> 'levantado_en' is not null and r.contexto is distinct from 'Alta por el administrador de la empresa'
        union all select case when r.despues ->> 'activo' = 'true' then 'reactivacion' else 'baja' end, null
          where r.tabla = 'usuarios' and r.operacion = 'UPDATE' and r.antes ->> 'activo' is distinct from r.despues ->> 'activo'
        union all select c, c from unnest(array['correo','nombre']) c
          where r.tabla = 'usuarios' and r.operacion = 'UPDATE' and r.antes ->> c is distinct from r.despues ->> c
      ) h(hecho, campo)
  ), ultimos as (
    select h.* from hechos h order by h.id desc, h.hecho limit 200
  )
  select h.id, h.creado_en, h.hecho,
         -- El nombre de hoy sólo si sigue aquí. De quien se fue, el que quedó en un renglón de esta empresa.
         coalesce((select u.nombre from gente g join public.usuarios u on u.id = g.usuario_id where g.usuario_id::text = h.quien),
                  (select coalesce(r.despues, r.antes) ->> 'nombre' from renglones r where r.tabla = 'usuarios' and r.quien = h.quien order by r.id desc limit 1)),
         -- Quien no era de una empresa es Summit, o la consola de Summit.
         case when h.usuario_id is null or coalesce(entonces.rol, hoy.rol) <> 'cliente' then 'Summit'
              when exists (select 1 from gente g where g.usuario_id = h.usuario_id) then hoy.nombre
              else coalesce(entonces.nombre, 'Alguien que ya no está') end,
         h.antes ->> h.campo, h.despues ->> h.campo
    from ultimos h
    left join public.usuarios hoy on hoy.id = h.usuario_id
    -- La última ficha anterior; si no hay, lo que decía antes de su primer cambio.
    left join lateral (
      select f.fila ->> 'rol' as rol, f.fila ->> 'nombre' as nombre
        from ((select 1 as orden, coalesce(l.despues, l.antes) as fila from public.audit_logs l
                where l.tabla = 'usuarios' and l.registro_id = h.usuario_id::text and l.id < h.id and coalesce(l.despues, l.antes) is not null
                order by l.id desc limit 1)
              union all
              (select 2, l.antes from public.audit_logs l
                where l.tabla = 'usuarios' and l.registro_id = h.usuario_id::text and l.id >= h.id and l.antes is not null
                order by l.id limit 1)) f
       order by f.orden limit 1) entonces on true
   order by h.id desc, h.hecho
$$;


-- ═══════════════════════════════════════════════════ D · Los candados ══

-- El de T48, más el caso del administrador: a su gente la asigna y le cambia el rol él. ⚠️ Por la API no entra
-- aquí nadie que no sea socio (`usuarios_organizaciones_insert` y `_update`): esto lo alcanzan sólo
-- `cliente_dar_de_alta()` y `cliente_cambiar_rol()`.
create or replace function public.proteger_asignacion_de_plataforma()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_orgs   uuid[];
  v_motivo text;
begin
  if public.es_conexion_directa() then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  if tg_op <> 'INSERT' then v_orgs := array[old.org_id]; end if;
  if tg_op <> 'DELETE' then v_orgs := v_orgs || new.org_id; end if;

  -- ⚠️ El bloqueo pone en fila a dos altas simultáneas, y a un alta con el cambio de
  -- tipo: la segunda espera y vuelve a leer.
  perform 1 from public.organizaciones o where o.id = any (v_orgs) order by o.id for no key update;

  if not exists (select 1 from public.organizaciones o
                  where o.id = any (v_orgs) and o.tipo_servicio = 'plataforma') then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    raise exception 'En una empresa de plataforma, Summit no quita asignaciones' using errcode = '42501';
  end if;

  if tg_op = 'UPDATE' and new.usuario_id = old.usuario_id and new.org_id = old.org_id then
    -- `sellar_papel_de_cliente()` baja el papel de quien pasa a cliente. Aquí el papel
    -- no abre nada, y sin esta salida no se le podría cambiar el rol.
    if new.papel = 'lectura'
       and new.rol_cliente is not distinct from old.rol_cliente
       and new.contacto_id is not distinct from old.contacto_id then
      return new;
    end if;
  end if;

  if (tg_op = 'INSERT' or (new.usuario_id = old.usuario_id and new.org_id = old.org_id))
     and new.rol_cliente is not null and new.usuario_id is distinct from auth.uid()
     and exists (select 1 from public.acceso_de_cliente() acc
                  where acc.org_id = new.org_id and acc.rol_cliente = 'administrador' and not acc.falta_segundo_factor) then
    return new;
  end if;

  if new.rol_cliente = 'administrador'
     and public.es_socio()
     and (tg_op = 'INSERT' or (new.usuario_id = old.usuario_id and new.org_id = old.org_id)) then
    v_motivo := public.motivo_sin_nombrar(new.org_id);
    if v_motivo is not null then
      raise exception '%', v_motivo using errcode = '42501';
    end if;
    return new;
  end if;

  raise exception 'En una empresa de plataforma, Summit sólo nombra al primer administrador'
    using errcode = '42501';
end
$$;

-- `proteger_rol_usuario()` sigue igual, pero sólo mira lo que llega por la API. Dentro de una función de la base
-- quien escribe es `postgres`, y ahí decide la función. ⚠️ Toda función que escriba en `usuarios` revisa ella el permiso:
-- la prueba compara cuáles son.
drop trigger usuarios_proteger_rol on public.usuarios;
create trigger usuarios_proteger_rol
  before update on public.usuarios
  for each row
  when (current_user <> 'postgres')
  execute function public.proteger_rol_usuario();

-- El correo de la ficha es el de acceso, y sólo cambia con él. Un socio podía escribirlo por la API y dejar
-- a la vista uno con el que nadie entra. ⚠️ El nombre importa: va después de `usuarios_proteger_rol`.
create or replace function public.impedir_correo_de_la_ficha()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if public.es_conexion_directa() then
    return new;
  end if;
  raise exception 'El correo de una cuenta se cambia con «Cambiar correo de acceso»' using errcode = '42501';
end
$$;

create trigger usuarios_sellar_correo
  before update on public.usuarios
  for each row
  when (new.correo is distinct from old.correo and current_user <> 'postgres')
  execute function public.impedir_correo_de_la_ficha();

-- En plataforma, a quien dio de baja su propia empresa no la reactiva Summit. La última baja trae la empresa sólo
-- si la hizo alguien de ella (`registrar_bitacora()`, arriba).
create or replace function public.impedir_reactivar_a_la_gente()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if not public.es_conexion_directa()
     and exists (select 1 from public.usuarios_organizaciones uo
                   join public.organizaciones o on o.id = uo.org_id and o.tipo_servicio = 'plataforma'
                  where uo.usuario_id = new.id and uo.rol_cliente is not null)
     and (select l.org_id is not null from public.audit_logs l
           where l.tabla = 'usuarios' and l.registro_id = new.id::text and l.operacion = 'UPDATE'
             and l.antes ->> 'activo' = 'true' and l.despues ->> 'activo' = 'false'
           order by l.id desc limit 1) then
    raise exception 'A esta persona la dio de baja su empresa: sólo la reactiva el administrador de ella' using errcode = '42501';
  end if;
  return new;
end
$$;

create trigger usuarios_reactivar
  before update on public.usuarios
  for each row
  when (new.activo and not old.activo and current_user <> 'postgres')
  execute function public.impedir_reactivar_a_la_gente();

-- La de T48, más el bloqueo de Auth: quien no puede entrar no puede responder ni revocar un soporte.
create or replace function public.tiene_administrador_activo(p_org uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
      from public.usuarios_organizaciones uo
      join public.usuarios u       on u.id = uo.usuario_id
      join public.organizaciones o on o.id = uo.org_id
      join auth.users a            on a.id = u.id
     where uo.org_id = p_org
       and uo.rol_cliente = 'administrador'
       and u.activo and u.rol = 'cliente' and u.es_dev = o.es_demo
       and (a.banned_until is null or a.banned_until <= now())
       and not public.acceso_cortado(u.id)
  )
$$;

-- En plataforma, al único administrador activo no lo da de baja nadie desde la app ni por la API, tampoco con la llave
-- de servicio (Charles, 30 dic 2026). Sin él, la empresa se queda sin quien maneje a su gente, y Summit no puede
-- nombrar otro. Para una emergencia queda la consola SQL.
-- ⚠️ La persona ya está bloqueada por su propio cambio; luego la empresa y luego las cuentas. Así una baja o un cambio de rol
-- que esté haciendo el administrador, u otra de Summit, se espera, y aquí se vuelve a mirar quién queda.
create or replace function public.impedir_quedarse_sin_administrador()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_org record;
begin
  if public.es_conexion_directa() then
    return null;
  end if;
  for v_org in
    select o.id, o.tipo_servicio, o.es_demo from public.organizaciones o
     where o.id in (select uo.org_id from public.usuarios_organizaciones uo where uo.usuario_id = new.id and uo.rol_cliente = 'administrador')
     order by o.id for no key update
  loop
    -- Sólo si contaba hasta ahora: a quien sigue cortado sí se le puede dar de baja.
    continue when v_org.tipo_servicio <> 'plataforma' or old.es_dev <> v_org.es_demo or public.acceso_cortado(new.id);
    -- Un bloqueo de Auth a medias en otro administrador también se espera.
    perform 1 from auth.users a
      where a.id in (select uo.usuario_id from public.usuarios_organizaciones uo where uo.org_id = v_org.id and uo.rol_cliente = 'administrador')
        and a.id <> new.id
      order by a.id for share;
    if not public.tiene_administrador_activo(v_org.id) then
      raise exception 'Es el único administrador activo de su empresa: Summit no lo puede dar de baja. Primero, él nombra a otro en «Gente»'
        using errcode = '42501';
    end if;
  end loop;
  return null;
end
$$;

create trigger usuarios_unico_administrador
  after update on public.usuarios
  for each row
  when (old.activo and old.rol = 'cliente' and (not new.activo or new.rol <> old.rol or new.es_dev <> old.es_dev))
  execute function public.impedir_quedarse_sin_administrador();

-- Pasar la EMPRESA a pruebas daría lo mismo: su administrador deja de contar y ya se le podría dar de baja.
-- `sellar_particion()` sólo frena a quien trae sesión; en plataforma no la cambia nadie por la API, tampoco con la llave de
-- servicio. En consultoría sigue igual, y por eso se revisa también al convertir: si la gente quedó del otro lado, la
-- empresa nacería sin que nadie de ella pudiera administrarla, y sólo la consola SQL podría corregirlo.
create or replace function public.impedir_cambio_de_particion_en_plataforma()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if public.es_conexion_directa() then
    return new;
  end if;
  if old.tipo_servicio = 'plataforma' and new.es_demo is distinct from old.es_demo then
    raise exception 'Una empresa de plataforma no entra ni sale de pruebas desde la aplicación' using errcode = '42501';
  end if;
  if old.tipo_servicio <> 'plataforma' and new.tipo_servicio = 'plataforma'
     and exists (select 1 from public.usuarios_organizaciones uo
                   join public.usuarios u on u.id = uo.usuario_id and u.rol = 'cliente'
                  where uo.org_id = new.id and u.es_dev <> new.es_demo) then
    raise exception 'La empresa y su gente no están del mismo lado: una es de pruebas y la otra no. Corrígelo antes de pasarla a plataforma'
      using errcode = '42501';
  end if;
  return new;
end
$$;

-- ⚠️ El nombre importa: va después de `organizaciones_particion`, que contesta primero a quien trae sesión.
create trigger organizaciones_particion_plataforma
  before update on public.organizaciones
  for each row
  when (new.es_demo is distinct from old.es_demo or new.tipo_servicio is distinct from old.tipo_servicio)
  execute function public.impedir_cambio_de_particion_en_plataforma();

-- Y bloquear su cuenta directo en Auth sería la misma baja por otra puerta. En plataforma, a un administrador se le bloquea
-- sólo después de darlo de baja en su ficha, que es donde se revisa quién queda. ⚠️ Aquí no se bloquea nada: la cuenta ya lo
-- está, y pedir después la persona o la empresa invertiría el orden.
create or replace function public.impedir_bloqueo_de_administrador()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if exists (select 1 from public.usuarios u
               join public.usuarios_organizaciones uo on uo.usuario_id = u.id and uo.rol_cliente = 'administrador'
               join public.organizaciones o           on o.id = uo.org_id and o.tipo_servicio = 'plataforma'
              where u.id = new.id and u.rol = 'cliente' and u.activo) then
    raise exception 'Esta cuenta administra una empresa de plataforma: primero se da de baja su ficha' using errcode = '42501';
  end if;
  return new;
end
$$;

create trigger bloqueo_de_administrador
  before update on auth.users
  for each row
  when (current_user <> 'postgres' and new.banned_until is not null and new.banned_until is distinct from old.banned_until)
  execute function public.impedir_bloqueo_de_administrador();


-- ════════════════════════════════════════════════════ Permisos ══

-- No hay tablas nuevas. Las internas no las llama nadie; las `cliente_*`, sólo una persona con sesión.
revoke all on function public.impedir_bitacora_inventada(), public.es_gente_de(uuid, uuid), public.ha_sido_administrador(uuid, uuid),
  public.empresa_para_manejar_gente(uuid, boolean), public.cerrar_sesiones(uuid), public.impedir_correo_de_la_ficha(), public.impedir_reactivar_a_la_gente(),
  public.impedir_quedarse_sin_administrador(), public.impedir_cambio_de_particion_en_plataforma(), public.impedir_bloqueo_de_administrador()
  from public, anon, authenticated, service_role;

revoke all on function public.cliente_gente(), public.cliente_dar_de_alta(text, text, text), public.cliente_dar_de_baja(uuid), public.cliente_reactivar(uuid),
  public.cliente_cambiar_rol(uuid, text), public.cliente_cambiar_correo(uuid, text), public.cliente_bitacora_gente()
  from public, anon, authenticated, service_role;
grant execute on function public.cliente_gente(), public.cliente_dar_de_alta(text, text, text), public.cliente_dar_de_baja(uuid), public.cliente_reactivar(uuid),
  public.cliente_cambiar_rol(uuid, text), public.cliente_cambiar_correo(uuid, text), public.cliente_bitacora_gente()
  to authenticated;
