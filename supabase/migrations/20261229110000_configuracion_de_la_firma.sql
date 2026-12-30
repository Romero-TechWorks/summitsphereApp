-- ============================================================================
-- F06·B2 · Una cuenta `dev` no cambia la configuración real (T46)  ·  MIGRACIÓN 30
--
-- `config_firma` es una sola fila para las dos particiones, y su política de escritura sólo
-- pide `es_socio()`. Un socio de pruebas podía cambiar el nombre, el logotipo o los plazos
-- con los que trabaja la firma, y la bitácora no lo enseñaba: aparta lo de `dev`.
--
-- Desde aquí, una sesión `dev` sólo cambia lo que está dentro de `plantillas.dev`. Para todos
-- los demás —el socio real, `service_role` y la consola SQL— no cambia nada.
--
-- Por qué un trigger y no la política: el RLS no compara la fila de antes con la de después.
--
-- La prueba: `supabase/pruebas/f06_b2/correr.sh`.
-- ============================================================================

-- ⚠️ Compara la fila ENTERA, sin nombrar columnas: una columna nueva nace protegida. La única
-- que se aparta es `actualizado_en`, que la pone la base en cada cambio.
--
-- ⚠️ Va DESPUÉS del cambio y no antes: ahí ya se ve lo que de verdad quedó guardado, con lo que
-- hayan tocado otros triggers y con las columnas generadas, que antes todavía no tienen valor.
create or replace function public.candado_configuracion_firma()
returns trigger
language plpgsql set search_path = public
as $$
declare
  v_antes   jsonb;
  v_despues jsonb;
begin
  if not public.soy_dev() then
    return null;
  end if;

  v_antes   := to_jsonb(old) - 'actualizado_en';
  v_despues := to_jsonb(new) - 'actualizado_en';

  -- Lo suyo se aparta sólo si `plantillas` es un objeto en las dos: cambiarla por una lista o un
  -- texto se llevaría las reales, y así se compara tal cual.
  if jsonb_typeof(old.plantillas) = 'object' and jsonb_typeof(new.plantillas) = 'object' then
    v_antes   := v_antes   #- '{plantillas,dev}';
    v_despues := v_despues #- '{plantillas,dev}';
  end if;

  if v_antes is distinct from v_despues then
    raise exception 'Una cuenta de pruebas no cambia la configuración de la firma: sólo guarda sus propias plantillas'
      using errcode = '42501';
  end if;

  return null;
end
$$;

comment on function public.candado_configuracion_firma is
  'Una sesión dev sólo cambia config_firma.plantillas.dev. Compara la fila entera: una columna nueva queda protegida sola.';

create trigger config_firma_candado_dev
  after update on public.config_firma
  for each row execute function public.candado_configuracion_firma();

-- De trigger: nadie la llama. Para dispararse no necesita permiso.
revoke all on function public.candado_configuracion_firma() from public, anon, authenticated, service_role;
