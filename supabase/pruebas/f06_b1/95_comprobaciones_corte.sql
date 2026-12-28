-- Comprobaciones de 20261227160000_corte_al_convertir.sql [F06·B1 · T37]. Corre como postgres
-- DESPUÉS de la migración, con las ayudas de los archivos 15 a 90. Lo que pide GoTrue
-- encendido (entrar, renovar, ligas) lo prueba aislamiento.sh, en su parte `corte`.
\set ON_ERROR_STOP 1
\set QUIET 1
\pset tuples_only on
\pset format unaligned
set client_min_messages = warning;

\echo '── T37 · 1 · Convertir corta todo lo anterior, y sólo de su gente'
\set todo 'contraseña,teléfono,códigos,sesión,renovar,factor,liga,email,google'
create view prueba.demas as
  with t as (select prueba.id(clave) as id from prueba.corte_gente where empresa = 'T' and clave <> 't_firma')
  select md5(string_agg(x, '|' order by x)) as huella from (
    select u::text x from auth.users u where id not in (select id from t)
    union all select s::text from auth.sessions s where user_id not in (select id from t)
    union all select f::text from auth.mfa_factors f where user_id not in (select id from t)
    union all select i::text from auth.identities i where user_id not in (select id from t)) y;
select huella as demas from prueba.demas \gset
create function prueba.convierte(e text) returns text language sql as $$
  select prueba.ve('socio', 'aal2', format('update organizaciones set tipo_servicio = ''plataforma'' where id = %L returning ''convertida''', prueba.id(e))) $$;
select prueba.igual('control: antes, ' || clave || ' tenía con qué entrar', prueba.entradas(clave), :'todo') from prueba.corte_gente where empresa = 'T';
select prueba.igual('control: antes, t_resp lee su empresa', prueba.ve('t_resp', 'aal1', 'select nombre from cliente_vencimientos()'), 'Vence T');
select prueba.ultimo() as marca \gset

-- Si no se puede cortar, no se convierte.
create function prueba.estorba() returns trigger language plpgsql as $$ begin raise exception 'estorbo'; end $$;
create trigger estorba before delete on auth.sessions for each row execute function prueba.estorba();
select prueba.igual('si el corte falla, la conversión también', prueba.convierte('T'), 'P0001 estorbo');
select prueba.igual('…y no queda nada a medias', concat_ws(' ', (select tipo_servicio from organizaciones where id = prueba.id('T')), prueba.entradas('t_resp'), (select count(*) from accesos_cortados)), 'consultoria ' || :'todo' || ' 0');
drop trigger estorba on auth.sessions;

select prueba.igual('el socio convierte T', prueba.convierte('T'), 'convertida');
select prueba.igual('después, a ' || clave || ' sólo le queda su identidad de correo', prueba.entradas(clave), 'email') from prueba.corte_gente where empresa = 'T' and clave <> 't_firma';
select prueba.igual('nadie más cambia: ni Summit ni otras empresas', (select huella from prueba.demas), :'demas');
select prueba.igual('un token de antes no lee nada · ' || clave || ' ' || aal, concat_ws(',',
    prueba.ve(clave, aal, 'select count(*)::text from cliente_mi_acceso()'), prueba.ve(clave, aal, 'select count(*)::text from cliente_vencimientos()'),
    prueba.ve(clave, aal, 'select count(*)::text from usuarios'), prueba.ve(clave, aal, 'select count(*)::text from preferencias_tablero')), '0,0,0,0')
  from prueba.corte_gente, unnest(array['aal1','aal2']) aal where empresa = 'T' and clave <> 't_firma';
select prueba.igual('control: el de otra empresa sigue leyendo', prueba.ve('v_resp', 'aal1', 'select nombre from cliente_vencimientos()') || ' ' || prueba.ve('v_resp', 'aal1', 'select count(*)::text from usuarios'), 'Vence V 1');

\echo '── T37 · 2 · El rastro'
select prueba.igual('un renglón por cuenta, con autor y empresa, y nada más que eso',
  (select string_agg(distinct concat_ws(' ', operacion, usuario_id = prueba.id('socio'), org_id = prueba.id('T'), contexto, (select string_agg(k, ',' order by k) from jsonb_object_keys(despues) k)), ' | ')
          || ' · ' || count(*) from audit_logs where tabla = 'accesos_cortados' and id > :marca),
  'INSERT t t Corte de accesos: la empresa pasó a plataforma cortado_en,cortado_por,org_id,usuario_id · 6');
select prueba.igual('ningún renglón nuevo lleva una contraseña ni una liga', (select count(*)::text from audit_logs where id > :marca and concat(antes, despues) ~ '(cifrada|liga|cambio|renueva)-'), '0');

\echo '── T37 · 3 · Mientras siga cortada'
select prueba.falla('ponerle contraseña', format('update auth.users set encrypted_password = ''x'' where id = %L', prueba.id('t_resp')), 'se cortaron');
select prueba.falla('abrirle sesión', format('insert into auth.sessions (id, user_id) values (gen_random_uuid(), %L)', prueba.id('t_resp')), 'se cortaron');
select prueba.falla('registrarle un factor', format('insert into auth.mfa_factors (id, user_id, factor_type, status, created_at, updated_at) values (gen_random_uuid(), %L, ''totp'', ''verified'', now(), now())', prueba.id('t_resp')), 'se cortaron');
begin;
update auth.users set encrypted_password = 'x' where id in (prueba.id('v_resp'), prueba.id('t_firma'));
insert into auth.sessions (id, user_id) select gen_random_uuid(), prueba.id(c) from unnest(array['v_resp','t_firma','cli_p_admin']) c;
select prueba.igual('control: a los demás sí', (select count(*)::text from auth.users where encrypted_password = 'x'), '2');
rollback;
select prueba.rechaza('levantarlo desde la app · ' || p, p, 'aal2', q || ' returning ''x''', 'permission denied') from unnest(array['socio','service_role','t_resp']) p,
  unnest(array['delete from accesos_cortados', 'update accesos_cortados set cortado_en = now()']) q;
select prueba.rechaza('llamar a ' || f || ' · ' || p, p, 'aal2', 'select public.' || f || '::text', 'permission denied') from unnest(array['socio','service_role','t_resp']) p,
  unnest(array['acceso_cortado(null)', 'cortar_accesos_anteriores()', 'impedir_acceso_cortado()', 'impedir_archivo_de_plataforma()']) f;

\echo '── T37 · 4 · Cuándo corta'
select coalesce(string_agg(x::text, '|' order by x::text), 'ninguno') as sello from accesos_cortados x \gset
update organizaciones set tipo_servicio = 'plataforma', giro = 'x' where id = prueba.id('T');
select prueba.igual('guardar una que ya era de plataforma no vuelve a cortar', (select string_agg(x::text, '|' order by x::text) from accesos_cortados x), :'sello');
begin;
update organizaciones set tipo_servicio = 'consultoria' where id = prueba.id('T');
update auth.users set encrypted_password = 'nueva' where id = prueba.id('t_resp');
select prueba.igual('de regreso en consultoría (sólo por consola) se le vuelve a dar acceso', prueba.entradas('t_resp') || ' ' || prueba.ve('t_resp', 'aal1', 'select nombre from cliente_vencimientos()'), 'contraseña,email Vence T');
update organizaciones set tipo_servicio = 'plataforma' where id = prueba.id('T');
select prueba.igual('…y convertirla otra vez, ahora por consola, corta otra vez', prueba.entradas('t_resp') || ' ' || prueba.ve('t_resp', 'aal1', 'select count(*)::text from cliente_vencimientos()'), 'email 0');
rollback;

\echo '── T37 · 5 · Archivos: Storage termina como service_role lo que una persona empezó antes'
-- `T` es de plataforma y `V` de consultoría. Así escribe Storage al final de una subida (con el
-- dueño que trae la liga) y de una mudanza. Con Storage de verdad lo prueba aislamiento.sh.
create function prueba.sube(e text, quien text) returns text language sql as $$
  select format('insert into storage.objects (bucket_id, name, owner_id) values (''documentos'', %L, %L) on conflict (id) do nothing returning ''entró''', prueba.id(e) || '/2026/' || coalesce(quien, 'app') || '.pdf', prueba.id(quien)) $$;
select prueba.rechaza('subir a una de plataforma con el permiso de ' || q, 'service_role', 'aal2', prueba.sube('T', q), 'no se cambian con un permiso anterior') from unnest(array['socio','consultor','auditor','t_resp']) q;
select prueba.igual('control: la app con su llave de servicio sí', prueba.servicio(prueba.sube('T', null)), 'entró');
select prueba.igual('control: en consultoría, ' || q || ' también', prueba.servicio(prueba.sube('V', q)), 'entró') from unnest(array['socio','consultor']) q;
create function prueba.mueve(de text, a text, quien text) returns text language sql as $$
  select format('update storage.objects set name = %L%s where name = %L returning ''movido''', prueba.id(a) || '/2026/movido.pdf', case when quien is not null then format(', owner_id = %L', prueba.id(quien)) end, prueba.id(de) || '/2026/' || case de when 'T' then 'app' else 'socio' end || '.pdf') $$;
select prueba.rechaza('sacar un archivo de una de plataforma', 'service_role', 'aal2', prueba.mueve('T', 'V', 'socio'), 'no se cambian con un permiso anterior');
select prueba.rechaza('meter un archivo en una de plataforma', 'service_role', 'aal2', prueba.mueve('V', 'T', 'socio'), 'no se cambian con un permiso anterior');
select prueba.igual('control: la app mueve en una de plataforma, aunque el archivo tenga dueño', prueba.servicio(prueba.mueve('V', 'T', null)), 'movido');

\echo '── T37 · 6 · Archivos: una sesión sólo escribe con la subida normal'
-- Cada operación que Storage sabe informar, más ninguna y varias inventadas. Con Storage de verdad, aislamiento.sh.
create function prueba.escribe_archivo(p_clave text, b text, p_operacion text, p_sql text) returns text language plpgsql as $$
declare v text;
begin
  perform set_config('storage.operation', p_operacion, false);
  v := prueba.ve(p_clave, 'aal2', format(p_sql, b, prueba.id('A') || '/2026/' || md5(p_clave || b || p_operacion)));
  perform set_config('storage.operation', '', false);
  return v;
end $$;
begin;
insert into prueba.operaciones select unnest(array['object.upload', 'storage.object.upload ', 'STORAGE.OBJECT.UPLOAD', 'storage.object.upload_update', 'storage.object.upload_signed',
  'storage.s3.upload', 'storage.s3.upload.create_multipart', 'storage.s3.upload.part', 'storage.s3.upload.part_copy', 'storage.s3.upload.complete_multipart',
  'storage.tus.upload.create', 'storage.tus.upload.part', 'storage.tus.upload.create_signed', 'storage.tus.upload.part_signed']);
select prueba.igual('subir en ' || b || ' de su empresa: sólo con la operación normal · ' || p,
  (select string_agg(op, ',') from (select op, prueba.escribe_archivo(p, b, op, 'insert into storage.objects (bucket_id, name) values (%L, %L) returning ''entró''') r from prueba.operaciones) x where r = 'entró'),
  'storage.object.upload') from unnest(array['socio','consultor','auditor']) p, unnest(array['documentos','evidencias']) b;
select prueba.igual('reemplazar en ' || b || ' de su empresa: sólo documentos y con la operación normal · ' || p,
  (select string_agg(op, ',') from (select op, prueba.escribe_archivo(p, b, op, 'with x as (update storage.objects set name = name where bucket_id = %L and name <> %L returning 1) select count(*)::text from x') r from prueba.operaciones) x where r <> '0'),
  case b when 'documentos' then 'storage.object.upload' end) from unnest(array['socio','consultor','auditor']) p, unnest(array['documentos','evidencias']) b;
rollback;
