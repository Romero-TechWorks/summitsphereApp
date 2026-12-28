-- Datos sembrados ANTES de 20261227160000_corte_al_convertir.sql [F06·B1 · T37]. Corre como
-- postgres. Tres empresas de consultoría con gente que ya usa su cuenta: `T` y `U` se
-- convierten; `V` no, y es quien delata un corte de más. No van en `prueba.personas`: las
-- fotos se comparan sin ellas.
\set ON_ERROR_STOP 1

create table prueba.corte_gente (clave text primary key, empresa text, rol_cliente text, activo boolean);
insert into prueba.corte_gente values
  ('t_admin', 'T', 'administrador', true), ('t_resp', 'T', 'responsable', true), ('t_colab', 'T', 'colaborador', true),
  ('t_dueno', 'T', 'dueno_proceso', true), ('t_sin', 'T', null, true), ('t_baja', 'T', 'responsable', false),
  ('u_resp', 'U', 'responsable', true), ('v_resp', 'V', 'responsable', true), ('t_firma', 'T', null, true);   -- `t_firma` es de Summit
insert into organizaciones (id, razon_social) select prueba.id(e), 'Empresa ' || e from unnest(array['T','U','V']) e;
insert into auth.users (id, email, aud, role, encrypted_password, recovery_token, email_change, email_change_token_new, phone, raw_user_meta_data)
select prueba.id(clave), clave || '@prueba.local', 'authenticated', 'authenticated', 'cifrada-' || clave, 'liga-' || clave, 'otro-' || clave, 'cambio-' || clave,
       '52' || row_number() over (order by clave), jsonb_build_object('nombre', clave) from prueba.corte_gente;
update usuarios set rol = 'consultor' where id = prueba.id('t_firma');
insert into usuarios_organizaciones (usuario_id, org_id, rol_cliente) select prueba.id(clave), prueba.id(empresa), rol_cliente from prueba.corte_gente;
update usuarios u set activo = false from prueba.corte_gente g where u.id = prueba.id(g.clave) and not g.activo;
insert into auth.sessions (id, user_id) select prueba.id('sesion:' || clave), prueba.id(clave) from prueba.corte_gente;
insert into auth.mfa_factors (id, user_id, factor_type, status, created_at, updated_at) select prueba.id('factor:' || clave), prueba.id(clave), 'totp', 'verified', now(), now() from prueba.corte_gente;
insert into auth.one_time_tokens (id, user_id, token_type, token_hash) select prueba.id('liga:' || clave), prueba.id(clave), 'recovery_token', clave from prueba.corte_gente;
insert into auth.refresh_tokens (token, user_id, revoked) select 'renueva-' || clave, prueba.id(clave), false from prueba.corte_gente;
insert into auth.identities (user_id, provider, provider_id) select prueba.id(clave), p, clave from prueba.corte_gente, unnest(array['email','google']) p;
insert into vencimientos (org_id, nombre, vence_en) select prueba.id(e), 'Vence ' || e, '2027-03-03' from unnest(array['T','U','V']) e;
insert into preferencias_tablero (usuario_id) select prueba.id(clave) from prueba.corte_gente;

-- Con qué puede entrar todavía esa cuenta.
create function prueba.entradas(p_clave text) returns text language sql security definer as $$
  select coalesce(nullif(concat_ws(',',
    (select nullif(concat_ws(',', case when encrypted_password <> '' then 'contraseña' end, case when phone is not null then 'teléfono' end,
                             case when concat(recovery_token, email_change, email_change_token_new) <> '' then 'códigos' end), '') from auth.users where id = prueba.id(p_clave)),
    (select 'sesión'   from auth.sessions        where user_id = prueba.id(p_clave) limit 1),
    (select 'renovar'  from auth.refresh_tokens  where user_id = prueba.id(p_clave)::text limit 1),
    (select 'factor'   from auth.mfa_factors     where user_id = prueba.id(p_clave) limit 1),
    (select 'liga'     from auth.one_time_tokens where user_id = prueba.id(p_clave) limit 1),
    (select string_agg(provider, ',' order by provider) from auth.identities where user_id = prueba.id(p_clave))), ''), 'nada') $$;
