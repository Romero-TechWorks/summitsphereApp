-- ============================================================================
-- F06·B1 · Corte de accesos al convertir una empresa (T37)  ·  MIGRACIÓN 28
--
-- Cuando una empresa pasa a `plataforma`, Summit deja de ver su expediente. Pero antes
-- pudo ponerle contraseña a alguien de ella, entrar con su cuenta o registrar ahí un
-- segundo factor. Desde ese momento nada de eso sirve: contraseñas, sesiones, factores,
-- ligas y códigos anteriores de sus cuentas `cliente`, en la misma transacción.
--
-- Son tres piezas:
--   · lo que hay en `auth` se borra (`cortar_accesos_anteriores()`).
--   · la cuenta queda apuntada en `accesos_cortados`. Mientras lo esté y su empresa siga
--     siendo de plataforma, no lee nada, no abre sesión y no recibe contraseña. Esto es lo
--     que frena un token ya emitido, que vive hasta que vence, y lo que iba a medio camino.
--   · A Storage sólo se sube de una forma, en todas las empresas (sección D): así nadie deja
--     una subida preparada para terminarla después de convertir.
--
-- ⚠️ Nadie levanta el corte todavía: es de F06·B2. Quien lo construya, en la misma
-- transacción, vuelve a borrar sesiones, factores y ligas, y no acepta un token emitido
-- antes: sigue firmado hasta que vence.
--
-- ⚠️ Antes de aplicarla, la consulta de permisos de `docs/09`, `G09`. La prueba:
-- `supabase/pruebas/f06_b1/correr.sh` y `aislamiento.sh`.
-- ============================================================================


-- ══════════════════════════════════════════════ A · Qué cuentas ══

create table public.accesos_cortados (
  usuario_id  uuid not null references public.usuarios(id),
  org_id      uuid not null references public.organizaciones(id),
  cortado_en  timestamptz not null default now(),
  cortado_por uuid references public.usuarios(id),
  primary key (usuario_id, org_id)
);

comment on table public.accesos_cortados is
  'Cuentas cuyos accesos dejaron de servir al pasar su empresa a plataforma. La escribe sólo cortar_accesos_anteriores(). [F06·B1]';
comment on column public.accesos_cortados.cortado_por is
  'Quién convirtió la empresa. Vacío si fue desde la consola SQL.';

create index accesos_cortados_org_idx on public.accesos_cortados (org_id);

create trigger accesos_cortados_bitacora
  after insert or update or delete on public.accesos_cortados
  for each row execute function public.registrar_bitacora();

alter table public.accesos_cortados enable row level security;

create policy accesos_cortados_select on public.accesos_cortados for select to authenticated
  using (org_id in (select public.mis_organizaciones()));

-- INTERNA. Cuenta sólo mientras la empresa sea de plataforma y la persona siga en ella.
create or replace function public.acceso_cortado(p_usuario uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
      from public.accesos_cortados c
      join public.organizaciones o           on o.id = c.org_id and o.tipo_servicio = 'plataforma'
      join public.usuarios_organizaciones uo on uo.usuario_id = c.usuario_id and uo.org_id = c.org_id
     where c.usuario_id = p_usuario
  )
$$;

create or replace function public.mi_acceso_cortado()
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.acceso_cortado(auth.uid())
$$;


-- ═══════════════════════════════════════════════════ B · El corte ══

create or replace function public.cortar_accesos_anteriores()
returns trigger
language plpgsql security definer set search_path = public
-- Si el dueño no pudiera saltarse el RLS de `auth`, borraría cero filas sin avisar. Con
-- esto da error, y la conversión se deshace.
set row_security = off
as $$
declare
  v_contexto text := current_setting('app.contexto', true);
  v_cuentas  uuid[];
  v_tabla    text;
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
  on conflict (usuario_id, org_id) do update set cortado_en = now(), cortado_por = excluded.cortado_por;
  perform set_config('app.contexto', coalesce(v_contexto, ''), true);

  -- La contraseña, el teléfono (también sirve para entrar) y los códigos que GoTrue guarda
  -- en la propia cuenta.
  update auth.users
     set encrypted_password = '', phone = null, phone_confirmed_at = null,
         confirmation_token = '', recovery_token = '', reauthentication_token = '',
         email_change = '', email_change_token_new = '', email_change_token_current = '', email_change_confirm_status = 0,
         phone_change = '', phone_change_token = ''
   where id = any (v_cuentas);

  -- Y todo lo que cuelgue de ellas: sesiones, factores, ligas, códigos, llaves de acceso…
  -- Sale del catálogo: si una versión nueva de GoTrue agrega otra forma de entrar, también.
  for v_tabla in
    select c.relname
      from pg_class c
      join pg_attribute a on a.attrelid = c.oid and a.attname = 'user_id' and not a.attisdropped
     where c.relnamespace = 'auth'::regnamespace and c.relkind in ('r','p') and c.relname <> 'identities'
     order by c.relname
  loop
    execute format('delete from auth.%I where user_id::text = any ($1)', v_tabla) using v_cuentas::text[];
  end loop;
  -- La identidad de correo es la cuenta misma; las demás (Google, teléfono…) son otra entrada.
  delete from auth.identities where user_id = any (v_cuentas) and provider <> 'email';

  return null;
end
$$;

-- Sólo al pasar a plataforma: guardar una que ya lo era no vuelve a cortar.
create trigger organizaciones_corte
  after update on public.organizaciones
  for each row
  when (old.tipo_servicio is distinct from new.tipo_servicio and new.tipo_servicio = 'plataforma')
  execute function public.cortar_accesos_anteriores();


-- ═════════════════════════════════════ C · Mientras siga cortada ══

-- Contraseña, sesión o factor nuevos en una cuenta cortada: no entran. Cierra la carrera de
-- `/api/users/[id]/contrasena`, que revisa la empresa ANTES de escribir, y la de un inicio de
-- sesión que ya había comprobado la contraseña vieja.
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
  return new;
end
$$;

create trigger corte_contrasena
  before update on auth.users
  for each row
  when (new.encrypted_password is distinct from old.encrypted_password and coalesce(new.encrypted_password, '') <> '')
  execute function public.impedir_acceso_cortado();
create trigger corte_sesion
  before insert on auth.sessions
  for each row execute function public.impedir_acceso_cortado();
create trigger corte_factor
  before insert on auth.mfa_factors
  for each row execute function public.impedir_acceso_cortado();

-- La de T33, más la última condición. Todo lo que un cliente lee de su empresa pasa por aquí.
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
     and not public.acceso_cortado(u.id)
$$;

-- Lo que se abre por ser uno mismo, y no por la empresa. `restrictive`: se suma a las
-- políticas que ya hay, no abre nada.
create policy usuarios_sin_corte on public.usuarios as restrictive for all to authenticated
  using (not (select public.mi_acceso_cortado())) with check (not (select public.mi_acceso_cortado()));
create policy notificaciones_sin_corte on public.notificaciones as restrictive for all to authenticated
  using (not (select public.mi_acceso_cortado())) with check (not (select public.mi_acceso_cortado()));
create policy preferencias_tablero_sin_corte on public.preferencias_tablero as restrictive for all to authenticated
  using (not (select public.mi_acceso_cortado())) with check (not (select public.mi_acceso_cortado()));
create policy push_suscripciones_sin_corte on public.push_suscripciones as restrictive for all to authenticated
  using (not (select public.mi_acceso_cortado())) with check (not (select public.mi_acceso_cortado()));


-- ═══════════════════════════════════════ D · Archivos: una sola forma de subir ══

-- Storage tiene varias formas de escribir: ligas de subida, subidas por partes, S3, copiar, mover…
-- Varias preguntan el permiso al empezar y escriben después, sin volver a preguntar, y al fallar
-- pueden borrar un archivo que está en uso. La app usa una sola, `.upload()`: es la única que se admite,
-- en todas las empresas.
-- ⚠️ Es una lista de PERMITIDAS, como en `organizaciones_de_storage()`: Storage informa la operación
-- en `storage.operation`, y una vacía o desconocida no pasa. Si Storage no la informara, nadie de
-- Summit podría subir: `docs/09`, `G09`. Una función que necesite otra vía la abre AQUÍ, a propósito.
-- `service_role` no pasa por las políticas y sigue igual. Leer y borrar tampoco cambian.
drop policy documentos_subir on storage.objects;
create policy documentos_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'documentos'
              and coalesce(current_setting('storage.operation', true), '') in ('storage.object.upload')
              and public.puedo_editar_org(public.org_de_la_ruta(name)));

drop policy documentos_reemplazar on storage.objects;
create policy documentos_reemplazar on storage.objects for update to authenticated
  using      (bucket_id = 'documentos'
              and coalesce(current_setting('storage.operation', true), '') in ('storage.object.upload')
              and public.puedo_editar_org(public.org_de_la_ruta(name)))
  with check (bucket_id = 'documentos'
              and coalesce(current_setting('storage.operation', true), '') in ('storage.object.upload')
              and public.puedo_editar_org(public.org_de_la_ruta(name)));

drop policy evidencias_subir on storage.objects;
create policy evidencias_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'evidencias'
              and coalesce(current_setting('storage.operation', true), '') in ('storage.object.upload')
              and public.puedo_editar_org(public.org_de_la_ruta(name)));

-- Queda un hueco de tiempo: la subida normal también pregunta al empezar y escribe al final, como
-- `service_role`. Si la empresa se convierte en medio, esto la rechaza. Cada subida normal estrena su
-- versión, y al fallar Storage borra sólo ésa: el archivo que había queda intacto. Quién sube va
-- siempre en `owner_id`; lo que hace la app con su llave de servicio no lo lleva, y sigue pasando.
-- ⚠️ No protege de una liga de subida pedida ANTES de aplicar esta migración: no se convierte
-- ninguna empresa hasta que venzan (`docs/09`, `G09`).
create or replace function public.impedir_archivo_de_plataforma()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_orgs uuid[] := array[public.org_de_la_ruta(new.name)];
begin
  -- Mover también saca: cuenta la empresa de donde sale.
  if tg_op = 'UPDATE' then
    v_orgs := v_orgs || public.org_de_la_ruta(old.name);
  end if;

  -- ⚠️ El bloqueo es la carrera: o la conversión espera a que esto termine, o esto espera a la
  -- conversión y ya la ve.
  perform 1 from public.organizaciones o where o.id = any (v_orgs) order by o.id for share;

  if exists (select 1 from public.organizaciones o where o.id = any (v_orgs) and o.tipo_servicio = 'plataforma')
     and not public.es_conexion_directa() then
    raise exception 'Los archivos de una empresa de plataforma no se cambian con un permiso anterior' using errcode = '42501';
  end if;
  return new;
end
$$;

-- `anon` y `authenticated` ya pasan por las políticas, en la misma escritura. En un reemplazo,
-- `new` trae en el INSERT a quien reemplaza. Y `update of owner_id`, porque al mover con la llave
-- de servicio Storage no toca esa columna, y el dueño anterior no es quien mueve.
-- ⚠️ Rechaza a CUALQUIER persona, también a la gente de la empresa: en B1 Storage le está cerrado.
-- Cuando B2 se lo abra, aquí se deja pasar a quien puede escribir en ella.
create trigger corte_archivos
  before insert or update of owner_id on storage.objects
  for each row
  when (new.owner_id is not null and current_user not in ('anon', 'authenticated'))
  execute function public.impedir_archivo_de_plataforma();


-- ════════════════════════════════════════════════════ Permisos ══

-- Sólo se lee: ni `service_role` la escribe, porque borrar un renglón levantaría el corte.
revoke all on public.accesos_cortados from public, anon, authenticated, service_role;
grant select on public.accesos_cortados to authenticated, service_role;

-- La que llaman las políticas.
revoke all on function public.mi_acceso_cortado() from public, anon;
grant execute on function public.mi_acceso_cortado() to authenticated, service_role;

-- Interna y de trigger: nadie.
revoke all on function public.acceso_cortado(uuid), public.cortar_accesos_anteriores(), public.impedir_acceso_cortado(),
  public.impedir_archivo_de_plataforma() from public, anon, authenticated, service_role;
