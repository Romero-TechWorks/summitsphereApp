-- ============================================================================
-- F06·B2 · El correo de acceso lo cambia Summit, no el cliente (T47)  ·  MIGRACIÓN 31
--
-- El correo de `auth.users` es con lo que se entra y con lo que se comprueba quién es alguien.
-- Un `cliente` podía cambiarlo llamando a Auth directamente, y `usuarios.correo` se quedaba
-- con el viejo.
--
-- Medido con GoTrue v2.195.0: la persona, la liga de confirmación y la llave de servicio
-- escriben en `auth.users` con el mismo usuario de base (`supabase_auth_admin`) y sin decir
-- quién lo pidió. Ahí NO se distinguen, así que no se intenta adivinar:
--   · por Auth no se cambia el correo de un `cliente`, lo pida quien lo pida.
--   · Summit lo cambia por `cambiar_correo_de_acceso()`, que sólo ejecuta `service_role`
--     (la ruta `/api/users/[id]/correo`) y escribe como el dueño de la función.
--
-- Lo que Auth tuviera a medias cuando cambió no gana: sección A. Y una cuenta de una empresa de
-- plataforma no se vuelve personal para esquivar el candado: sección C.
--
-- El personal de Summit sigue cambiando el suyo con sus ligas.
-- La prueba: `SOLO=correo bash supabase/pruebas/f06_b1/aislamiento.sh`.
-- ============================================================================


-- ══════════════════════════════════════════ A · Lo que iba a medias ══

-- Auth lee la cuenta, la liga o la contraseña, espera a que termine el cambio y escribe después de
-- que éste ya cerró las sesiones y anuló las ligas. Aquí queda desde cuándo vale lo que Auth
-- haga con la cuenta: lo que empezó antes se rechaza. Vale igual para clientes y personal.
create table public.correos_cambiados (
  usuario_id uuid primary key references public.usuarios(id) on delete cascade,
  desde      timestamptz
);

comment on table public.correos_cambiados is
  'Desde cuándo vale lo que Auth haga con una cuenta a la que se le cambió el correo. La escribe sólo cambiar_correo_de_acceso(). [F06·B2]';
comment on column public.correos_cambiados.desde is
  'La sella la base al confirmar el cambio. Vacía sólo dentro de esa transacción.';

-- ⚠️ La hora se toma al CONFIRMAR, no al escribir: lo que empezó entre las dos cosas todavía leyó
-- la liga viva. El segundo de más cubre lo que tarda en confirmarse y lo que Auth ya había leído
-- sin abrir transacción, como la contraseña. En ese segundo, entrar da error; se repite y ya.
create or replace function public.sellar_correo_cambiado()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  update public.correos_cambiados set desde = clock_timestamp() + interval '1 second' where usuario_id = new.usuario_id;
  return null;
end
$$;

create constraint trigger correos_cambiados_sello
  after insert or update on public.correos_cambiados
  deferrable initially deferred
  for each row
  when (new.desde is null)
  execute function public.sellar_correo_cambiado();

-- INTERNA. ¿Esta transacción empezó antes de que cambiara el correo de la cuenta? `now()` es su inicio.
create or replace function public.quedo_a_medias(p_usuario uuid)
returns boolean
language sql volatile security definer set search_path = public
as $$
  select exists (select 1 from public.correos_cambiados c where c.usuario_id = p_usuario and now() < c.desde)
$$;

-- Para las tablas de `auth` que guardan, por persona, algo con lo que se entra: `new.user_id`.
create or replace function public.impedir_a_medias()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  -- Un renglón que ya era suyo lo borra el cambio. ⚠️ Esperar aquí por él sería un abrazo mortal:
  -- esta transacción ya tiene el renglón, y el cambio, la cuenta.
  if tg_op = 'UPDATE' then
    if new.user_id is not distinct from old.user_id then
      return new;
    end if;
  end if;
  -- ⚠️ El bloqueo espera a un cambio sin confirmar. Sin él, aquí todavía no se vería.
  perform 1 from auth.users a where a.id = new.user_id for key share;
  if public.quedo_a_medias(new.user_id) then
    raise exception 'El correo de acceso de esta cuenta acaba de cambiar: hay que entrar de nuevo' using errcode = '42501';
  end if;
  return new;
end
$$;

create trigger correo_sesion
  before insert on auth.sessions
  for each row execute function public.impedir_a_medias();

-- Y ningún código nuevo. Una liga PEDIDA mientras cambia el correo sale al buzón anterior, y se
-- usaría cuando el segundo de más ya pasó: hay que frenarla al escribirse, no al usarse.
-- Dónde los guarda Auth, medido por cada vía: el código, en una columna de `auth.users` y en
-- `one_time_tokens`; con PKCE, además en `flow_state`; el de «entrar con Summit» en otra app, en
-- `oauth_authorizations`, que no está en todas las versiones de Auth. La prueba compara el catálogo
-- con esta lista: si Auth estrena otra columna de códigos, falla.
do $$
declare t text;
begin
  foreach t in array array['one_time_tokens', 'flow_state', 'oauth_authorizations'] loop
    if to_regclass('auth.' || t) is not null then
      execute format('create trigger correo_codigos before insert or update on auth.%I for each row execute function public.impedir_a_medias()', t);
    end if;
  end loop;
end
$$;

-- En `auth.users`, cualquier columna de códigos, por su nombre y no por lista. Vaciarla sí se puede.
create or replace function public.impedir_codigo_a_medias()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  -- La fila ya está bloqueada: un cambio sin confirmar ya se esperó.
  if public.quedo_a_medias(new.id) and exists (
       select 1 from jsonb_each_text(to_jsonb(new)) n
        where n.key ~ 'token|code' and n.value <> '' and n.value is distinct from to_jsonb(old) ->> n.key) then
    raise exception 'El correo de acceso de esta cuenta acaba de cambiar: hay que pedir la liga de nuevo' using errcode = '42501';
  end if;
  return new;
end
$$;

create trigger correo_codigos
  before update on auth.users
  for each row execute function public.impedir_codigo_a_medias();


-- ═══════════════════════════════════ B · Por Auth, un cliente no lo cambia ══

create or replace function public.impedir_cambio_de_correo()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  -- Aquí la fila ya está bloqueada: un cambio sin confirmar ya se esperó.
  if public.quedo_a_medias(new.id) then
    raise exception 'El correo de acceso de esta cuenta acaba de cambiar' using errcode = '42501';
  end if;
  -- Sin ficha tampoco pasa: sólo se deja a quien se sabe que es personal de la firma.
  if exists (select 1 from public.usuarios u where u.id = new.id and u.rol <> 'cliente') then
    return new;
  end if;
  raise exception 'El correo de acceso lo cambia Summit' using errcode = '42501';
end
$$;

-- Pedirlo llena `email_change` y sus códigos; confirmarlo cambia `email`. Por eso también se
-- rechaza una liga pedida antes de esta migración. Los códigos se miran aparte: volver a pedir el
-- mismo correo deja `email_change` igual. Vaciar esos campos sí se puede.
create trigger correo_de_acceso
  before update on auth.users
  for each row
  when (current_user <> 'postgres' and (
        new.email is distinct from old.email
     or (new.email_change               is distinct from old.email_change               and coalesce(new.email_change, '')               <> '')
     or (new.email_change_token_new     is distinct from old.email_change_token_new     and coalesce(new.email_change_token_new, '')     <> '')
     or (new.email_change_token_current is distinct from old.email_change_token_current and coalesce(new.email_change_token_current, '') <> '')))
  execute function public.impedir_cambio_de_correo();


-- ═════════════════════════════ C · Volverla personal no esquiva el candado ══

-- La de T33 frenaba sólo a quien tiene `rol_cliente`. Sin él, un socio podía hacerla personal,
-- cambiarle el correo y regresarla a `cliente`.
-- ⚠️ También frena a alguien de Summit asignado a una empresa de plataforma y puesto como `cliente`
-- por error: aquí no se distinguen. Eso se corrige desde la consola SQL, como regresar una empresa
-- a consultoría.
create or replace function public.impedir_ascenso_de_cliente()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if exists (select 1 from public.usuarios_organizaciones
              where usuario_id = new.id and rol_cliente is not null) then
    raise exception 'Esta cuenta es de una persona del cliente y tiene un rol en su empresa: quítale esa asignación antes de hacerla personal de la firma'
      using errcode = '23514';
  end if;
  if public.es_conexion_directa() then
    return new;
  end if;

  -- ⚠️ El bloqueo espera a una conversión a medias, y ella a esto. Mismo orden que las altas:
  -- primero la persona, luego la empresa.
  perform 1 from public.organizaciones o
    where o.id in (select uo.org_id from public.usuarios_organizaciones uo where uo.usuario_id = new.id)
    order by o.id for share;
  if exists (select 1 from public.usuarios_organizaciones uo
               join public.organizaciones o on o.id = uo.org_id
              where uo.usuario_id = new.id and o.tipo_servicio = 'plataforma') then
    raise exception 'Esta cuenta es de una empresa de plataforma: Summit no puede hacerla personal de la firma. Si es alguien de Summit puesto como cliente por error, se corrige desde la consola de la base'
      using errcode = '42501';
  end if;
  return new;
end
$$;


-- ════════════════════════════════════════════ D · Lo cambia un socio ══

-- Todo o nada: la cuenta, la ficha, el cierre de sesiones y la bitácora van en una transacción.
-- ⚠️ `p_socio` lo manda la ruta después de validar la sesión con `socioQueLlama()`. Aquí se
-- vuelve a revisar, pero la función no puede saber si de verdad es quien llama.
-- Los motivos se enseñan tal cual en la pantalla; la ruta sólo traduce el código.
create or replace function public.cambiar_correo_de_acceso(p_socio uuid, p_usuario uuid, p_correo text)
returns public.usuarios
language plpgsql security definer set search_path = public
-- Como en el corte: si el dueño no pudiera saltarse el RLS de `auth`, que dé error.
set row_security = off
as $$
declare
  v_nuevo    text := lower(btrim(coalesce(p_correo, '')));
  v_anterior text;
  v_socio    public.usuarios;
  v_destino  public.usuarios;
begin
  select * into v_socio from public.usuarios u where u.id = p_socio and u.rol = 'socio' and u.activo;
  if not found then
    raise exception 'Sólo un socio cambia el correo de acceso de una cuenta' using errcode = '42501';
  end if;
  if p_usuario = p_socio then
    raise exception 'Tu propio correo de acceso lo cambia otro socio' using errcode = '42501';
  end if;
  if length(v_nuevo) > 254 or v_nuevo !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Ese correo no parece válido' using errcode = '22023';
  end if;

  -- ⚠️ El bloqueo va antes de mirar la empresa, y es el mismo que toma el corte: si se está
  -- convirtiendo a plataforma, aquí se espera y ya se ve convertida.
  select a.email into v_anterior from auth.users a where a.id = p_usuario for update;
  select * into v_destino from public.usuarios u where u.id = p_usuario for no key update;
  if v_destino.id is null or (v_socio.es_dev and not v_destino.es_dev) then
    raise exception 'Esa cuenta no existe' using errcode = 'P0002';
  end if;

  -- Sólo a los clientes: el personal conserva sus asignaciones a empresas que se convirtieron.
  if v_destino.rol = 'cliente' and exists (
       select 1 from public.usuarios_organizaciones uo
         join public.organizaciones o on o.id = uo.org_id
        where uo.usuario_id = p_usuario and o.tipo_servicio = 'plataforma') then
    raise exception 'Esta cuenta es de una empresa de plataforma: Summit no puede cambiarle el correo de acceso'
      using errcode = '42501';
  end if;

  if v_nuevo = v_anterior and v_nuevo = v_destino.correo then
    raise exception 'Ése ya es su correo de acceso' using errcode = '22023';
  end if;
  if exists (select 1 from auth.users a where lower(a.email) = v_nuevo and a.id <> p_usuario)
     or exists (select 1 from public.usuarios u where lower(u.correo) = v_nuevo and u.id <> p_usuario) then
    raise exception 'Ya existe una cuenta con %', v_nuevo using errcode = '23505';
  end if;

  begin
    update auth.users
       set email = v_nuevo, email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now(),
           confirmation_token = '', recovery_token = '', reauthentication_token = '',
           email_change = '', email_change_token_new = '', email_change_token_current = '', email_change_confirm_status = 0
     where id = p_usuario;
  exception when unique_violation then
    -- Alguien más lo tomó entre la revisión y la escritura.
    raise exception 'Ya existe una cuenta con %', v_nuevo using errcode = '23505';
  end;
  update auth.identities
     set identity_data = identity_data || jsonb_build_object('email', v_nuevo), updated_at = now()
   where user_id = p_usuario and provider = 'email';

  -- Las ligas y códigos que ya salieron al correo anterior, y las sesiones abiertas.
  -- El segundo factor y la contraseña se quedan: la persona es la misma.
  delete from auth.one_time_tokens where user_id = p_usuario;
  delete from auth.flow_state      where user_id = p_usuario;
  delete from auth.refresh_tokens  where user_id = p_usuario::text;
  delete from auth.sessions        where user_id = p_usuario;
  if to_regclass('auth.oauth_authorizations') is not null then
    delete from auth.oauth_authorizations where user_id = p_usuario;
  end if;

  -- Y lo que Auth ya había leído y todavía no escribe.
  insert into public.correos_cambiados (usuario_id, desde) values (p_usuario, null)
  on conflict (usuario_id) do update set desde = null;

  update public.usuarios set correo = v_nuevo where id = p_usuario returning * into v_destino;

  -- El trigger ya anota el cambio de la ficha, sin autor: escribe la llave de servicio. Éste
  -- dice quién fue, y sale del correo de ACCESO anterior, que la ficha podía no tener.
  insert into public.audit_logs (tabla, registro_id, operacion, usuario_id, contexto)
  values ('usuarios', p_usuario::text, 'UPDATE', p_socio,
          format('Correo de acceso: de %s a %s — por %s', v_anterior, v_nuevo, v_socio.nombre));

  return v_destino;
end
$$;


-- ════════════════════════════════════════════════════ Permisos ══

-- Interna: no la lee ni la escribe nadie desde la app. El `select` es para que el catálogo la
-- alcance (`rls-check.yml` §6); la política no deja pasar ninguna fila.
alter table public.correos_cambiados enable row level security;
create policy correos_cambiados_select on public.correos_cambiados for select to authenticated using (false);
revoke all on public.correos_cambiados from public, anon, authenticated, service_role;
grant select on public.correos_cambiados to authenticated, service_role;

revoke all on function public.impedir_cambio_de_correo(), public.impedir_a_medias(), public.impedir_codigo_a_medias(), public.sellar_correo_cambiado(),
  public.quedo_a_medias(uuid) from public, anon, authenticated, service_role;
revoke all on function public.cambiar_correo_de_acceso(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.cambiar_correo_de_acceso(uuid, uuid, text) to service_role;
