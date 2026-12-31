# CLAUDE.md — SummitApp

Guía obligatoria para agentes de código en este repositorio. Léela completa antes
de tocar código, junto con [`AGENTS.md`](AGENTS.md).

**Contexto:** PWA de gestión para **Summit-Sphere**, consultoría en Sistemas de
Gestión ISO, auditorías, cumplimiento normativo (NOMs STPS / SEMARNAT /
Protección Civil), capacitación y automatización. **Next.js 16 App Router +
TypeScript + Supabase + PWA**, deploy en Vercel.

**El usuario real trabaja en una planta, no en una oficina.** Un auditor levanta
hallazgos caminando por un almacén con el teléfono en una mano y la lista de
verificación en la otra, muchas veces **sin señal**. Todo lo que se diseñe tiene
que sobrevivir a eso.

**Multi-tenencia: SÍ aplica, y es la diferencia grande con JDM Built.** Summit
tiene *muchas* organizaciones cliente dentro de **una sola instancia**. Cada fila
de dominio cuelga de una `org_id`. Ver §Reglas críticas, regla 1.

---

## Estado actual

- **Construido y en producción (29 dic 2026):** fases 00 a 05, los cuestionarios NOM-035 y, de la Fase 06, `B1` (acceso
  seguro), `B4` (buscador) y `B5` (administración y bitácora legible). De `F06·B2`, la tanda 1, los
  candados. Son 31 migraciones aplicadas, hasta `20261229120000`.
- **Construido, se publica con `G12` y `G13` (`docs/09`):** la tanda 2 de `F06·B2`, las cuentas: «Olvidé mi contraseña»,
  nombrar administrador y la pantalla «Gente» (`/empresa`). Trae las migraciones 32 y 33.
- **Sigue:** la tanda 3 de `F06·B2`, la pantalla del cliente. El orden es **06 → 09 → 07 → 08** y manda
  [`docs/02_PLAN_DE_FASES.md`](docs/02_PLAN_DE_FASES.md).
- ⚠️ **El cliente entra con cuenta, no por enlace.** `/portal/[token]` no se construye.
- ⚠️ **No se da ninguna cuenta con rol `cliente` hasta que `F06·B2` tenga su pantalla y sus requisitos previos**, ni se
  convierte a plataforma ninguna empresa que ya tenga cuentas (`docs/02`, `F06·B2`).
- **Pospuestos:** metas, embudo, finanzas y CFDI. No se construyen «de paso».
- Si algo parece faltar, casi siempre está aplazado con motivo: búscalo en `docs/02` antes de arreglarlo.

**El porqué de cada decisión** está en [`docs/16_DECISIONES_POR_FASE.md`](docs/16_DECISIONES_POR_FASE.md). No se lee
completo: **antes de tocar un módulo, busca ahí su tabla o su archivo** con `grep -n`.

### Documentación de referencia

| Documento | Para qué |
|---|---|
| `docs/02_PLAN_DE_FASES.md` | **El plan.** Orden, alcance y criterio de cierre |
| `docs/03_ARQUITECTURA.md` | Stack y patrones. Las referencias §X.Y apuntan ahí |
| `docs/04_MODELO_DE_DATOS.md` | Tablas, vistas y RPC por fase |
| `docs/05_SISTEMA_DE_DISENO.md` | Tokens, paleta y reglas de UI |
| `docs/06_MODULOS_FUNCIONALES.md` | Cómo se usa cada módulo |
| `docs/07_ASISTENTE_Y_AUTOMATIZACION.md` | Módulos A, B y C |
| `docs/08_SEGURIDAD_Y_RLS.md` | Roles, políticas, cuentas de cliente y secretos |
| `docs/09_TAREAS_DEL_DUENO.md` | Pasos **técnicos** del dueño: paneles, llaves, migraciones |
| `docs/11_TAREAS_DEL_CLIENTE.md` | Lo que se captura dentro de la app, sin jerga |
| `docs/12_GUIA_DE_PRUEBAS.md` | Qué probar. Si cambias una etiqueta o un candado que salga ahí, corrígelo en el mismo commit |
| `docs/13` y `docs/14` | Especificación de lo construido en la Fase 05. En `docs/13`, el §0 manda |
| `docs/15_INSUMOS_FASE_06.md` | Decisiones de Summit con su código (`POR-`, `REP-`, `ISO-`) y **la propuesta que se usa mientras no contesten** |
| `docs/16_DECISIONES_POR_FASE.md` | El historial: qué se decidió, por qué y qué se rompió |
| `docs/formatos_informeAuditorias/` | Los formatos de los clientes, transcritos. Su `README` es el índice |
| `guias/*` | Montaje de la infraestructura |

**Regla de oro:** si un cambio afecta lo descrito en cualquiera de estos documentos, **actualízalo en el mismo
commit**. La documentación es parte del producto.

---

## Decisiones que no se deshacen

Una línea por decisión; el motivo está en `docs/16`, en el tema que se indica.

**Base y permisos** (tema 2)
- `mis_organizaciones()` ya incluye al socio y la partición de pruebas. No devuelve nada a un `cliente` ni a una cuenta de
  baja, y una empresa de plataforma sólo a quien tiene soporte vigente. Quién **escribe** lo decide `puedo_editar_org()`.
- Un `cliente` no lee tablas, lee funciones `cliente_*`. Una tabla nueva con `org_id` lleva sus candados de empresa y su
  bitácora, y se siembra en la prueba de aislamiento.
- En Storage sólo se sube con `.upload()`: ni ligas de subida, ni `update`, `copy` o `move`, ni subidas por partes.
- `accesos_cortados` no la escribe nadie: la llena la base al convertir una empresa a plataforma.
- `dev` es una marca encima del rol, no un rol. Sin `org_id`, una tabla compara `es_demo` contra `soy_dev()`.
- **Los tipos se generan del Supabase local en Docker**, con todas las migraciones, y **nunca con `--linked`**:
  `npx supabase gen types typescript --local > src/types/database.ts`, en el mismo commit que toca el esquema.
- Una migración se prueba en Docker con todas las anteriores **y con datos sembrados antes**, no en una base vacía.
- `service_role` se salta el RLS: lo que nadie puede borrar lleva además `revoke` y un trigger que lo impide.
- Un `on delete cascade` también se salta el RLS: revisa toda FK nueva que apunte a algo con borrado más estricto.
- `upsert` no se usa con un índice único que no sea la clave primaria: la cola resuelve por la PK.
- El **quién** lo sella siempre la base. El **cuándo**, el teléfono si fue en campo y el servidor si fue en oficina.

**Sin señal y adjuntos** (temas 3 y 6)
- La fila de un adjunto va por el `outbox`; el binario, por su cola, que se vacía **después** de los datos.
- Un almacén nuevo en IndexedDB obliga a subir `VERSION_BD` en `src/lib/offline/idb.ts`. Si no, falla sólo en teléfonos ya usados.
- Los campos de `adjuntar()` salen de `CAMPOS_DOMINANTES`, en el mismo orden que el trigger.
- **La app no se recarga al volver la señal** (`reloadOnOnline: false`): borraba formularios a medias. No lo enciendas.
  Sólo `/~offline` se recarga sola.
- El informe de auditoría **no introduce consultas nuevas**: usa las piezas de `piezasDeLaPrecarga()`.

**Interfaz e imprimibles** (temas 4 y 5)
- Nada lleva tarjetas: usa `RejillaTablero.tsx` o `ui/Lista.tsx`. Los controles y los modales sí llevan marco.
- Los widgets se calculan en memoria sobre listas ya bajadas. Al cerrar una fase se conectan los suyos.
- Lo imprimible vive en `src/lib/plantillas/`, devuelve una cadena, no consulta y pasa **cada** dato por `esc()`.
- Cero `dangerouslySetInnerHTML`. Un embebido de PostgREST es **un** literal, no `'a' + 'b'`.

**Dominio** (temas 5 a 9)
- El folio de auditoría lo asigna la base. El del hallazgo lo compone el teléfono y la base lo renumera si choca.
- El análisis de causa vive en `hallazgos`, no en `acciones`. Una acción se cierra verificando su eficacia.
- Renovar un vencimiento crea otra fila (`renueva_id`); no reescribe la fecha.
- `obligaciones.aplica` en `null` significa «sin decidir», y lo que no aplica no se evalúa.
- Una denuncia **no** es una queja: tabla propia y permiso por persona.
- La app **registra** la DC-3, no la genera. Los catálogos (normas, NOMs, cursos) nacen vacíos y los llena el usuario.
- Si un formato de trabajo y la prosa de su procedimiento se contradicen, gana el formato.

**Cuestionarios NOM-035** (tema 1) — ⚠️ **lee el tema completo antes de tocarlos**
- No se registra token, respuesta ni IP, tampoco en `audit_logs`. `/c/*` y su panel nunca van a la caché.
- El mínimo de 5 y el único corte publicado protegen el anonimato: no añadas cortes. Guía III, sólo con la aplicación cerrada.

**Cuentas e infraestructura** (temas 9 y 10)
- Las cuentas se crean por `/api/users`, con el candado de `src/lib/api/usuarios.ts`. La baja bloquea también en `auth`.
- Toda cuenta nueva nace `cliente`. Turnstile lo valida Supabase; el de los cuestionarios, la API.
- El plan actual de Vercel permite dos crons y están ocupados. Cambiar una variable exige redesplegar.

---

## Reglas críticas — NO romper

Decisiones intencionales. Cambiarlas rompe algo más.

1. **`org_id` en toda tabla de dominio, y RLS de verdad.** Aquí conviven los datos
   de organizaciones que **no deben verse entre sí**: un hallazgo de la planta A
   no puede aparecerle al contacto de la planta B. A diferencia de JDM Built —
   donde el RLS operativo está de hecho abierto y el gateo real vive en el
   frontend— **en SummitApp el gateo vive en la base**. Toda política operativa
   filtra por `org_id IN (SELECT ...)` según la asignación del usuario. Una tabla
   nueva sin `org_id` y sin política es una fuga, no un pendiente. §8.2.
   ⚠️ **Y la política se escribe `USING (org_id IN (SELECT mis_organizaciones()))`
   a secas.** Desde `A10` la rama del socio vive dentro de esa función, ya
   filtrada por partición; añadirle `or public.es_socio()` la reabre por fuera.

2. **Middleware:** el archivo es `src/proxy.ts` con función exportada `proxy`, NO
   `middleware.ts` (Next.js 16 lo deprecó). Su `matcher` **debe excluir**: los
   archivos de la PWA (`sw.js`, `manifest.json`, `worker-*`, `swe-worker-*`,
   `workbox-*`), `/monitoring` (túnel de Sentry), `api/cron` (llega sin sesión, se
   autentica con `CRON_SECRET`) y los cuestionarios públicos (`c/`, `c$` y su API de
   envío). Si no, sin sesión se redirigen a `/login`, el navegador recibe HTML donde
   espera JS y **el service worker no se registra**. ⚠️ **`portal` ya no está
   excluido** (`F06·B1`): el cliente entra con sesión, como todos. Al añadir un generado a `public/` **o una ruta pública nueva**, súmalo al matcher
   **en el mismo commit**. §7.1.

3. **Config:** `next.config.mjs` (no `.ts`), con fork `@ducanh2912/next-pwa`. Los
   scripts de build llevan `--webpack`. **NUNCA `npx @sentry/wizard`:** reescribe
   el archivo y se lleva el fork, el worker de push y la caché offline.

4. **Responsive con React state (`isMobile`)**, no clases CSS ni media queries. El
   layout monta el Sidebar (escritorio) o la `BottomNav` (móvil); no hay
   hamburguesa. Lo pegado al fondo suma `var(--fab-lift)`.
   **La app es un ARMAZÓN FIJO: el documento no scrollea.** El `div` raíz mide la
   ventana y recorta; el único elemento con scroll es el que marca
   `src/lib/utils/appScroll.ts`. Es lo único que impide que el navegador móvil
   recoja su barra de URL y mueva el header y la barra inferior (`dvh` NO arregla
   eso: corrige cuánto miden las cosas, no contra qué se anclan). Cuatro reglas
   que se rompen sin darte cuenta:
   - **(a) `window.scrollTo` NO hace nada** dentro del dashboard — usa
     `getAppScroller()` o `scrollIntoView`.
   - **(b) Ningún `vh` crudo: usa `var(--vh-full)`.** Con el armazón la barra del
     navegador ya nunca se pliega, así que `100vh` es *permanentemente* más alto
     que lo visible (por eso los modales van a `calc(var(--vh-full) * 0.9)`).
   - **(c) Un contenedor con scroll dentro de un flex necesita `minHeight: 0`**, o
     `overflow` no se activa nunca.
   - **(d) Para librar la barra inferior, `var(--bottom-nav-total)`** (incluye el
     área segura), nunca `--bottom-nav-height`.

   Y no pongas `minHeight` de ventana en las páginas de dominio: el `main` ya lo
   hace. §8.5.

5. **Env vars: nunca a Git** (`.env.local` está en `.gitignore`).
   `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`, `VAPID_PRIVATE_KEY`,
   `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, `GITHUB_PAT` y `MS_CLIENT_SECRET` son
   **server-only** y jamás van al bundle. Sólo lo que empieza con
   `NEXT_PUBLIC_` llega al navegador. §8.3 y `guias/05_VARIABLES_DE_ENTORNO.md`.

6. **Vistas de Supabase con `security_invoker = true`.** Toda vista que cruce
   tablas de dominio la lleva. Al recrearla, mantén la propiedad o RLS se salta y
   la vista se convierte en la puerta trasera de la multi-tenencia.

7. **Cliente de Supabase, dos variantes:** `lib/supabase/client.ts` en
   `'use client'`; `lib/supabase/server.ts` en Server Components y API routes.
   Usar el incorrecto rompe cookies o hidratación.

8. **Bitácora inmutable:** `audit_logs` no tiene UPDATE ni DELETE en RLS. Los
   registros nunca se borran, ni con `TRUNCATE`: ningún rol de la app lo tiene en
   ninguna tabla de `public`, ni tampoco `TRIGGER`, con el que se callaría. Una tabla nueva de dominio lleva su trigger de
   `registrar_bitacora()`; las que no lo llevan, y por qué, en `docs/04`. En una firma de auditoría esto no es higiene: es el
   producto. Si la app que audita no puede demostrar quién cambió qué, no sirve.

9. **TypeScript: cero `any`.** Todos los tipos salen de `src/types/database.ts`.
   Si agregas una tabla, agrega su interface ahí **antes** de usarla.

10. **Estilos:** inline styles con variables CSS es el patrón del proyecto. **No
    mezclar Tailwind en componentes existentes.** Los nuevos de
    `src/components/ui/` pueden usarlo si respetan las variables. §5.

11. **Sin interruptores muertos.** Un campo de catálogo, un sub-evento o un flag
    que nadie pinta no se registra hasta que alguien lo consuma.

12. **El texto de una norma NO se copia al repositorio.** Las normas ISO son obra
    protegida y la firma las tiene bajo licencia. En la base viven **la estructura
    de cláusulas** (número, título, resumen redactado por Summit) y las
    referencias; el texto íntegro entra sólo como archivo del cliente en un bucket
    privado, con su licencia. Un `INSERT` sembrando párrafos de la ISO 9001 es un
    problema legal, no una comodidad. §8.6.

13. **Un hallazgo no se borra.** Se cierra, se reclasifica o se anula **con
    motivo y firma**, y la versión anterior queda. `hallazgos` es aditiva:
    `estado` + `hallazgos_historial`. Un `DELETE` sobre un hallazgo destruye la
    trazabilidad de la auditoría — que es exactamente lo que un auditor externo
    va a venir a revisar. §8.7.
    ⚠️ **Dónde está la línea, porque no es "nada se borra nunca":** lo que **no
    es evidencia de auditoría** sí se borra —un cliente capturado por error, un
    proyecto de prueba—, **sólo el socio** y **sólo mientras no cuelgue de ello**
    un hallazgo, una auditoría o un documento aprobado. La comprobación vive en
    la política de DELETE, no en la pantalla, y el borrado queda en `audit_logs`.
    Sin esa salida, la primera semana de uso real deja la cartera llena de datos
    de prueba que nadie puede quitar (F01·B6).
    **Dónde está hoy, tabla por tabla:** `puedo_borrar_org()` y
    `puedo_borrar_proyecto()` exigen socio **y sin documentos**;
    `puedo_borrar_documento()`, editor y **sin versión aprobada u obsoleta**.
    Borran sin candado extra `tareas_etapa`, `procesos` y `riesgos` —trabajo
    interno, no evidencia—; `documento_versiones` sólo si está en `borrador`; y
    `adjuntos`, **sólo el socio**. Ampliar es tocar una función, no cinco
    políticas.

14. **Toda tabla nueva de `public` lleva sus `GRANT` en su propia migración.**
    Desde el 30 oct 2026 Supabase ya no los concede solo; sin ellos supabase-js
    responde `permission denied` aunque el RLS esté bien. Al final del archivo,
    junto a sus políticas y **antes** de cualquier `revoke` que la tabla necesite:
    ```sql
    grant select                         on public.<tabla> to anon;
    grant select, insert, update, delete on public.<tabla> to authenticated;
    grant select, insert, update, delete on public.<tabla> to service_role;
    ```
    El grant es la puerta, el RLS la llave: `anon` no tiene políticas y no ve
    nada. `rls-check.yml` §6 falla si una tabla queda sin grant. Detalle en
    `supabase/README.md` regla 3.

---

## Reglas del offline — se rompen sin darte cuenta

Detalle en §8.9 a §8.12. **Aquí importan más que en JDM Built**: allá el mecánico
tenía WiFi malo; aquí el auditor está en un sótano de una planta industrial.

1. Cargar datos con `useQuery`, nunca `useEffect` + `useState`. Toda clave sale de
   `src/lib/query/keys.ts`.
2. **La caché es la fuente de verdad.** Nunca copies `data` a un `useState` del
   componente: la caché es lo único que se persiste, así que al remontar reaparece
   lo viejo aunque el cambio siga en la cola.
3. **Los desplegables de un formulario también son datos**: por `useQuery`. Si no,
   sin señal llegan vacíos y el guardado muere en la validación *antes* de
   encolarse. Aplica en especial al selector de cláusula de un hallazgo: sin él,
   no hay hallazgo.
4. Toda escritura pasa por `offlineWrite` (`src/lib/offline/mutate.ts`) con
   etiqueta en español legible, nunca un UUID.
5. `getSession()` (local), nunca `getUser()` (pega a la red y sin señal cuelga).
6. **El offline NO se puede probar en el teléfono contra `npm run dev`.** Dos
   cosas lo impiden a la vez, y ninguna avisa: `next.config.mjs` apaga el
   service worker en desarrollo (`disable: NODE_ENV === 'development'`), y
   además **un service worker sólo se registra en contexto seguro** — `https://`
   o `localhost`. Desde el teléfono se entra por `http://192.168.x.x:3000`, que
   no es ninguno de los dos, así que ahí **no hay service worker ni con el build
   de producción**.
   Síntoma: modo avión y la pantalla de error del navegador en cualquier
   navegación. No es un fallo de la capa offline; es que no existe.
   Dónde sí se prueba: en la laptop con `npm run build && npm run start` y
   `localhost`, o **en el teléfono contra la URL de Vercel**, que es HTTPS. Esa
   segunda es la única prueba que vale para el criterio de cierre, porque es la
   única que se hace con el dedo.
7. **Un filtro de lista no es una consulta.** El texto del buscador y el estado
   seleccionado **no entran en la clave de caché**: se descarga la lista completa
   una vez y se filtra **en memoria**. Con una consulta por búsqueda, en una
   planta sin señal la lista se vacía en cuanto se teclea la primera letra —esa
   clave no está en la caché— y el consultor concluye que la app perdió sus
   datos. Ver `queryKeys.cartera.organizaciones()`.
   ⚠️ **La única excepción es el buscador global** [F06·B4]: buscar en toda la
   cartera no cabe en memoria, así que su clave lleva el texto —y no se
   persiste—. Sin señal cae a `buscarEnCache()` sobre las listas ya bajadas, que
   es lo que esta regla protege.
8. **Una auditoría se descarga entera antes de entrar a planta.** El plan, sus
   cláusulas, la lista de verificación y los hallazgos previos se precargan en la
   caché al abrir la auditoría con señal. Si esto no pasa, el auditor llega al
   piso con una pantalla vacía. §8.11.

**Excepciones conscientes a `offlineWrite`.** En todas, sin conexión la pantalla **lo dice y no deja empezar**; el motivo
de cada una está en `docs/16`, tema 12:

1. El **binario** de un adjunto. Su fila sí pasa por la cola.
2. ~~El enlace del portal~~: anulada, ya no se construye.
3. Importar el catálogo de normas.
4. Subir el **archivo** de una versión de documento.
5. Generar la lista de verificación. Editarla sí pasa por la cola.
6. Generar las obligaciones de una NOM. Evaluarlas sí pasa por la cola.
7. Las cuentas: alta, contraseña temporal, baja, cambio de contraseña y de correo de acceso, nombrar administrador, y todo lo
   que hace el administrador de una empresa en «Gente».

---

## Trampas heredadas — ya costaron caro, no las repitas

La historia de cada una está en `docs/16`, tema 11.

- **`crypto.randomUUID()` no existe fuera de HTTPS o `localhost`.** Usa `uuid()` de `src/lib/utils/uuid.ts`.
- **Un catálogo leído con un valor de la base nunca devuelve `undefined`:** degrada enseñando el valor crudo. Un
  solo registro raro tumba la lista entera.
- **Un `catch` vacío, o un «no se pudo guardar» sin motivo, esconde un bug.** El motivo va en pantalla.
- **`String(error)` con Supabase da `"[object Object]"`.** Usa `mensajeDeError()` de `src/lib/supabase/errores.ts`.
- **Un UPDATE o DELETE bloqueado por RLS no da error: afecta cero filas.** Pide `.select()` y trata `0 filas` como error.
- **`fecha::text` no es IMMUTABLE:** revienta en columnas generadas e índices. Usa la resta de fechas.
- **Una columna `date` no se formatea con `new Date()`:** corre un día en México. Usa `formatDateOnly` / `toISODate`
  de `lib/utils/dates.ts`; `formatDate` es para `timestamptz`.
- **Los catálogos de dominio van `text` + `CHECK`, no enum.** Abrir un valor pasa por una migración, a propósito.
- **`npx tsc --noEmit` puede mentir** si `.next` quedó a medias, y `lint` no ve errores de tipos. Decide `npm run build`.
- **No corras `npm run build` con un `npm run dev` encendido** sobre el mismo repo: los dos escriben en `.next`.
- **`MediaRecorder` y el service worker** tampoco existen desde `http://192.168.x.x:3000`.

---

## Estructura

```
src/
  app/(auth)/          → login + mfa
  app/(dashboard)/     → todo lo protegido por sesión
    cartera/           → organizaciones + proyectos + contactos
    sistemas/          → documentos + requisitos + procesos + riesgos + indicadores
    auditorias/        → programa + auditorías + hallazgos  [B1 ✅]
    cumplimiento/      → matriz NOM + vencimientos + dictámenes
    capacitacion/      → cursos + programa + sesiones + constancias
    acciones/          → planes de acción y su seguimiento
    admin/             → metas + finanzas + facturación + usuarios + bitácora + config
    auditorias/[id]/ acciones/[id]/ cartera/[id]/   (sólo detalle)
    asistente/         → oficina del asistente (URL `/asistente`, ver abajo)
  app/c/               → cuestionarios NOM-035, públicos y sin sesión
  app/api/             → users, push/*, cron/*, fiscal/*, asistente/*, graph/*
  components/          → por dominio; ui/ es la biblioteca común
  lib/queries/         → todas las consultas Supabase
  lib/supabase/        → client.ts (browser) + server.ts
  lib/offline/         → cola, caché, adjuntos, dictados y sincronía
  lib/normas/          → importador del catálogo de normas
  lib/documentos/      → zip · docx · pdf · markdown · convertir  [F02·B2]
  lib/sistemas/        → catálogos de la Fase 02
  lib/auditorias/      → catálogos · precarga · informe  [Fase 03]
  lib/acciones/        → catálogos del ciclo de mejora  [F04·B1]
  lib/cumplimiento/    → catálogos · precarga del recorrido  [F05·B1]
  lib/capacitacion/    → catálogos · estado del DC-3 · solicitud CSV  [F05·B3]
  lib/firma/           → plazos por defecto · logotipo incrustado  [F06·B3]
  lib/busqueda/        → tipos, enlaces y búsqueda en caché del buscador  [F06·B4]
  lib/api/             → lo compartido de las rutas: cron · usuarios (candado del socio)
  lib/asistente/       → proveedor, esquemas Zod, instrucciones, herramientas
  lib/plantillas/      → impresion.ts + los cinco formatos de la firma:
                         informeAuditoria [B5] · programaAnual · listaAsistencia
                         · planeacionAgenda [B6] · reporteNoConformidad [F04·B1]
  lib/utils/           → helpers puros
  types/database.ts    → todos los tipos
worker/index.js        → oyentes push del service worker
supabase/migrations/   → esquema versionado, aditivo
docs/ guias/           → la documentación de arriba
```

**Los siete dominios son páginas con pestañas, no carpetas por entidad.** Se
navega con query string (`/auditorias?tab=hallazgos`) desde el Sidebar y la
BottomNav. Agregar una sección = una pestaña más en su dominio, **no** una carpeta
nueva. Las únicas rutas propias son las de detalle y la oficina del asistente. La de la
pantalla del cliente se decide en el encargo de `F06·B2`.

⚠️ **`/asistente` es una excepción consciente**: cruza los siete dominios, así que
no pertenece a ninguno. Se entra desde el 🤖 del header, junto al buscador global.
**La `BottomNav` tiene cinco destinos y no hay un sexto** — en móvil los dominios
que no caben viven en el buscador y en el menú del header.

⚠️ **Vive en `src/app/(dashboard)/asistente/`, no en `src/app/asistente/`.** La URL
es la misma —el grupo de ruta no aparece—, pero dentro del grupo hereda el guard
de sesión de `proxy.ts` y el armazón fijo. Fuera saldría sin cabecera, sin sidebar
y sin barra inferior.

---

## Módulos apagados de fábrica

Igual que en JDM Built, hay módulos que existen en el código y **no se encienden**
hasta que el dueño lo pide, en `MODULOS_APAGADOS_POR_DEFECTO`.
⚠️ **Hoy ni esa constante ni ninguno de los cuatro módulos existe en el código**
(revisado el 23 sep 2026): la columna `config_firma.modulos_activos` está, y por
eso *Configuración* no pinta ninguna casilla todavía — la de cada módulo llega
con él. Los cuatro:

`facturacion` · `asistente` · `automatizacion` (MS Graph) · `comercializadora`

Un módulo apagado no pinta pestaña, no registra ruta en la navegación y sus
consultas no se disparan. Encenderlo es una casilla en `/admin?tab=config`, no un
deploy.

---

## Cómo trabajar

**Antes:** (1) lee la sección relevante de `docs/03_ARQUITECTURA.md` y busca tu
módulo en `docs/16`; (2) revisa con `git status` en qué rama estás y qué hay sin
guardar, sin cambiar de rama; (3) si tocas Supabase, valida contra
`src/types/database.ts` y el esquema; (4) si dudas del patrón visual, mira 2-3
componentes similares del mismo módulo antes de crear uno nuevo; (5) si el cambio
afecta comportamiento documentado, actualiza el documento en el mismo commit.

**Después:** (1) `npm run lint`; (2) `npm run build` (usa `--webpack`, no lo
cambies); (3) deja el árbol de trabajo listo y **avisa de qué cambió**.

⚠️ **EL COMMIT Y EL PUSH LOS HACE EL DUEÑO. SIEMPRE. Un agente no los ejecuta.**

No es una preferencia de estilo. Cada `push` a `main` **despliega a producción**
en Vercel sin que nadie más lo revise, y este repositorio contiene el sistema con
el que una firma de auditoría lleva los expedientes de sus clientes. Quien firma
lo que sale a producción tiene que ser una persona, y tiene que haberlo mirado.

Qué hacer en su lugar: dejar los archivos escritos, `lint` y `build` en verde, y
**decir en un párrafo qué se cambió y qué falta por verificar**. Si un cambio
necesita ir acompañado de otra cosa —una migración por aplicar, una variable de
entorno, un paso en un panel—, se dice ahí mismo, porque el dueño va a decidir el
orden.

Vale igual para todo lo que empuja hacia fuera: `git push`, `supabase db push`,
aplicar una migración a la base remota, `vercel deploy`. Se preparan y se
explican; los dispara él.

**Idioma:** el producto, la interfaz, los nombres de columna, los comentarios y
los commits van **en español**. Es el idioma de la firma y de sus clientes. Sin
`snake_case` en inglés a medias: `fecha_compromiso`, no `commitment_date`.
Excepción: los nombres que vienen del framework o del proveedor
(`created_at`, `user_id`, `auth.uid()`).
