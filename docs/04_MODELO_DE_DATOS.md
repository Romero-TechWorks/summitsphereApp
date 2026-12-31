# 04 · Modelo de datos

Cada tabla está marcada con la fase que la crea. **El orden de este documento es
el orden de las migraciones.**

Convenciones, sin excepciones:

- Nombres **en español**, `snake_case`. Excepción: lo que impone el proveedor
  (`created_at` de Supabase, `auth.uid()`).
- Toda tabla de dominio: `id uuid PK default gen_random_uuid()`,
  `org_id uuid NOT NULL REFERENCES organizaciones(id)`, `creado_en timestamptz`,
  `actualizado_en timestamptz`, `creado_por uuid REFERENCES usuarios(id)`.
- Catálogos: **`text` + `CHECK`**, nunca `enum` (§4.2).
- Fechas de calendario: **`date`**. Instantes: **`timestamptz`**.
  ⚠️ Una `date` formateada con `new Date()` corre un día en México.
- Dinero: `numeric(14,2)`. Nunca `float`.

---

# FASE 00 · Base

## `organizaciones`
La raíz de la multi-tenencia. **Todo cuelga de aquí.**

| Columna | Tipo | Nota |
|---|---|---|
| `id` | uuid PK | |
| `razon_social` | text NOT NULL | |
| `nombre_comercial` | text | Cómo se le dice en la firma |
| `rfc` | text | |
| `giro` | text | Manufactura, servicios, salud, construcción… |
| `tamano` | text CHECK | `micro` · `pequena` · `mediana` · `grande` |
| `logotipo_url` | text | |
| `estado` | text CHECK | `prospecto` · `activo` · `pausado` · `cerrado` |
| `notas` | text | |
| `tipo_servicio` | text CHECK NOT NULL default `consultoria` | [F06·B1] `consultoria` · `plataforma`. En la segunda, Summit sólo lee con soporte autorizado. La fija un socio y **no regresa desde la app** (`proteger_tipo_de_empresa()`) |
| `es_demo` | boolean NOT NULL default false | **La partición de pruebas.** De qué lado vive este cliente. La sella `sellar_particion()` al crearlo y no se cambia desde la app. En una empresa de plataforma, tampoco con `service_role` (`impedir_cambio_de_particion_en_plataforma()`) |

⚠️ **`es_demo` es la raíz de la partición, igual que `organizaciones` es la raíz
de la multi-tenencia.** Todo lo que lleva `org_id` queda partido por herencia, sin
una columna más: la regla entera es `organizaciones.es_demo = soy_dev()` y vive
dentro de `mis_organizaciones()`. Ver docs/08 §2 y `09_TAREAS_DEL_DUENO.md` · `A10`.

## `usuarios`
Espeja `auth.users`. El perfil y el rol viven aquí.

| Columna | Tipo | Nota |
|---|---|---|
| `id` | uuid PK | = `auth.users.id` |
| `nombre` | text NOT NULL | |
| `correo` | text NOT NULL | |
| `telefono` | text | |
| `rol` | text CHECK NOT NULL | `socio` · `consultor` · `auditor` · `administracion` · `cliente` |
| `certificaciones` | text[] | *Auditor líder ISO 9001*, *ISO 45001*… Se imprime en el informe de auditoría |
| `activo` | boolean default true | |
| `avatar_url` | text | |
| `es_dev` | boolean NOT NULL default false | **Cuenta de pruebas**: ve sólo la partición de demostración. **No es un rol**, se pone encima del rol |

⚠️ **`es_dev` no está en el CHECK de `rol` a propósito.** Con un sexto rol,
`es_socio()` sería falso para la cuenta de pruebas y ésa no podría dar de alta un
cliente, importar el catálogo ni repartir equipo — que es justo lo que hay que
poder probar. Y sólo un socio **de la partición real** puede ponerla o quitarla:
`proteger_rol_usuario()`.

⚠️ Esta tabla **no lleva `org_id`**: un consultor sirve a varias organizaciones.
El vínculo es la tabla siguiente.

## `usuarios_organizaciones`
**La tabla de la que cuelga todo el RLS del proyecto.**

| Columna | Tipo | Nota |
|---|---|---|
| `usuario_id` | uuid FK | |
| `org_id` | uuid FK | |
| `papel` | text CHECK | `lider` · `apoyo` · `auditor` · `lectura`. **Del personal de la firma**; en un `cliente` la base lo sella en `lectura` |
| `rol_cliente` | text CHECK, nullable | [F06·B1] `administrador` · `responsable` · `colaborador` · `dueno_proceso` · `auditor_interno` · `auditor_externo`. Sólo en cuentas `cliente` y en una sola empresa. **Dan acceso los tres primeros**; los demás, en la Fase 09 |
| `contacto_id` | uuid FK, nullable | [F06·B1] Qué contacto de esa misma empresa es la persona: por él se reconocen «sus» acciones |
| PK compuesta | `(usuario_id, org_id)` | |

De aquí sale `mis_organizaciones()`, la función que usan todas las políticas. A un
`cliente` no le devuelve nada: ver «Cuentas de cliente», Fase 06.

## `config_firma`
Fila única. Datos de Summit-Sphere, módulos encendidos, plazos por defecto,
plantillas.

| Columna | Tipo | Nota |
|---|---|---|
| `id` | int PK CHECK (`id = 1`) | Fila única, impuesta por el CHECK |
| `razon_social`, `rfc`, `direccion`, `telefono`, `correo`, `logotipo_url` | text | |
| `modulos_activos` | text[] | Qué está encendido. Ver *módulos apagados de fábrica* |
| `plantillas` | jsonb | Configuración de los entregables imprimibles. **Lleva dentro la partición**: `{ tareas, verificacion, dev: { tareas, verificacion } }`. Es la única tabla que el RLS no puede partir —tiene una sola fila—, así que se separa por espacio de nombres desde `src/lib/auth/particion.ts` |
| `plazos_default` | jsonb | Días por tipo de hallazgo |

⚠️ **La lee todo el personal activo de la firma** (no el `cliente`, desde `F06·B1`)**: ninguna contraseña va aquí.**

La cambia un socio. Uno de pruebas (`dev`), sólo `plantillas.dev`: lo impone el trigger `config_firma_candado_dev`,
que compara la fila entera [F06·B2]. `docs/08` §2.1.

## `audit_logs`
Inmutable. Sin UPDATE ni DELETE en RLS, y no se puede vaciar con `TRUNCATE` ni
ponerle un trigger desde la app [F06·B1].

| Columna | Tipo |
|---|---|
| `id` | bigint PK |
| `tabla`, `registro_id`, `operacion` | text |
| `usuario_id` | uuid |
| `org_id` | uuid |
| `antes`, `despues` | jsonb |
| `contexto` | text |
| `creado_en` | timestamptz |

Trigger genérico `registrar_bitacora()`, enganchado a cada tabla de dominio. Desde `F06·B1`
(`20261227140000_bitacora_completa.sql`) también a `mediciones`, al alcance, equipo y agenda de una auditoría, a
`cambios_sgc_documentos` y a los catálogos `norma_clausulas` y `nom_requisitos`.

- **En los dos catálogos, un UPDATE que no cambia nada no deja renglón:** el importador reescribe todas las
  cláusulas cada vez.
- **`registro_id` queda nulo en las tablas de llave compuesta** (no tienen `id`). La fila completa va en `antes`
  y `despues`.
- **Si un `UPDATE` cambia la `org_id`, deja dos renglones `UPDATE`:** en la empresa anterior, sólo `antes`; en la
  nueva, sólo `despues`. `contexto` dice que salió o que entró, sin nombrar a la otra. Quien lea la bitácora
  tiene que aceptar un `UPDATE` con uno de los dos vacío.
- **Fuera, a propósito:** las respuestas, códigos, participantes y definiciones de los cuestionarios (anonimato);
  `bitacora_proyecto` y `hallazgos_historial` (ya son bitácora); `notificaciones` y `preferencias_tablero`; y
  `correos_cambiados`, porque el cambio de correo ya deja su propio renglón.
- **Lo que un cliente cambia en una ficha de `usuarios` lleva la `org_id` de su empresa** [F06·B2]
  (`20261231120000_gente_de_la_empresa.sql`). Sin empresa lo leería cualquier socio, también sin soporte.
  Igual en `push_suscripciones`, y del teléfono de un cliente sólo se anotan `id`, `usuario_id` y `activa`.

**Para leerla, `bitacora_legible()`** [F06·B5] (`20261228120000_bitacora_legible.sql`): 50 renglones por página,
hacia atrás por `id`, con filtros de empresa, persona, tablas y días de Ciudad de México. Devuelve los campos que
cambiaron, no la fila; en altas y bajas, lo que identifica al registro.

- ⚠️ **Una tabla nueva con trigger de bitácora, o una columna nueva, se añade en dos sitios:** `c_campos`, en esa
  función, y `src/lib/bitacora/` (`tablas.ts`, `campos.ts`). Mientras no esté, se dice que cambió, sin su valor.
  La prueba del traductor falla si falta la tabla; la de `supabase/pruebas/f06_b5/`, si falta decidir la columna.
- **El borrado de una empresa no se puede leer desde la app**: su renglón lleva la `org_id` de una empresa que ya
  no está en `mis_organizaciones()`. El renglón existe; sólo se ve desde la consola SQL.
- No devuelve todo lo que la política deja leer: qué aparta, en `docs/08` §2.1, «Lo que no se borra NUNCA».
- Índice nuevo `audit_logs_creado_en_idx`, para las fechas viejas. Los demás filtros ya tenían el suyo.

## `notificaciones`

| Columna | Tipo | Nota |
|---|---|---|
| `id` | uuid PK | |
| `usuario_id` | uuid FK | |
| `org_id` | uuid FK | |
| `categoria` | text CHECK | `hallazgo_asignado` · `accion_por_vencer` · `accion_vencida` · `documento_por_aprobar` · `obligacion_proxima` · `resumen_diario` · `evidencia_evaluada` |
| `titulo`, `cuerpo`, `enlace` | text | |
| `leida_en` | timestamptz | |

Más `push_suscripciones` (endpoint, llaves, dispositivo) y
`preferencias_notificacion` (por usuario y categoría).

## `preferencias_tablero`
El orden en que cada persona acomodó sus widgets [F00·B6].

| Columna | Tipo | Nota |
|---|---|---|
| `usuario_id` | uuid PK FK | |
| `orden` | text[] | Ids del catálogo de `src/lib/tablero/widgets.ts` |
| `actualizado_en` | timestamptz | |

⚠️ **Sin `org_id`, y no es un olvido.** La fila pertenece a una persona, no a una
organización cliente — igual que `usuarios`. Su política es
`usuario_id = auth.uid()`, más estricta que el filtro por cartera. Tampoco lleva
trigger de bitácora: arrastrar un widget no es un acto auditable, y engancharlo
llenaría `audit_logs` de ruido en la tabla que más se escribe.

Por eso está declarada en la lista `EXENTAS` de `.github/workflows/rls-check.yml`,
junto a `usuarios` y los catálogos globales. **Esa lista y esta tabla se cambian
juntas**: si no, la auditoría de aislamiento avisa de una tabla sin `org_id` en
cada corrida y el aviso se vuelve ruido que todos aprenden a ignorar — que es
justo lo que no puede pasar con la comprobación que vigila la regla 1.

### Funciones — Fase 00

```sql
mis_organizaciones()      -- setof uuid, STABLE, SECURITY DEFINER
es_socio()                -- boolean, STABLE
registrar_bitacora()      -- trigger genérico de bitácora
tocar_actualizado_en()    -- trigger, mantiene `actualizado_en`
impedir_cambios_bitacora()-- trigger, rechaza UPDATE y DELETE en audit_logs
impedir_vaciado()         -- trigger, rechaza TRUNCATE en audit_logs, los dos historiales y soportes_autorizados  [F06·B1]
validar_misma_empresa()   -- trigger, lo apuntado es de la misma empresa que la fila  [F06·B1] (docs/08 §2)
vigilar_mudanza()         -- trigger, lo apuntado no cambia de empresa si deja un enlace cruzado  [F06·B1]
origen_en_otra_empresa()  -- interna: si el rechazo viene de una fila ya cruzada, para que el error lo diga  [F06·B1]
proteger_rol_usuario()    -- trigger, sólo un socio cambia `rol` y `activo`; un cliente, tampoco su correo ni certificaciones
soy_interno()             -- boolean, STABLE: cuenta activa y rol distinto de `cliente`  [F06·B1]
crear_perfil_usuario()    -- trigger en auth.users → public.usuarios
impedir_cambio_de_correo()-- trigger en auth.users: por Auth, el correo de un `cliente` no cambia  [F06·B2]
cambiar_correo_de_acceso()-- sólo service_role (/api/users/[id]/correo): cuenta, ficha, sesiones, ligas y bitácora en una transacción  [F06·B2]
impedir_ascenso_de_cliente()-- trigger: con `rol_cliente`, o en una empresa de plataforma, un `cliente` no se vuelve personal  [F06·B1, B2]
impedir_a_medias()        -- trigger en auth.sessions, one_time_tokens, flow_state y oauth_authorizations: lo que empezó antes de cambiar el correo no abre sesión ni deja un código  [F06·B2]
impedir_codigo_a_medias() -- trigger en auth.users: lo mismo, para sus columnas de códigos  [F06·B2]
quedo_a_medias()          -- interna: ¿esta transacción empezó antes de ese cambio?  [F06·B2]
impedir_liga_a_otro_correo()-- trigger en auth.one_time_tokens: una liga va al correo que la cuenta tiene hoy  [F06·B2]
impedir_sesion_de_antes() -- trigger en auth.mfa_amr_claims: ni la contraseña ni la liga que se borraron abren sesión  [F06·B2]
vaciar_accesos()          -- interna: borra todo aquello con lo que se entra a unas cuentas; la usan cortar y devolver  [F06·B2]
levantar_corte()          -- interna: devuelve el acceso a una cuenta, sin nada de lo de antes  [F06·B2]
motivo_sin_nombrar()      -- interna: por qué Summit no puede nombrar administrador ahí, o nulo  [F06·B2]
registrar_inicio_sesion() -- RPC, la llama /login
bitacora_legible()        -- RPC de /admin?tab=bitacora: SECURITY INVOKER y sólo para un socio  [F06·B5]
cuentas_de_plataforma()   -- cuentas que son, o fueron, de una empresa de plataforma: bitacora_legible() aparta lo suyo; sólo contesta a un socio  [F06·B5, B2]
cliente_gente(), cliente_dar_de_alta(), cliente_dar_de_baja(), cliente_reactivar(), cliente_cambiar_rol(), cliente_cambiar_correo()
                          -- RPC de /empresa?tab=gente, sólo para el administrador con aal2 y sólo sobre su empresa  [F06·B2]
cliente_bitacora_gente()  -- RPC: los últimos 200 movimientos de la gente de su empresa  [F06·B2]
empresa_para_manejar_gente(), es_gente_de(), ha_sido_administrador(), cerrar_sesiones() -- internas de las anteriores  [F06·B2]
impedir_bitacora_inventada()-- trigger en audit_logs: por la API sólo entran las dos notas que la app escribe  [F06·B2]
impedir_correo_de_la_ficha()-- trigger: usuarios.correo sólo lo escriben las funciones que cambian la cuenta  [F06·B2]
impedir_reactivar_a_la_gente()-- trigger: Summit no reactiva a quien dio de baja su empresa de plataforma  [F06·B2]
impedir_quedarse_sin_administrador()-- trigger: en plataforma nadie da de baja al único administrador activo  [F06·B2]
impedir_cambio_de_particion_en_plataforma()-- trigger: una empresa de plataforma no cambia de partición por la API, ni se convierte con su gente en la otra  [F06·B2]
impedir_bloqueo_de_administrador()-- trigger en auth.users: ni lo bloquea en Auth con la ficha activa  [F06·B2]
```

⚠️ **`impedir_cambios_bitacora()` no es redundante con el RLS.** Las políticas no
alcanzan al `service_role`, que se las salta todas; el trigger corre para todos.
Sin él, la frase *"no se puede borrar ni con el service role desde la app"* del
criterio de cierre de la Fase 00 sería falsa.

⚠️ **`proteger_rol_usuario()` tampoco.** RLS no sabe de columnas: la política de
UPDATE deja a cada quien editar **su** fila, y sin este trigger "su fila" incluye
`rol`. Cualquiera con sesión se pondría `socio`.

⚠️ **`crear_perfil_usuario()` nunca lee el rol de `raw_user_meta_data`.** Esa
columna la escribe el propio usuario: tomar el rol de ahí sería regalar `socio` a
quien lo pida. Toda cuenta nace `cliente` y la asciende un socio.

---

# FASE 01 · Cartera

Migración `20260821180000_cartera_y_proyectos.sql`. **Trae la fase entera de una
vez** —también el catálogo de normas que llena el importador de F01·B2b— para
que se aplique una sola migración y los tipos se regeneren una sola vez.

## `sitios`
Los centros de trabajo. **Una organización puede tener cinco plantas y el alcance
del certificado cubrir sólo dos.**

| Columna | Tipo | Nota |
|---|---|---|
| `nombre` | text NOT NULL | *Planta Toluca* |
| `direccion`, `municipio`, `entidad`, `cp` | text | |
| `tipo` | text CHECK | `planta` · `oficina` · `almacen` · `obra` · `sucursal` |
| `num_trabajadores` | int | Determina qué NOMs aplican, **por sitio** |
| `notas` | text | Accesos, horarios, a quién buscar en la caseta |
| `activo` | boolean | Se da de baja; no se borra |

## `contactos`

| Columna | Tipo | Nota |
|---|---|---|
| `nombre`, `puesto`, `correo`, `telefono` | text | |
| `papel` | text CHECK | `representante_direccion` · `coordinador_sgc` · `responsable_seguridad` · `contacto_comercial` · `otro` |
| `sitio_id` | uuid FK | Nulo = de toda la organización |
| `principal` | boolean | Con quién se habla primero |
| `activo` | boolean | |

⚠️ **`acceso_portal` no existe ni se va a crear** (26 dic 2026): el cliente entra con
**cuenta de usuario**. Un contacto es a quién se le llama; tener acceso es otra cosa,
y se da desde Usuarios.

## `normas` · `norma_clausulas`
**Catálogos globales, sin `org_id`** — declarados en la lista `EXENTAS` de
`.github/workflows/rls-check.yml`. Sólo los escribe un socio.

⚠️ **Desde `A10` ya no se leen «con sesión» sino «con sesión y de tu lado»**: las
dos llevan `es_demo` y sus políticas filtran por `es_demo = soy_dev()`. El motivo
no es la simetría: el importador es idempotente y **marca `activa = false` lo que
no viene en el archivo**, así que una prueba de importación contra un catálogo
compartido daría de baja cláusulas reales que los hallazgos del cliente citan.

⚠️ **Adelantados desde la Fase 02 y VACÍOS.** El catálogo de Summit no se siembra
desde el repositorio: se sube como archivo `.md` y se indexa desde la app
(F01·B2b). Es lo que mantiene el criterio técnico de la firma fuera de Git —regla
12— y lo que permite corregir un resumen sin escribir una migración. El detalle
de columnas está en la Fase 02, más abajo; en la Fase 01 sólo existen la
estructura y la política. `condensada` (Token Diet) llega con el Módulo B.

## `proyectos`
El contrato. **`etapa` son las seis de la metodología de Summit.**

| Columna | Tipo | Nota |
|---|---|---|
| `nombre` | text NOT NULL | |
| `tipo` | text CHECK | `implementacion` · `auditoria` · `capacitacion` · `cumplimiento` · `automatizacion` · `soporte_it` |
| `etapa` | text CHECK | `diagnostico` · `planificacion` · `documentacion` · `implementacion` · `auditoria_interna` · `certificacion` |
| `estado` | text CHECK | `propuesta` · `activo` · `pausado` · `cerrado` · `cancelado` |
| `lider_id` | uuid FK usuarios | |
| `fecha_inicio`, `fecha_fin_estimada`, `fecha_fin_real` | date | |
| `monto` | numeric(14,2) | |
| `moneda` | text CHECK | `MXN` · `USD`, default `MXN` |
| `objetivo` | text | |

## `proyecto_normas` · `proyecto_sitios`
El alcance real, en tablas, no en una cadena de texto. **De aquí sale la lista de
verificación de una auditoría.** PK compuesta, y las **dos únicas tablas de la
fase con `DELETE`**: quitar una norma del alcance es corregir un contrato, no
destruir un registro.

⚠️ **Su `org_id` la pone un trigger, no el cliente** (`heredar_org_del_proyecto`).
Y `proyecto_sitios` valida además que el sitio sea de esa misma organización
(`validar_sitio_del_proyecto`): ni una FK ni un CHECK pueden mirar dos tablas a
la vez.

## `bitacora_proyecto`
Línea de tiempo: visitas, entregas, cambios de etapa, acuerdos.

| Columna | Tipo | Nota |
|---|---|---|
| `proyecto_id` | uuid FK | |
| `tipo` | text CHECK | `visita` · `entrega` · `cambio_etapa` · `acuerdo` · `incidencia` · `nota` |
| `fecha` | date | |
| `titulo`, `detalle` | text | |
| `participantes` | text[] | |

⚠️ Sin `DELETE` y sin trigger de bitácora: **ya es una bitácora**. Una entrada
equivocada se corrige con otra entrada, y sólo su autor —o un socio— la edita.

Si el proyecto cambia de empresa y de etapa a la vez, el título sólo nombra la etapa nueva [F06·B1].

## `tareas_etapa`
El checklist de la metodología dentro de un proyecto [F01·B5].

| Columna | Tipo | Nota |
|---|---|---|
| `proyecto_id` | uuid FK | |
| `etapa` | text CHECK | Las **mismas seis** de `proyectos.etapa` |
| `titulo` | text NOT NULL | |
| `detalle` | text | |
| `orden` | int | El orden dentro de su etapa |
| `estado` | text CHECK | `pendiente` · `en_curso` · `hecha` · `no_aplica` |
| `responsable_id` | uuid FK usuarios | |
| `fecha_compromiso` | date | |
| `hecha_en` | timestamptz · `hecha_por` uuid FK | Quién la cerró y cuándo. **Los escribe el trigger `sellar_tarea_hecha()`**, no el cliente |

⚠️ **`exige_evidencia` llega en F02·B2b**, con los adjuntos: una casilla que no
puede impedir nada todavía es un interruptor muerto (regla 11).

⚠️ **No es la tabla `tareas` de la Fase 04.** Aquélla son los pasos de una acción
correctiva: nace de un hallazgo, lleva verificación de eficacia y la audita un
tercero. Ésta es trabajo interno de la firma. Unirlas dejaría media fila vacía en
cada caso y obligaría a explicarle a un auditor por qué su acción correctiva vive
en la misma tabla que «mandar la propuesta por correo».

⚠️ **`etapa` repite el CHECK de `proyectos.etapa`, y los dos se mueven juntos** —
igual que `src/lib/cartera/catalogos.ts`. Una tarea colgada de una etapa que ya no
existe no se pinta en ningún sitio y nadie la vuelve a ver.

⚠️ La **plantilla** por tipo de proyecto no es una tabla: vive en
`config_firma.plantillas` (jsonb), que ya existe, y se instancia al abrir el
proyecto. Después se edita libremente — ningún cliente es igual a la plantilla.

### Funciones y triggers — Fase 01

```sql
puedo_editar_org(uuid)        -- boolean, STABLE, SECURITY DEFINER. Excluye al papel `lectura`
puedo_borrar_org(uuid)        -- boolean. Fase 01: sólo socio. ⚠️ AMPLIAR en F02/F03
puedo_borrar_proyecto(uuid)   -- boolean. Fase 01: sólo socio. ⚠️ AMPLIAR en F03
heredar_org_del_proyecto()    -- trigger BEFORE: la org de lo que cuelga de un proyecto
validar_sitio_del_proyecto()  -- trigger BEFORE: el sitio del alcance es de ese cliente
registrar_cambio_etapa()      -- trigger AFTER: mover de etapa escribe en la bitácora
sellar_tarea_hecha()          -- trigger BEFORE: quién cerró una tarea y cuándo
```

⚠️ **`puedo_borrar_*()` existe para tener UN sitio que ampliar.** Hoy sólo
comprueba que quien borra sea socio, porque lo único que cuelga de una
organización es su propia cartera. El día que existan `documentos`,
`auditorias` y `hallazgos`, borrar una organización que los tenga sería destruir
evidencia — y la condición se agrega ahí dentro, no en cinco políticas.

⚠️ **`registrar_cambio_etapa()` lo hace la BASE y no la app.** Sin señal, el
`UPDATE` del proyecto y el `INSERT` de la bitácora saldrían como dos operaciones
distintas de la cola; si la segunda fallara, la línea de tiempo mentiría. Y la
fecha se calcula con `(now() AT TIME ZONE 'America/Mexico_City')::date`, **no con
`current_date`**: la base corre en UTC, así que a las 19:00 de México
`current_date` ya es mañana.

⚠️ **`organizaciones_update` se recreó aquí** para usar `puedo_editar_org()`.
Dejar la organización con una política más floja que la de sus sitios sería una
incoherencia con forma de bug: un `lectura` que no puede tocar un contacto pero
sí renombrar al cliente entero.

---

# FASE 02 · Sistemas de gestión

> **Todo lo de abajo lo crea `20260822120000_sistemas_de_gestion.sql`** (22 ago
> 2026), salvo `normas` y `norma_clausulas`, que ya existían de la migración 3.
> Las políticas de Storage van en `20260822120100_storage_documentos_y_evidencias.sql`,
> **aparte a propósito**: tocan `storage.objects`, que no es un esquema nuestro,
> y si fallan por permisos no pueden llevarse por delante el esquema del dominio.

## `normas`
Las siete. **Catálogo global, sin `org_id`.**

⚠️ **La tabla se crea en la Fase 01, no aquí** — `proyecto_normas` la necesita
para el alcance de un proyecto. Lo que llega en la Fase 02 es su contenido, y
llega **por el importador de `.md`** (F01·B2b), nunca por una semilla del
repositorio.

| Columna | Tipo | Ejemplo |
|---|---|---|
| `clave` | text | `iso_9001` |
| `nombre` | text | `ISO 9001` |
| `version` | text | `2015` |
| `titulo` | text | `Sistemas de gestión de la calidad` |
| `activa` | boolean | |
| `es_demo` | boolean NOT NULL default false | La partición. La sella `sellar_particion()` |
| **UNIQUE** | `(clave, es_demo)` | ⚠️ Ver abajo |

⚠️ **`clave` dejó de ser única a secas y pasó a serlo POR PARTICIÓN** con `A10`.
Sin ese cambio la partición del catálogo no serviría de nada: con `iso_9001` única
en toda la base, la cuenta de pruebas **no podría importar su propio catálogo**
mientras exista el del cliente, y su cartera de demostración se quedaría con
proyectos cuyo alcance apunta a normas que no puede ver.

⚠️ **Y por eso el importador ya no hace `upsert` sobre `clave`**: es la misma
regla que en `requisitos` y `mediciones` (§6.1). Busca primero —la consulta ya
viene filtrada por partición por el RLS, así que devuelve como mucho una fila, la
de su lado— y después decide `insert` o `update`.

Semilla: `iso_9001` · `iso_14001` · `iso_45001` · `iso_13485` · `iso_27001` ·
`iso_37001` · `iso_37301`.

## `norma_clausulas`
El árbol. **Catálogo global.** Tabla creada en la Fase 01, junto a `normas`.
`condensada` se agrega con el Módulo B [Fase 07]: hasta entonces no hay quien la
lea (CLAUDE.md regla 11).

| Columna | Tipo | Nota |
|---|---|---|
| `norma_id` | uuid FK | |
| `padre_id` | uuid FK self | El árbol |
| `numero` | text | `8.5.1` |
| `titulo` | text | `Control de la producción y de la provisión del servicio` |
| `resumen` | text | ⚠️ **Redactado por Summit, no copiado de la norma** (CLAUDE.md regla 12) |
| `condensada` | text | La *Token Diet* del Módulo B: `[ISO9001\|8.5.1\|Ctrl_Produccion\|Req:Info_Documentada,Monitoreo,Competencia]` |
| `auditable` | boolean | Los capítulos 0-3 no se auditan |
| `orden` | int | |
| `es_demo` | boolean NOT NULL default false | **Se hereda de la norma** (`heredar_particion_de_la_norma`), nunca lo manda el cliente. Y si una norma cambia de lado, sus cláusulas la siguen (`propagar_particion_de_la_norma`) |

## `documentos` · `documento_versiones`
El control documental. El corazón de un SGC.

**`documentos`**

| Columna | Tipo | Nota |
|---|---|---|
| `codigo` | text | `PR-CAL-001` |
| `titulo` | text | |
| `tipo` | text CHECK | `manual` · `procedimiento` · `instructivo` · `formato` · `registro` · `politica` · `plan` · `externo` |
| `proceso_id` | uuid FK | Proceso dueño |
| `proyecto_id` | uuid FK NULL | Qué contrato lo produjo. La biblioteca se puede mirar entera o por proyecto |
| `version_vigente_id` | uuid FK | |
| `estado` | text CHECK | `vigente` · `obsoleto` · `en_elaboracion` |

**`documento_versiones`**

| Columna | Tipo | Nota |
|---|---|---|
| `documento_id` | uuid FK | |
| `version` | text | `1.0`, `2.0` |
| `estado` | text CHECK | `borrador` · `en_revision` · `aprobado` · `obsoleto` |
| `archivo_ruta` | text | ⚠️ La **RUTA** del original en el bucket privado `documentos`, no una URL: el bucket es privado y se firma al abrir. Una URL firmada guardada aquí caduca en una hora. **El archivo nunca se tira** |
| `archivo_nombre`, `archivo_tipo`, `archivo_tamano` | | Cómo se llamaba de verdad. La ruta lleva el id de la versión, porque dos revisiones del manual se llaman las dos `Manual de Calidad.docx` |
| `markdown` | text | La misma versión convertida a Markdown: lo que se lee y se edita en la app, y lo que leerá el asistente [Fase 07] |
| `origen_markdown` | text CHECK | `docx` · `pdf` · `escrito` — de dónde salió, y por tanto cuánto fiarse |
| `avisos_conversion` | text[] | Qué no sobrevivió: tablas, imágenes, numeración automática |
| `elaboro_id`, `reviso_id`, `aprobo_id` | uuid FK | |
| `fecha_elaboracion`, `fecha_aprobacion`, `fecha_vigencia` | date | |
| `control_cambios` | text | Qué cambió respecto a la versión anterior |

⚠️ **Nunca se sobrescribe una versión aprobada.** Aprobar una nueva marca la
anterior `obsoleto` y la conserva. Un auditor externo pide exactamente eso.
Editar el Markdown de una versión aprobada **crea la siguiente**, no la modifica.

**Y lo impone la base, no la pantalla** — cuatro piezas:

| Pieza | Qué garantiza |
|---|---|
| `proteger_version_aprobada()` | Una versión aprobada sólo puede pasar a `obsoleto`; cualquier otro cambio se rechaza. Una obsoleta ya no cambia nada |
| `jubilar_version_anterior()` | Aprobar jubila a la anterior **y** apunta `documentos.version_vigente_id` a la nueva, en una sola escritura del cliente. Tres operaciones de la cola podrían llegar desparejadas sin señal, y un documento con dos versiones aprobadas es el hallazgo que la firma le levanta a sus clientes |
| `sellar_version_documento()` | `aprobo_id` y `fecha_aprobacion` los escribe el servidor, con `auth.uid()` y la fecha en la zona de la firma. ⚠️ `elaboro_id` y `reviso_id` **no** se sellan: son capturables, y firmar como revisor a quien sólo movió el estado sería inventar una firma |
| `puedo_borrar_documento()` | Un documento con alguna versión `aprobado` u `obsoleto` no se borra. Un borrador capturado por error, sí |

⚠️ El DELETE de `documento_versiones` sólo alcanza a los `borrador`. Un borrador
es un archivo a medias; una versión aprobada es el expediente.

⚠️ **El Markdown es una representación, no el documento.** Lo que firmó el
cliente es el archivo original; el `.md` sirve para leerlo en el teléfono,
editarlo sin Word y dárselo al asistente sin volver a procesarlo. Si los dos
discrepan, manda el original.

## `adjuntos`
Cola propia, bucket privado [F02·B2b, adelantado desde la Fase 04].

⚠️ **La tabla nace con las claves foráneas que HOY existen: `tarea_etapa_id` y
`documento_id`.** Las otras cuatro apuntarían a tablas que todavía no se han
creado —`hallazgos` es de la Fase 03, y `acciones`, `tareas` y `obligaciones` de
la 04 y la 05—, y una FK a una tabla inexistente es un error de migración, no una
previsión. Cada fase añade la suya con un `alter table`. El **orden completo** sí
está escrito ya en `CAMPOS_DOMINANTES` (`src/lib/offline/adjuntos.ts`) y en el
`coalesce` de `heredar_org_del_adjunto()`, para que ampliarlo sean dos líneas.

| Columna | Tipo | Nota |
|---|---|---|
| `tarea_etapa_id`, `documento_id` | uuid FK NULL | ⚠️ Se filtra con `campoDominante()`, **nunca con un OR** (§8.8) |
| `hallazgo_id` | uuid FK | [F03·B0] La evidencia de un hallazgo |
| `item_id` | uuid FK | [F03·B3] La foto o la nota dictada de un punto de la lista de verificación |
| `tarea_id`, `accion_id`, `obligacion_id` | | ⚠️ **Todavía no existen**: las añaden las Fases 04 y 05 |
| `ruta` | text | Ruta en Storage |
| `nombre`, `tipo_mime`, `tamano` | | |
| `titulo` | text | Lo que el usuario escribe |
| `subido_desde` | text CHECK | `app` · `portal` · `correo` — `portal` es lo que sube el cliente con su cuenta |

⚠️ **La cadena del campo dominante crece por delante, no por detrás**: la tarea de
etapa es más específica que la acción, y la acción más que el hallazgo. Si un
adjunto llegara con dos, gana el primero de la lista — y por eso el orden se
escribe una sola vez, en `campoDominante()`.

⚠️ **`org_id` la pone `heredar_org_del_adjunto()`** a partir del campo dominante,
no el cliente. Un adjunto suelto de la organización —sin tarea y sin documento—
sí manda la suya, y el `WITH CHECK` de la política la valida.

⚠️ **El DELETE es sólo del socio.** Una foto adjunta a un hallazgo [Fase 03] es
evidencia de auditoría: si cualquiera pudiera quitarla, la trazabilidad
dependería de que nadie se equivoque de botón. Y **borrar la fila no borra el
objeto del bucket**: deliberado mientras no haya cron de limpieza — un archivo
huérfano cuesta unos centavos, una evidencia borrada por accidente no se
recupera.

⚠️ **`tareas_etapa.exige_evidencia` entra en esta migración**, no en la 4: es la
columna que `sellar_tarea_hecha()` usa para rechazar el paso a `hecha` sin
adjunto. Antes de que existiera `adjuntos` habría sido un interruptor muerto
(CLAUDE.md regla 11).

## `documento_clausulas`
Qué cláusula cubre qué documento. Alimenta la matriz de requisitos.

## `procesos`

| Columna | Tipo | Nota |
|---|---|---|
| `nombre` | text | |
| `tipo` | text CHECK | `estrategico` · `operativo` · `soporte` |
| `dueno_contacto_id` | uuid FK contactos | |
| `entradas`, `salidas`, `objetivo` | text | |

## `requisitos`
**La matriz.** Contesta *"¿cuánto nos falta para certificarnos?"*.

| Columna | Tipo | Nota |
|---|---|---|
| `proyecto_id` | uuid FK | |
| `clausula_id` | uuid FK | |
| `estado` | text CHECK | `no_iniciado` · `documentado` · `implementado` · `evidenciado` · `no_aplica` |
| `justificacion` | text | **Obligatoria si `no_aplica`** — es lo primero que revisa un auditor externo |
| `responsable_id` | uuid FK usuarios | |
| `evaluado_en` | timestamptz | |

Índice único `(proyecto_id, clausula_id)`.

## `riesgos`

| Columna | Tipo | Nota |
|---|---|---|
| `proceso_id` | uuid FK | |
| `tipo` | text CHECK | `riesgo` · `oportunidad` |
| `descripcion`, `causa`, `consecuencia` | text | |
| `probabilidad`, `impacto` | int CHECK 1..5 | |
| `nivel` | int GENERATED | `probabilidad * impacto` |
| `tratamiento` | text CHECK | `evitar` · `mitigar` · `transferir` · `aceptar` · `explotar` |
| `plan`, `responsable_id`, `fecha_revision` | | |

⚠️ `nivel` es columna generada con una multiplicación de enteros — **inmutable, sin
problema**. Lo que **no** puede ir en una columna generada es una fecha a texto
(§4 y CLAUDE.md).

⚠️ **Y en TypeScript llega como `number | null`, no como `number`.** El generador
de Supabase no marca las columnas generadas ni como no anulables ni como no
insertables; así sale de `supabase gen types`, y **lo generado manda**. En la
base nunca es null —`probabilidad` e `impacto` son NOT NULL—, así que el código
lo lee con `nivelDe()` (`src/lib/queries/riesgos.ts`), que recalcula lo mismo que
calcularía Postgres. Y **nadie manda `nivel` en un insert**, aunque el tipo lo
permita: Postgres lo rechaza con *«cannot insert a non-DEFAULT value into column
nivel»*.

## `indicadores` · `mediciones`

**`indicadores`**: nombre, proceso, fórmula, unidad, meta, sentido
(`mayor_mejor` · `menor_mejor`), frecuencia (`mensual` · `trimestral` ·
`semestral` · `anual`), responsable.

**`mediciones`**: indicador, periodo (`date`), valor `numeric`, comentario. El
semáforo se calcula comparando contra la meta según el sentido. Corregir una medición guarda el valor anterior en
`audit_logs` [F06·B1].

---

# FASE 03 · Auditorías

> **Aplicada por el dueño con `D00`.** El esquema entero vive en
> `20260824120000_auditorias_y_hallazgos.sql`, y las 42 comprobaciones de
> comportamiento que lo respaldan están listadas en esa tarea. `D04` le sumó
> `adjuntos.item_id` (`20260824180000_evidencia_de_campo.sql`).
>
> ✅ **`D05` aplicada** (30 ago 2026):
> `20260830120000_informe_de_auditoria.sql`, la del informe [F03·B5]. Añade
> `auditorias.objetivo` y `sellar_emision_informe()`. **18 comprobaciones**, 11 de
> ellas de regresión. Con ella no queda ninguna migración pendiente en el proyecto.

⚠️ **La regla de las fechas cambia en esta fase, y hay que leerla antes de tocar
nada.** En las fases 01 y 02 la base sella toda fecha, porque una que viaja desde
el navegador se puede escribir a mano. Aquí eso vale sólo a medias:

| | Quién lo escribe | Por qué |
|---|---|---|
| **Quién** (`auth.uid()`) | **Siempre la base** | No se falsifica ni en campo ni en oficina |
| **Cuándo**, acción de CAMPO (`auditoria_items.evaluado_en`, `hallazgos.detectado_en`) | **El reloj del teléfono** | El auditor evaluó a las 10:15 en modo avión y la fila llega a las 14:00. Un `now()` del servidor pondría en el informe la hora en que volvió el semáforo, no la hora en que se vio el extintor descargado |
| **Cuándo**, acción de OFICINA (`aprobado_en`, `cerrada_en`, `cerrado_en`, `informe_emitido_en`) | **La base** | Es un acto administrativo y pasa con señal |

Y no se pierde nada: `creado_en` y `actualizado_en` siguen siendo del servidor, así
que si el reloj del teléfono estaba mal las dos fechas discrepan y se ve.

## `programa_auditorias`
El programa anual por cliente. ISO 9001 §9.2.2 lo exige por escrito y aprobado.

| Columna | Tipo | Nota |
|---|---|---|
| `anio` | int CHECK 2000–2100 | |
| `nombre` | text NOT NULL | «Programa anual de auditorías 2026» |
| `objetivo`, `criterios` | text | |
| `alcance` | text | Qué abarca el programa del año. Llegó con `20260831120000` (`D06`) — hueco 10 |
| `estado` | text CHECK | `borrador` · `aprobado` · `cerrado` |
| `aprobado_por_id`, `aprobado_en` | | Los sella `sellar_programa_aprobado()`. Devolverlo a borrador **borra la firma** |

⚠️ **Sin `unique (org_id, anio)`, a propósito.** Un cliente certificado en 9001 y
en 45001 por organismos distintos lleva dos programas el mismo año. Un índice
único rechazaría el segundo, y como toda escritura pasa por la cola, el rechazo
llegaría tarde y sin nadie mirando.

## `programa_procesos`  [F03·B6b]

**El renglón por proceso del F-SG-09**, que es donde vive la regla de frecuencia
de P-SG-03 §5.2. Sin él, el programa anual es un título y tres párrafos.

Creada por `20260831120000_programa_anual_por_proceso.sql` (`D06`), validada en
Docker con las trece anteriores en orden: **47 comprobaciones**, nueve de ellas
de regresión.

| Columna | Tipo | Nota |
|---|---|---|
| `org_id` | uuid FK NOT NULL | La hereda del programa, con trigger (regla 1) |
| `programa_id` | uuid FK NOT NULL | `on delete cascade` |
| `proceso_id` | uuid FK NOT NULL | `on delete restrict` — un programa aprobado es evidencia |
| `valor` | int NOT NULL CHECK `in (1,2)` | 2 = proceso del servicio, 1 = de soporte. Se **propone** desde `procesos.tipo` y se guarda |
| `nc_previas` | int NOT NULL default 0 | NC del evento anterior. Se puede traer de `hallazgos`, pero se guarda |
| `puntos` | int generated stored | `valor * nc_previas` |
| `auditorias_requeridas` | int generated stored | `case when valor*nc_previas <= 5 then 1 else 2 end` |
| `meses` | jsonb NOT NULL default `'[]'` | `[{"mes":3,"modalidad":"interna"}]` |
| `orden`, `nota` | int, text | La `nota` justifica subir la frecuencia a mano |

⚠️ **La fórmula sale del ARCHIVO, no del texto del procedimiento**, que dice otra
cosa y está mal redactado — nunca más de 2 auditorías. Decisión del dueño,
31 ago 2026. Ver `docs/formatos_informeAuditorias/F-SG-09_programa_anual.md` §3.1.

⚠️ **Las dos generadas son seguras**: enteros y un `case` sobre enteros son
IMMUTABLE. No es el caso de `fecha::text`, que revienta con 42P17.

⚠️ **`unique (programa_id, proceso_id)`, y por eso NO se usa `upsert`** — la
pantalla elige `insert` o `update` mirando la caché. Misma regla que `requisitos`
y `mediciones` (§6.1).

⚠️ **Los meses van en una columna, no en una tabla hija.** Una tabla
`(programa_proceso_id, mes)` necesitaría un índice único que no es la PK —la
trampa de arriba— y marcar seis meses serían seis operaciones de la cola en vez de
una. El gesto real es tocar celdas de una parrilla.

## `auditorias`

| Columna | Tipo | Nota |
|---|---|---|
| `folio` | text UNIQUE | `AUD-2026-014`. **Lo asigna la base**, ver abajo |
| `titulo` | text NOT NULL | El folio identifica; esto es lo que se lee en una lista |
| `programa_id`, `proyecto_id` | uuid FK NULL | Los dos ON DELETE SET NULL. Una auditoría sobrevive al contrato que la pagó |
| `tipo` | text CHECK | `interna` · `preauditoria` · `seguimiento` · `certificacion_acompanamiento` · `proveedor` |
| `estado` | text CHECK | `planeada` · `en_curso` · `cerrada` · `cancelada` |
| `fecha_inicio`, `fecha_fin` | date | CHECK: no termina antes de empezar |
| `auditor_lider_id` | uuid FK | |
| `objetivo` | text | **Para qué** se hace esta auditoría [F03·B5]. Ver abajo |
| `alcance`, `criterios`, `metodologia`, `conclusiones` | text | El alcance **en palabras**, para el informe. El concreto son las tres tablas de abajo |
| `informe_emitido_en` | timestamptz | Lo sella `sellar_emision_informe()` [F03·B5]. Ver abajo |
| `cerrada_en`, `cerrada_por_id` | | Los sella `sellar_cierre_auditoria()` |

⚠️ **`objetivo` y `alcance` son columnas distintas a propósito.** El objetivo dice
*para qué* se audita («evaluar el grado de cumplimiento contra lo establecido en
el sistema de gestión») y el alcance *qué* se audita («las tres plantas del
grupo»). Los formatos de la firma —`F-SG-11` y `F-SG-12`— abren los dos con
«Objetivo», y el informe los imprime bajo subtítulos separados: en un solo campo,
la plantilla tendría que partir un texto libre por la mitad. Y no basta con el
`objetivo` de `programa_auditorias`, porque `programa_id` es NULLABLE — una
preauditoría o una de seguimiento no cuelgan de ningún programa anual.

⚠️ **`informe_emitido_en` lo sella el servidor**, y **cualquier valor no nulo que
mande el cliente se descarta**: emitir el informe es una acción de oficina, y el
plazo de una semana que da el procedimiento de la firma (`P-SG-03` §5.4.5) se mide
contra esa fecha. Reemitir —el auditor corrige y vuelve a entregar— **vuelve a
sellar**, porque la fecha que vale es la de la última entrega; ponerla en null
retracta la emisión y no la re-sella. ⚠️ Enseñar el informe **preliminar** en la
reunión de cierre no toca esta columna: eso no escribe nada, se arma desde la
caché y por eso funciona sin señal.

⚠️ **El folio NO lo calcula el navegador**, y no es comodidad: con el RLS de este
proyecto un consultor sólo ve las auditorías de sus clientes, así que contar las
que tiene en la caché daría un consecutivo **ya usado en un expediente que no
puede mirar**. `asignar_folio_auditoria()` es `SECURITY DEFINER` y se sale del RLS
una vez, con un `pg_advisory_xact_lock` por año para que dos altas simultáneas no
choquen contra el UNIQUE. Una auditoría encolada sin señal aparece **sin folio
hasta que sincroniza**, y la pantalla lo dice en vez de inventarse uno.

## `auditoria_normas` · `auditoria_sitios` · `auditoria_procesos`
El alcance concreto, en tablas. De `auditoria_normas` **se genera** la lista de
verificación. Clave primaria compuesta, `org_id` por trigger.

⚠️ El sitio y el proceso tienen que ser **del mismo cliente**: lo comprueba
`validar_referencia_de_la_org()`, que no lo puede hacer una FK ni un CHECK.

## `auditoria_equipo`
Auditores participantes con su papel (`lider` · `auditor` · `experto_tecnico` ·
`observador`). Clave primaria `(auditoria_id, usuario_id)`.

⚠️ **No es `usuarios_organizaciones`.** Aquél decide quién puede escribir en el
expediente del cliente; éste dice quién hizo *esta* auditoría, y se imprime en el
informe junto a sus `certificaciones` — que salen de la ficha del usuario, no se
capturan por auditoría.

## `auditoria_agenda`
El plan hora por hora: fecha, `hora_inicio`/`hora_fin`, tema, proceso, sitio,
auditado, contacto, auditor, orden. Es lo que se le envía al cliente antes de la
visita. Lleva `cumplido boolean` y `nota` para el apartado «agenda cumplida» del
informe.

⚠️ `auditado` es **texto libre**: la agenda se manda semanas antes, cuando aún no
se sabe quién estará, y dice «Jefe de Almacén». `contacto_id` se ata después si se
sabe. ⚠️ Las horas son `time` sin zona: es un horario de pared, no un instante —
un `timestamptz` se movería solo según la zona del navegador que lo pinta.

## `auditoria_items`
La lista de verificación.

| Columna | Tipo | Nota |
|---|---|---|
| `auditoria_id` | uuid FK | |
| `clausula_id` | uuid FK **NULL** | ON DELETE RESTRICT. Nullable: el auditor añade preguntas propias que no cuelgan de ninguna cláusula |
| `proceso_id` | uuid FK NULL | |
| `pregunta` | text NOT NULL | |
| `orden` | int | |
| `veredicto` | text CHECK **NOT NULL** default `pendiente` | `pendiente` · `conforme` · `no_conforme` · `observacion` · `no_aplica` |
| `nota` | text | |
| `evaluado_en` | timestamptz | ⚠️ **El reloj del auditor** |
| `evaluado_por` | uuid FK | Lo sella la base |

⚠️ `veredicto` es NOT NULL con `pendiente` en la lista, **no nullable**: dos
maneras de decir «todavía no lo miré» son dos maneras de contar mal el avance del
recorrido, que es el número que el auditor mira para saber si le da tiempo. Volver
a `pendiente` **borra** `evaluado_en` y `evaluado_por`.

### La plantilla de listas de verificación  [F03·B2]

**No es una tabla.** Vive en `config_firma.plantillas` (jsonb) bajo la llave
`verificacion`, igual que la plantilla de tareas vive bajo `tareas`: es
configuración de la firma, la lee todo el personal activo —un `cliente` no— y sólo la
escribe un socio. Una tabla para esto sería una tabla con una fila.

```jsonc
{
  "tareas":      { "<tipo_proyecto>": { "<etapa>": [ { "titulo", "detalle" } ] } },
  "verificacion":{ "<norma_clave>":   { "<giro>":  [ { "numero", "pregunta" } ] } }
}
```

- **`norma_clave`** es `normas.clave` (`iso_9001`), no el `id`.
- **`giro`** sale de `organizaciones.giro`, **normalizado** —sin acentos, en
  minúsculas— porque esa columna es texto libre y la firma acabaría con
  «Manufactura», «manufactura» y «Manufactura ligera» como tres plantillas que son
  la misma. `general` es el bucket de respaldo, y **no se mezcla** con el del giro:
  si hay lista para manufactura, ésa manda. Sumar las dos daría preguntas
  repetidas con distinta redacción.
- **`numero`** es el de la cláusula (`8.5.1`), no su `id`: es lo que un auditor
  reconoce, lo que sobrevive a reimportar el catálogo y lo que hace legible el
  jsonb el día que alguien lo abra en el SQL Editor. Un punto **sin** `numero` es
  una pregunta propia del auditor, sin cláusula.
- Se lee **a la defensiva**: ese jsonb lo puede haber escrito una versión vieja de
  la app o una mano en el SQL Editor. Si no tiene la forma esperada se devuelve
  vacío, nunca se revienta la pantalla de la auditoría.

⚠️ **El reparto de responsabilidades, que es lo que hay que no romper:** la base
decide **qué** se audita —las cláusulas hoja del alcance, vía
`generar_lista_verificacion()`— y la plantilla decide **cómo** se pregunta. Al
aplicarla, una cláusula que la plantilla nombra y que no está en el alcance **se
omite y se informa**; y un punto **ya evaluado no se toca**, porque reescribir la
pregunta debajo de un «conforme» ya dado deja el veredicto contestando algo que
nadie preguntó.

## `hallazgos`
⚠️ **No se borran.** CLAUDE.md regla 13, y aquí es donde muerde.

| Columna | Tipo | Nota |
|---|---|---|
| `auditoria_id` | uuid FK **NULL** | ON DELETE **RESTRICT**. ⚠️ Aflojado en F04·B0: una NC también nace de una queja, un incidente o un indicador. Ver `fuente_nc` |
| `fuente_nc` | text NOT NULL CHECK | **[F04·B0]** De dónde salió. Once valores, derivados del catálogo documental del cliente (`F-SG-05` §5): `auditoria_interna` · `auditoria_externa` · `auditoria_proveedor` · `queja_cliente` · `servicio_no_conforme` · `revision_direccion` · `seguimiento_interno` · `indicador` · `evaluacion_proveedor` · `incidente` · `otro` |
| `fuente_detalle` | text | **[F04·B0]** Qué queja, qué incidente, qué indicador |
| `item_id` | uuid FK NULL | ON DELETE SET NULL. **CHECK: sólo con auditoría** |
| `clausula_id` | uuid FK **NOT NULL** | **La cita es obligatoria.** Un hallazgo sin cláusula no es un hallazgo |
| `consecutivo` | int NOT NULL | El `03` de `H-03` |
| `folio` | text NOT NULL | `AUD-2026-014/H-03`, o `NC-2026-007` cuando no nace de una auditoría |
| `tipo` | text CHECK | `nc_mayor` · `nc_menor` · `observacion` · `oportunidad_mejora` · `conformidad` |
| `descripcion` | text NOT NULL + CHECK no vacío | |
| `evidencia_objetiva` | text NOT NULL + CHECK no vacío | Qué se vio, dónde y cuándo |
| `requisito_incumplido` | text | |
| `proceso_id`, `sitio_id`, `responsable_contacto_id` | uuid FK NULL | Todos validados contra la org |
| `estado` | text CHECK | `abierto` · `en_accion` · `verificado` · `cerrado` · `anulado` |
| `fecha_compromiso` | date | |
| `detectado_en` | timestamptz | ⚠️ **El reloj del auditor**: cuándo se vio en planta |
| `cerrado_en`, `cerrado_por_id` | | Los sella `sellar_cierre_hallazgo()` |
| `motivo_anulacion` | text | **CHECK: obligatorio y no vacío si `estado = 'anulado'`** |
| `motivo_cambio` | text | El porqué del último cambio. Lo copia el historial a cada renglón |

⚠️ **`descripcion` y `evidencia_objetiva` llevan CHECK además de NOT NULL**: la
cadena vacía pasa un NOT NULL, y un hallazgo con la evidencia en blanco es un
hallazgo que no se puede defender delante del cliente.

⚠️ **`motivo_cambio` vive en `hallazgos` y no en el historial**, para que el
cambio y su motivo sean **una sola escritura** de la cola. Sin señal, dos podrían
llegar desparejadas y el renglón quedaría sin explicación.

⚠️ **Los tres CHECK de `fuente_nc`, y el segundo es el que importa** [F04·B0]:
la lista cerrada de once valores; **`auditoria_id is not null` ⟺ la fuente es una
de las tres de auditoría**; e `item_id` sólo con auditoría. El segundo no es
higiene: el `F-SG-12` se arma filtrando por `auditoria_id`, así que sin él una NC
de una queja se imprimiría como hallazgo de auditoría, y una NC «de auditoría
interna» sin auditoría no saldría en ningún informe y desaparecería del expediente
sin que nadie la borrara. El tercero tapa un agujero que la FK garantizaba sola:
`validar_referencia_de_la_org()` mira sitio, proceso y contacto — `item_id` nunca
estuvo en esa lista.

⚠️ **Dos series de folio, y se cuentan distinto** [F04·B0]. El de una auditoría
—`AUD-2026-014/H-03`— sale del folio de la auditoría, que es **el consecutivo de
la firma** y por eso `A10` tuvo que partirlo a mano con `DEMO-`. El de una NC sin
auditoría —`NC-2026-007`— es **el consecutivo del cliente**: «la séptima no
conformidad de esta planta este año», que es lo que su Coordinador del SGC lleva
en el `F-SG-17`. Como cuelga de `org_id`, **la partición de pruebas sale gratis**
—una organización de demostración es otra organización— y el prefijo
`DEMO-NC-` se conserva sólo para poder contestar «¿esto es del cliente o es de
mentira?». Las dos ramas **renumeran en vez de rechazar**.

⚠️ **Y el folio se congela al nacer.** `sellar_folio_hallazgo()` es
`before insert`, no `before insert or update`: mover un hallazgo de una auditoría
a otra, o desprenderlo de la suya, **no le recalcula el folio**. Es la misma
decisión que `nc_previas` en el programa anual — un folio ya emitido es lo que el
cliente tiene en su copia del `F-SG-12`, y reescribirlo en noviembre cambiaría un
documento que la firma entregó en enero. El rastro queda en
`hallazgos_historial`, y **B1 tiene que decirlo en pantalla** al reclasificar: un
folio que miente en silencio es peor que uno corrido.

⚠️ **Y la `org_id` cambia de sitio, no se afloja** [F04·B0].
`resolver_org_del_hallazgo()` la saca de la auditoría cuando la hay; cuando no, la
manda la fila y **la valida la política de INSERT**, que es la que siempre decidió
(`puedo_editar_org(org_id)`). En un UPDATE de una NC sin auditoría, la `org_id` ya
no se mueve: cambiarla llevaría el hallazgo al expediente de otro cliente y dejaría
su historial en el de origen. `heredar_org_de_la_auditoria()` **no se tocó** — la
comparten seis tablas más, y en todas ellas la auditoría sí es obligatoria.

⚠️ **NO hay `unique (auditoria_id, consecutivo)`, y es la decisión que salva el
criterio de cierre.** Dos auditores recorriendo la misma planta en modo avión
levantan los dos un `H-03`; ninguno ve el hallazgo del otro. Con un índice único,
el segundo en sincronizar recibiría un rechazo **media hora después y con nadie
mirando** — el hallazgo perdido que esta fase existe para impedir. En su lugar,
`sellar_folio_hallazgo()` **renumera al llegar** y recompone el folio: el auditor
vio un H-03 en el campo y en el informe sale un H-07. Un número corrido es un
detalle de edición; un hallazgo perdido no se recupera.

## `hallazgos_historial`
Cada cambio de un hallazgo, **campo por campo**: `campo`, `antes`, `despues`,
`motivo`, `hecho_por`, `hecho_en`. Es lo que un organismo certificador viene a
revisar.

⚠️ **Desde F04·B0 también sigue `fuente_nc`, `fuente_detalle` y `auditoria_id`.**
Reclasificar la fuente es más delicado que reclasificar el tipo: mueve el hallazgo
dentro o fuera del informe de una auditoría. Sin esos renglones, una NC podría
entrar al `F-SG-12` de una auditoría ya emitida sin dejar rastro de que antes era
una queja.

⚠️ **Inmutable como `audit_logs`, y con los mismos dos candados.** Lo escribe
`registrar_historial_hallazgo()` (`SECURITY DEFINER`); la RLS sólo tiene SELECT, y
además la migración **revoca INSERT/UPDATE/DELETE a `service_role`** — que se
salta el RLS. Ver docs/08 §2.

⚠️ **Si el hallazgo cambia de empresa, sus renglones van sólo a la nueva y con `antes` nulo** [F06·B1]; el `motivo`
sólo va si se escribió en ese mismo cambio. La salida queda en `audit_logs` de la anterior.

## RPC `generar_lista_verificacion(p_auditoria uuid) → int`
Crea un `auditoria_items` por cada cláusula del alcance y devuelve cuántos creó.

⚠️ **Sólo las HOJAS auditables y activas.** Un capítulo como «8 · Operación» tiene
debajo 8.1, 8.2, 8.3…; poner los dos niveles duplicaría cada punto y haría el
recorrido el doble de largo sin comprobar nada nuevo.

⚠️ **Idempotente**, como el importador de normas: correrla otra vez tras ampliar
el alcance añade lo que falta y **no toca lo ya evaluado**. Un auditor que agrega
la 45001 a media planeación no puede perder los veredictos que ya capturó.

⚠️ **`SECURITY INVOKER`** —el de por defecto—, a propósito: el INSERT pasa por la
política de `auditoria_items`, así que el papel `lectura` no genera nada. Una
`security definer` aquí sería una puerta trasera a la multi-tenencia con forma de
comodidad.

---

# FASE 04 · Acciones y seguimiento

> **B0 aplicado el 7 sep 2026** (`fuente_nc`). **B1 escrito el 8 sep 2026**:
> `20260908120000_acciones_y_ciclo_de_mejora.sql`, 74 comprobaciones en Docker.
> Lo gobierna `P-SG-05`, que llegó en la cuarta tanda.

## `acciones`

Lo que se ejecuta. Cuelga de un hallazgo, de un plan de mejora, de un cambio de
SGC — **o de nada**, cuando es una mejora suelta.

| Columna | Tipo | Nota |
|---|---|---|
| `folio` | text NOT NULL | `ACC-2026-105`, por organización y año. El nuestro |
| `folio_cliente` | text | `AC-FA-01-25` (`P-SG-05` §5.2): tipo + `procesos.codigo` + consecutivo **por proceso** + año |
| `hallazgo_id` | uuid FK NULL | ON DELETE **RESTRICT** — el hallazgo es evidencia |
| `plan_mejora_id` · `cambio_sgc_id` | uuid FK NULL | Los otros dos contenedores |
| `proceso_id` | uuid FK NULL | `F-SG-17` col. F, y de aquí salen las dos letras del folio del cliente |
| `tipo` | text CHECK | `correccion` · `accion_correctiva` · `preventiva` · `mejora` |
| `descripcion` | text NOT NULL + CHECK no vacío | |
| `responsable_id` · `responsable_contacto_id` | uuid FK | La firma o el cliente |
| `fecha_compromiso` | date NOT NULL | ⚠️ **La corrección inmediata TAMBIÉN la lleva** (`P-SG-02` §5.2b) |
| `fecha_compromiso_original` | date | La sella la base la primera vez que la fecha se mueve |
| `motivo_reprogramacion` | text | **Obligatorio y distinto del anterior** en cada demora |
| `estado` | text CHECK | `abierta` · `en_proceso` · `por_verificar` · `cerrada` · `cancelada` |
| `avance_pct` | int 0..100 | `F-SG-17` col. M |
| `monitoreo` | text | `F-SG-17` col. N — la nota del Coordinador, distinta de la evidencia |
| `eficacia_fecha_programada` | date | **La segunda fecha** de `P-SG-05` §5.7, que se fija *después* de concluir |
| `eficacia_verificada_en` · `_por_id` · `_resultado` · `_evidencia` | | `eficaz` · `no_eficaz` · `parcial` |
| `meses` | jsonb | El calendario P/R del `F-SG-16`: `{"p":[…12],"r":[…12]}` |

⚠️ **Una acción no pasa a `cerrada` sin `eficacia_verificada_en` y
`eficacia_resultado = 'eficaz'`.** Se impone con un CHECK, no con una validación
del navegador, **y la pantalla no ofrece el atajo**: no hay botón de «cerrar»,
sólo «verificar eficacia». Es el error más común en los SGC reales, y una app que
ofrece el botón lo institucionaliza.

⚠️ **`parcial` no cierra y `no_eficaz` no reabre.** Si el incumplimiento se
repite, `P-SG-05` §5.7 manda levantar un `F-SG-06` **nuevo** enlazado con
`hallazgos.nc_origen_id` — no reabrir el viejo.

⚠️ **Reprogramar exige justificar la demora, y el motivo tiene que ser NUEVO.**
Lo impone `sellar_accion()`: sin eso, una acción movida tres veces enseñaría
siempre la primera excusa. Cada una queda entera en `audit_logs`, con su fecha.
`P-SG-05` §5.6 — y si hay reincidencia o queja de cliente, la justificación
**escala a Dirección**, que es cosa de la pantalla y del aviso, no del esquema.

⚠️ **Dos series de folio y se cuentan distinto.** `ACC-2026-105` es por
organización y año; `AC-FA-01-25` es **por proceso** y lleva el tipo delante. El
segundo se **rellena en cuanto la acción tiene un proceso con código** —se captura
primero y se clasifica después— y a partir de ahí **no se reescribe**: es el
número que el Coordinador ya anotó en su hoja. Sólo `AC` viene del cliente; `AP`,
`CI` y `AM` son por simetría con la columna `PREV / CORR` del `F-SG-17`.

⚠️ **`tareas` NO se creó, y `docs/02` la anotaba.** Ninguno de los cinco formatos
que gobiernan este ciclo tiene sub-pasos, y el `F-SG-16` enseña que cuando un
conjunto de acciones necesita planeación la respuesta del cliente es un
**contenedor con más acciones**, no una tabla de tareas. Añadirla hoy sería un
interruptor muerto (regla 11).

⚠️ **Y `acciones_historial` tampoco.** `registrar_bitacora()` ya guarda `antes` y
`despues` completos en `audit_logs`, que es inmutable con los dos candados de la
regla 13. La justificación de cada reprogramación queda ahí entera. Una tabla
paralela sería el mismo hecho en dos sitios.

## `hallazgos` — lo que la Fase 04 le añadió

| Columna | Tipo | Nota |
|---|---|---|
| `fuente_nc` | text CHECK | **15 valores** desde B1. Los cuatro nuevos cierran las nueve etapas de `P-SG-05` §5.1: `informacion_documentada`, `capacitacion`, `satisfaccion_cliente`, **`incumplimiento_legal`** |
| `nc_origen_id` | uuid FK NULL RESTRICT | La NC anterior cuyas acciones no fueron efectivas (§5.7). CHECK: no puede ser ella misma |
| `aceptada` · `aceptada_motivo` | boolean NULL · text | El auditado puede **rechazar** la NC. ⚠️ **NULL = no se le ha preguntado**, y `false` **no es `anulado`** |
| `cliente_tipo` | text CHECK | `interno` · `externo` — `F-SG-17` col. I |
| `causa_metodo` · `causa_analisis` · `causa_raiz` · `causa_participantes` · `causa_fecha` | | El `F-SG-07` |
| `requiere_mas_informacion` · `requiere_acciones` | boolean | El bloque «Cierre del ciclo» del `F-SG-07` §4 |
| `nuevo_riesgo`(+`_desc`, `riesgo_id`) · `requiere_cambio_sgc`(+`_desc`, `cambio_sgc_id`) · `requiere_recursos`(+`_desc`) | | Las tres preguntas de impacto |

⚠️ **EL ANÁLISIS DE CAUSA VIVE EN EL HALLAZGO, NO EN LA ACCIÓN**, y este
documento decía lo contrario. Tres razones, y la tercera decide:
1. En el papel es **uno por NC**: un `F-SG-07` por cada `F-SG-06`.
2. Colgarlo de `acciones` obliga a decidir a cuál de las cinco estrategias
   pertenece — el mismo problema que hizo descartar una tabla `analisis_causa`.
3. ⚠️ **Un análisis puede concluir que NO se requieren acciones correctivas.** Es
   una respuesta válida y frecuente del `F-SG-07` §4, y en `acciones` ese análisis
   no tendría dónde vivir.

⚠️ **Las tres preguntas de impacto también son del hallazgo**: los dos formatos
las hacen una vez por NC, no una por acción. Y llevan **CHECK que exige la
descripción cuando el booleano es cierto** — un «sí» sin texto es una casilla que
alguien palomeó. Es el mecanismo por el que una NC **retroalimenta el sistema de
gestión** en vez de morir en su propia acción (ISO 9001 §10.2).

⚠️ **`causa_raiz` puede estar legítimamente vacía.** Un análisis con «se requiere
más información» está *en curso*, no mal llenado. Si la pantalla exigiera la causa
para guardar, la gente la inventaría — que es el vicio que un análisis existe para
evitar. Lo que la app impide es **cerrar** con él así.

## `planes_mejora` · F-SG-16

⚠️ **NO es «acciones con tipo = mejora»**, que es lo que el índice del catálogo
supuso hasta que llegó el formato. Es un **contenedor** con calendario anual
programado/real, y es **condicional**: `P-SG-05` §5.5 lo pide sólo «cuando las
acciones requieran una planeación de mayor complejidad».

`org_id`, `alcance`, `objetivo`, `programa_de`, `anio`, `estado`
(`borrador`·`aprobado`·`cerrado`), `elaborado_por_id`, `aprobado_por_id`/`_en`
sellados por la base. El calendario cuelga de `acciones.meses`.

⚠️ **jsonb y no tabla hija**, exactamente por lo que decidió `D06` para
`programa_procesos`: una tabla `(renglón, mes)` necesitaría un índice único que no
es la PK, y ahí la cola resuelve sus `upsert` por la PK (§6.1). Además marcar seis
meses serían seis operaciones de la cola en vez de una.

## `cambios_sgc` · `cambios_sgc_documentos` · F-SG-24

⚠️ **Tres disparadores, no uno**, y sólo el primero es de la Fase 04:
`P-SG-05` §5.5 (al determinar acciones), `P-SG-01` §5.7 (**solicitud de cambio de
un documento publicado** — Fase 02) y `P-SG-07` §5.5.2 (sugerencia de cliente).
Se construye entero aquí porque **las tres bocas escriben en la misma tabla**.

`numero`, `proyecto_id`, `nombre`, `descripcion`, `alcance`, `ambito`
(`sgc`·`procesos`·`otro`), `justificacion`, `riesgos`, `recursos`, `origen`,
`accion_origen_id`, `estado`, y las tres firmas — `autorizado_*` sellado.
`cambios_sgc_documentos` es el §IV: qué documentos hay que reeditar.

⚠️ **Aquí convergen las DOS preguntas de impacto del `F-SG-06`.** El §III del
formato es «Riesgos Identificados»: el cambio al SGC y la actualización de riesgos
no son dos ramas separadas, son el mismo documento.

## `quejas` · P-SG-07 · F-SG-08

⚠️ **Dos ramas con dos destinos, y esto decide el modelo**: una **queja**
procedente genera NC y se trata por `P-SG-05`; una **sugerencia** procedente
**NO** — va a `F-SG-24` o a `F-SG-16`. Lo impone `quejas_nc_solo_de_queja`.

`folio` (`Q-01-25` / `S-01-25`, **tercera serie del cliente**, por organización,
tipo y año), `tipo`, `fecha`, `contacto_id`, `cliente_nombre`, `descripcion`,
`proceso_id`, `responsable_id`, `procede` (⚠️ **NULL = sin triar**),
`hallazgo_id` · `cambio_sgc_id` · `plan_mejora_id`, `avance_pct`, `estado`,
`cerrada_en`, `observaciones`.

⚠️ **Las tres salidas, y `hallazgos.cambio_sgc_id`, son de la misma empresa** [F06·B1]: lo impone
`validar_salidas_de_mejora()` al crear y al cambiar. Los demás enlaces entre tablas con `org_id` los cierra
`validar_misma_empresa()` (docs/08 §2). Las filas viejas de todos las encuentra
`supabase/pruebas/f06_b1/revisar_accion_origen.sql`.

⚠️ **Nada se enlaza mientras `procede` sea NULL**, y una queja improcedente **se
registra y se cierra** (`P-SG-07` §1): es la prueba de que se atendió. Sólo se
borra la capturada por error, antes de triarla.

## La serie `NC-` entró en uso el 9 sep 2026

`B0` creó la rama sin pantalla, a propósito. `LevantarNCDeQueja` es la primera que
la usa, así que **desde esa fecha hay folios `NC-2026-00X` emitidos** — y un folio
emitido no se recalcula.

⚠️ **El consecutivo NO se calcula en el cliente, al revés que el de una auditoría.**
`B0` anotaba que `siguienteConsecutivo` necesitaría otra clave en
`piezasDeLaPrecarga()`; al construir la pantalla resultó más honesto no calcularlo:
se manda `consecutivo: 0`, lo asigna `sellar_folio_hallazgo()` y la fila optimista
dice «sin folio hasta sincronizar». **La cuenta local existe porque en la planta no
hay a quién preguntarle**, y una queja se captura en la oficina — el motivo que la
hacía obligatoria no aplica aquí.

## `push_suscripciones` · `usuarios.preferencias_aviso`  [F04·B3]

⚠️ **Una fila por APARATO, no por persona**, y es la diferencia que decide si los
avisos sirven: un consultor trae el teléfono en la planta y la laptop en la
oficina, y el «vence en 3» tiene que llegarle al que lleva encima.

| Columna | Nota |
|---|---|
| `usuario_id` | ON DELETE CASCADE |
| `endpoint` | **UNIQUE**. Lo emite el navegador y es la identidad de la suscripción |
| `p256dh` · `auth` | Las dos claves del cifrado de Web Push |
| `descripcion` | «Chrome Android (teléfono)». Para que una persona distinga cuál quitar |
| `activa` · `fallos` | ⚠️ Un 404/410 del servicio la **desactiva, no la borra** |

⚠️ **Es la única tabla de dominio sin `org_id`, y no es una fuga**: no cuelga de
ninguna organización, cuelga de la persona. Su política es
`usuario_id = auth.uid()` **sin rama de socio** — la suscripción de otro es su
teléfono, no un dato de un cliente.

⚠️ **Las preferencias son un `jsonb` en `usuarios`, no una tabla.** Una
`(usuario, categoria)` necesitaría un índice único que no es la PK, y ahí la cola
resuelve sus `upsert` por la PK (§6.1); además apagar tres categorías es **una**
escritura. Misma decisión que `config_firma.plantillas` y `acciones.meses`.
**Lo ausente está ENCENDIDO**: una categoría nueva que naciera apagada no la
descubriría nadie.

## `notificaciones` — lo que la Fase 04 le añadió

| Columna | Nota |
|---|---|
| `categoria` | **Trece valores** desde B3. Los cuatro nuevos y `estado_nc_bimestral` salen de la matriz de `P-SG-08` §5.5 (hueco 27) |
| `clave_evento` | ⚠️ **La idempotencia del cron.** Describe el HECHO, no el momento: `accion:<id>:vence_3` |
| `registro_id` | De qué fila habla el aviso |

⚠️ **Índice único parcial sobre `(usuario_id, clave_evento)`.** El cron corre a
diario; sin él, «vence en 3» se mandaría el día 12, el 13 y el 14. El
`on conflict do nothing` de la RPC hace el resto.
⚠️ **No aplica la trampa de §6.1**: `notificaciones` sólo la escribe la RPC, que
es `SECURITY DEFINER`. Por la cola no pasa nunca.

## `correr_avisos_programados()` · `armar_resumen_diario()`

**Toda la lógica del cron vive aquí y la ruta sólo hace el fan-out**, que es lo
que `docs/02` fijó. Dos motivos: la función necesita ver las acciones de **todas**
las organizaciones para contar vencimientos —imposible desde el RLS— y, si mañana
el cron se dispara desde otro sitio, la lógica no se muda. Las dos van con
`revoke`: un usuario no las puede llamar.

⚠️ **Las fechas se comparan como `date` y el «hoy» sale de México**, no de UTC: a
las 19:00 la base ya está en el día siguiente y aquí un día decide si algo está
vencido.

⚠️ **El «Estado de las NC» bimestral NO es un cron nuevo**: el plan Hobby de
Vercel da dos y están ocupados. Se cuelga del diario con su comprobación de fecha
—día 1 de los meses impares—, que es lo que `P-SG-08` §2 dejó anotado.

## `adjuntos.accion_id`

La FK que `F04·B2` pedía: «la evidencia que cierra una acción correctiva y la que
respalda su verificación». ⚠️ **Va antes que `hallazgo_id` en el orden de campo
dominante** — la evidencia de una acción es de la acción, aunque la acción cuelgue
de una NC. `CAMPOS_DOMINANTES` y el `coalesce` de `heredar_org_del_adjunto()`
llevan el mismo orden; si discrepan, la fila viaja con un campo y la base la
cuelga de otro.

# FASE 05 · Cumplimiento y capacitación

> ⚠️ **REESCRITO EL 22 SEP 2026.** Lo que había suponía evaluar **numerales de
> NOM**; el formato real de Summit evalúa **elementos** y la matriz de NOMs
> resultó ser un caso de **matriz de obligaciones**. Las tres decisiones del
> dueño —**una tabla**, **área nullable**, **tipo editable**— están aplicadas
> aquí.
>
> 📋 **La especificación completa para implementar `B1` y `B2` está en
> [`13_ESPECIFICACION_F05_B1_B2.md`](13_ESPECIFICACION_F05_B1_B2.md)**: DDL,
> reglas, RPC, pantallas, avisos, precarga, migración y sus 14 comprobaciones.
> Esto es el resumen del modelo.

## Catálogos de la firma — sin `org_id`, con partición de pruebas

⚠️ **NACEN VACÍOS. No hay un solo `INSERT` de siembra**, igual que `normas`
(regla 12): la biblioteca la construye el socio desde la pantalla, con sus
palabras, y se corrige sin migración. Decisión del dueño, 22 sep 2026.

**`noms`**: `clave` (**con el año**: `NOM-035-STPS-2018`), nombre, autoridad
(`stps · semarnat · proteccion_civil · salud · otro`), tipo (`seguridad ·
higiene · organizacion · producto · ambiental`), periodicidad, `vigente`.
⚠️ **`unique (clave, es_demo)`**, no `unique (clave)` — lección de `A10`; y por
eso el alta **no usa `upsert` sobre `clave`** (§6.1).
⚠️ Una NOM actualizada **es una NOM nueva**; la anterior se apaga, no se
reescribe: hay hallazgos citándola.

**`nom_requisitos`**: `numeral` (referencia), ⚠️ **`elemento`** (lo que de verdad
se evalúa: «Extintores», «Carpeta normativa»), `descripcion`,
`evidencia_esperada`, `aplica_si` (prosa), `min_trabajadores`/`max_trabajadores`
(sólo para **proponer**, contra `sitios.num_trabajadores`), `orden`, `activa`.

**`obligacion_tipos`**: catálogo **editable** (decisión 3). `clave · nombre ·
descripcion · orden · activo · es_demo`. No es un CHECK; lo que se retira se
marca `activo = false`.

## `sitio_areas`
`org_id` (heredado por trigger) · `sitio_id` · `nombre` · `orden` · `activa`.
La evaluación cuelga del área cuando la hay (decisión 2). Un área con
obligaciones **o vencimientos** colgando **no se borra** — la condición va en la
política, porque el cascade se saltaría el RLS; se apaga.

## `obligaciones` — LA tabla (decisión 1)
**La matriz de aplicabilidad NOM y la de obligaciones de compliance son la
misma.** Una NOM es *un tipo de fuente*, no el eje.

| Columna | Nota |
|---|---|
| `org_id` · `sitio_id` · `area_id` | Las dos últimas nullable |
| `tipo_id` · `nom_id` · `nom_requisito_id` | FK nullable |
| `fuente` | text — la cita en prosa («LFPDPPP arts. 26 y 27»): **no toda fuente está en `noms`** |
| `naturaleza` | **`text[]`**: `legal · norma · contractual · voluntaria`. El formato real las combina |
| `elemento` | Lo que se camina, copiado de la plantilla. Vacío en una de compliance |
| `obligacion` | El deber |
| `aplica` | ⚠️ **boolean NULLABLE**: `null` = generada y **sin decidir**. Ver abajo |
| `justificacion` | ⚠️ **CHECK: obligatoria en AMBOS sentidos en cuanto `aplica` no es null** |
| `responsable_id` · `documento_id` | El segundo es **el control del SGI** que la cubre |
| `evidencia_esperada` · `frecuencia_verificacion` · `proxima_verificacion` | ⚠️ La frecuencia es **cadencia**, no vencimiento |
| `estado_cumplimiento` | `cumple · parcial · no_cumple · en_proceso · sin_evaluar` |
| `observacion` | ⚠️ **CHECK: obligatoria cuando es `parcial`** |
| `evaluado_en` | ⚠️ **La manda el TELÉFONO** (acción de campo) |
| `evaluado_por_id` | **La sella el servidor**, y la **conserva** si el veredicto no cambia |
| `proxima_verificacion` | La calcula el trigger al evaluar, con la cadencia y la fecha de México |

⚠️ **`aplica` es nullable, y es lo que resuelve una contradicción de la
especificación** (22 sep 2026, al implementar): la justificación obligatoria en
los dos sentidos y una RPC que la deja vacía no caben con `NOT NULL`. El tercer
estado ya existía en la realidad —«todavía no se decidió»—, y además hay un
tercer CHECK: **no se evalúa lo que no aplica** (`estado = 'sin_evaluar' or
aplica is true`). Un «no cumple» sobre algo que no aplica sería un
incumplimiento inventado en el informe.

## `vencimientos` — B2
⚠️ **No es `obligaciones`.** Una obligación es permanente y se verifica con una
cadencia; un vencimiento es **una cosa concreta que caduca**, y una obligación
genera cero, uno o muchos.

`obligacion_id` · `sitio_id` · `area_id` · `tipo_id` · `nombre` · `emitido_en` ·
`vigencia_meses` · **`vence_en` date NOT NULL** · `responsable_id` ·
`documento_id` · `estado` (`vigente · por_vencer · vencido · en_tramite ·
no_aplica · renovado`) · `notas` · `renueva_id`.

⚠️ **Una fila por EMISIÓN** (`F00b`, 23 sep 2026). Renovar da de alta otra fila
con `renueva_id` y el trigger `jubilar_vencimiento_anterior()` marca la anterior
`renovado` en la misma escritura; quitar la renovación la devuelve a su ciclo.
Reescribir la fila habría dejado sin avisos el ciclo nuevo: la `clave_evento`
del cron lleva el id. `vigente · por_vencer · vencido` los mantiene la base
contra la fecha (trigger + cron; «por vencer» desde 90 días).

⚠️ **`vence_en` se GUARDA calculada**, no se deriva al vuelo ni es generada:
`emitido_en + interval` no es `IMMUTABLE`, y hay vencimientos que se capturan sin
emisión. Es la columna indexada por la que barre el cron.
⚠️ **Es `date`.** `new Date()` la corre un día en México, y aquí un día decide si
algo está vencido: `formatDateOnly` / `toISODate`.

## `generar_obligaciones_de_nom(p_org, p_sitio, p_nom)`
Instancia la plantilla en la organización — misma relación que
`norma_clausulas` → `auditoria_items`. **Idempotente**, **no pisa lo ya
evaluado**, **`SECURITY INVOKER`** (el papel `lectura` no genera nada) y ⚠️
**NO decide `aplica`**: lo deja en null. La propuesta —`min/max_trabajadores`
contra `sitios.num_trabajadores`— la calcula la pantalla
(`proponerAplica()` en `src/lib/cumplimiento/catalogos.ts`), que tiene los dos
números en la caché; la columna guarda sólo lo que alguien decidió. La huella de
idempotencia es (organización, sitio, requisito) **sobre las filas sin área**:
las copias por área que el consultor hace en el recorrido no cuentan.
⚠️ **Sexta excepción consciente a `offlineWrite`**, por los mismos motivos que
`generar_lista_verificacion()`.

## `cursos` · `proveedores_capacitacion` · `dnc` · `sesiones` · `asistentes` — B3  ✅ *23 sep 2026*

📋 **El modelo construido está en [`14_ESPECIFICACION_F05_B3.md`](14_ESPECIFICACION_F05_B3.md) §2**
—manda sobre este resumen—. Lo nuevo respecto a lo planeado: **`proveedores_capacitacion`**
(catálogo de la firma con `registro_stps`), `sesiones.instructor` **en texto**
(es del proveedor), `asistentes.dc3_recibido_en`, y `adjuntos.sesion_id` /
`adjuntos.asistente_id`. «Impartido» en `dnc` **se deriva**, no se guarda.
⚠️ **`cursos` también nace vacía y la llena el usuario** (decisión del dueño).
Son seis campos: clave, nombre, tipo, NOM relacionada, duración, temario,
modalidad.

**`dnc`**: programa anual por cliente — curso, mes planeado, participantes,
estado. **`sesiones`**: curso, fecha, instructor, sede, duración real, sitio,
evidencia. **`asistentes`**: sesión, nombre, puesto, CURP, **calificación**,
asistencia, folio DC-3.

⚠️ **La calificación la CAPTURA el instructor, no la calcula la app**: el
`SGI-F-RH-06` tiene preguntas abiertas. Umbral **≥ 80 %** (`SGI-P-RH-01` §5.4).
⚠️ **El DC-3 se REGISTRA, no se genera** (`F03`, 23 sep 2026): lo expide un
agente capacitador externo que Summit contrata. Por asistente basta el **folio**,
**quién lo expidió** y el **PDF** —un adjunto en `evidencias`, no un bucket
propio—, más saber cuáles faltan. Las columnas exactas se deciden al
especificar B3, con las cuatro preguntas abiertas de `docs/09` · `F03`.

# FASE 06 · Cuentas de cliente y administración

## Cuentas de cliente

⚠️ **`portal_tokens` y `portal_organizacion()` no se crean** (26 dic 2026). El cliente
entra con cuenta, sobre los usuarios y asignaciones que ya existen.

✅ **El rol dentro de la empresa** (`20261227120000_permisos_del_cliente.sql`):
`usuarios_organizaciones.rol_cliente` y `contacto_id`, en la Fase 00.

**El cliente no lee tablas, lee estas funciones.** Sin parámetros: la empresa sale de la
sesión. Quién ve cada una y sus reglas, en [`08_SEGURIDAD_Y_RLS.md`](08_SEGURIDAD_Y_RLS.md) §5.

```sql
cliente_mi_acceso()       -- empresa, rol_cliente, falta_segundo_factor
cliente_avance()          -- por norma: total y conteo por estado de requisito
cliente_hallazgos()       -- id, folio, tipo, descripcion, fecha_compromiso, abierto
cliente_acciones()        -- id, folio, descripcion, estado, fecha_compromiso, avance_pct
cliente_vencimientos()    -- id, nombre, sitio, vence_en, estado
cliente_semaforo_nom()    -- por NOM: total y conteo por estado
cliente_visitas()         -- id, titulo, tipo, fecha_inicio, fecha_fin
cliente_documentos()      -- id, codigo, titulo, tipo, version, fechas
cliente_informes()        -- auditoria_id, folio, titulo, fecha_emision
cliente_dc3_pendientes()  -- curso, fecha, pendientes (un número)
```

### `soportes_autorizados`  [F06·B1]

✅ `20261227130000_empresas_de_plataforma.sql`. Un permiso para que **una persona** de Summit lea
el expediente de **una** empresa de plataforma durante 7 días. Reglas en `docs/08` §5.

| Columna | Tipo | Nota |
|---|---|---|
| `id` | uuid PK | |
| `org_id` | uuid FK, `on delete restrict` | |
| `persona_id` | uuid FK → `usuarios` | Para quién es |
| `persona_nombre`, `persona_correo` | text NOT NULL | Quién era al pedirlo. ⚠️ El correo es el **de acceso** (`auth.users`), no `usuarios.correo`, que cada quien edita. Los pone la base y nadie los cambia |
| `motivo` | text NOT NULL | |
| `estado` | text CHECK | `pendiente` · `autorizado` · `rechazado` · `revocado`. ⚠️ **No hay `vencido`**: está vigente si es `autorizado` **y** `vence_en > now()` |
| `solicitado_por`, `solicitado_en` | uuid, timestamptz | |
| `solicitante_nombre`, `solicitante_correo` | text NOT NULL | Lo mismo, de quien pide |
| `respondido_por`, `respondido_en` | uuid, timestamptz | |
| `vence_en` | timestamptz | Lo fija la base: 7 días desde que se autoriza |
| `revocado_por`, `revocado_en` | uuid, timestamptz | `revocado_por` vacío: lo cerró una baja hecha con `service_role`. Un `revocado` sin `respondido_en` era una solicitud pendiente cuando la empresa se quedó sin administrador |

⚠️ **Nadie la escribe directo, tampoco `service_role`**: sólo tiene `SELECT`. Se escribe con estas
funciones, todas con la sesión de una persona:

```sql
soporte_solicitar(p_org, p_persona, p_motivo)     -- socio; devuelve el id
cliente_soportes()                                -- administrador: nombre y correo guardados (persona y quien pide), motivo, estado y fechas
cliente_responder_soporte(p_id, p_autoriza)       -- administrador; no autoriza si cambió el correo de acceso
cliente_revocar_soporte(p_id)                     -- administrador; termina todos los vigentes de esa persona
asignar_primer_administrador(p_org, p_cuenta, p_correo)  -- socio con aal2; si nadie la ha administrado desde que se convirtió
empresas_para_nombrar(p_cuenta)                   -- socio con aal2: dónde se puede, el correo de acceso y el motivo si no
```

### `accesos_cortados`  [F06·B1]

✅ `20261227160000_corte_al_convertir.sql`. Las cuentas `cliente` cuyos accesos dejaron
de servir al pasar su empresa a plataforma. Reglas en `docs/08` §5.

| Columna | Tipo | Nota |
|---|---|---|
| `usuario_id`, `org_id` | uuid FK, PK entre las dos | La cuenta y la empresa que se convirtió |
| `cortado_en` | timestamptz NOT NULL | |
| `cortado_por` | uuid FK → `usuarios` | Quién convirtió. Vacío: fue desde la consola SQL |
| `levantado_en` | timestamptz | Cuándo se le devolvió el acceso. Vacío: sigue cortada [F06·B2] |
| `levantado_por` | uuid FK → `usuarios` | El socio que la nombró, o el administrador de su empresa [F06·B2] |

⚠️ **Nadie la escribe directo, tampoco `service_role`**: borrar un renglón levantaría el corte. La llena el
trigger de `organizaciones` al convertir. Mientras `levantado_en` esté vacío y la empresa sea de plataforma, la cuenta
no lee, no abre sesión y no recibe contraseña. Una cuenta nueva que se nombra administradora entra aquí ya levantada.

```sql
cliente_accesos_cortados()                        -- administrador con aal2: a quién le falta, con su correo de acceso
cliente_devolver_acceso(p_cuenta, p_correo)       -- administrador con aal2; `p_correo` es el que vio y confirmó
```

### `correos_cambiados`  [F06·B2]

`20261229120000_correo_de_acceso.sql`. Desde cuándo vale lo que Auth haga con una cuenta a la que se le cambió el
correo de acceso o se le devolvió el acceso. Sin `org_id`: es de la cuenta, no de una empresa.

| Columna | Tipo | Nota |
|---|---|---|
| `usuario_id` | uuid PK, FK → `usuarios` | |
| `desde` | timestamptz | La sella un trigger diferido al **confirmar** el cambio, con un segundo de más. Vacía sólo dentro de esa transacción |

⚠️ **Nadie la lee ni la escribe desde la app, tampoco `service_role` la escribe.** La llena
`cambiar_correo_de_acceso()` y `levantar_corte()`. Reglas en `docs/08` §5.

## Finanzas y facturación  ⏸️ *pospuesta, 26 dic 2026*
Se heredan de JDM Built con el dominio cambiado: `transacciones` (con
`proyecto_id` en vez de `activo_id`), `metas`, `catalogo_servicios`, `facturas`,
`fiscal_credenciales`.

⚠️ **`fiscal_credenciales` tiene RLS activa y CERO políticas, a propósito.** Sólo
la toca `/api/fiscal/credenciales` con `service_role`. El bucket `fiscal` **no
tiene política de SELECT para nadie**: el `.key` se sube y no se vuelve a bajar.

## Vistas
Todas con **`security_invoker = true`** (§4.4):

| Vista | Qué resuelve |
|---|---|
| `avance_proyecto` | % de requisitos por proyecto y por norma |
| `hallazgos_abiertos` | ⚠️ **Aplazada en F03·B4, y confirmada al conectar el widget del tablero** (30 ago 2026). El tablero del lunes y el widget «Hallazgos abiertos» agrupan y calculan la antigüedad **en memoria**, sobre la misma lista ya bajada — una vista es otra clave que puede faltar en la caché, y las dos pantallas se abren con media barra de señal. Es la misma decisión que la de los widgets de la cartera [F01·B3] |
| `obligaciones_semaforo` | ⚠️ **No se creó** (F05·B1). El semáforo se cuenta **en memoria** sobre la matriz ya bajada, igual que los widgets: una vista sería otra clave que puede faltar sin señal |
| `carga_consultor` | Proyectos y acciones abiertas por consultor |
| `indice_busqueda_global` | ✅ F06·B4. **Siete** fuentes —las seis del plan más `auditorias`—, `security_invoker = true`. El `tsvector` sale al vuelo de `texto_busqueda()`, sin índice |
| `salud_sgc` | El puntaje de la Fase 08, por proceso y organización |

## RPC principales

```sql
correr_avisos_programados()        -- Fase 04, cron diario
buscar_global(p_consulta, p_limite) -- F06·B4, por prefijo, SECURITY INVOKER
generar_lista_verificacion(...)    -- Fase 03, desde el alcance
recalcular_salud_sgc()             -- Fase 08, barrido nocturno
```

---

# FASE 07 · Asistente

| Tabla | Qué guarda |
|---|---|
| `asistente_trazas` | Cada interacción: entrada, destino, propuesta, si se confirmó, tokens, latencia. ⚠️ La lectura es **lista blanca por destino** |
| `asistente_informes` | Informes generados; se releen sin regenerar |
| `asistente_memoria` | Lo que la firma le enseñó al asistente |
| `asistente_instrucciones` | Editables **sólo por el socio** |
| `biblioteca_documentos` | PDFs convertidos a markdown, por organización |
| `biblioteca_trozos` | Troceado **por cláusula**, con `embedding vector(768)` y `tsvector` para la búsqueda híbrida |
| `evaluaciones_evidencia` | Módulo C: archivo, cláusula, veredicto `PASS`/`FAIL`, motivo, qué propuso |

Extensión requerida: **`pgvector`**. Índice `ivfflat` sobre `embedding` y `gin`
sobre el `tsvector`, fundidos por **RRF**.

---

# FASE 08 · Automatización externa

| Tabla | Qué guarda |
|---|---|
| `graph_suscripciones` | Id de suscripción, recurso, `expira_en`, `client_state`. ⚠️ Expiran en < 72 h; el cron diario las renueva |
| `graph_eventos` | Cada notificación recibida, para trazabilidad y para no procesar dos veces |
| `puntajes` | Salud del SGC por proceso y organización: `puntaje` (0–1000), `ultimo_calculo`, `historial jsonb` |
| `buzon_evidencia` | Correos entrantes: remitente, asunto, folio detectado, adjuntos, resultado |

---

# Índices que importan

No son opcionales: sin ellos, las pantallas que más se abren se arrastran.

```sql
-- Todo filtra por organización, siempre
CREATE INDEX ON <cada_tabla_dominio> (org_id);

-- El tablero del lunes
CREATE INDEX ON hallazgos (org_id, estado, fecha_compromiso);
CREATE INDEX ON acciones  (org_id, estado, fecha_compromiso);

-- El barrido del cron [F05·B2] — sobre `vencimientos`, no sobre `obligaciones`
CREATE INDEX ON vencimientos (org_id, vence_en) WHERE estado IN ('vigente','por_vencer');

-- La matriz de requisitos
CREATE UNIQUE INDEX ON requisitos (proyecto_id, clausula_id);

-- El árbol de cláusulas
CREATE INDEX ON norma_clausulas (norma_id, padre_id, orden);

-- Búsqueda del asistente
CREATE INDEX ON biblioteca_trozos USING ivfflat (embedding vector_cosine_ops);
CREATE INDEX ON biblioteca_trozos USING gin (busqueda);
```

⚠️ **Ningún índice de expresión con una fecha a texto.** `fecha::text` no es
IMMUTABLE y revienta con 42P17. Si hace falta indexar una fecha derivada, se usa
la resta (`vence_en - DATE '2000-01-01'`).
