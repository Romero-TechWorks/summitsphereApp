# 08 · Seguridad y RLS

**La decisión que gobierna este documento:** SummitApp es **una instancia para
toda la cartera**. Los datos de organizaciones que compiten entre sí conviven en
la misma base. El aislamiento se garantiza **en PostgreSQL**, no en el frontend.

Esta es la diferencia grande con JDM Built, donde cada taller tiene su clon, su
propio Supabase, y el RLS operativo está de hecho abierto porque no hay nadie más
adentro. **Aquí eso sería una fuga.**

---

## §1 · Roles

| Rol | Ve | MFA |
|---|---|---|
| `socio` | **Toda la cartera.** Finanzas, facturación, configuración, instrucciones del asistente | **Obligatorio** |
| `consultor` | **Sólo sus organizaciones asignadas**, completas | Recomendado |
| `auditor` | Sus organizaciones asignadas. Audita y levanta hallazgos; **no edita documentos del cliente** | Recomendado |
| `administracion` | Datos comerciales y fiscales de toda la cartera. **No entra a expedientes técnicos** | **Obligatorio** |
| `cliente` | Sólo su organización. ⚠️ **No dar cuentas hasta terminar `F06·B1`** (§5) | Obligatorio para el administrador de la empresa *(propuesta `POR-4`)* |

⚠️ **`administracion` y los expedientes técnicos.** Que la persona de facturación
no vea los hallazgos de un cliente no es desconfianza: es reducir la superficie.
Un hallazgo filtrado de una planta es un problema para el cliente y para la firma.

⚠️ **PENDIENTE DE DECIDIR, y se nota en cuanto exista la primera cuenta de
administración.** Esta tabla dice que `administracion` ve *los datos comerciales
de toda la cartera*, pero **las políticas no lo contemplan**: filtran por
`mis_organizaciones()` o `es_socio()`, así que una cuenta de administración sin
asignaciones no ve **nada** — y su widget «contratos por renovar» sale vacío sin
explicar por qué. Dos salidas, y hay que elegir una antes de la Fase 06
(facturación):

1. **Una función `es_administracion()`** en la rama de SELECT de las tablas
   comerciales (`organizaciones`, `proyectos`) y en ninguna otra. Cumple lo que
   dice la tabla y deja fuera los expedientes técnicos.
2. **Asignar a esa cuenta las organizaciones que le tocan**, como a cualquiera.
   Más simple y más estricto; a cambio, alguien tiene que mantener la lista.

Hasta que se decida, una cuenta de administración se comporta como un consultor
sin clientes asignados.

El MFA se **impone en `src/proxy.ts`**, no en la interfaz: sin `aal2` en el JWT,
un `socio` no llega a ninguna ruta que no sea `/mfa`.

---

## §2 · El eje de la multi-tenencia

```sql
-- Qué organizaciones puede ver quien pregunta.
-- SECURITY DEFINER para poder leer usuarios_organizaciones sin recursión de RLS.
--
-- ⚠️ Desde A10 devuelve TODO lo que puedo ver, ya filtrado por partición y con
-- la cartera completa si soy socio. Ver «§2.1 · La partición de pruebas».
CREATE OR REPLACE FUNCTION mis_organizaciones()
RETURNS setof uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT o.id
    FROM organizaciones o
   WHERE soy_interno()               -- F06·B1: cuenta activa y que no sea `cliente`
     AND o.es_demo = soy_dev()
     AND CASE o.tipo_servicio
           WHEN 'consultoria' THEN
             es_socio()
             OR EXISTS (SELECT 1 FROM usuarios_organizaciones uo
                         WHERE uo.usuario_id = auth.uid() AND uo.org_id = o.id)
           WHEN 'plataforma' THEN      -- F06·B1: sólo la persona con soporte vigente
             tengo_soporte(o.id)       -- con `aal2` y su segundo factor de siempre. §5
           ELSE false
         END
$$;

CREATE OR REPLACE FUNCTION es_socio()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM usuarios WHERE id = auth.uid() AND rol = 'socio' AND activo
  )
$$;
```

⚠️ **`SET search_path = public` no es adorno.** Una función `SECURITY DEFINER` sin
`search_path` fijo puede ser secuestrada por un esquema en el path del que la
llama. Es la vulnerabilidad clásica de Postgres y Supabase la marca en su linter.

⚠️ **`STABLE`, no `VOLATILE`.** Sin eso, la función se evalúa una vez por fila y
una lista de 500 hallazgos hace 500 consultas a `usuarios_organizaciones`.

### La tercera función: quién ESCRIBE  [Fase 01]

`mis_organizaciones()` contesta *"¿la ve?"*. Para *"¿la toca?"* hay una más, y es
la que le da consecuencias a la columna `papel` de `usuarios_organizaciones`:

```sql
CREATE OR REPLACE FUNCTION puedo_editar_org(p_org uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT soy_interno()
     AND EXISTS (SELECT 1 FROM organizaciones o
                  WHERE o.id = p_org AND o.es_demo = soy_dev()
                    AND o.tipo_servicio = 'consultoria')   -- F06·B1: el soporte es de sólo lectura
     AND ( es_socio() OR EXISTS (
       SELECT 1 FROM usuarios_organizaciones
        WHERE usuario_id = auth.uid() AND org_id = p_org AND papel <> 'lectura'
     ) )
$$;
```

⚠️ La comprobación de partición se hace contra la fila de la organización **por su
clave primaria**, no con `p_org IN (SELECT mis_organizaciones())`: esta función se
evalúa una vez por fila en los `WITH CHECK`, y ahí una búsqueda por PK cuesta lo
que un `EXISTS` y un recorrido de la cartera entera no.

⚠️ **Una política que ESCRIBE usa `puedo_editar_org()`, nunca `mis_organizaciones()`** [F06·B1], ni
siquiera sumándole `es_socio()`: a un socio con soporte le devuelve la empresa de plataforma, y
podría borrar en ella. `correr.sh` falla si aparece una.

⚠️ **`lectura` es un papel de verdad, no una etiqueta.** Quien lo tenga ve el
expediente completo y no puede modificar nada — ni un contacto, ni el nombre del
cliente. Es el papel del consultor que entra a consultar un expediente que no
lleva, y del socio de una firma aliada que revisa sin tocar.

## §2.1 · La partición de pruebas  [`A10`, 25 ago 2026]

Encima de la multi-tenencia hay un segundo corte, y es **perpendicular** al
primero: la multi-tenencia separa a un cliente de otro dentro de la firma; la
partición separa **la firma entera de su banco de pruebas**.

El problema que resuelve: la instancia traía la cartera de demostración con la que
se le enseñó el flujo al cliente, y el cliente empezó a capturar lo real encima.
Borrar la demostración pierde el único juego de datos completo que existe para
probar; dejarla revuelta mete clientes inventados en el tablero de una firma que
audita de verdad.

**Toda la partición es una igualdad:**

```sql
organizaciones.es_demo = soy_dev()
```

```sql
CREATE OR REPLACE FUNCTION soy_dev()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM usuarios WHERE id = auth.uid() AND es_dev AND activo
  )
$$;
```

⚠️ **`dev` no es un rol, es una marca encima del rol.** Con un sexto valor en el
CHECK de `usuarios.rol`, `es_socio()` sería falso para la cuenta de pruebas y ésa
no podría dar de alta un cliente, importar el catálogo, borrar ni repartir equipo
— justo lo que hay que poder probar. Así la cuenta de pruebas es un socio
**completo dentro de su partición**, y además puede probar cómo se ve la app
siendo consultor o auditor.

### Dónde vive el corte, tabla por tabla

| Qué | Cómo se parte |
|---|---|
| Las ~32 tablas con `org_id` | Solas, por `mis_organizaciones()`. **Ni una política de dominio menciona `es_demo`** |
| `organizaciones` | `es_demo`, sellada por `sellar_particion()` |
| `normas` · `norma_clausulas` | `es_demo` propia; la cláusula la hereda de su norma. `UNIQUE (clave, es_demo)` |
| Storage (`documentos`, `evidencias`) | Por la `org_id` del primer segmento de la ruta, que ya pasa por `mis_organizaciones()` |
| `audit_logs` | Por `org_id`. Lo que no cuelga de ninguna organización, sólo el socio real |
| `config_firma.plantillas` | Por espacio de nombres en el jsonb (`src/lib/auth/particion.ts`): lo de pruebas vive en `plantillas.dev`. Es una tabla de una fila; no hay RLS que parta columnas |
| El resto de `config_firma` | **No se parte: `dev` lo lee y no lo cambia** [F06·B2]. Ver el candado 4 |
| `usuarios` | **No se parte.** La plantilla de personal de la firma es una sola |

### Lo que cambió en las políticas, y por qué no es una relajación

Hasta `A10`, toda política de dominio era:

```sql
USING (org_id IN (SELECT mis_organizaciones()) OR es_socio())
```

Esa segunda rama es **una puerta lateral que se salta cualquier filtro que se
ponga en la primera**: un socio de pruebas la cruzaría y vería los clientes
reales. La rama se mudó **dentro** de `mis_organizaciones()`, donde sí está
filtrada, y las 32 políticas quedaron en:

```sql
USING (org_id IN (SELECT mis_organizaciones()))
```

Para un socio que no sea dev el resultado es **idéntico** al de antes: antes veía
todas las organizaciones por la rama lateral, ahora las ve porque la función se
las devuelve. Para todos los demás tampoco cambia nada: sus organizaciones
asignadas están todas de su lado.

⚠️ **De paso se cerró un agujero que ya existía en Storage.** `documentos_borrar`
y `evidencias_borrar` decían `bucket_id = '…' AND es_socio()`, sin mirar la ruta:
un socio podía borrar cualquier objeto del bucket, **incluidos los que
`org_de_la_ruta()` no sabe leer y que por tanto nadie puede ver**. Poder borrar lo
que no se puede ver no es un permiso, es un accidente esperando.

### Los candados de la partición

1. **La partición la sella la base, no el navegador.** `sellar_particion()` pone
   `es_demo := soy_dev()` en el INSERT e impide cambiarla en el UPDATE. Es la
   misma decisión que `heredar_org_del_proyecto()`.
2. **Una cuenta de pruebas no puede quitarse su propia marca**, ni ponérsela a
   nadie: `proteger_rol_usuario()`. Sí puede administrar **otras cuentas de
   pruebas** —hace falta para probar los roles—, nunca una real. Sin esto la
   partición sería una cortesía y no un candado.
3. **La salida del dueño existe y es una sola:** una conexión directa —psql, el
   editor SQL del panel— sí puede mover una fila de lado. Tiene que poder: es
   como se marcó la cartera de demostración al aplicar `A10`.
4. **Una cuenta de pruebas no cambia la configuración real de la firma** [F06·B2].
   `config_firma` es una sola fila y su política sólo pide `es_socio()`, así que el
   trigger `config_firma_candado_dev` compara la fila **entera** antes y después: una
   sesión `dev` sólo cambia lo que está dentro de `plantillas.dev`, y lo demás se
   rechaza con `42501`. No nombra columnas: una nueva nace protegida. La prueba:
   `bash supabase/pruebas/f06_b2/correr.sh`.

⚠️ **`service_role` se salta la partición entera**, igual que se salta el
aislamiento entre clientes. El cron y las rutas de API con la llave de servicio
ven las dos mitades. Es el mismo reparto de siempre y no cambia con esto.

⚠️ **El consecutivo de folios también se partió.** `asignar_folio_auditoria()` es
SECURITY DEFINER y cuenta fuera del RLS; sin partirlo, una auditoría de prueba se
llevaba el `AUD-2026-007` y el cliente pasaba del 006 al 008 sin explicación. La
partición de pruebas usa el prefijo `DEMO-`, que además se lee de un vistazo en
una captura de pantalla.

---

### La plantilla de política

**Toda** tabla de dominio lleva estas cuatro. Sin excepciones:

```sql
ALTER TABLE hallazgos ENABLE ROW LEVEL SECURITY;

-- ⚠️ SIN `OR es_socio()`. Esa rama vive dentro de mis_organizaciones() desde
-- A10; escribirla aquí abre una puerta lateral que se salta la partición.
CREATE POLICY "hallazgos_select" ON hallazgos FOR SELECT TO authenticated
  USING (org_id IN (SELECT mis_organizaciones()));

CREATE POLICY "hallazgos_insert" ON hallazgos FOR INSERT TO authenticated
  WITH CHECK (puedo_editar_org(org_id));

CREATE POLICY "hallazgos_update" ON hallazgos FOR UPDATE TO authenticated
  USING      (puedo_editar_org(org_id))
  WITH CHECK (puedo_editar_org(org_id));

-- DELETE: deliberadamente ausente. Un hallazgo se anula, no se borra.
```

### Dónde SÍ hay DELETE, y con qué candado  [Fases 01, 02 y 03]

La regla 13 no es «nada se borra nunca»: es «no se borra la evidencia de
auditoría». La línea vive **en una función por tabla**, para que ampliarla sea
tocar un sitio:

| Función | Qué exige | Ampliada en |
|---|---|---|
| `puedo_borrar_org()` | socio, empresa de consultoría **y** sin `documentos`, `auditorias` ni `hallazgos` | F03 — completa |
| `puedo_borrar_proyecto()` | socio, empresa de consultoría **y** sin `documentos` ni `auditorias` | F03 — completa |
| `puedo_borrar_documento()` | editor **y** sin ninguna versión `aprobado` u `obsoleto` | — |

Y las tablas con DELETE abierto al editor porque **no son evidencia**:
`tareas_etapa` (trabajo interno de método), `procesos` (el mapa cambia con los
años), `riesgos` (un taller de análisis produce filas mal capturadas) y el
**alcance, el equipo y la agenda** de una auditoría, que son planeación y se
reordenan hasta el día antes. En cambio, `adjuntos` sólo lo borra un **socio**, y
`documento_versiones` sólo si está en `borrador`.

`auditoria_items` lleva su condición **en la propia política**, sin función: el
auditor «añade, quita y reordena antes de entrar», pero un ítem que ya produjo un
hallazgo es la cita de ese hallazgo y se queda.

### Lo que no se borra NUNCA, y por qué no bastaba con no poner la política  [F03]

`hallazgos`, `auditorias` y `hallazgos_historial` **no tienen política de
DELETE**. Eso detiene a `authenticated`… y a nadie más.

⚠️ **`service_role` se salta el RLS.** Ausencia de política no es ausencia de
permiso: cualquier API route con la llave de servicio podría borrar un hallazgo.
Es el mismo problema que ya tenía `audit_logs`, y se cierra con los mismos **dos**
candados, al final de la migración de la fase:

1. **Revocar el permiso.** `revoke delete on hallazgos, auditorias` y
   `revoke insert, update, delete on hallazgos_historial` a `anon`,
   `authenticated` **y `service_role`**. El grant es la puerta; sin puerta no hay
   intento.
2. **Un trigger que grita.** `impedir_borrado_de_evidencia()` sobre `hallazgos` y
   `auditorias`, e `impedir_cambios_historial()` sobre el historial. Porque el
   candado 1 lo deshace sin querer el próximo `grant all on all tables in schema
   public` —que es justo lo que hace `20260821041500_permisos_de_esquema.sql`— y
   entonces el borrado volvería a ser posible sin que nadie lo note. El trigger
   corre para todos y no depende de ningún grant.

⚠️ Revocar el INSERT del historial **no rompe nada**: lo escribe
`registrar_historial_hallazgo()`, que es `SECURITY DEFINER` y corre como dueño de
la tabla. Está comprobado (prueba 42 de `D00`).

⚠️ **`TRUNCATE` no dispara los triggers por fila** [F06·B1]: vaciar una tabla no dejaría rastro. Por eso:

- `anon`, `authenticated` y `service_role` **no lo tienen en ninguna tabla de `public`**, ni en las que se creen
  después con `postgres`. ⚠️ Un `grant all on all tables` se lo devolvería: no lo repitas.
- Tampoco tienen `TRIGGER`: con él se le cuelga a `audit_logs` una función que devuelve nulo y la bitácora se
  calla, o una que después corre como el dueño. Los triggers que ya existen no lo necesitan para disparar.
- En `audit_logs`, `hallazgos_historial`, `bitacora_proyecto` y `soportes_autorizados`, `impedir_vaciado()` lo
  rechaza además a cualquiera, también al dueño y por `CASCADE`.
- En `audit_logs` sólo insertan las funciones de la base y `service_role`, y éste sólo las dos notas que la app escribe
  hoy: la de una cuenta (`lib/api/usuarios.ts`) y la del panel de cuestionarios. Una nota nueva se añade en
  `impedir_bitacora_inventada()` [F06·B2]. Ninguno de los tres roles tiene `UPDATE`
  sobre su secuencia: con `setval()` se frenaría toda escritura.

⚠️ **`bitacora_legible()` no abre nada que la política cierre** [F06·B5]. Es `SECURITY INVOKER` y además exige
`es_socio()`; `anon` y `service_role` no la ejecutan. No la pases a `DEFINER`: se saltaría el soporte de las empresas
de plataforma y la partición de pruebas.

- **Lista blanca de campos.** Sólo salen valores de los que están en `c_campos`. De los demás, y de todo `cuest_*`, se
  dice que cambiaron. Un archivo incrustado (`data:`) tampoco sale de un campo permitido.
- **Un nombre sale sólo si el registro es de la empresa del renglón.** En una fila vieja cruzada, lo de la otra
  empresa se dice «un registro que ya no está». Una mudanza anotada en un solo renglón, como antes de
  `20261227140000`, se anuncia como mudanza y sólo con el lado de esta empresa.
- **El nombre de un catálogo que no se puede leer no sale**, aunque su rastro sí se alcance: es de pruebas. Sólo se usa
  el rastro si el catálogo se borró y no era de pruebas.
- **Renglones que la política deja leer al socio y aquí no salen** (Charles, 28 dic 2026). En `audit_logs` están todos:
  - los catálogos de pruebas;
  - de una cuenta `dev`, todo: lo que hizo y lo que se le hizo a su cuenta. Vale la marca de **hoy**: al ponérsela a
    alguien, también deja de salir lo que hizo antes;
  - de un cliente de plataforma, sus inicios de sesión y lo que cambia en su cuenta y sus aparatos, también con soporte.
    Lo que Summit o el sistema hace con ella (alta, rol, contraseña, baja, corte) sí sale.
- `cuentas_de_plataforma()` le dice a la función cuáles son esas cuentas. Es `DEFINER` porque un socio sin soporte no
  lee sus asignaciones; da sólo identificadores, y a quien no es socio, nada. Incluye a quien ya no está en la empresa
  [F06·B2]: al quitarlo, lo suyo volvía a salir.
- **No se guarda en el aparato**: ni en IndexedDB (`persistencia.ts`) ni en memoria al salir de la pestaña.

⚠️ **Una fila que cambia de empresa deja un renglón en cada una, sólo con lo suyo** [F06·B1]. Con uno solo, la
empresa nueva leería los datos de la anterior. No lo juntes: `registrar_bitacora()`, `docs/04`. Lo mismo en
`registrar_historial_hallazgo()` y `registrar_cambio_etapa()`: escriben sólo en la nueva y sin el valor anterior. Un
trigger nuevo que copie valores de `old` a otra tabla sigue esta regla.

Lo que sí se puede hacer con un hallazgo: **anularlo con motivo** —el CHECK exige
que `motivo_anulacion` no venga vacío— o **reclasificarlo**, y las dos cosas dejan
su renglón en `hallazgos_historial`.

⚠️ **Leer y escribir usan funciones distintas a propósito.** El `SELECT` va por
`mis_organizaciones()` —el papel no cambia lo que se ve— y el `INSERT`/`UPDATE`
por `puedo_editar_org()`, que además excluye a `lectura`. Escribir las cuatro con
la misma condición era lo que decía este documento hasta la Fase 01, y dejaba el
papel sin efecto.

⚠️ **Lo que cuelga de otra fila no manda su `org_id`: lo hereda.** Lo reciben de
un trigger `BEFORE`, porque `WITH CHECK` sólo comprueba que la organización sea
**una de las tuyas**, no que sea **la de la fila padre**: con dos clientes
asignados, el alcance de uno podría acabar colgado del expediente del otro sin
violar ninguna política. Hay cuatro de estos triggers:

| Función | La ponen en |
|---|---|
| `heredar_org_del_proyecto()` | alcance, bitácora, `tareas_etapa`, `requisitos` |
| `heredar_org_del_documento()` | `documento_versiones`, `documento_clausulas` |
| `heredar_org_del_indicador()` | `mediciones` |
| `heredar_org_del_adjunto()` | `adjuntos`, **a partir del campo dominante** — y su `coalesce` lleva el mismo orden que `CAMPOS_DOMINANTES` en el cliente. Desde F03 la rama de `hallazgo_id` va entre la de la tarea y la del documento |
| `heredar_org_de_la_auditoria()` | alcance, equipo, agenda y `auditoria_items`  [F03] |
| `resolver_org_del_hallazgo()` | `hallazgos`  [F04·B0] — ver abajo |
| `resolver_org_de_la_accion()` | `acciones`  [F04·B1] — del hallazgo, del plan o del cambio; de la propia fila cuando es una mejora suelta |
| `heredar_org_del_cambio()` | `cambios_sgc_documentos`  [F04·B1] |
| `heredar_org_del_hallazgo()` | `hallazgos_historial`  [F03] |

⚠️ **`hallazgos` es la excepción desde F04·B0, y el candado CAMBIA DE SITIO, no se
afloja.** Con `auditoria_id` nullable —una NC nace igual de una queja— ya no
siempre hay fila padre de la que heredar. `resolver_org_del_hallazgo()` la saca de
la auditoría cuando la hay, y cuando no, la manda la fila y **la valida la política
de INSERT**: `with check (public.puedo_editar_org(org_id))`, que es la que siempre
decidió quién escribe dónde. Lo que se añade encima es que en un UPDATE de una NC
sin auditoría **la `org_id` ya no se mueve** —cambiarla llevaría el hallazgo al
expediente de otro cliente y dejaría su historial en el de origen—, que es
exactamente lo que el `WITH CHECK` por sí solo no impide.

⚠️ **Y `heredar_org_de_la_auditoria()` NO se tocó.** La comparten seis tablas más
y en todas ellas la auditoría es obligatoria de verdad: aflojarla ahí sería abrir
seis puertas para arreglar una. La función nueva es sólo para `hallazgos`, y **el
trigger conserva su nombre** (`hallazgos_org`) porque de su lugar alfabético
depende que `hallazgos_valida` compare contra una `org_id` ya puesta.

Y cuatro guardas del mismo tipo, que comprueban que una fila referenciada sea
**del mismo cliente**: `validar_sitio_del_proyecto()`,
`validar_contacto_de_la_org()` (el dueño de un proceso), y desde la Fase 03
`validar_referencia_de_la_org()` —el sitio, el proceso o el contacto que toca una
fila de auditoría— y `validar_contexto_de_la_auditoria()` —su proyecto y su
programa—.

⚠️ **Toda clave foránea entre dos tablas con `org_id` apunta a la misma empresa** [F06·B1], también para
`service_role`. `20261227140000_bitacora_completa.sql` pone dos candados a partir del catálogo:

- `zz_misma_empresa` → `validar_misma_empresa()`: al crear, o al cambiar el enlace o la empresa. El nombre lo deja
  **al final**, después de los que ponen la `org_id`. El error no distingue «es de otra» de «no existe».
- `zz_mudanza_candado` y `zz_mudanza` → `vigilar_mudanza()`: lo apuntado no cambia de empresa mientras algo de la
  suya lo apunte. Bloquean la fila, y por eso apuntar y mudar a la vez tampoco la cruza.

**Una tabla o una columna nueva no los recibe sola:** su migración los crea, y `correr.sh` falla si faltan. Una
fila vieja cruzada se sigue pudiendo editar; las encuentra `supabase/pruebas/f06_b1/revisar_accion_origen.sql`.
Los cuestionarios ya llevan la empresa en su clave hacia la aplicación.

⚠️ **`push_suscripciones` es la ÚNICA tabla de dominio sin `org_id`** [F04·B3], y
no contradice la regla 1: no cuelga de ninguna organización, cuelga de la
persona. Su política es `usuario_id = auth.uid()` en las cuatro operaciones,
**sin rama de socio y sin `mis_organizaciones()`** — la suscripción de otro es su
teléfono, no un dato de un cliente, y un socio no tiene ningún motivo para verla.
Es también la única que **sí borra**: desuscribirse es quitarle el permiso a un
aparato, no destruir evidencia.

⚠️ **`correr_avisos_programados()` y `armar_resumen_diario()` corren FUERA del
RLS** y llevan `revoke` a `public`, `anon` y `authenticated`. Tienen que ver las
acciones de todas las organizaciones para contar vencimientos —igual que
`asignar_folio_auditoria()` con los folios—, y por eso sólo las llama
`/api/cron/*` con `service_role`. **Un usuario autenticado que intente
`rpc('correr_avisos_programados')` recibe 42501**, y está comprobado.

⚠️ **`validar_referencia_de_la_org()` ganó dos ramas en F04·B1**, `contacto_id` y
`proyecto_id`, porque `quejas` referencia un contacto y `cambios_sgc` un proyecto.
Mira las columnas con `to_jsonb`, así que **la ampliación es aditiva**: las cinco
tablas que ya la usaban no tienen ninguna de las dos y no cambian de
comportamiento. No servía `validar_contexto_de_la_auditoria()`: lee
`new.programa_id` directo, y en una tabla que no lo tiene revienta en tiempo de
ejecución.

⚠️ **`acciones` valida además que sus TRES padres sean del mismo cliente.** Con
dos clientes asignados, una acción de un hallazgo del A podría colgar del plan de
mejora del B sin violar ninguna política: el `WITH CHECK` sólo comprueba que la
organización sea una de las tuyas, no que sea la de la fila padre. Lo mira
`resolver_org_de_la_accion()`. Ninguna la puede hacer una clave foránea ni un CHECK, porque tienen que
mirar otra tabla.

⚠️ **El orden de los triggers `BEFORE` importa y Postgres los dispara en orden
alfabético de nombre.** `auditoria_sitios_org` corre antes que
`auditoria_sitios_valida`, que es lo que hace falta: primero se hereda la `org_id`
y después se valida contra ella. Renombrar uno rompería la guarda **en silencio**,
así que la dependencia va escrita en la migración.

⚠️ **`USING` y `WITH CHECK` en el UPDATE, las dos.** `USING` decide qué filas
puedes tocar; `WITH CHECK` decide en qué se pueden convertir. Sólo con `USING`,
un consultor puede tomar un hallazgo suyo y **cambiarle el `org_id`** a otra
organización. La fila se le escapa de las manos y aterriza en el expediente
equivocado.

⚠️ **`TO authenticated`, siempre.** Una política sin rol explícito aplica también
a `anon`. Ver §5.

---

## §3 · Las trampas de RLS que ya costaron caro

- **Un DELETE o UPDATE bloqueado por RLS no es un error.** Un INSERT rechazado
  devuelve `42501` y se ve. Un UPDATE sobre filas que la política no deja tocar
  **afecta a cero filas** y PostgREST responde **200 con lista vacía**. Síntoma:
  *"lo cierro, desaparece, lo refresco y vuelve"*. **Receta: pide `.select()` y
  trata `0 filas` como error.** Con el RLS cerrado de este proyecto esto pasa
  seguido — es el caso normal, no la excepción.

- **Las vistas llevan `security_invoker = true`.** Sin eso, una vista corre con
  los permisos de quien la creó (normalmente el dueño de la base) y **se salta el
  RLS de las tablas que consulta**. Una vista de tablero sin esa propiedad le
  enseña la cartera entera a cualquiera con sesión. Al recrear una vista, se
  mantiene la propiedad.

  ```sql
  CREATE OR REPLACE VIEW hallazgos_abiertos
  WITH (security_invoker = true) AS
  SELECT ...
  ```

- **Recursión de políticas.** Si la política de `usuarios_organizaciones`
  consultara `usuarios_organizaciones`, Postgres entra en bucle y devuelve
  `infinite recursion detected in policy`. Por eso `mis_organizaciones()` es
  `SECURITY DEFINER`: se sale del RLS a propósito, una sola vez y en un lugar
  auditado.

- **El `service_role` salta todo.** Es correcto y es el punto: por eso vive
  **sólo** en API routes del servidor y **jamás** en un componente `'use client'`.
  Una `SUPABASE_SERVICE_ROLE_KEY` en el bundle es la base entera abierta a
  cualquiera que abra las herramientas de desarrollo.

---

## §4 · Storage

Cinco buckets, **todos privados**. Los dos primeros existen desde F02·B2b
(`20260822120100_storage_documentos_y_evidencias.sql`); los otros tres llegan con
su fase:

| Bucket | Guarda | Nota |
|---|---|---|
| `documentos` | Documentos del SGC de los clientes | Lectura por URL firmada |
| `evidencias` | Fotos y archivos de auditoría y de acciones | ⚠️ **Lo ya subido no se ve sin señal**; tomarlo sí |
| `biblioteca` | PDFs normativos por organización | ⚠️ Normas bajo licencia |
| ~~`constancias`~~ | ⚠️ **Ya no se crea** (`F03`, 23 sep 2026): Summit no emite DC-3. El PDF que manda el agente externo es evidencia y va a `evidencias` | |
| `fiscal` | CSD: `.cer` y `.key` | ⚠️ **Sin política de SELECT para nadie.** Se sube y no se vuelve a bajar |

Las políticas de Storage filtran por el **primer segmento de la ruta**, que es la
organización:

```sql
-- documentos/{org_id}/{documento_id}/{version_id}.{ext}
-- evidencias/{org_id}/{aaaa}/{adjunto_id}.{ext}
CREATE POLICY "documentos_leer" ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'documentos'
  AND public.org_de_la_ruta(name) IN (SELECT public.organizaciones_de_storage())
);
```

⚠️ **Los archivos se leen con `organizaciones_de_storage()`, no con `mis_organizaciones()`** [F06·B1].
En consultoría son lo mismo. Con soporte en una empresa de plataforma sólo pasa la descarga con sesión
(`storage.operation` = `storage.object.get_authenticated`); firmar una liga, listar, copiar o cualquier
operación vacía o desconocida, no. En la app: `.download()`, nunca `.createSignedUrl()`.

⚠️ **`public.org_de_la_ruta(text)`, no `storage.foldername(name)[1]::uuid`**, y
por dos motivos: (1) un primer segmento que no sea un UUID daría un 22P02
—*«invalid input syntax for type uuid»*— **dentro de una política**, que es un
error incomprensible donde lo correcto es un simple «no»; la función devuelve
`null` y ya. (2) `storage.foldername` está declarada VOLATILE en el esquema de
Supabase, y una función volátil dentro de una política se reevalúa por fila;
`split_part(ruta, '/', 1)` es inmutable de verdad.

⚠️ **Quién sube pasa por `puedo_editar_org()`**, igual que en las tablas: el
papel `lectura` no escribe tampoco en Storage.

⚠️ **Sólo existe una forma de subir: la normal, `.upload()`** [F06·B1, `20261227160000`]. `documentos_subir`,
`documentos_reemplazar` y `evidencias_subir` piden `storage.operation = 'storage.object.upload'`; vacía o
desconocida, no pasa. Vale en **todas** las empresas. Con una sesión ya no sirven las ligas de subida
(`.createSignedUploadUrl()`), las subidas por partes, S3, `.copy()`, `.move()` ni `.update()`. Para reemplazar
un documento: `.upload()` con `upsert: true`.
- **Por qué:** varias de esas vías preguntan el permiso al empezar y terminan después sin volver a preguntar, y
  al fallar Storage puede borrar un archivo que está en uso. Con ellas se podía cambiar o perder un archivo de una
  empresa ya convertida (§5).
- **Una función futura que necesite otra vía la abre en esas políticas, a propósito**, con su prueba: la batería
  falla en cuanto una de ellas funcione.
- Quien llama no elige la operación: Storage la pone según la ruta que atiende. `service_role` no pasa por las
  políticas. Leer y borrar no cambian.
- ⚠️ Si Storage dejara de informarla, **nadie de Summit podría subir archivos**. Cómo confirmarlo y cómo
  regresar: `docs/09`, `G09`.

⚠️ **`evidencias` NO tiene política de UPDATE, y es deliberado.** Una evidencia
no se reemplaza: si la foto salió movida, se sube otra. Que un objeto de
evidencia cambie de contenido conservando su ruta es exactamente lo que un
auditor externo no puede permitir — la fila de `adjuntos` diría una cosa y el
archivo sería otra.

⚠️ **Borrar del bucket es sólo del socio**, en los dos. Y borrar la fila de
`adjuntos` **no borra el objeto**: mientras no haya cron de limpieza, un archivo
huérfano cuesta unos centavos y una evidencia borrada por accidente no se
recupera.

⚠️ **Las políticas van en migración APARTE del esquema del dominio.**
`create policy on storage.objects` toca un esquema que no es nuestro y puede
fallar por permisos según cómo esté el proyecto; dentro de la migración grande se
llevaría por delante todo el esquema de la fase.

⚠️ El `insert into storage.buckets … on conflict (id) do update set public = false`
de esa migración es a propósito: **vuelve a poner el bucket en privado** aunque
alguien lo haya creado a mano marcando la casilla equivocada.

⚠️ **Un bucket público no tiene arreglo posterior.** Cualquiera con la URL entra,
para siempre, aunque después se cierre — la URL ya circuló. Y aquí las URLs son
evidencia de auditoría de plantas industriales.

---

## §5 · Las cuentas de cliente  [F06]

⚠️ **Cambió el 26 dic 2026.** El portal público por enlace `/portal/[token]` no se
construye: cada persona de la empresa entra con su cuenta. ⚠️ **No se da ninguna cuenta
con rol `cliente` hasta que `F06·B2` tenga su pantalla y sus requisitos previos.**

**El cliente no lee tablas: lee funciones** [F06·B1, 27 dic 2026]. `mis_organizaciones()`,
`puedo_editar_org()` y `cuest_soy_lector_gr1()` exigen `soy_interno()` —cuenta activa y rol
distinto de `cliente`—, igual que `config_firma`, `cuest_definiciones` y los catálogos sin
`org_id`. Por eso **una tabla nueva nace cerrada para él**, y una cuenta de baja no ve nada
aunque su token siga vivo. No se le abre una política: se escribe una columna o una función.

| Función | Administrador | Responsable | Colaborador |
|---|---|---|---|
| `cliente_mi_acceso` | ✅ también con `aal1` | ✅ | ✅ |
| `cliente_documentos` | ✅ | ✅ | ✅ |
| `cliente_acciones` | ✅ | ✅ | Sólo las suyas |
| `cliente_avance` · `_hallazgos` · `_vencimientos` · `_semaforo_nom` · `_visitas` · `_informes` · `_dc3_pendientes` | ✅ | ✅ | — |

- Todas salen de `acceso_de_cliente()`, que exige cuenta activa, `rol_cliente` encendido y la
  partición. Es interna, como `hallazgos_para_cliente()`: nadie las ejecuta desde la API.
- Al **administrador** la base le exige `aal2` en todas menos en `cliente_mi_acceso()`.
- Un hallazgo de auditoría se enseña **cuando su informe está emitido**; anulado, nunca. Una
  acción que salga de uno que no se enseña, tampoco: `cliente_acciones()` sube la cadena
  completa acción → cambio del SGC → acción de origen, sin límite de niveles.
- Una función nueva lleva `revoke … from public, anon, authenticated, service_role` y `grant`
  sólo a `authenticated`: Supabase concede EXECUTE a todos por defecto.
- **Candados de la asignación:** `rol_cliente` sólo en cuentas `cliente` y en una empresa; su
  `papel` se sella en `lectura`. Para hacerla personal de la firma hay que quitarle antes la
  asignación; si su empresa es de plataforma, la app no la hace personal de ningún modo (abajo,
  «El correo de acceso»). `quiere_aviso()` es `false` para un cliente.

### Empresas de plataforma y soporte autorizado  [F06·B1]

`organizaciones.tipo_servicio`. En `consultoria` todo funciona como siempre. En `plataforma`:

| Quién | Qué ve |
|---|---|
| Socio, sin soporte | La **ficha** (su fila de `organizaciones`) y el estado de las solicitudes de su partición |
| Consultor, auditor, `lectura`, administración | Nada, **aunque sigan asignados** |
| La persona con soporte vigente | El expediente completo, **sin escribir ni borrar** |
| Su propia gente | Lo mismo que en consultoría: las funciones `cliente_*` |

- **Pide** un socio, para una persona activa y con motivo. **Responde y revoca** sólo el
  `administrador` de esa empresa, con `aal2`. Dura **7 días** y no se alarga: se pide otro.
- Termina al vencer, al revocar o con la baja de la persona, **en la siguiente consulta**. Si la
  cuenta se reactiva, no revive.
- **El administrador comprueba el CORREO, no sólo el nombre.** El nombre y `usuarios.correo` los edita cada
  quien; el correo de acceso (`auth.users`), no. La solicitud guarda nombre y correo de acceso de la persona y
  de quien pide, nadie los cambia después, y `cliente_soportes()` enseña eso. Si el correo de acceso de la
  persona cambió antes de responder, no se autoriza: se rechaza y se pide de nuevo. La pantalla (B2) enseña
  siempre el correo junto al nombre.
- **Segundo factor.** El soporte sólo abre con sesión `aal2`, y pedirlo y autorizarlo exigen que la persona
  ya lo tenga **verificado**. Cambiarle la contraseña no abre nada. Si lo quita o lo cambia después de la
  autorización, el soporte deja de abrir y se pide otro.
- **Sin administrador no hay soporte.** Si la empresa se queda sin ningún administrador activo, lo vigente y
  lo pendiente quedan `revocado`, y no se puede pedir otro hasta que haya uno. Reactivarlo no los revive.
- **Archivos:** con soporte sólo se descargan; no se firman ligas (§4).
- **Ligas de lectura anteriores a convertir:** siguen abriendo hasta que vencen, y se acepta. ⚠️ Enseñan **lo
  que haya en esa ruta en ese momento**, no lo que había al firmarlas: si el archivo se reemplaza, enseñan el
  nuevo. Regla: **nunca reutilizar una ruta**; cada archivo lleva la suya, con un uuid, como hoy.
- **Subidas que se cruzan con la conversión** (`20261227160000`). Desde esta migración nadie puede dejar preparada
  una subida para terminarla después: sólo existe la normal (§4). Ésa también pregunta al empezar y escribe al
  final, como `service_role`. Si la empresa se convierte en medio, el trigger `corte_archivos` de
  `storage.objects` la rechaza por ir a nombre de una persona (`owner_id`): termina antes de la conversión, o se
  rechaza y lo que había queda idéntico. Al fallar, Storage borra sólo la versión que esa subida estrenó.
  - ⚠️ **Las ligas de subida pedidas ANTES de aplicar la migración siguen vivas hasta que vencen**, y
    `corte_archivos` no basta contra ellas: rechaza lo que intenten escribir, pero repetir con una el final de una
    subida por partes ya terminada hace que Storage borre el archivo. **No se convierte ninguna empresa hasta que
    venzan** (`docs/09`, `G09`).
  - Lo que la app escriba con `service_role`, que no lleva `owner_id`, pasa. ⚠️ Quien use esa llave revisa antes
    el permiso de quien lo pide, y no entrega ligas de subida hechas con ella.
  - ⚠️ Hoy rechaza también a la gente de la empresa, que en `F06·B1` no usa Storage. Al abrírselo en `F06·B2` se
    ajusta `impedir_archivo_de_plataforma()`.
- **Convertir corta los accesos anteriores de su gente** (`20261227160000`). Antes, Summit pudo ponerle contraseña a
  alguien, entrar con su cuenta o registrar ahí un segundo factor. En la misma transacción, para cada cuenta `cliente`
  de la empresa, activa o de baja y con cualquier `rol_cliente`:
  - `cortar_accesos_anteriores()` vacía la contraseña, el teléfono y los códigos de `auth.users`, y borra sesiones,
    factores, ligas e identidades que no sean la de correo. Las tablas salen del catálogo de `auth`.
  - La cuenta queda en `accesos_cortados`. Mientras esté ahí y la empresa sea de plataforma, no lee nada (también
    lo suyo: ficha, avisos y preferencias), y la base rechaza una contraseña, una sesión o un factor nuevos. ⚠️ Es lo
    que frena **un token ya emitido**: borrar la sesión no lo invalida, y vive hasta que vence.
  - Si algo falla, la empresa no se convierte. Guardar una que ya era de plataforma no vuelve a cortar.
  - En la bitácora queda un renglón por cuenta, en la empresa: quién, cuándo y a quién, sin ningún secreto.
  - Vuelve a entrar cuando se le devuelve el acceso: abajo, «Devolver el acceso y nombrar administrador».
  - No alcanza a una cuenta que al convertir no era de la empresa. A ésa se le borra todo al nombrarla administradora.
- **Antes de convertir una empresa, cierra sus cuestionarios NOM-035 abiertos:** después, nadie de Summit
  puede cerrarlos.
- **Los cuestionarios NOM-035 quedan fuera del soporte.** Se leen con `cuest_organizaciones()`, no con
  `mis_organizaciones()`; tampoco salen sus renglones de la bitácora.
- **Avisos:** los crones no crean ninguno para una empresa de plataforma. Los anteriores se leen sólo
  con soporte.
- **Summit no toca sus asignaciones**, ni con `service_role`. La única escritura es
  `asignar_primer_administrador()`, y no siempre se puede (abajo). Tampoco mientras se convierte: una petición que
  empezó antes pasa la política con la foto anterior, y la frenan los triggers `usuarios_organizaciones_plataforma` y
  `…_plataforma_directo`. El segundo reconoce a la función por el rol que escribe (`current_user`), que por la API no se
  puede fingir. ⚠️ Una función `security definer` nueva que escriba asignaciones lo pasa: revisa ella sus permisos.
- **`/api/users/[id]/contrasena` rechaza a su gente.** La excepción es el administrador con segundo
  factor **verificado**: sin él, quien reciba la contraseña registraría el suyo y se autorizaría.
- ⚠️ **Lo que la base no puede impedir:** Summit escribe el correo de la cuenta que va a nombrar. Si no es de esa
  persona, quien lo reciba será el administrador: por eso la pantalla enseña el correo de acceso y pide confirmarlo con la
  empresa. Y con su propio personal: un socio puede tomar la cuenta de alguien que **aún no tiene** segundo factor (o crear
  una), registrar el suyo y pedir soporte con ella. Queda en la bitácora; el administrador ve el nombre y el correo
  de esa cuenta, no quién la usa.
- «Desde la app» incluye a `service_role`, Auth y Storage: `es_conexion_directa()` los distingue de la
  consola SQL, que es la única vía para regresar una empresa a consultoría.

### Olvidé mi contraseña  [F06·B2]

Sirve para el personal y para los clientes. `/recuperar` pide la liga, Supabase manda el correo y la liga abre
`/restablecer`, que pone la contraseña. La app no manda el correo ni conoce la llave de Resend.

- **La respuesta es la misma exista o no la cuenta.** Supabase sólo contesta distinto con una que existe en dos casos, el tope
  de correos (429) y no poder mandarlo (500): la pantalla da el mismo aviso. ⚠️ Quien llame directo a Auth sí los distingue, y
  un mensaje nuevo en `/recuperar` no puede depender de la cuenta.
- **La liga abre nuestra página, y se gasta al pulsar el botón**, no al abrirla: los filtros de correo abren las ligas. El
  código va detrás de `#`, que no llega a ningún servidor, y la página lo quita de la barra al leerlo.
- **Con la liga no se usa la app hasta poner la contraseña.** `src/proxy.ts` mira en el token con qué se entró: si no fue con
  contraseña, sólo deja `/restablecer`, y antes `/mfa` si la cuenta tiene segundo factor. Al guardarla se cierran todas sus
  sesiones y se entra por `/login`. ⚠️ Es un candado de la app. En la base, esa sesión lee lo mismo que la persona: el
  administrador, nada sin `aal2`; y Auth no deja cambiar la contraseña con un segundo factor sin usar.
- Una cuenta de baja o cortada recibe el correo, pero su liga no abre.

### Devolver el acceso y nombrar administrador  [F06·B2]

`20261230120000_recuperar_acceso.sql`. **Devolver el acceso no devuelve nada de lo de antes.** En una transacción,
`levantar_corte()` borra otra vez contraseña, sesiones, factores, ligas y teléfonos de aviso, y sella `levantado_en`. La
persona entra con «Olvidé mi contraseña»: la primera la pone ella, desde una sesión suya. `service_role` no puede ponérsela
directo. ⚠️ **Con un rodeo sí:** esa llave pide la liga (`generate_link`), la usa y pone la contraseña sin tener el buzón. Ninguna
ruta de la app lo hace, y ninguna nueva debe hacerlo: quien tenga la llave puede entrar como una cuenta recién devuelta.

| A quién | Quién | Con qué |
|---|---|---|
| Al administrador | Un socio, con `aal2` | Admin → Usuarios → **Nombrar administrador** (`asignar_primer_administrador()`), confirmando el correo de acceso |
| A los demás | El administrador de su empresa, con `aal2` | `/empresa?tab=gente` (`cliente_devolver_acceso()`), confirmando el correo de acceso |

- **Un token de antes no revive.** A quien se le devolvió el acceso sólo le sirve uno cuya sesión siga abierta en
  `auth.sessions`. No se comparan horas. ⚠️ Vale para lo del cliente; lo demás sigue leyendo hasta que el token vence.
- **Summit nombra sólo si nadie ha administrado la empresa desde que se convirtió** (`motivo_sin_nombrar()`). Quien la
  administraba antes no cuenta, siga cortado o se haya ido. Uno nombrado o puesto después, sí, aunque esté de baja, ya no esté
  o nunca haya puesto su contraseña. Si no, un socio lo daría de baja, nombraría a otro y se autorizaría el soporte. A los
  demás administradores cortados se lo devuelve él.
  - Sale de `audit_logs`, que nadie borra, y cuenta desde la **primera** conversión: regresarla a consultoría y volver a
    convertirla corta los accesos otra vez, pero no reinicia la cuenta.
  - ⚠️ Un administrador puesto mientras estuvo de regreso en consultoría también cuenta: después, sólo la consola SQL.
- **Una cuenta nueva pasa por lo mismo al nombrarla**: su contraseña temporal deja de servir, y también una sesión o un
  segundo factor que Summit hubiera puesto en ella.
- Un administrador cortado no cuenta para el soporte: si el único que entra se va, lo vigente se revoca.
- **Si el administrador pierde su contraseña**, usa la liga. Si además perdió su correo, y ya tiene segundo factor, un socio le da
  una temporal. ⚠️ Si pierde el correo antes de poner su contraseña, Summit no puede ayudarlo desde la app.

### El administrador maneja a su gente  [F06·B2]

`/empresa?tab=gente` · `20261231120000_gente_de_la_empresa.sql`. Alta, baja, reactivación, rol y correo: cada cosa es una función
`cliente_*` con la sesión del administrador, sin ruta de API ni `service_role`. La empresa no se manda: la pone la base.

- **Quién:** un `administrador` activo, con `aal2` y sin el acceso cortado. Nadie de Summit, tampoco con soporte. Sobre su propia
  cuenta, nada: por eso siempre queda al menos uno, el que actúa. Dos a la vez esperan turno en la empresa, y al segundo se
  le vuelve a preguntar si sigue siendo administrador.
- **El alta nace sin contraseña** y no manda ningún aviso: la persona la pone con «Olvidé mi contraseña». Un correo que ya existe,
  en otra empresa o en Summit, se rechaza con el mismo texto que uno mal escrito.
  ⚠️ Quien administra sí puede deducir que un correo bien escrito ya tiene cuenta; no de quién ni dónde.
- **La baja corta en la siguiente consulta**, también con la sesión abierta: bloquea la cuenta, cierra sesiones y quita los
  teléfonos de aviso. No borra nada. Summit puede dar de baja a alguien de una empresa de plataforma, pero **no reactiva a
  quien dio de baja su empresa**.
- **En plataforma, Summit no da de baja al único administrador activo**, ni desde la app ni escribiendo en sus tablas por la API,
  tampoco con `service_role` ni a la vez que él quita al otro. Para una emergencia, la consola SQL. El candado cubre:
  - **su ficha** (trigger `usuarios_unico_administrador`) y **su asignación** (`proteger_asignacion_de_plataforma()`);
  - **la empresa** (trigger `organizaciones_particion_plataforma`): una de plataforma no entra ni sale de pruebas (`es_demo`), porque
    su administrador dejaría de contar. En consultoría sí, sólo con `service_role`; pero no se convierte desde la app
    si su gente y ella están en particiones distintas;
  - **bloquearlo o borrarlo en Auth.**
  - ⚠️ **Límite aceptado: lo demás dentro de Auth, no.** Con la llave de servicio se puede inutilizar una cuenta, por ejemplo
    cambiándole el `role`: entra, pero su sesión no puede llamar nada, y `tiene_administrador_activo()` la sigue contando.
    Ninguna ruta de la app lo hace, y ninguna nueva debe hacerlo. Tampoco marcar `es_dev` a otra persona de la empresa: deja
    de leer y su administrador ya no la ve en «Gente», hasta corregirlo con esa llave o por consola.
  - Activo es: ficha activa, sin el acceso cortado y sin bloqueo en Auth. Todo está en `tiene_administrador_activo()`.
  - ⚠️ Bloquear en Auth a un administrador se rechaza mientras su ficha siga activa. Por eso `/api/users/[id]` cambia
    siempre **primero la ficha** y luego Auth: al revés, un rechazo dejaría la cuenta bloqueada.
- **El correo** se cambia sólo en plataforma. ⚠️ El de quien administra, **o administró**, la empresa no lo cambia nadie desde la
  app: si bastara con quitarle el rol, otro administrador se quedaría con su cuenta.
- **La bitácora es de la empresa** (`cliente_bitacora_gente()`). Sin soporte, Summit no lee nada de esto. Con soporte vigente, la
  persona autorizada ve en la pantalla las altas y los roles; el cambio de correo no sale ahí, pero sí en `audit_logs`.
  - **El autor sale con la ficha que tenía cuando lo hizo**, no con la de hoy: si se fue, su nombre actual ya es de otra empresa.
    El de hoy, sólo de quien sigue en la empresa. ⚠️ Una función `cliente_*` que enseñe un nombre sigue la misma regla.
  - Del **teléfono de avisos** de un cliente, `audit_logs` guarda sólo de quién es y si está activo: ni el aparato, ni su
    dirección, ni sus llaves. Lo recorta `registrar_bitacora()`, en cualquier empresa. El del personal se anota completo.
    ⚠️ Cuenta lo que la persona es **al anotarse**. Si un cliente pasa a ser personal, los renglones de antes siguen
    recortados, pero al cambiar o borrar ese mismo teléfono se anota completo, con el aparato, la dirección y las llaves que registró
    cuando era cliente. Lo lee un socio, como el de cualquiera de la firma.
- **`/login` no puede decir «tu cuenta está dada de baja»**: Auth contesta `user_banned` antes de mirar la contraseña (GoTrue
  v2.195.0), así que el aviso saldría también con una equivocada y diría qué cuentas existen.
- ⚠️ **Summit sí ve la ficha** (nombre, correo, rol) en Admin → Usuarios, como la de cualquier cuenta.
- `usuarios.correo` ya no se escribe por la API: decía un correo y se entraba con otro.

### El correo de acceso lo cambia Summit  [F06·B2]

El correo de `auth.users` es con lo que se entra y con lo que se comprueba quién es alguien
(`20261229120000_correo_de_acceso.sql`).

- **Por Auth, el de un `cliente` no cambia**, lo pida él, una liga de confirmación o la llave de servicio. GoTrue
  escribe en la base con el mismo usuario en los tres casos y no dice quién lo pidió: no se distinguen, así que el
  trigger `correo_de_acceso` los rechaza a todos. También una liga pedida antes de la migración, o antes de que la
  cuenta pasara a `cliente`. A la persona, Auth le contesta un error genérico.
- **Lo cambia un socio** en Admin → Usuarios → Editar, por `/api/users/[id]/correo`. La ruta valida la sesión y
  `cambiar_correo_de_acceso()`, que sólo ejecuta `service_role`, hace lo demás en una transacción: la cuenta y
  `usuarios.correo` iguales y en minúsculas, sus sesiones cerradas, sus ligas anuladas y la bitácora con quién, el
  anterior y el nuevo. La contraseña y el segundo factor siguen.
- La función rechaza: a quien no sea socio activo, la cuenta propia, una cuenta real si el socio es `dev`, un correo
  repetido o inválido, y **a cualquier `cliente` de una empresa de plataforma**. Si la empresa se está convirtiendo,
  espera y rechaza.
- **Volverla personal no esquiva ese candado.** Una cuenta `cliente` de una empresa de plataforma no pasa a personal
  desde la app, tenga o no `rol_cliente` (`impedir_ascenso_de_cliente()`). El personal asignado a una empresa que
  después se convirtió no es gente de ella: a él sí se le cambia. ⚠️ Si a uno de ellos se le pone `cliente` por
  error, la app no lo regresa, y el aviso lo dice: se corrige desde la consola SQL.
- **Lo que Auth tuviera a medias no gana**, en clientes y en personal. Si empezó antes de confirmarse el cambio, no
  abre sesión (trigger `correo_sesion`), no toca el correo (`correo_de_acceso`) y **no deja ningún código nuevo**
  (`correo_codigos`, en `auth.users`, `one_time_tokens`, `flow_state` y `oauth_authorizations`). La hora está en
  `correos_cambiados`. ⚠️ Vale también para el segundo siguiente: en él, entrar o pedir una liga da error y se repite.
- **Y si Auth tarda más de ese segundo, tampoco** (`20261230120000`). No depende del reloj:
  - una liga sólo se guarda si va al correo que la cuenta tiene **hoy** (trigger `correo_liga`, con `relates_to`);
  - una sesión con contraseña no se abre si la cuenta ya no tiene, ni con el código de una liga ya borrada (`correo_entrada`).
  - ⚠️ Cuando el personal cambia su propio correo, la liga al buzón nuevo se compara con `email_change`. Cierra el caso porque
    Auth pide también la del buzón actual: *Secure email change* tiene que seguir **encendido** (`docs/09`, `G12`).
- Si Auth estrena una columna de códigos, `aislamiento.sh` falla hasta declararla en `CODIGOS_DE_AUTH`.
- ⚠️ **Un token ya emitido sigue leyendo hasta que vence**: cerrar la sesión no lo invalida (igual que en el corte).
- ⚠️ **El personal sigue cambiando el suyo por Auth**, con las ligas de confirmación, y `usuarios.correo` se queda con
  el anterior. Ninguna pantalla lo ofrece. Si pasa, un socio lo iguala con esta misma ruta.
- ⚠️ No escribas `auth.users.email` por otra vía: `auth.admin.updateUserById({ email })` falla con un `cliente`, y con
  el personal deja la ficha vieja y las sesiones abiertas.

Las pruebas, en Docker y sin tocar la base real: `bash supabase/pruebas/f06_b1/correr.sh` (SQL) y
`bash supabase/pruebas/f06_b1/aislamiento.sh` (por la API, con sesiones y archivos de verdad).

Las reglas:

1. **La base decide, no la pantalla.** Todo permiso va en RLS, por organización y por
   rol. Esconder un botón no es un permiso.
2. **Lista blanca, no filtro.** El cliente ve lo que se decidió enseñar (`G02`). Montos,
   notas internas, tareas de método y plantillas no salen, aunque sean de su organización.
3. **`anon` sigue sin ninguna política operativa** en toda la base.
4. **Dos tipos de empresa.** De **consultoría**: Summit lleva su expediente. De
   **plataforma**: Summit entra sólo con soporte autorizado por la empresa, con
   vencimiento y registro.
5. **Quien deja la empresa pierde el acceso ese día.** La baja bloquea la cuenta en
   `auth`, igual que con el personal de la firma. Se prueba también qué queda guardado
   en su teléfono.
6. **La evidencia que sube el cliente** limita tipo y tamaño, y queda marcada con
   `subido_desde = 'portal'` y con quién la subió.
7. **La prueba de aislamiento corre sola** en `rls-check.yml` (trabajo `bateria`): todos los roles contra
   todas las tablas, vistas, funciones y archivos de otra empresa, más el soporte, la bitácora, el ascenso y las
   carreras. Si una lee o escribe en la otra, sale en rojo. ⚠️ El rojo avisa: no detiene
   solo el despliegue de Vercel. Y prueba las migraciones del repositorio, no la base real: de ésa, el otro
   trabajo revisa la forma.
   - **Una tabla o función nueva la hace fallar hasta sembrarla y declararla** en
     `scripts/verificar_aislamiento.mjs`: a mano, para que un candado roto no cambie también lo esperado.
   - **Las migraciones futuras las cuida `aislamiento.sh`**, que las aplica todas. `correr.sh` prueba la cadena de
     T33 a T37 y se queda ahí.
   - **Un rechazo cuenta sólo si lo dio el candado que se prueba**: la batería mira el mensaje, no sólo el código.
   - **Las columnas de persona salen del catálogo**: llevar el nombre de alguien no le abre una fila. Las pocas que sí
     dan acceso están declaradas con su motivo.
   - **No cubre**, y se prueba a mano: la app compilada (`/api/users/[id]/contrasena` y `/correo`, la suplantación)
     y Realtime.

---

## §6 · Secretos

| Secreto | Vive en | Nunca |
|---|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` | Vercel (server) | En el bundle, en Git, en un `NEXT_PUBLIC_*` |
| `CRON_SECRET` | Vercel (server) | En el cliente |
| `VAPID_PRIVATE_KEY` | Vercel (server) | En el cliente |
| `GEMINI_API_KEY` / `ANTHROPIC_API_KEY` | Vercel (server) | En el cliente. **Ninguna llamada a un LLM sale del navegador** |
| `GITHUB_PAT` | Vercel (server) | En Git |
| `MS_CLIENT_SECRET` | Vercel (server) | En Git |
| Contraseña de la base | Gestor de contraseñas del dueño | En ningún archivo |
| CSD (`.cer`, `.key`) | Bucket `fiscal`, sin SELECT | En el repositorio |

⚠️ **`config_firma` la lee todo el personal activo: ninguna contraseña va ahí.** Las
credenciales del PAC viven en `fiscal_credenciales`, con **RLS activada y cero
políticas a propósito**, y sólo las toca `/api/fiscal/credenciales` con
`service_role`.

Detalle operativo en
[`../guias/05_VARIABLES_DE_ENTORNO.md`](../guias/05_VARIABLES_DE_ENTORNO.md).

---

## §7 · Datos personales

La app guarda **datos personales de terceros**: nombre, puesto y **CURP** de los
trabajadores capacitados (el DC-3 la exige), exámenes médicos, y evidencia
fotográfica donde aparecen personas.

Eso cae bajo la **LFPDPPP**. Lo mínimo, y no es opcional:

- **Aviso de privacidad** de Summit-Sphere, y la cláusula correspondiente en el
  contrato con cada cliente — la firma es *encargada* del tratamiento; el cliente
  es el *responsable*.
- **Minimizar**: la CURP se guarda porque el formato oficial la pide, no "por si
  acaso". Nada de datos sensibles que no exija un entregable.
- **Fotos**: la evidencia de auditoría capta personas trabajando. Buckets
  privados, URL firmada de vida corta, y en la pantalla del cliente sólo si
  él lo pide.
- **Borrado**: cerrar un cliente incluye un procedimiento de entrega y purga de
  sus datos personales. ⚠️ Choca con la regla de "nada se borra" — se resuelve
  **anonimizando** (el registro de la sesión de capacitación se queda; el nombre y
  la CURP se sustituyen), no borrando la fila.

### ⚠️ Deuda declarada — hueco 42 (decisión del dueño, 22 sep 2026)

**No se modela todavía** el plazo de conservación por tipo de documento, la
supresión al vencer con acta, la notificación de vulneración en 72 h, ni si
SummitApp entra al alcance de privacidad de Summit como encargado. **No es un
olvido: es una decisión**, y está aquí para que nadie crea que se pasó por alto.

Lo que **sí** está, desde F05·B2 (23 sep 2026): **una advertencia corta al
adjuntar** el dictamen o el estudio de un vencimiento —exámenes médicos,
expedientes de la NOM-035—, que **no bloquea**: *«Este expediente puede contener
datos personales de trabajadores. Súbelo sólo si el cliente lo autorizó y no
incluyas datos de salud si puedes evitarlo.»* Corta a propósito: una larga no se
lee, y una que no se lee da falsa cobertura. Vive en `PanelVencimientos.tsx` y se
pasa a `PanelAdjuntos` por su `ayuda`; si se quiere en más pantallas, es la misma
constante.

---

## §8 · Respaldos

Un respaldo que nadie ha restaurado nunca no es un respaldo.

- **Diario, cifrado, fuera de Supabase**: GitHub Actions corre `pg_dump`, lo cifra
  con GPG y lo sube a **Cloudflare R2**, con rotación. Ver
  [`../guias/01_GITHUB.md`](../guias/01_GITHUB.md) y
  [`../guias/04_CLOUDFLARE.md`](../guias/04_CLOUDFLARE.md).
- **Prueba de restauración mensual**, automatizada: se levanta un Postgres
  efímero, se restaura el respaldo más reciente y se cuentan las filas. Si falla,
  avisa.
- ⚠️ **La cadena de conexión es la del *Session Pooler* (puerto 5432).** La
  conexión directa `db.<ref>.supabase.co` es IPv6-only y los runners de GitHub son
  IPv4-only; el *Transaction Pooler* (6543) no soporta prepared statements y
  `pg_dump` los necesita. Es media hora de depuración que no hace falta repetir.
- ⚠️ **La passphrase de GPG se guarda aparte del bucket.** Un respaldo cifrado
  cuya llave está junto al respaldo es un archivo grande.

---

## §9 · Lista de verificación antes de cada despliegue

Se recorre entera. Toma dos minutos.

- [ ] ¿Alguna tabla nueva sin `org_id`?
- [ ] ¿Alguna tabla nueva sin RLS activo y sin sus políticas?
- [ ] ¿Algún `UPDATE` con `USING` y sin `WITH CHECK`?
- [ ] ¿Alguna vista nueva sin `security_invoker = true`?
- [ ] ¿Alguna función `SECURITY DEFINER` sin `SET search_path`?
- [ ] ¿Algún bucket nuevo que quedó público?
- [ ] ¿Algún secreto que se coló a un `NEXT_PUBLIC_*`?
- [ ] ¿Alguna ruta pública nueva que falte en el matcher de `proxy.ts`?
- [ ] ¿El linter de seguridad de Supabase está limpio? (Advisors → Security)
- [ ] **La prueba de aislamiento**: entrar con un consultor que no tenga asignada
      la organización X y confirmar que **no la ve por ninguna pantalla, ni por el
      buscador global, ni por el asistente**. `rls-check.yml` ya lo prueba por la API;
      aquí se comprueban las pantallas.

⚠️ La última no se salta nunca. Es la que atrapa el error que importa.
