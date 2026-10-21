# `supabase/` — el esquema versionado

```
supabase/
  config.toml          lo genera `npx supabase init`
  migrations/          AAAAMMDDHHMMSS_descripcion_en_espanol.sql
  functions/           Edge Functions, si hacen falta
```

**Reglas** (detalle en [`../guias/02_SUPABASE.md`](../guias/02_SUPABASE.md) §6):

1. El esquema se cambia **con migraciones, nunca desde el panel**.
2. **Aditivas**: una migración aplicada no se edita; se corrige con otra.
3. Cada migración de tabla nueva incluye, **en el mismo archivo**: la tabla con su
   `org_id`, su RLS activado, sus políticas, sus índices, su trigger de bitácora
   **y sus `GRANT`**. Nunca la tabla en una migración y sus políticas en otra —
   entre las dos hay una ventana con la tabla abierta.

   ⚠️ **Desde el 30 oct 2026 Supabase ya no concede solo el acceso del Data API a
   las tablas nuevas de `public`.** Sin el grant, supabase-js responde
   `permission denied` aunque las políticas estén bien. Lo cubre
   `20260821041500_permisos_de_esquema.sql` (`alter default privileges`), pero no
   se confía sólo en eso: cada tabla nueva lleva los suyos explícitos, al final
   del archivo y **antes** de cualquier `revoke` que la tabla necesite:

   ```sql
   grant select                         on public.mi_tabla to anon;
   grant select, insert, update, delete on public.mi_tabla to authenticated;
   grant select, insert, update, delete on public.mi_tabla to service_role;
   ```

   El grant es la puerta; la llave sigue siendo el RLS (`anon` no tiene ninguna
   política, así que no ve nada). `rls-check.yml` §6 falla si una tabla queda sin
   grant para `authenticated`.
4. **Cero enums de dominio.** `text` + `CHECK`.
5. Al cambiar el esquema, regenerar `src/types/database.ts` **en el mismo commit**.

Las tablas, ordenadas por la fase que las crea, están en
[`../docs/04_MODELO_DE_DATOS.md`](../docs/04_MODELO_DE_DATOS.md).
