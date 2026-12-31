-- ============================================================================
-- F06·B2 · Recuperar el acceso y nombrar administrador (T48)  ·  MIGRACIÓN 32
--
-- Convertir una empresa a plataforma corta los accesos de su gente (T37), y nadie podía
-- devolvérselos. Desde aquí:
--   · Al administrador se lo devuelve un socio, al nombrarlo. Sólo si nadie ha administrado la
--     empresa desde que se convirtió, y sólo por `asignar_primer_administrador()`.
--   · A los demás, el administrador de su empresa: `cliente_devolver_acceso()`.
--
-- Devolver el acceso no devuelve nada de lo que había: se vuelve a borrar todo, y la contraseña
-- la pone la propia persona con una liga que llega a su correo. Summit no la conoce.
--
-- También cierra lo que quedó de T47 (sección D): una liga se compara con el correo que la cuenta
-- tiene HOY, no con la hora.
--
-- ⚠️ Los bloqueos se toman siempre en este orden: persona (`usuarios`), empresa, cuenta
-- (`auth.users`). Una función que lo invierta puede trabarse con las demás.
--
-- Antes de aplicarla, la consulta de `docs/09`, `G12`. La prueba:
-- `SOLO=recuperar bash supabase/pruebas/f06_b1/aislamiento.sh`.
-- ============================================================================


-- ═══════════════════════════════════════════════ A · El corte se levanta ══

-- El renglón no se borra: que alguien estuvo cortado, y si ya no, decide quién nombra a quién.
alter table public.accesos_cortados
  add column levantado_en  timestamptz,
  add column levantado_por uuid references public.usuarios(id);

comment on table public.accesos_cortados is
  'Cuentas cuyos accesos dejaron de servir al pasar su empresa a plataforma, o al nombrarlas administradoras, y si ya se les devolvió. La escriben sólo cortar_accesos_anteriores() y levantar_corte(). [F06·B1, F06·B2]';
comment on column public.accesos_cortados.levantado_en is
  'Cuándo se le devolvió el acceso. Vacío: sigue cortada. Desde entonces sólo vale un token cuya sesión siga abierta.';
comment on column public.accesos_cortados.levantado_por is
  'Quién se lo devolvió: un socio, al nombrarla administradora, o el administrador de su empresa.';

comment on table public.correos_cambiados is
  'Desde cuándo vale lo que Auth haga con una cuenta a la que se le cambió el correo o se le devolvió el acceso. La escriben sólo cambiar_correo_de_acceso() y levantar_corte(). [F06·B2]';

-- La de T37, más `levantado_en`.
create or replace function public.acceso_cortado(p_usuario uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
      from public.accesos_cortados c
      join public.organizaciones o           on o.id = c.org_id and o.tipo_servicio = 'plataforma'
      join public.usuarios_organizaciones uo on uo.usuario_id = c.usuario_id and uo.org_id = c.org_id
     where c.usuario_id = p_usuario and c.levantado_en is null
  )
$$;

-- Y a quien ya se le devolvió, sólo le sirve un token cuya sesión exista. ⚠️ Un token emitido antes
-- sigue firmado hasta que vence, pero su sesión se borró: no hace falta comparar horas.
create or replace function public.mi_acceso_cortado()
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.acceso_cortado(auth.uid())
      or (exists (select 1 from public.accesos_cortados c where c.usuario_id = auth.uid() and c.levantado_en is not null)
          and not exists (
            select 1 from auth.sessions s
             where s.user_id = auth.uid()
               and s.id::text = nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'session_id'))
$$;

-- La de T37; la última condición mira también el token.
create or replace function public.acceso_de_cliente()
returns table (org_id uuid, rol_cliente text, contacto_id uuid, falta_segundo_factor boolean)
language sql stable security definer set search_path = public
as $$
  select uo.org_id,
         uo.rol_cliente,
         uo.contacto_id,
         uo.rol_cliente = 'administrador'
           and coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'aal', '') <> 'aal2'
    from public.usuarios u
    join public.usuarios_organizaciones uo on uo.usuario_id = u.id
    join public.organizaciones o           on o.id = uo.org_id
   where u.id = auth.uid()
     and u.activo
     and u.rol = 'cliente'
     and uo.rol_cliente in ('administrador','responsable','colaborador')
     and o.es_demo = public.soy_dev()
     and not public.mi_acceso_cortado()
$$;

-- La de T34, más la última condición. Un administrador cortado no puede responder ni revocar: si
-- contara, dar de baja al que sí entra dejaría vivo el soporte.
create or replace function public.tiene_administrador_activo(p_org uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
      from public.usuarios_organizaciones uo
      join public.usuarios u       on u.id = uo.usuario_id
      join public.organizaciones o on o.id = uo.org_id
     where uo.org_id = p_org
       and uo.rol_cliente = 'administrador'
       and u.activo and u.rol = 'cliente' and u.es_dev = o.es_demo
       and not public.acceso_cortado(u.id)
  )
$$;

-- INTERNA. Borra todo aquello con lo que se entra a estas cuentas. Era parte del corte de T37; lo
-- usa también devolver el acceso. ⚠️ Quien la llama ya bloqueó sus renglones de `auth.users`.
create or replace function public.vaciar_accesos(p_cuentas uuid[])
returns void
language plpgsql security definer set search_path = public
-- Si el dueño no pudiera saltarse el RLS de `auth`, borraría cero filas sin avisar. Con esto da error.
set row_security = off
as $$
declare
  v_tabla text;
begin
  -- La contraseña, el teléfono (también sirve para entrar) y los códigos que GoTrue guarda
  -- en la propia cuenta.
  update auth.users
     set encrypted_password = '', phone = null, phone_confirmed_at = null,
         confirmation_token = '', recovery_token = '', reauthentication_token = '',
         email_change = '', email_change_token_new = '', email_change_token_current = '', email_change_confirm_status = 0,
         phone_change = '', phone_change_token = ''
   where id = any (p_cuentas);

  -- Y todo lo que cuelgue de ellas: sesiones, factores, ligas, códigos, llaves de acceso…
  -- Sale del catálogo: si una versión nueva de GoTrue agrega otra forma de entrar, también.
  for v_tabla in
    select c.relname
      from pg_class c
      join pg_attribute a on a.attrelid = c.oid and a.attname = 'user_id' and not a.attisdropped
     where c.relnamespace = 'auth'::regnamespace and c.relkind in ('r','p') and c.relname <> 'identities'
     order by c.relname
  loop
    execute format('delete from auth.%I where user_id::text = any ($1)', v_tabla) using p_cuentas::text[];
  end loop;
  -- La identidad de correo es la cuenta misma; las demás (Google, teléfono…) son otra entrada.
  delete from auth.identities where user_id = any (p_cuentas) and provider <> 'email';
end
$$;

-- La de T37. Cambia que volver a cortar quita lo devuelto, y que el borrado va en `vaciar_accesos()`.
create or replace function public.cortar_accesos_anteriores()
returns trigger
language plpgsql security definer set search_path = public
set row_security = off
as $$
declare
  v_contexto text := current_setting('app.contexto', true);
  v_cuentas  uuid[];
begin
  -- Un alta desde la consola no pasa por el candado de las asignaciones: así se le espera.
  perform 1 from public.organizaciones o where o.id = new.id for update;

  select array_agg(u.id) into v_cuentas
    from public.usuarios_organizaciones uo
    join public.usuarios u on u.id = uo.usuario_id
   where uo.org_id = new.id and u.rol = 'cliente';
  if v_cuentas is null then
    return null;
  end if;

  -- ⚠️ El bloqueo va primero. Lo que GoTrue tenga a medias en estas cuentas termina antes,
  -- y se borra abajo; lo que llegue después espera, y lo rechaza `impedir_acceso_cortado()`.
  perform 1 from auth.users a where a.id = any (v_cuentas) order by a.id for update;

  perform set_config('app.contexto', 'Corte de accesos: la empresa pasó a plataforma', true);
  insert into public.accesos_cortados (usuario_id, org_id, cortado_por)
  select c, new.id, auth.uid() from unnest(v_cuentas) c
  on conflict (usuario_id, org_id) do update
     set cortado_en = now(), cortado_por = excluded.cortado_por, levantado_en = null, levantado_por = null;
  perform set_config('app.contexto', coalesce(v_contexto, ''), true);

  perform public.vaciar_accesos(v_cuentas);
  return null;
end
$$;

-- INTERNA. Devuelve el acceso a una cuenta: la deja sin nada con qué entrar, salvo su correo.
-- Si no estaba cortada —una cuenta nueva que se nombra administradora— se corta y se devuelve aquí
-- mismo: Summit conoce su contraseña temporal y pudo registrarle un segundo factor.
-- ⚠️ Quien la llama ya bloqueó a la persona y revisó el permiso.
create or replace function public.levantar_corte(p_usuario uuid, p_org uuid, p_contexto text)
returns void
language plpgsql security definer set search_path = public
set row_security = off
as $$
declare
  v_contexto text := current_setting('app.contexto', true);
begin
  perform 1 from auth.users a where a.id = p_usuario for update;

  perform set_config('app.contexto', p_contexto, true);
  insert into public.accesos_cortados (usuario_id, org_id, cortado_por, levantado_en, levantado_por)
  values (p_usuario, p_org, auth.uid(), now(), auth.uid())
  on conflict (usuario_id, org_id) do update
     set levantado_en = excluded.levantado_en, levantado_por = excluded.levantado_por;
  -- Los teléfonos que recibían sus avisos: pudieron registrarse con su cuenta sin ser suyos.
  delete from public.push_suscripciones where usuario_id = p_usuario;
  perform set_config('app.contexto', coalesce(v_contexto, ''), true);

  perform public.vaciar_accesos(array[p_usuario]);

  -- Y lo que Auth ya había leído y todavía no escribe, igual que al cambiar el correo.
  insert into public.correos_cambiados (usuario_id, desde) values (p_usuario, null)
  on conflict (usuario_id) do update set desde = null;
end
$$;


-- ═════════════════════════════════════════════ B · Nombrar administrador ══

-- INTERNA. Por qué Summit no puede nombrar administrador en esa empresa, o nulo si puede: nadie debe
-- haberla administrado desde que se convirtió. Quien la administraba antes no cuenta, siga cortado o ya no
-- esté. Se busca sólo en la bitácora, que nadie borra ni cambia:
--   · a alguien se le devolvió el acceso. El primero es siempre el administrador que nombró Summit;
--   · alguien quedó de administrador por otra vía, como la consola.
-- ⚠️ Cuenta desde la PRIMERA conversión: volver a convertirla limpia `levantado_en`, pero no esto. Y que
-- siga activo o en la empresa no se mira: si contara, Summit lo daría de baja, nombraría a otro y se
-- autorizaría el soporte. El orden es el de `id`, no la hora: el alta y la conversión se esperan.
create or replace function public.motivo_sin_nombrar(p_org uuid)
returns text
language sql stable security definer set search_path = public
as $$
  select 'Esta empresa ya tuvo administrador desde que es de plataforma: Summit no nombra otro'
   where exists (
     select 1 from public.audit_logs l
      where l.org_id = p_org
        and (
              (l.tabla = 'accesos_cortados' and l.despues ->> 'levantado_en' is not null)
           or (l.tabla = 'usuarios_organizaciones'
               and l.despues ->> 'rol_cliente' = 'administrador'
               and (l.antes ->> 'rol_cliente', l.antes ->> 'usuario_id') is distinct from (l.despues ->> 'rol_cliente', l.despues ->> 'usuario_id')
               and l.id > (select coalesce(min(c.id), 0) from public.audit_logs c
                            where c.tabla = 'organizaciones' and c.registro_id = p_org::text
                              and c.despues ->> 'tipo_servicio' = 'plataforma'))
            ))
$$;

-- La de T34; el «nunca tuvo» pasó a `motivo_sin_nombrar()`.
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

-- El administrador entra sólo por `asignar_primer_administrador()`. ⚠️ El candado de arriba no basta: a media
-- conversión, la política de alta mira la foto de antes, cuando la empresa era de consultoría, y dejaba pasar
-- un alta directa sin segundo factor y con la contraseña temporal que conoce Summit.
-- Lo reconoce por el rol que escribe: dentro de una función de la base es `postgres`; por la API,
-- `authenticated` o `service_role`, y quien llama no lo puede cambiar. No cierra las altas que haga el
-- administrador de la empresa con su propia función (T41).
-- ⚠️ El nombre importa: va después de `usuarios_organizaciones_plataforma`, que ya bloqueó a la empresa.
create or replace function public.impedir_administrador_directo()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if public.es_conexion_directa()
     or not exists (select 1 from public.organizaciones o where o.id = new.org_id and o.tipo_servicio = 'plataforma') then
    return new;
  end if;
  -- El que ya lo era y no cambia: es la salida de `sellar_papel_de_cliente()`.
  if tg_op = 'UPDATE'
     and (new.usuario_id, new.org_id, new.rol_cliente, new.contacto_id) is not distinct from (old.usuario_id, old.org_id, old.rol_cliente, old.contacto_id) then
    return new;
  end if;
  raise exception 'En una empresa de plataforma, al administrador lo nombra un socio con «Nombrar administrador», no un alta directa'
    using errcode = '42501';
end
$$;

create trigger usuarios_organizaciones_plataforma_directo
  before insert or update on public.usuarios_organizaciones
  for each row
  when (new.rol_cliente = 'administrador' and current_user <> 'postgres')
  execute function public.impedir_administrador_directo();

-- La de T34. Conserva el nombre, aunque ya no sea siempre el primero. Ahora pide segundo factor y el
-- correo que el socio vio y confirmó, admite a la empresa que nadie ha administrado desde que se convirtió, y
-- deja a la cuenta sin ningún acceso anterior: entra con «Olvidé mi contraseña».
-- Se quita la de dos parámetros: con las dos, se podría nombrar sin confirmar el correo.
drop function public.asignar_primer_administrador(uuid, uuid);
create function public.asignar_primer_administrador(p_org uuid, p_cuenta uuid, p_correo text)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_correo text;
begin
  if not public.es_socio() then
    raise exception 'Sólo un socio nombra al administrador' using errcode = '42501';
  end if;
  if coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'aal', '') <> 'aal2' then
    raise exception 'Para nombrar al administrador, entra con tu segundo factor' using errcode = '42501';
  end if;

  perform 1 from public.usuarios u where u.id = p_cuenta for no key update;

  if not exists (select 1 from public.organizaciones o
                  where o.id = p_org and o.es_demo = public.soy_dev() and o.tipo_servicio = 'plataforma') then
    raise exception 'Esa empresa no existe o no es de plataforma' using errcode = '23514';
  end if;

  if not exists (select 1 from public.usuarios u
                  where u.id = p_cuenta and u.activo and u.rol = 'cliente' and u.es_dev = public.soy_dev()) then
    raise exception 'El administrador tiene que ser una cuenta activa con rol «cliente»' using errcode = '23514';
  end if;

  -- Si se puede lo decide `proteger_asignacion_de_plataforma()`, con la empresa ya bloqueada: corre antes
  -- del `insert`, también cuando la persona ya estaba asignada y acaba en el `update`.
  insert into public.usuarios_organizaciones (usuario_id, org_id, papel, rol_cliente, creado_por)
  values (p_cuenta, p_org, 'lectura', 'administrador', auth.uid())
  on conflict (usuario_id, org_id) do update set rol_cliente = 'administrador';

  -- Va aquí, y no antes, por el orden de los bloqueos: persona, empresa, cuenta.
  select a.email into v_correo from auth.users a where a.id = p_cuenta for update;
  if v_correo is null or lower(btrim(coalesce(p_correo, ''))) <> lower(v_correo) then
    raise exception 'El correo de acceso de esa persona no es el que confirmaste: revísalo de nuevo' using errcode = '23514';
  end if;

  perform public.levantar_corte(p_cuenta, p_org, 'Acceso devuelto: un socio la nombró administradora');
end
$$;

-- Lo que enseña la pantalla antes de confirmar: en qué empresas se puede nombrar a esa cuenta y con
-- qué correo entra. El correo es el de ACCESO, no `usuarios.correo`, que un socio puede dejar distinto.
create or replace function public.empresas_para_nombrar(p_cuenta uuid)
returns table (org_id uuid, empresa text, correo text, motivo text)
language sql stable security definer set search_path = public
as $$
  select o.id, coalesce(nullif(btrim(o.nombre_comercial), ''), o.razon_social), a.email::text, public.motivo_sin_nombrar(o.id)
    from public.usuarios u
    join auth.users a             on a.id = u.id
    join public.organizaciones o  on o.es_demo = u.es_dev and o.tipo_servicio = 'plataforma'
   where u.id = p_cuenta
     and public.es_socio()
     and coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'aal', '') = 'aal2'
     and u.activo and u.rol = 'cliente' and u.es_dev = public.soy_dev()
     -- Una persona, una sola empresa.
     and not exists (select 1 from public.usuarios_organizaciones uo where uo.usuario_id = u.id and uo.org_id <> o.id)
   order by 2, 1
$$;


-- ═══════════════════════════ C · A los demás, el administrador de su empresa ══

-- A quién le falta que le devuelvan el acceso, con el correo con que entra: Summit pudo cambiarlo
-- antes de convertir. La pantalla es de T41.
create or replace function public.cliente_accesos_cortados()
returns table (cuenta uuid, nombre text, correo text, rol_cliente text, activo boolean, cortado_en timestamptz)
language sql stable security definer set search_path = public
as $$
  select u.id, u.nombre, a.email::text, uo.rol_cliente, u.activo, c.cortado_en
    from public.acceso_de_cliente() acc
    join public.accesos_cortados c         on c.org_id = acc.org_id and c.levantado_en is null
    join public.usuarios_organizaciones uo on uo.org_id = c.org_id and uo.usuario_id = c.usuario_id
    join public.usuarios u                 on u.id = c.usuario_id and u.rol = 'cliente'
    join auth.users a                      on a.id = u.id
   where not acc.falta_segundo_factor
     and acc.rol_cliente = 'administrador'
   order by u.nombre, u.id
$$;

-- `p_correo` es el que el administrador vio y confirmó: si ya es otro, no se devuelve nada.
create or replace function public.cliente_devolver_acceso(p_cuenta uuid, p_correo text)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_org    uuid;
  v_activo boolean;
  v_correo text;
begin
  select acc.org_id into v_org
    from public.acceso_de_cliente() acc
   where acc.rol_cliente = 'administrador' and not acc.falta_segundo_factor;
  if v_org is null then
    raise exception 'Sólo el administrador de la empresa, con su segundo factor, devuelve el acceso' using errcode = '42501';
  end if;

  perform 1 from public.usuarios u where u.id = p_cuenta for no key update;
  select u.activo into v_activo
    from public.accesos_cortados c
    join public.usuarios_organizaciones uo on uo.org_id = c.org_id and uo.usuario_id = c.usuario_id
    join public.usuarios u                 on u.id = c.usuario_id and u.rol = 'cliente'
   where c.usuario_id = p_cuenta and c.org_id = v_org and c.levantado_en is null;
  -- El mismo texto si es de otra empresa: no se dice que existe.
  if not found then
    raise exception 'Esa persona no tiene el acceso cortado en tu empresa' using errcode = '23514';
  end if;
  if not v_activo then
    raise exception 'Esa cuenta está dada de baja: reactívala antes de devolverle el acceso' using errcode = '23514';
  end if;

  select a.email into v_correo from auth.users a where a.id = p_cuenta for update;
  if v_correo is null or lower(btrim(coalesce(p_correo, ''))) <> lower(v_correo) then
    raise exception 'El correo de acceso de esa persona no es el que confirmaste: revísalo de nuevo' using errcode = '23514';
  end if;

  perform public.levantar_corte(p_cuenta, v_org, 'Acceso devuelto por el administrador de la empresa');
end
$$;


-- ══════════════════════════ D · Lo que Auth tenía a medias, sin mirar la hora ══

-- `quedo_a_medias()` compara horas, y Auth lee la cuenta ANTES de abrir su transacción. Con Auth
-- saturado, entre una cosa y otra pasa más de un segundo y la hora ya no lo delata. Medido con
-- GoTrue v2.195.0; así se cierra cada vía:

-- 1 · Una liga PEDIDA antes. Auth guarda en `relates_to` a qué correo la manda: tiene que ser el que
-- la cuenta tiene hoy. ⚠️ Cuando el personal cambia su propio correo pide dos ligas: la que va al
-- nuevo se compara con `email_change`, que Auth escribe antes que la liga.
create or replace function public.impedir_liga_a_otro_correo()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_correo text;
begin
  -- El bloqueo espera a un cambio sin confirmar.
  select case when new.token_type = 'email_change_token_new' then a.email_change else a.email end into v_correo
    from auth.users a where a.id = new.user_id for key share;
  if lower(new.relates_to) is distinct from lower(v_correo) then
    raise exception 'Esa liga iba a un correo que ya no es el de la cuenta: hay que pedirla de nuevo' using errcode = '42501';
  end if;
  return new;
end
$$;

create trigger correo_liga
  before insert or update on auth.one_time_tokens
  for each row
  when (new.token_type <> 'phone_change_token')
  execute function public.impedir_liga_a_otro_correo();

-- 2 · Una sesión abierta con lo que se leyó antes. Auth anota con qué se entró en
-- `mfa_amr_claims`, en la misma transacción que la sesión:
--   · con contraseña, en una cuenta que ya no tiene: se la borraron después de comprobarla.
--   · con el código de una liga (PKCE), cuando ese código ya no está: lo borraron. Auth lo quita
--     al final, así que en un canje normal todavía está. Se mira sólo un rato después de un cambio, de
--     sobra para cualquier petición: si otra versión de Auth lo hiciera en otro orden, fallaría sólo ahí.
create or replace function public.impedir_sesion_de_antes()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_cuenta uuid;
begin
  select s.user_id into v_cuenta from auth.sessions s where s.id = new.session_id;

  if new.authentication_method = 'password' then
    if exists (select 1 from auth.users a where a.id = v_cuenta and coalesce(a.encrypted_password, '') = '') then
      raise exception 'Esa contraseña ya no es la de la cuenta' using errcode = '42501';
    end if;
  elsif new.authentication_method in ('recovery', 'magiclink', 'invite', 'email/signup', 'email_change') then
    if exists (select 1 from public.correos_cambiados c where c.usuario_id = v_cuenta and c.desde > now() - interval '10 minutes')
       and not exists (select 1 from auth.flow_state f where f.user_id = v_cuenta) then
      raise exception 'Esa liga ya no sirve: hay que pedirla de nuevo' using errcode = '42501';
    end if;
  end if;
  return new;
end
$$;

create trigger correo_entrada
  before insert on auth.mfa_amr_claims
  for each row execute function public.impedir_sesion_de_antes();

-- 3 · Una contraseña que iba a medio escribir. La de T37, más la segunda condición: a quien se le
-- devolvió el acceso y no ha puesto contraseña, sólo se le pone desde una sesión suya, y ésa sale de la
-- liga que llegó a su correo. La llave de servicio no puede ponérsela directo. ⚠️ Sí puede con un rodeo: pide la
-- liga con `generate_link`, la usa y la pone desde ahí. La app no lo hace en ninguna ruta. Después de la
-- primera, puede directo: es la salida si el administrador pierde su correo (`docs/08` §5).
create or replace function public.impedir_acceso_cortado()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_cuenta uuid := case when tg_table_name = 'users' then to_jsonb(new) ->> 'id' else to_jsonb(new) ->> 'user_id' end;
begin
  -- ⚠️ El bloqueo espera a una conversión a medias. Sin él, aquí todavía no se vería el corte.
  perform 1 from auth.users a where a.id = v_cuenta for key share;

  if public.acceso_cortado(v_cuenta) then
    raise exception 'Los accesos de esta cuenta se cortaron cuando su empresa pasó a plataforma' using errcode = '42501';
  end if;

  if tg_table_name = 'users' then
    if coalesce(to_jsonb(old) ->> 'encrypted_password', '') = ''
       and exists (select 1 from public.accesos_cortados c where c.usuario_id = v_cuenta and c.levantado_en is not null)
       and not exists (select 1 from auth.sessions s where s.user_id = v_cuenta) then
      raise exception 'La primera contraseña de esta cuenta la pone su dueño, con la liga que llega a su correo' using errcode = '42501';
    end if;
  end if;
  return new;
end
$$;


-- ══════════════════════════════════════════ E · Que no se traben entre sí ══

-- La de T47, con un cambio: bloquea primero a la persona y después la cuenta. Al revés, convertir la
-- empresa, hacer personal a la cuenta y cambiarle el correo a la vez se esperaban en círculo.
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

  -- ⚠️ Los dos bloqueos van antes de mirar la empresa. El segundo es el mismo que toma el corte: si
  -- se está convirtiendo a plataforma, aquí se espera y ya se ve convertida.
  select * into v_destino from public.usuarios u where u.id = p_usuario for no key update;
  select a.email into v_anterior from auth.users a where a.id = p_usuario for update;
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

-- `create or replace` conserva los permisos de las que ya existían. Las nuevas:
revoke all on function public.vaciar_accesos(uuid[]), public.levantar_corte(uuid, uuid, text), public.motivo_sin_nombrar(uuid),
  public.impedir_liga_a_otro_correo(), public.impedir_sesion_de_antes(), public.impedir_administrador_directo() from public, anon, authenticated, service_role;

revoke all on function public.asignar_primer_administrador(uuid, uuid, text), public.empresas_para_nombrar(uuid), public.cliente_accesos_cortados(), public.cliente_devolver_acceso(uuid, text)
  from public, anon, authenticated, service_role;
grant execute on function public.asignar_primer_administrador(uuid, uuid, text), public.empresas_para_nombrar(uuid), public.cliente_accesos_cortados(), public.cliente_devolver_acceso(uuid, text)
  to authenticated;
