-- ============================================================================
-- Alta de organización: la fila recién insertada tiene que poder leerse
-- ============================================================================
--
-- **El síntoma:** «new row violates row-level security policy for table
-- "organizaciones"» al dar de alta un cliente, con una cuenta `socio` — en las
-- dos particiones, la de pruebas y la real. Roto desde `A10`
-- (`20260825120000_particion_de_pruebas.sql`).
--
-- **La causa:** `crearOrganizacion()` hace `insert(...).select()`, es decir
-- `INSERT ... RETURNING`, y Postgres exige que la fila devuelta pase TAMBIÉN la
-- política de SELECT. Desde `A10` esa política es sólo
-- `id in (select mis_organizaciones())`, y `mis_organizaciones()` es STABLE:
-- lee `organizaciones` con la foto de la sentencia que la llama, en la que la
-- fila que se está insertando **todavía no existe**. El id nuevo nunca está en
-- el conjunto, y el INSERT entero se revierte.
--
-- Antes de `A10` no se notaba porque la política llevaba `or es_socio()` suelto,
-- que no lee la tabla. `A10` lo quitó con razón —esa rama se saltaba la
-- partición— y con él se fue lo único que dejaba ver la fila nueva.
--
-- ⚠️ `organizaciones` es la ÚNICA tabla con este problema: es la que
-- `mis_organizaciones()` recorre. Las demás filtran por `org_id` de una
-- organización que ya existía antes de la sentencia.
--
-- **El arreglo:** una segunda rama que evalúa la MISMA condición que
-- `mis_organizaciones()` le aplica a un socio —`es_demo = soy_dev()` y
-- `es_socio()`— pero sobre la propia fila, sin volver a leer la tabla. No abre
-- nada: para una fila ya existente es un subconjunto exacto de la primera rama,
-- y lleva la partición dentro, así que NO es el `or es_socio()` suelto que `A10`
-- prohíbe (regla 1).
--
-- Aditiva: sólo se recrea una política. Sin cambios de tipos.
-- ============================================================================

drop policy if exists "organizaciones_select" on public.organizaciones;

create policy "organizaciones_select" on public.organizaciones for select to authenticated
  using (
    id in (select public.mis_organizaciones())
    or (es_demo = public.soy_dev() and public.es_socio())
  );
