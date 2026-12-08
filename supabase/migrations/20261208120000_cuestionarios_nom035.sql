-- ============================================================================
-- TW-CESARROEL · B1 · MOTOR DE CUESTIONARIOS (NOM-035, Guías I y III)
--
-- Va DESPUÉS de `20260929120000_alta_de_organizacion.sql`. No toca ninguna
-- tabla ni función existente: seis tablas nuevas, sus funciones, triggers,
-- políticas, índices y GRANT, todo en este archivo.
--
-- El cuestionario es un ARCHIVO (`src/lib/cuestionarios/definiciones/`); aquí
-- sólo viven las aplicaciones, quién contesta, los códigos y las respuestas.
-- La calificación NO se calcula en SQL: llega calculada desde el servidor.
--
-- ⚠️ **ANONIMATO DE LA GUÍA III (D12): sin hora, sin código, sin IP.**
--   · `cuest_respuestas` y `cuest_codigos` no tienen `creado_en` ni ninguna
--     columna con hora: con la hora de envío y la de uso del código se cruzan
--     código ↔ respuesta. La respuesta guarda el DÍA (`fecha date`).
--   · NINGUNA de las dos lleva el trigger `registrar_bitacora()`: escribiría en
--     `audit_logs` la fila entera con `creado_en = now()`, que es justo la hora
--     que se quiere evitar. **Choca con la regla 3 de `supabase/README.md`
--     (trigger de bitácora en cada tabla nueva) y gana el anonimato** (encargo).
--   · `cuest_participantes` tampoco: lleva nombre y contacto de la Guía I, y
--     `audit_logs` lo lee cualquier asignado a la organización (consultor
--     incluido), que no debe ver quién contestó la Guía I (D8).
--   · La respuesta de la Guía III no tiene `participante_id` ni referencia al
--     código: un CHECK lo garantiza. El folio es aleatorio, no un consecutivo.
--   · La identidad (nominativa/anónima) NO la elige quien crea la aplicación:
--     sale de `cuest_definiciones` (FK compuesta).
--   · Los socios leen la Guía III con `cuest_respuestas_gr3()`, no la tabla:
--     `xmin`/`ctid` de la tabla delatan el orden de llegada.
--
-- ⚠️ **GUÍA I CON NOMBRE: sólo quien esté en `cuest_lectores_gr1`** (D8, D12).
-- Ni el consultor ni los demás socios. La lista nace VACÍA y la llena el dueño
-- con un `insert` directo; desde la aplicación no se escribe.
--
-- ⚠️ `anon` no tiene NADA: ni tablas ni funciones. Desde
-- `20260821041500_permisos_de_esquema.sql` los privilegios por defecto le dan
-- todo a `anon`, así que aquí se le quitan explícitamente.
--
-- Escritura de respuestas: SÓLO por `cuest_enviar()`, que ejecuta SÓLO
-- `service_role` (la API de B2, que valida y califica antes de llamarla).
-- ============================================================================


-- ============================================================================
-- §1 · TABLAS
-- ============================================================================

-- Las definiciones registradas en `src/lib/cuestionarios/definiciones/`: su
-- `identidad` y los catálogos que usan. ⚠️ **La identidad de una aplicación NO
-- la elige quien la crea**: sale de aquí (trigger + FK compuesta). Sin esto,
-- una Guía III se podía crear «nominativa» y contestarse con nombre y token.
-- Catálogo de la plataforma, sin `org_id` (como `noms`). Sólo lectura desde la
-- app; una versión nueva de un cuestionario llega con su propia migración.
-- `pruebas/definiciones-bd.test.ts` compara esta siembra con el registro de TS.
create table public.cuest_definiciones (
  id                   text primary key
                       check (id ~ '^[a-z0-9][a-z0-9-]*@[A-Za-z0-9][A-Za-z0-9.-]*$'),
  identidad            text   not null check (identidad in ('nominativo','anonimo')),
  catalogos_requeridos text[] not null,
  unique (id, identidad, catalogos_requeridos)
);

comment on table public.cuest_definiciones is
  'Definiciones de cuestionario registradas (clave@version): identidad y catálogos que exigen. Las siembra la migración.';

-- siembra:cuest_definiciones (la lee pruebas/definiciones-bd.test.ts; un renglón por definición)
insert into public.cuest_definiciones (id, identidad, catalogos_requeridos) values
  ('nom035-gr1@1', 'nominativo', '{grupos}'),
  ('nom035-gr3@1', 'anonimo',    '{grupos,tipos_puesto,antiguedad}');
-- fin:cuest_definiciones

-- Una campaña: cliente, cuestionario@versión, periodo, estado y catálogos.
create table public.cuest_aplicaciones (
  id                   uuid primary key default gen_random_uuid(),
  org_id               uuid not null references public.organizaciones(id) on delete restrict,
  -- `clave@version` de la definición (p. ej. `nom035-gr3@1`). Una versión
  -- publicada no se edita, así que con esto se recupera la definición exacta.
  definicion_id        text not null,
  -- `identidad` de la definición: decide qué tablas aplican. Guía I =
  -- nominativo (participantes con token), Guía III = anonimo (códigos).
  -- La pone `cuest_fijar_definicion()` desde `cuest_definiciones`; si llega
  -- otra, la FK compuesta la rechaza.
  identidad            text not null check (identidad in ('nominativo','anonimo')),
  periodo_inicio       date,
  periodo_fin          date,
  estado               text not null default 'borrador'
                       check (estado in ('borrador','abierta','cerrada')),
  total_convocado      integer not null default 0 check (total_convocado >= 0),
  -- Opciones de los campos de catálogo de la definición, por nombre de
  -- catálogo: `{"grupos": [{"valor": "...", "etiqueta": "..."}], ...}`.
  -- `catalogos_requeridos` son los catálogos que usa la definición: también los
  -- pone `cuest_fijar_definicion()` y la FK compuesta impide contradecirlos. El
  -- CHECK exige que cada uno venga con al menos una opción bien formada.
  catalogos            jsonb  not null default '{}'::jsonb,
  catalogos_requeridos text[] not null,
  -- Fijo en 5 (D12): ningún grupo con menos de 5 respuestas sale en un informe.
  -- El CHECK es la garantía de que no se puede bajar.
  minimo_grupo         integer not null default 5 check (minimo_grupo = 5),
  -- D9: sólo aviso. Nada se borra solo.
  conservar_hasta      date,
  creado_en            timestamptz not null default now(),
  actualizado_en       timestamptz not null default now(),
  creado_por           uuid references public.usuarios(id),
  check (periodo_fin is null or periodo_inicio is null or periodo_fin >= periodo_inicio),
  foreign key (definicion_id, identidad, catalogos_requeridos)
    references public.cuest_definiciones (id, identidad, catalogos_requeridos),
  -- Destino de las FK compuestas de las tablas hijas: org, identidad y
  -- definición de un hijo son SIEMPRE las de su aplicación.
  unique (id, org_id, identidad),
  unique (id, org_id, identidad, definicion_id)
);

comment on table public.cuest_aplicaciones is
  'Aplicación de un cuestionario (NOM-035) a una organización. La abre y la cierra Summit.';

-- Quién ve la Guía I con nombre (D8, D12). Nace vacía; la llena el dueño.
create table public.cuest_lectores_gr1 (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organizaciones(id) on delete cascade,
  usuario_id  uuid not null references public.usuarios(id) on delete cascade,
  creado_en   timestamptz not null default now(),
  unique (org_id, usuario_id)
);

comment on table public.cuest_lectores_gr1 is
  'Lista explícita de quién lee la Guía I con nombre en una organización. Sólo la escribe el dueño (conexión directa).';

-- SÓLO Guía I: el personal convocado, con su token guardado como hash.
create table public.cuest_participantes (
  id             uuid primary key default gen_random_uuid(),
  aplicacion_id  uuid not null,
  org_id         uuid not null,
  identidad      text not null default 'nominativo' check (identidad = 'nominativo'),
  nombre         text not null check (length(btrim(nombre)) > 0),
  puesto         text,
  -- `valor` del catálogo `grupos` de la aplicación.
  grupo          text,
  contacto       text,
  -- sha256 en hex del token (`cuest_hash_credencial`). NUNCA el token.
  token_hash     text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  estado         text not null default 'pendiente' check (estado in ('pendiente','contesto')),
  creado_en      timestamptz not null default now(),
  foreign key (aplicacion_id, org_id, identidad)
    references public.cuest_aplicaciones (id, org_id, identidad) on delete cascade,
  unique (id, aplicacion_id)
);

comment on table public.cuest_participantes is
  'Sólo Guía I: personal convocado y su token (hash). Lo lee sólo cuest_lectores_gr1.';

-- SÓLO Guía III: códigos de un solo uso. SIN persona y SIN hora de uso.
create table public.cuest_codigos (
  id             uuid primary key default gen_random_uuid(),
  aplicacion_id  uuid not null,
  org_id         uuid not null,
  identidad      text not null default 'anonimo' check (identidad = 'anonimo'),
  -- sha256 en hex del código (`cuest_hash_credencial`). NUNCA el código.
  codigo_hash    text not null unique check (codigo_hash ~ '^[0-9a-f]{64}$'),
  usado          boolean not null default false,
  foreign key (aplicacion_id, org_id, identidad)
    references public.cuest_aplicaciones (id, org_id, identidad) on delete cascade
);

comment on table public.cuest_codigos is
  'Sólo Guía III: códigos de un solo uso (hash). Sin columna de persona ni de hora, a propósito.';

-- Las respuestas. Se escriben SÓLO con `cuest_enviar()`.
create table public.cuest_respuestas (
  id                      uuid primary key default gen_random_uuid(),
  aplicacion_id           uuid not null,
  org_id                  uuid not null,
  identidad               text not null check (identidad in ('nominativo','anonimo')),
  definicion_id           text not null,
  -- Aleatorio (48 bits de un uuid v4), nunca un consecutivo: un consecutivo
  -- ordena las respuestas y el orden se cruza con quién llegó antes.
  folio                   text not null unique check (folio ~ '^[0-9A-F]{12}$'),
  datos_generales         jsonb not null check (jsonb_typeof(datos_generales) = 'object'),
  respuestas              jsonb not null check (jsonb_typeof(respuestas) = 'object'),
  -- Calculada en el servidor con `calificar()`; aquí no se recalcula.
  calificacion            jsonb not null check (jsonb_typeof(calificacion) = 'object'),
  -- El DÍA, sin hora (D12). En hora de México.
  fecha                   date not null,
  -- Sólo Guía I.
  participante_id         uuid,
  consentimiento_texto    text,
  consentimiento_version  text,
  consentimiento_fecha    date,
  foreign key (aplicacion_id, org_id, identidad, definicion_id)
    references public.cuest_aplicaciones (id, org_id, identidad, definicion_id) on delete restrict,
  foreign key (participante_id, aplicacion_id)
    references public.cuest_participantes (id, aplicacion_id) on delete restrict,
  -- ⚠️ El candado del anonimato: una respuesta de la Guía III no puede llevar
  -- persona ni consentimiento; una de la Guía I los lleva siempre.
  constraint cuest_respuestas_anonimato_check check (
    (identidad = 'nominativo'
       and participante_id is not null
       and consentimiento_texto is not null and length(btrim(consentimiento_texto)) > 0
       and consentimiento_version is not null and length(btrim(consentimiento_version)) > 0
       and consentimiento_fecha is not null)
    or
    (identidad = 'anonimo'
       and participante_id is null
       and consentimiento_texto is null
       and consentimiento_version is null
       and consentimiento_fecha is null)
  )
);

comment on table public.cuest_respuestas is
  'Respuestas calificadas. Guía III: sin participante, sin código, sin IP y sin hora. Sólo las escribe cuest_enviar().';


-- ============================================================================
-- §2 · ÍNDICES
-- ============================================================================

create index cuest_aplicaciones_org_idx       on public.cuest_aplicaciones (org_id, estado);
create index cuest_lectores_gr1_usuario_idx   on public.cuest_lectores_gr1 (usuario_id);
create index cuest_participantes_apl_idx      on public.cuest_participantes (aplicacion_id);
create index cuest_participantes_org_idx      on public.cuest_participantes (org_id);
create index cuest_codigos_apl_idx            on public.cuest_codigos (aplicacion_id);
create index cuest_respuestas_apl_idx         on public.cuest_respuestas (aplicacion_id);
create index cuest_respuestas_org_idx         on public.cuest_respuestas (org_id);
-- Una persona, una respuesta: aunque alguien devolviera su estado a
-- `pendiente`, el token no sirve dos veces.
create unique index cuest_respuestas_participante_uq
  on public.cuest_respuestas (participante_id) where participante_id is not null;


-- ============================================================================
-- §3 · FUNCIONES
-- ============================================================================

-- El hash de un token o código: sha256 en hex del texto UTF-8. La API de B2
-- guarda así `token_hash` y `codigo_hash`, y `cuest_enviar()` compara igual.
create or replace function public.cuest_hash_credencial(p_credencial text)
returns text
language sql
immutable
strict
set search_path = public
as $$
  select encode(sha256(convert_to(p_credencial, 'UTF8')), 'hex')
$$;

-- ¿Trae `p_catalogos` cada catálogo requerido, con opciones {valor, etiqueta}?
create or replace function public.cuest_catalogos_validos(p_catalogos jsonb, p_requeridos text[])
returns boolean
language sql
immutable
set search_path = public
as $$
  select jsonb_typeof(p_catalogos) = 'object'
     and not exists (
       select 1
         from unnest(coalesce(p_requeridos, '{}')) as r(nombre)
        where jsonb_typeof(p_catalogos -> r.nombre) is distinct from 'array'
           or jsonb_array_length(p_catalogos -> r.nombre) = 0
           or exists (
                select 1
                  from jsonb_array_elements(p_catalogos -> r.nombre) as o(opcion)
                 where jsonb_typeof(o.opcion -> 'valor')    is distinct from 'string'
                    or jsonb_typeof(o.opcion -> 'etiqueta') is distinct from 'string'
                    or length(btrim(o.opcion ->> 'valor')) = 0
              )
     )
$$;

alter table public.cuest_aplicaciones
  add constraint cuest_aplicaciones_catalogos_check
  check (public.cuest_catalogos_validos(catalogos, catalogos_requeridos));

-- ¿Quien pregunta lee la Guía I con nombre de `p_org`? Lista explícita, cuenta
-- activa y dentro de su partición. SECURITY DEFINER porque se evalúa desde las
-- políticas y la lista no es legible para los demás.
create or replace function public.cuest_soy_lector_gr1(p_org uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
      from public.cuest_lectores_gr1 l
      join public.usuarios       u on u.id = l.usuario_id
      join public.organizaciones o on o.id = l.org_id
     where l.org_id     = p_org
       and l.usuario_id = auth.uid()
       and u.activo
       and o.es_demo    = public.soy_dev()
  )
$$;

comment on function public.cuest_soy_lector_gr1 is
  'Si quien pregunta está en cuest_lectores_gr1 para esa organización (y en su partición). Única llave de la Guía I con nombre.';

-- Avance de una aplicación: NÚMEROS, nunca filas. Para el consultor asignado y
-- los socios (dentro de su partición). A cualquier otro no le devuelve nada.
create or replace function public.cuest_avance(p_aplicacion uuid)
returns table (
  total_convocado   integer,
  participantes     integer,
  contestaron       integer,
  codigos           integer,
  codigos_usados    integer
)
language sql
stable
security definer
set search_path = public
as $$
  select a.total_convocado,
         (select count(*) from public.cuest_participantes p where p.aplicacion_id = a.id)::int,
         (select count(*) from public.cuest_respuestas   r where r.aplicacion_id = a.id)::int,
         (select count(*) from public.cuest_codigos      c where c.aplicacion_id = a.id)::int,
         (select count(*) from public.cuest_codigos      c where c.aplicacion_id = a.id and c.usado)::int
    from public.cuest_aplicaciones a
   where a.id = p_aplicacion
     and a.org_id in (select public.mis_organizaciones())
     and exists (
       select 1 from public.usuarios u
        where u.id = auth.uid() and u.activo and u.rol in ('socio','consultor')
     )
$$;

comment on function public.cuest_avance is
  'Cuántos convocados, cuántos contestaron y cuántos códigos se usaron. Socio o consultor asignado; sólo números.';

-- Los hijos heredan org e identidad de su aplicación (el navegador no los manda).
create or replace function public.cuest_heredar_de_aplicacion()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org       uuid;
  v_identidad text;
begin
  select a.org_id, a.identidad into v_org, v_identidad
    from public.cuest_aplicaciones a
   where a.id = new.aplicacion_id;

  if v_org is null then
    raise exception 'La aplicación % no existe', new.aplicacion_id using errcode = '23503';
  end if;

  new.org_id    := v_org;
  new.identidad := v_identidad;
  return new;
end
$$;

-- Identidad y catálogos requeridos salen de la definición, no de quien crea la
-- aplicación. Si no llegan, se ponen; si llegan distintos, la FK compuesta
-- hacia `cuest_definiciones` rechaza la fila.
create or replace function public.cuest_fijar_definicion()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_def public.cuest_definiciones%rowtype;
begin
  select * into v_def from public.cuest_definiciones where id = new.definicion_id;
  if found then
    new.identidad            := coalesce(new.identidad, v_def.identidad);
    new.catalogos_requeridos := coalesce(new.catalogos_requeridos, v_def.catalogos_requeridos);
  end if;
  return new;
end
$$;

-- Una aplicación que ya se abrió no cambia de cliente, de cuestionario, de
-- catálogos ni de personal convocado (las respuestas y el avance ya los usan),
-- no vuelve a borrador, y una cerrada no se reabre.
create or replace function public.cuest_proteger_aplicacion()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.estado = 'cerrada' and new.estado <> 'cerrada' then
    raise exception 'Una aplicación cerrada no se reabre' using errcode = '42501';
  end if;
  if old.estado <> 'borrador' then
    if new.estado = 'borrador' then
      raise exception 'Una aplicación abierta o cerrada no vuelve a borrador' using errcode = '42501';
    end if;
    if new.org_id               is distinct from old.org_id
    or new.definicion_id        is distinct from old.definicion_id
    or new.identidad            is distinct from old.identidad
    or new.catalogos            is distinct from old.catalogos
    or new.catalogos_requeridos is distinct from old.catalogos_requeridos
    or new.total_convocado      is distinct from old.total_convocado then
      raise exception 'Una aplicación abierta o cerrada no cambia de organización, cuestionario, catálogos ni personal convocado'
        using errcode = '42501';
    end if;
  end if;
  return new;
end
$$;

-- Participante que ya contestó: su nombre, puesto y grupo no cambian (la
-- respuesta y el resultado de la Guía I quedarían atribuidos a otra persona).
-- `token_hash` y `estado` además no los puede escribir `authenticated` (GRANT
-- por columna, §6): sólo `cuest_enviar()` y `service_role`.
create or replace function public.cuest_proteger_participante()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.estado = 'contesto'
     and (new.nombre is distinct from old.nombre
       or new.puesto is distinct from old.puesto
       or new.grupo  is distinct from old.grupo) then
    raise exception 'La persona ya contestó: su nombre, puesto y grupo no cambian' using errcode = '42501';
  end if;
  return new;
end
$$;

-- Bitácora de la lista de lectores, SIN `org_id`: así sólo la ve el socio de la
-- partición real (política de `audit_logs`), no el consultor asignado, que con
-- `registrar_bitacora()` vería quién lee la Guía I de su cliente. La org va
-- dentro de `antes`/`despues`.
create or replace function public.cuest_bitacora_lectores()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_antes   jsonb;
  v_despues jsonb;
begin
  if tg_op <> 'INSERT' then v_antes   := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then v_despues := to_jsonb(new); end if;
  insert into public.audit_logs
    (tabla, registro_id, operacion, usuario_id, org_id, antes, despues, contexto)
  values
    (tg_table_name, coalesce(v_despues, v_antes) ->> 'id', tg_op, auth.uid(), null,
     v_antes, v_despues, nullif(current_setting('app.contexto', true), ''));
  return coalesce(new, old);
end
$$;

-- Respuestas de la Guía III para los socios, SIN orden de llegada. Los socios no
-- leen la tabla (sus columnas de sistema `xmin`/`ctid` dan el orden en que se
-- escribieron, justo lo que el folio aleatorio evita): leen esto, ordenado por
-- folio, sin `id`, `xmin` ni `ctid`.
create or replace function public.cuest_respuestas_gr3(p_aplicacion uuid)
returns table (
  folio           text,
  datos_generales jsonb,
  respuestas      jsonb,
  calificacion    jsonb,
  fecha           date
)
language sql
stable
security definer
set search_path = public
as $$
  select r.folio, r.datos_generales, r.respuestas, r.calificacion, r.fecha
    from public.cuest_respuestas r
   where r.aplicacion_id = p_aplicacion
     and r.identidad     = 'anonimo'
     and public.es_socio()
     and r.org_id in (select public.mis_organizaciones())
   order by r.folio
$$;

comment on function public.cuest_respuestas_gr3 is
  'Respuestas de la Guía III (sin identidad) para los socios, ordenadas por folio: sin columnas de sistema que delaten el orden de llegada.';

-- ---------------------------------------------------------- cuest_enviar ---
--
-- El ÚNICO camino para guardar una respuesta. Sólo `service_role`. En una
-- transacción: la aplicación está abierta (y se bloquea para que nadie la
-- cierre a medias), el token o código existe, es de ESTA aplicación y no se ha
-- usado; se marca usado y se guarda la respuesta. Cualquier fallo → excepción
-- y no queda nada escrito.
--
-- ⚠️ El `update ... where not usado` es lo que impide el doble envío: dos
-- envíos simultáneos con el mismo código se forman en el candado de la fila,
-- y el segundo ya no encuentra un código sin usar.
--
-- El error del token/código es el mismo para falso, usado o de otra
-- aplicación: no se le dice a quien prueba cuál de los tres es.
create or replace function public.cuest_enviar(
  p_aplicacion             uuid,
  p_credencial             text,
  p_datos_generales        jsonb,
  p_respuestas             jsonb,
  p_calificacion           jsonb,
  p_consentimiento_texto   text default null,
  p_consentimiento_version text default null
)
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_apl          public.cuest_aplicaciones%rowtype;
  v_hash         text;
  v_participante uuid;
  v_codigo       uuid;
  v_folio        text;
  v_hoy          date := (now() at time zone 'America/Mexico_City')::date;
begin
  select * into v_apl
    from public.cuest_aplicaciones
   where id = p_aplicacion
     for share;

  if not found or v_apl.estado <> 'abierta' then
    raise exception 'cuest_enviar: la aplicación no está abierta' using errcode = 'P0001';
  end if;

  if p_credencial is null or length(p_credencial) = 0 then
    raise exception 'cuest_enviar: credencial no válida o ya usada' using errcode = 'P0001';
  end if;
  v_hash := public.cuest_hash_credencial(p_credencial);

  if v_apl.identidad = 'nominativo' then
    if p_consentimiento_texto is null or p_consentimiento_version is null then
      raise exception 'cuest_enviar: falta el consentimiento' using errcode = 'P0001';
    end if;

    update public.cuest_participantes
       set estado = 'contesto'
     where aplicacion_id = v_apl.id
       and token_hash    = v_hash
       and estado        = 'pendiente'
    returning id into v_participante;

    if v_participante is null then
      raise exception 'cuest_enviar: credencial no válida o ya usada' using errcode = 'P0001';
    end if;
  else
    if p_consentimiento_texto is not null or p_consentimiento_version is not null then
      raise exception 'cuest_enviar: la Guía anónima no guarda consentimiento nominativo' using errcode = 'P0001';
    end if;

    update public.cuest_codigos
       set usado = true
     where aplicacion_id = v_apl.id
       and codigo_hash   = v_hash
       and not usado
    returning id into v_codigo;

    if v_codigo is null then
      raise exception 'cuest_enviar: credencial no válida o ya usada' using errcode = 'P0001';
    end if;
  end if;

  -- Folio aleatorio; si choca (2^-48), se vuelve a tirar.
  loop
    v_folio := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
    exit when not exists (select 1 from public.cuest_respuestas where folio = v_folio);
  end loop;

  insert into public.cuest_respuestas (
    aplicacion_id, org_id, identidad, definicion_id, folio,
    datos_generales, respuestas, calificacion, fecha,
    participante_id, consentimiento_texto, consentimiento_version, consentimiento_fecha
  ) values (
    v_apl.id, v_apl.org_id, v_apl.identidad, v_apl.definicion_id, v_folio,
    p_datos_generales, p_respuestas, p_calificacion, v_hoy,
    v_participante,
    p_consentimiento_texto, p_consentimiento_version,
    case when v_apl.identidad = 'nominativo' then v_hoy end
  );

  return v_folio;
end
$$;

comment on function public.cuest_enviar is
  'Guarda una respuesta validando aplicación abierta y token/código de un solo uso, en una transacción. Sólo service_role.';


-- ============================================================================
-- §4 · TRIGGERS
-- ============================================================================

create trigger cuest_aplicaciones_actualizado_en before update on public.cuest_aplicaciones
  for each row execute function public.tocar_actualizado_en();
create trigger cuest_aplicaciones_definicion before insert or update on public.cuest_aplicaciones
  for each row execute function public.cuest_fijar_definicion();
create trigger cuest_aplicaciones_protege before update on public.cuest_aplicaciones
  for each row execute function public.cuest_proteger_aplicacion();
create trigger cuest_participantes_protege before update on public.cuest_participantes
  for each row execute function public.cuest_proteger_participante();

create trigger cuest_participantes_hereda before insert or update on public.cuest_participantes
  for each row execute function public.cuest_heredar_de_aplicacion();
create trigger cuest_codigos_hereda before insert or update on public.cuest_codigos
  for each row execute function public.cuest_heredar_de_aplicacion();

-- Bitácora SÓLO donde no rompe la privacidad (ver encabezado): la aplicación y
-- la lista de lectores (ésta sin `org_id`, para que el consultor no la vea).
-- Ni participantes, ni códigos, ni respuestas.
create trigger cuest_aplicaciones_bitacora after insert or update or delete on public.cuest_aplicaciones
  for each row execute function public.registrar_bitacora();
create trigger cuest_lectores_gr1_bitacora after insert or update or delete on public.cuest_lectores_gr1
  for each row execute function public.cuest_bitacora_lectores();


-- ============================================================================
-- §5 · RLS Y POLÍTICAS
-- ============================================================================

alter table public.cuest_definiciones  enable row level security;
alter table public.cuest_aplicaciones  enable row level security;
alter table public.cuest_lectores_gr1  enable row level security;
alter table public.cuest_participantes enable row level security;
alter table public.cuest_codigos       enable row level security;
alter table public.cuest_respuestas    enable row level security;

-- Definiciones: catálogo de la plataforma, lo lee cualquiera con sesión.
create policy "cuest_definiciones_select" on public.cuest_definiciones for select to authenticated
  using (true);

-- Aplicaciones: regla 1 a secas. La abre y la cierra Summit.
create policy "cuest_aplicaciones_select" on public.cuest_aplicaciones for select to authenticated
  using (org_id in (select public.mis_organizaciones()));
create policy "cuest_aplicaciones_insert" on public.cuest_aplicaciones for insert to authenticated
  with check (public.puedo_editar_org(org_id));
create policy "cuest_aplicaciones_update" on public.cuest_aplicaciones for update to authenticated
  using      (public.puedo_editar_org(org_id))
  with check (public.puedo_editar_org(org_id));
-- Sólo un borrador: una aplicación abierta ya tiene códigos o respuestas.
create policy "cuest_aplicaciones_delete" on public.cuest_aplicaciones for delete to authenticated
  using (public.puedo_editar_org(org_id) and estado = 'borrador');

-- Lectores: cada quien ve si está en la lista. Nadie la escribe desde la app.
create policy "cuest_lectores_gr1_select" on public.cuest_lectores_gr1 for select to authenticated
  using (usuario_id = auth.uid() and public.cuest_soy_lector_gr1(org_id));

-- Participantes (Guía I, con nombre): sólo el lector de la organización. El
-- alta (que fija el token) es de `service_role`; el lector corrige nombre,
-- puesto, grupo y contacto (GRANT por columna, §6) y quita a quien no contestó.
create policy "cuest_participantes_select" on public.cuest_participantes for select to authenticated
  using (public.cuest_soy_lector_gr1(org_id));
create policy "cuest_participantes_update" on public.cuest_participantes for update to authenticated
  using      (public.cuest_soy_lector_gr1(org_id))
  with check (public.cuest_soy_lector_gr1(org_id));
create policy "cuest_participantes_delete" on public.cuest_participantes for delete to authenticated
  using (public.cuest_soy_lector_gr1(org_id));

-- Códigos: ninguna política. Sólo `service_role` (la API) los crea y los lee;
-- el avance cuenta con `cuest_avance()`.

-- Respuestas: la tabla sólo la lee el lector, y sólo la Guía I. La Guía III la
-- leen los socios con `cuest_respuestas_gr3()` (sin orden de llegada). El
-- consultor no ve filas: sólo `cuest_avance()`.
create policy "cuest_respuestas_select" on public.cuest_respuestas for select to authenticated
  using (identidad = 'nominativo' and public.cuest_soy_lector_gr1(org_id));


-- ============================================================================
-- §6 · GRANT (supabase/README.md regla 3) y lo que se le quita a anon
-- ============================================================================

grant select                         on public.cuest_definiciones  to authenticated;
grant select, insert, update, delete on public.cuest_definiciones  to service_role;
grant select, insert, update, delete on public.cuest_aplicaciones  to authenticated;
grant select, insert, update, delete on public.cuest_aplicaciones  to service_role;
grant select                         on public.cuest_lectores_gr1  to authenticated;
grant select, insert, update, delete on public.cuest_lectores_gr1  to service_role;
grant select, delete                 on public.cuest_participantes to authenticated;
grant select, insert, update, delete on public.cuest_participantes to service_role;
grant select                         on public.cuest_codigos       to authenticated;
grant select, insert, update, delete on public.cuest_codigos       to service_role;
grant select                         on public.cuest_respuestas    to authenticated;
grant select, insert, update, delete on public.cuest_respuestas    to service_role;

-- Los privilegios por defecto del esquema le dieron todo a anon: se le quita.
revoke all on public.cuest_definiciones, public.cuest_aplicaciones, public.cuest_lectores_gr1,
              public.cuest_participantes, public.cuest_codigos, public.cuest_respuestas from anon;
-- Escritura sólo por service_role (y conexión directa) en estas cuatro.
revoke insert, update, delete, truncate, references, trigger
  on public.cuest_definiciones, public.cuest_lectores_gr1, public.cuest_codigos, public.cuest_respuestas
  from authenticated;
revoke truncate, references, trigger
  on public.cuest_aplicaciones from authenticated;
-- Participantes: ni alta ni UPDATE de tabla completa (el privilegio de tabla
-- abarcaría `token_hash` y `estado`): sólo por columna. ⚠️ Va DESPUÉS del
-- revoke, porque revocar el UPDATE de la tabla también quita el de columnas.
revoke insert, update, truncate, references, trigger
  on public.cuest_participantes from authenticated;
grant update (nombre, puesto, grupo, contacto) on public.cuest_participantes to authenticated;

-- Funciones: anon no ejecuta nada; `cuest_enviar` sólo service_role.
revoke all on function public.cuest_hash_credencial(text)                from public, anon;
revoke all on function public.cuest_catalogos_validos(jsonb, text[])     from public, anon;
revoke all on function public.cuest_soy_lector_gr1(uuid)                 from public, anon;
revoke all on function public.cuest_avance(uuid)                         from public, anon;
revoke all on function public.cuest_respuestas_gr3(uuid)                 from public, anon;
revoke all on function public.cuest_fijar_definicion()                   from public, anon, authenticated;
revoke all on function public.cuest_proteger_participante()              from public, anon, authenticated;
revoke all on function public.cuest_bitacora_lectores()                  from public, anon, authenticated;
revoke all on function public.cuest_heredar_de_aplicacion()              from public, anon, authenticated;
revoke all on function public.cuest_proteger_aplicacion()                from public, anon, authenticated;
revoke all on function public.cuest_enviar(uuid, text, jsonb, jsonb, jsonb, text, text)
  from public, anon, authenticated;

grant execute on function public.cuest_hash_credencial(text)            to authenticated, service_role;
grant execute on function public.cuest_catalogos_validos(jsonb, text[]) to authenticated, service_role;
grant execute on function public.cuest_soy_lector_gr1(uuid)             to authenticated, service_role;
grant execute on function public.cuest_avance(uuid)                     to authenticated, service_role;
grant execute on function public.cuest_respuestas_gr3(uuid)             to authenticated, service_role;
grant execute on function public.cuest_fijar_definicion()               to service_role;
grant execute on function public.cuest_proteger_participante()          to service_role;
grant execute on function public.cuest_bitacora_lectores()              to service_role;
grant execute on function public.cuest_heredar_de_aplicacion()          to service_role;
grant execute on function public.cuest_proteger_aplicacion()            to service_role;
grant execute on function public.cuest_enviar(uuid, text, jsonb, jsonb, jsonb, text, text) to service_role;
