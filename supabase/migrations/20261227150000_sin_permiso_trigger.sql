-- ============================================================================
-- F06·B1 · Nadie de la app pone triggers (T36)  ·  MIGRACIÓN 27
--
-- Con el permiso `TRIGGER`, un rol puede colgarle a una tabla una función suya. En
-- `audit_logs`, una que devuelva nulo la deja muda: el alta se guarda y no queda
-- renglón. En cualquier tabla, la función corre después como quien escriba, y a veces
-- quien escribe es el dueño, a quien el RLS no frena.
--
-- Venía del `grant all` de `20260821041500_permisos_de_esquema.sql`. Por la API no se
-- alcanza: exige una conexión SQL directa. La app no lo usa.
--
-- Los triggers que ya existen no cambian: para disparar no necesitan este permiso.
--
-- ⚠️ Un `grant all on all tables` lo devolvería, igual que a `TRUNCATE`: no lo repitas.
--
-- La prueba: `supabase/pruebas/f06_b1/correr.sh`.
-- ============================================================================

revoke trigger on all tables in schema public from public, anon, authenticated, service_role;

-- Y en las tablas que se creen después.
alter default privileges in schema public revoke trigger on tables from anon, authenticated, service_role;
