# 02 · Plan de Fases para Implementación

**Este documento manda sobre el orden y el alcance de todo lo que se trabaje.**
Si algo parece faltar en el código, búscalo aquí antes de "arreglarlo": puede
estar aplazado con motivo.

---

## Cómo leer este plan

- **Diez fases**, de la 00 a la 09. ⚠️ **El orden de trabajo es 06 → 09 → 07 → 08**
  (decisión del dueño, 26 dic 2026): la 09 entró después y no se renumeró nada,
  porque los códigos `F07` y `F08` ya se citan en todo el proyecto.
  Cada una entrega **algo usable**, no un avance interno. La regla es dura: si al cerrar una fase nadie de la firma puede
  hacer algo nuevo con la app, la fase estaba mal definida.
- Cada fase tiene **bloques** (`F03·B2`). Un bloque es una unidad de trabajo que
  cabe en un commit coherente y se puede probar sola.
- **Criterio de cierre**: la prueba concreta que hay que poder hacer para declarar
  cerrada la fase. No "está implementado" — *"un auditor levanta 30 hallazgos en
  modo avión y al recuperar señal aparecen los 30"*.
- **Tareas del dueño**: los pasos manuales que la fase requiere y que ningún
  programa puede hacer solo. Lo **técnico** —paneles, llaves, migraciones,
  buckets— se detalla en [`09_TAREAS_DEL_DUENO.md`](09_TAREAS_DEL_DUENO.md); lo
  que se **captura dentro de la app** —cartera, proyectos, catálogo de normas,
  alcance, equipo— vive desde el 25 ago 2026 en
  [`11_TAREAS_DEL_CLIENTE.md`](11_TAREAS_DEL_CLIENTE.md), escrito paso a paso para
  quien no programa. Las claves (`B01`, `C01`…) siguen resolviendo desde `09`.
- ⚠️ **Las semanas de las fases 00 a 05 son la estimación original, no lo que tardaron.**
  El ritmo real y el calendario vigente están abajo, en «Ritmo real» (26 dic 2026).
- Las estimaciones originales son **semanas de una persona a tiempo completo** apoyada por un
  agente de código. Con dos personas la ruta crítica no se divide a la mitad: las
  fases 01→02→03 son secuenciales porque cada una construye sobre el modelo de la
  anterior.

---

## Mapa general

```
FASE 00 · CIMIENTOS ─────────────────────────────── 2 sem
   infraestructura · andamio · auth · offline · bitácora
        │
        ▼
FASE 01 · CARTERA ───────────────────────────────── 3 sem
   organizaciones · sitios · contactos · proyectos · etapas
   tareas por etapa · depuración de datos
        │
        ▼
FASE 02 · SISTEMAS DE GESTIÓN ───────────────────── 4 sem
   normas y cláusulas · control documental · matriz de requisitos
   adjuntos y Markdown · procesos · riesgos · indicadores
        │
        ▼
FASE 03 · AUDITORÍAS ◀── el núcleo ──────────────── 3 sem
   programa · plan · lista de verificación · ejecución OFFLINE
   hallazgos · informe
        │
        ▼
FASE 04 · ACCIONES Y SEGUIMIENTO ────────────────── 2 sem
   acciones correctivas · causa raíz · adjuntos · push · cron
        │
        ├──────────────┬─────────────────┐
        ▼              ▼                 ▼
FASE 05 ·        FASE 06 ·          (pueden solaparse)
CUMPLIMIENTO     CUENTAS DE CLIENTE
Y CAPACITACIÓN   4 sem
3 sem
        └──────────────┴─────────────────┘
                       │
                       ▼
FASE 09 · PLATAFORMA ISO 9001 ────────────────────── 7 sem
   mudanza · norma 2026 · contexto → riesgos → objetivos
   → indicadores · plantillas · revisión · 2 pilotos
                       │
                       ▼
FASE 07 · ASISTENTE ─────────────────────────────── 3 sem
   biblioteca normativa · RAG · chat · informes
   evidencia multimodal · generación de documentos
                       │
                       ▼
FASE 08 · AUTOMATIZACIÓN EXTERNA ────────────────── 2 sem
   MS Graph · buzón de evidencia · gamificación · despachador
```

**Lo que falta: 16 semanas de calendario** (26 dic 2026 – 16 abr 2027), confirmadas por el
dueño el 26 dic 2026. **Primera versión útil en producción: fin de Fase 04.** A partir de ahí la
firma ya trabaja en la app mientras se construye el resto.

### Ritmo real  ← *medido en git el 26 dic 2026*

| Fase | Estimado | Real | Qué marcó el ritmo |
|---|---|---|---|
| 00 | 2 sem | **1 día** (20 ago) | — |
| 01 | 3 sem | **1 día** (21 ago) | — |
| 02 | 4 sem | **1 día** (22 ago) | — |
| 03 | 3 sem | **8 días** (24–31 ago) | Llegó el formato `F-SG-12` el 30 ago |
| 04 | 2 sem | **8 días** (2–9 sep) | Llegó el `P-SG-05` el 7 sep |
| 05 | 3 sem | **2 días** (22–23 sep) | Incluye además parte de la 06 |
| **00 a 05** | **17 sem** | **5 semanas de calendario**, con 10 días de commits | Los documentos de Summit |

Los cuestionarios NOM-035 lo confirman con revisión independiente: B0 a B3 en un día (8 dic),
B4 y B5 en dos (17–18 dic).

**Regla para estimar:** un bloque, con encargo, construcción, revisión y prueba del dueño, toma
**de medio día a dos días**. Lo que manda es cuándo llegan las decisiones y los documentos de
Summit, y cuánto tarda un piloto en usar la app. Por eso el calendario se cuenta por semanas
y no por días de construcción.

---

# FASE 00 · Cimientos

> **2 semanas.** Nadie ve nada nuevo, pero todo lo demás se apoya aquí.
> Es la única fase que se permite no entregar valor de negocio.

## F00·B0 — Infraestructura

Se ejecuta [`../guias/00_INDICE_INFRAESTRUCTURA.md`](../guias/00_INDICE_INFRAESTRUCTURA.md)
completa, en orden: GitHub → Supabase → Vercel → Cloudflare.

**Al terminar existen:** organización de GitHub con el repo privado, proyecto de
Supabase con su contraseña guardada, proyecto de Vercel enlazado que despliega en
cada push, dominio `app.summit-sphere.com` apuntando a Vercel, y Turnstile con sus
llaves.

## F00·B1 — Andamio de la aplicación  ✅

- `create-next-app` con TypeScript, App Router, Tailwind 4, sin `src/` por
  defecto → luego se mueve a `src/`.
- Dependencias exactas (ver [`03_ARQUITECTURA.md`](03_ARQUITECTURA.md) §1).
- `next.config.mjs` con el fork `@ducanh2912/next-pwa`, `customWorkerSrc` en
  `worker/`, y los scripts de build con `--webpack`.
- `src/app/globals.css` con **los tokens de Summit** — la paleta navy/verde/cyan
  validada en contraste (ver [`05_SISTEMA_DE_DISENO.md`](05_SISTEMA_DE_DISENO.md)).
- Fuentes: **Cormorant Garamond** (display) y **DM Sans** (texto) por
  `next/font/google`, más una monoespaciada para números, folios y fechas.
- Sentry, con el túnel `/monitoring`. **Sin el wizard** — a mano.
- Manifest, iconos y splash de la PWA con la esfera de Summit.

## F00·B2 — Armazón fijo  ✅

- `src/app/(dashboard)/layout.tsx`: el `div` raíz mide la ventana y recorta; el
  único scroll es el que marca `src/lib/utils/appScroll.ts`.
- `Sidebar` (escritorio, navy) · `BottomNav` (móvil, 5 destinos) · `Navbar` con
  buscador global y el 🤖 del asistente. Responsive **por estado de React**
  (`isMobile`), no por media queries.
- Biblioteca `src/components/ui/`: `Button`, `Badge`, `Skeleton`, `EstadoVacio`,
  `Logo`, `Iconos`. ⚠️ Los de captura —`Input`, `Select`, `Textarea`, `Campo`,
  `Modal`, `Pestanas`— y el patrón de lista llegaron en **F01·B0**, cuando hubo
  una pantalla real que los usara. `Card` **se eliminó** ahí mismo: desde esa
  decisión no hay tarjetas en ninguna pantalla.
- Reglas globales de accesibilidad: anillo de foco `:focus-visible`, mínimo táctil
  44×44 en `pointer: coarse`, `prefers-reduced-motion`.

## F00·B3 — Autenticación y roles  ✅

⚠️ **Este bloque se ejecutó junto con B5.** El guard de MFA tiene que leer el rol
del usuario, y ese rol vive en una tabla que sólo existe después de la primera
migración. Separarlos obliga a escribir el proxy dos veces.

- `src/proxy.ts` (**no** `middleware.ts`) con el matcher que excluye PWA,
  `/monitoring`, `api/cron`, `portal` y `~offline`. ✅
- `/login` con **Turnstile** ✅ — `src/components/auth/Turnstile.tsx`.
  ⚠️ **Quien valida el token es Supabase**, no la app: viaja en
  `options.captchaToken` de `signInWithPassword` y Supabase lo comprueba contra
  Cloudflare con la llave secreta antes de mirar la contraseña. Verificarlo en el
  navegador, o en una ruta propia, sería decorativo: el endpoint de
  autenticación es público y quien quiera probar diez mil contraseñas no abre
  esta pantalla.
  ⚠️ **La otra mitad es del dueño** (`09_TAREAS_DEL_DUENO.md` · A08):
  Authentication → Attack Protection, con la llave secreta del widget. ✅ Hecha
  el 21 ago 2026 — las dos mitades están puestas y el captcha funciona. Con el
  widget solo el token se ignora; con la protección sola **no entra nadie**, así
  que se apagan juntas: primero el panel, después la variable.
- `/mfa` con enrolamiento (QR + clave manual) y reto TOTP. ✅
- **MFA obligatorio para `socio` y `administracion`** ✅, impuesto en el guard y
  no en la interfaz. `src/lib/auth/roles.ts` traduce a TypeScript el CHECK de
  `usuarios.rol`: si cambia uno, cambia el otro en el mismo commit.
- Tabla `usuarios` con los cinco roles: `socio`, `consultor`, `auditor`,
  `administracion`, `cliente`. ✅ Toda cuenta nueva nace `cliente` —el rol NUNCA
  se lee de `raw_user_meta_data`, que la escribe el propio usuario— y la asciende
  un socio.
- Tabla `usuarios_organizaciones`: **qué consultor ve qué cliente.** ✅ Es la
  tabla de la que cuelga todo el RLS del proyecto.

## F00·B4 — Capa offline  ✅

- React Query con persistencia en IndexedDB (`src/lib/offline/`). ✅ El
  persistidor es **propio** (`persistencia.ts`, con `dehydrate`/`hydrate`), no
  `@tanstack/react-query-persist-client`: son cuarenta líneas y así el disparador,
  el tamaño y la caducidad se ajustan aquí, que es lo que hay que tocar el día
  que una auditoría entera tenga que caber en un teléfono.
- `cola.ts` (el *outbox*) + `offlineWrite` + `sync.ts` + `EstadoConexion` —el
  `ConnectionStatus` de JDM Built, con el nombre en español del proyecto. ✅
- `src/lib/query/keys.ts` como única fuente de claves de caché. ✅
- `src/lib/utils/uuid.ts` con el fallback a `crypto.getRandomValues` ✅ — ⚠️ ver
  CLAUDE.md, trampas heredadas.

⚠️ Dos ajustes que no se tocan sin entender qué rompen, los dos en
`src/lib/query/cliente.ts`: `networkMode: 'offlineFirst'` —con el valor por
defecto React Query **no entrega la caché** sin conexión y la pantalla se queda
cargando para siempre— y `gcTime` mayor que el `MAX_EDAD` de la persistencia.

## F00·B5 — Esquema base y bitácora  ✅

**Migración 1** (`20260820160600_esquema_base_y_bitacora.sql`).
`usuarios`, `organizaciones`, `usuarios_organizaciones`, `config_firma`,
`audit_logs`, `notificaciones` — cada una con su RLS, sus políticas y sus índices
en el mismo archivo.

`audit_logs` sin políticas de UPDATE ni DELETE, con trigger genérico
`registrar_bitacora()` que se engancha a cada tabla nueva a medida que aparece.

⚠️ Y con `impedir_cambios_bitacora()`, un trigger que rechaza todo UPDATE y todo
DELETE **incluido el del `service_role`** — las políticas solas no bastan, porque
el `service_role` se las salta. Es lo que hace verdadera la frase del criterio de
cierre.

## F00·B6 — Tablero vacío  ✅

Un dashboard con widgets que dicen "sin datos todavía", pero con la rejilla
reordenable (`@dnd-kit`) y las preferencias por usuario ya guardándose. Sirve para
probar que el armazón, la caché y el RLS funcionan de punta a punta.

- Catálogo en `src/lib/tablero/widgets.ts`, con los widgets de cada rol de
  [`06_MODULOS_FUNCIONALES.md`](06_MODULOS_FUNCIONALES.md). Un id guardado que ya
  no exista se ignora y uno nuevo se agrega al final: una versión nueva de la app
  no le vacía el tablero a nadie.
- Tabla `preferencias_tablero` (migración 2), **sin `org_id` a propósito**: la
  fila es de una persona, no de una organización, y su política
  (`usuario_id = auth.uid()`) es más estricta que filtrar por cartera.
- El widget **«Esperando señal»** es el único con datos reales en la Fase 00:
  enseña la cola de salida. Es la ventana del auditor a lo que lleva sin subir.
- ⚠️ El `TouchSensor` lleva `activationConstraint` con retardo. Sin él, en el
  teléfono cualquier gesto de scroll que empiece sobre un widget arranca un
  arrastre y el tablero deja de poder scrollearse.

### Criterio de cierre — Fase 00

> El socio entra desde su teléfono con usuario, contraseña y su segundo factor;
> instala la app desde el navegador; ve el tablero; **activa modo avión, navega
> entre pantallas y nada se rompe**; vuelve la señal y el indicador de conexión
> deja de latir. En Supabase, `audit_logs` tiene su registro de inicio de sesión y
> **no se puede borrar ni con el service role desde la app**.

⚠️ **Esta prueba sólo vale contra HTTPS: la URL de Vercel.** Contra el servidor de
desarrollo no se puede hacer, y no por una limitación de la app: un service worker
**no se registra fuera de contexto seguro**, y desde el teléfono se entra por
`http://192.168.x.x:3000`. Sin service worker no hay caché de pantallas, así que
el modo avión da la pantalla de error del navegador **aunque la capa offline esté
perfecta**. Intentarlo ahí quema una tarde persiguiendo un bug que no existe.
Ver CLAUDE.md · reglas del offline, 6.

### Tareas del dueño — Fase 00

`A01` Crear las cuentas (GitHub, Supabase, Vercel, Cloudflare) con el correo de la
firma, no personal. `A02` Guardar la contraseña de la base de datos en el gestor
de contraseñas. `A03` Enrolar su segundo factor. `A04` Dar de alta a los primeros
usuarios del equipo. `A08` Encender Turnstile en Supabase. `A09` Redesplegar
Vercel después de tocar las variables de entorno. `A10` Aplicar la partición de
pruebas y marcar la cuenta `dev` — a partir de ahí la cartera de demostración vive
aparte y el cliente captura en limpio (docs/08 §2.1).

---

# FASE 01 · Cartera

> **2 semanas.** La primera fase que la firma usa de verdad.

## F01·B0 — Lenguaje visual y kit de captura  ✅

Un bloque previo que el plan original no tenía y la primera pantalla de dominio
hizo obligatorio: **el tablero es la plantilla visual del resto de la app y no
hay tarjetas en ninguna parte** (decisión del dueño, 21 ago 2026;
[`05_SISTEMA_DE_DISENO.md`](05_SISTEMA_DE_DISENO.md) §4.3, que se invirtió).

- `ui/Lista.tsx` — la traducción del bloque del tablero a **fila**: texto sobre
  el fondo, icono, y la hairline verde que crece al enfocar. Es el patrón de
  contenido de toda la aplicación.
- `ui/Campo.tsx` + `Input` · `Select` · `Textarea` — los controles **sí**
  conservan su marco (`--borde-fuerte`, 3.59:1): un campo sin borde no se ve
  pulsable. `fontSize: 16` obligatorio, o Safari en iOS amplía la página al
  enfocar y con el armazón fijo ese zoom no se deshace.
- `ui/Modal.tsx` — centrado en escritorio, hoja inferior en el teléfono. Cuida
  las cuatro trampas del armazón: `calc(var(--vh-full) * 0.9)`, `minHeight: 0`,
  bloqueo del scroller de la app (no del `body`) y área segura en el pie.
- `ui/Pestanas.tsx` + `usePestana` — **los dominios son pestañas**
  (`?tab=`), con `<Link>` de verdad para que la URL se pueda compartir.
  ⚠️ Quien los use va dentro de un `<Suspense>`: leen `useSearchParams()` y sin
  el límite **el build falla**.
- `ui/EncabezadoPagina.tsx` y `ui/Aviso.tsx` — el título de pantalla y el aviso
  con barra de 2px a la izquierda, sin relleno.
- `utils/dates.ts` — `formatDateOnly` · `toISODate` · `formatDate`. ⚠️ Una
  columna `date` con `new Date()` corre un día en México, y esta fase está llena
  de fechas comprometidas con el cliente.
- `utils/useEsMovil.ts` — el corte de 768px en un solo sitio, que ahora usan el
  layout y el modal.
- `Card.tsx` eliminado y sus usos retirados; `public/fallback-*.js` sumado a los
  ignores de ESLint (lo genera el build de la PWA y ensuciaba el lint con un
  error en código que nadie escribió).

## F01·B1 — Organizaciones, sitios y contactos  ✅

**Migración 3** (`20260821180000_cartera_y_proyectos.sql`), que trae el esquema
de **toda** la fase de una vez —incluidas las tablas de B2 y las del catálogo de
normas de B2b— para que el dueño aplique una sola migración y regenere los tipos
una sola vez. Las pantallas llegan bloque por bloque.

- `organizaciones`: ya existía desde la Fase 00; aquí gana su expediente.
- `sitios`: los centros de trabajo de cada organización. **Una organización puede
  tener cinco plantas y el alcance del certificado cubrir sólo dos** — el sitio es
  una entidad, no un campo de texto en la dirección.
- `contactos`: quién es quién en el cliente, con su papel (representante de la
  dirección, coordinador del SGC, responsable de seguridad).
  ⚠️ **Sin `acceso_portal`**: el portal es de la Fase 06 y una casilla que no
  enciende nada es un interruptor muerto (CLAUDE.md regla 11).
- **Pantallas**: `/cartera?tab=organizaciones` con buscador **en memoria** —para
  que siga filtrando sin señal—, `/cartera?tab=contactos` (el directorio de la
  cartera) y el expediente `/cartera/[id]` con Resumen · Sitios · Contactos ·
  **Equipo**.
- **La pestaña Equipo es el reparto de `usuarios_organizaciones`**, o sea la
  tarea `B02` del dueño hecha desde la app. Vive en el expediente porque se
  decide mirando al cliente; `/admin?tab=usuarios` [Fase 06] enseñará lo mismo al
  revés, por persona.
- **`puedo_editar_org()`**: el papel `lectura` deja de ser una etiqueta y pasa a
  impedir toda escritura, en la base. Ver [`08_SEGURIDAD_Y_RLS.md`](08_SEGURIDAD_Y_RLS.md) §2.
- ⚠️ El alta de organizaciones **sigue siendo sólo del socio**: quién entra a la
  cartera lo decide él, y un consultor que creara una dejaría de verla al
  instante siguiente —no cumpliría `mis_organizaciones()`—, que se lee como que
  la app perdió al cliente recién capturado.

## F01·B2 — Proyectos y alcance  ✅

Sólo código: el esquema lo trajo la migración de B1.

- `proyectos`: el contrato. Cliente, **etapa** (las seis de la metodología),
  consultor líder, fechas, monto, estado y objetivo. Tipos:
  `implementacion` · `auditoria` · `capacitacion` · `cumplimiento` ·
  `automatizacion` · `soporte_it` — los cinco servicios de la firma más el
  soporte.
- `proyecto_normas` y `proyecto_sitios`: el alcance real, en tablas, no en una
  cadena de texto. De aquí sale la lista de verificación de una auditoría.
- **Pantallas**: la pestaña `Proyectos` del expediente (lista + detalle con
  `?proyecto=<id>`, sin ruta nueva) y `/cartera?tab=proyectos`, la lista de toda
  la cartera con filtros por estado y etapa. El detalle pinta las seis etapas
  como avance y el alcance como dos grupos de casillas que **escriben al
  momento**, cada una por `offlineWrite`.
- **El consultor líder sale del equipo asignado a esa organización**, no de la
  plantilla entera de la firma: quien lidera un proyecto tiene que poder verlo.
  Si el cliente no tiene equipo, el selector lo dice y manda a la pestaña Equipo.
- ⚠️ **El selector de normas hoy está vacío a propósito** — `normas` nace sin
  filas y se llena con el importador de B2b. La pantalla lo explica en vez de
  enseñar una lista vacía.
- ⚠️ Mover de etapa **no escribe la bitácora desde la app**: lo hace el trigger
  `registrar_cambio_etapa()`. Con señal intermitente, dos operaciones separadas
  en la cola pueden dejar la línea de tiempo sin el renglón.

## F01·B2b — Importador del catálogo de normas  ✅

El bloque que el plan original no tenía: **el catálogo no se siembra desde el
repositorio, se sube** (decisión del dueño, 21 ago 2026).

- `src/lib/normas/importador.ts`: analizador de markdown propio, sin
  dependencias y determinista. `#` abre una norma, `##` en adelante una cláusula.
  ⚠️ **El árbol lo arma el NÚMERO, no la profundidad del encabezado**: el padre
  de `8.5.1` es `8.5` aunque los dos estén en `##`. Un archivo escrito a mano,
  con niveles inconsistentes, sigue saliendo bien.
- `[no auditable]` en el título marca lo que no se puede citar en un hallazgo
  —los capítulos 1, 2 y 3 de una ISO—.
- **Vista previa obligatoria**: antes de escribir se enseña el saldo por norma
  —cuántas cláusulas entran, cuántas cambian, cuántas se dan de baja— y confirma
  una persona. Un importador que escribe y luego informa no se usa dos veces.
- **Idempotente**: `upsert` por `clave` y por `(norma_id, numero)`. Corregir un
  resumen es volver a subir el archivo. Lo que desaparece del `.md` se marca
  `activa = false`, **nunca se borra**: puede haber hallazgos citándolo.
- Botón para **descargar la plantilla**, sin una sola línea de texto normativo.
- Sólo un socio importa, impuesto en la base. Vive en `/sistemas`, que deja de
  ser una pantalla pendiente; el resto del dominio sigue siendo Fase 02.
- ⚠️ **Excepción consciente a `offlineWrite`**, la tercera del proyecto: parte de
  un archivo que sólo existe en esa pantalla y escribe cientos de filas en lote.
  Sin conexión la pantalla lo dice y no deja empezar.

## F01·B3 — Tablero de la cartera  ✅

Los cuatro widgets de la fase dejan de decir «sin datos»: **embudo por etapa**
(las seis, incluidas las que están en cero — el hueco es la información),
**carga por consultor** (con los proyectos sin líder agrupados al final, que es
lo que un socio necesita ver), **contratos por cerrar** en 60 días con los
vencidos primero, y **mis proyectos**, los que uno lidera arriba.

- ⚠️ **Sin vistas de la base: se calcula en memoria** sobre la lista de
  proyectos que ya está en la caché (`src/lib/tablero/calculos.ts`). Una vista
  por widget sería otra consulta, otra clave y otra cosa que puede faltar en la
  caché — y el tablero es lo primero que se abre por la mañana, a veces con
  media barra de señal. Los cuatro comparten **una sola** petición con
  `/cartera?tab=proyectos`: abrir cualquiera de las dos deja lista la otra.
- El día que una firma tenga cinco mil proyectos, esto se mueve a una vista con
  `security_invoker`. Ese día se paga, no hoy.
- Barras nativas y números absolutos, **sin librería de gráficas**.
- El buscador de organizaciones se entregó antes, en B1.

## F01·B4 — Bitácora del proyecto  ✅

Una línea de tiempo por proyecto: visitas, entregas, cambios de etapa, acuerdos.
Es lo primero que se consulta antes de una reunión con el cliente y hoy vive en
la memoria del consultor.

- Se captura en la visita, así que pasa por `offlineWrite` como todo lo demás.
- **Los cambios de etapa se anotan solos** (trigger `registrar_cambio_etapa()`),
  y esas entradas no se editan: son el reflejo de un hecho, no la nota de nadie.
  Por eso `cambio_etapa` no aparece en el desplegable de tipos.
- ⚠️ **No hay borrar, y sí corregir** — sólo su autor o un socio, impuesto por la
  política. Una entrada equivocada se aclara con otra: si una bitácora se
  pudiera vaciar, no serviría para lo único que existe.
- Vive en el detalle del proyecto, junto a Tareas y Alcance, en secciones
  desplegables: en un teléfono, tres secciones abiertas dejan lo de todos los
  días media pantalla más abajo.

## F01·B5 — Tareas por etapa  ✅

**Propuesto por el dueño el 21 ago 2026, después de usar la app.** No estaba en
el plan: las `tareas` de la Fase 04 son los pasos de una *acción correctiva*, y
esto es otra cosa — **el checklist de la metodología de Summit dentro de un
proyecto**.

- `tareas_etapa`: por proyecto y por **etapa** de las seis. Título, responsable,
  fecha compromiso, estado (`pendiente` · `en_curso` · `hecha` · `no_aplica`),
  si exige evidencia, y quién y cuándo la cerró.
- En el detalle del proyecto, **una sección desplegable por etapa** con su avance
  (`4/7`). Una etapa cuyas tareas obligatorias están todas hechas se pinta en
  verde en la barra de etapas que ya existe.
- **Plantilla por tipo de proyecto**: la metodología no se re-teclea en cada
  cliente. Vive en `config_firma.plantillas` (la columna ya existía) y **se
  define con el ejemplo**: el consultor arma bien las tareas de un cliente y un
  socio pulsa *Guardar como plantilla*; en el siguiente proyecto del mismo tipo
  aparece *Usar la plantilla*. Así se trabaja de verdad —«hazlo como el de
  Aceros»— y no hace falta esperar a la pantalla de configuración de la Fase 06.
- ⚠️ **`exige_evidencia` todavía no existe.** La casilla que impide dar por hecha
  una tarea sin adjunto llega con los adjuntos, en F02·B2b: hasta entonces sería
  un interruptor que no puede impedir nada (regla 11).
- ⚠️ **Quién cerró la tarea y cuándo lo escribe la BASE**, no el navegador
  (`sellar_tarea_hecha()`). Una fecha de cierre que viaja desde el cliente es una
  fecha que se puede escribir a mano — y quién dio por cumplida una etapa de la
  metodología es exactamente lo que se pregunta después. Reabrir una tarea borra
  esa firma.
- ⚠️ **`no_aplica` no cuenta ni a favor ni en contra** del avance de la etapa. En
  un cliente que no fabrica, media etapa sobra; contarla como pendiente dejaría
  la etapa eternamente incompleta, y como hecha regalaría un avance que nadie
  hizo.
- ⚠️ **Terminar las tareas de una etapa NO mueve el proyecto de etapa.** Avanzar
  es una decisión del consultor —y queda en la bitácora con su nombre—; que la
  app lo hiciera sola convertiría el embudo de la firma en algo que nadie
  decidió. Lo que sí hace es proponerlo.
- ⚠️ **Nada de una tabla de tareas para todo.** Los pasos de una acción
  correctiva [F04] responden a un hallazgo, tienen verificación de eficacia y los
  audita un tercero; una tarea de etapa es trabajo interno de la firma.
  Juntarlas obligaría a que la mitad de las columnas de cada fila estuvieran
  vacías y a explicarle a un auditor por qué su acción correctiva vive en la
  misma tabla que "mandar la propuesta por correo".

## F01·B6 — Depuración: dar de baja y borrar  ✅

**También propuesto sobre la marcha, y por un motivo concreto: se cargaron datos
de prueba y no había forma de quitarlos.**

- Los listados **esconden por defecto** lo cerrado y lo cancelado, con un
  interruptor para verlo. Un expediente cerrado hace ruido cada día en la lista
  de quien trabaja con los vivos.
- **Borrado de verdad, y sólo del socio**, para organizaciones y proyectos: pide
  **escribir el nombre exacto**, enumera qué se lleva por delante con sus
  cantidades (sitios, contactos, proyectos, tareas, alcance y bitácora cuelgan
  con `ON DELETE CASCADE`) y **queda registrado en `audit_logs`**, que es
  inmutable y guarda la fila entera en `antes`.
- ⚠️ La condición vive en `puedo_borrar_org()` y `puedo_borrar_proyecto()`, **no
  en la política**, para que ampliarla sea tocar un sitio. **En la Fase 02 y en
  la 03 hay que ampliarlas**: una organización con documentos, auditorías o
  hallazgos deja de poder borrarse. Está escrito en la migración y en el
  `comment on function`.
- ⚠️ **Y aquí está la línea, que no es la misma que la de la regla 13.** Se puede
  borrar lo que **no es evidencia de auditoría**: un cliente capturado por error,
  un proyecto de prueba. **No** se puede borrar en cuanto cuelga de ello un
  hallazgo, una auditoría o un documento aprobado — a partir de ahí sólo se
  cierra o se anula, con motivo. La comprobación es de la base, no de la
  pantalla: la política de DELETE exige que no existan esas filas.
- Requiere una migración: hoy `organizaciones` y `proyectos` **no tienen política
  de DELETE**, así que un borrado devuelve *cero filas* — el rechazo silencioso
  de siempre.

### Criterio de cierre — Fase 01

> El socio da de alta una organización real con dos plantas, le abre un proyecto
> de implementación de ISO 9001 + 45001 con alcance en una sola planta, lo asigna
> a un consultor, y ese consultor —**y sólo ese**— lo ve al entrar. Un consultor
> no asignado busca la organización y **no aparece**. En el proyecto ve las
> tareas de la etapa 1, marca cuatro de siete y la barra de avance lo refleja.
> Y el cliente de prueba que abrió para probar **lo borra él mismo**, escribiendo
> su nombre para confirmarlo.

### Tareas del dueño — Fase 01

`B00` Aplicar la migración de la cartera ✅. `B00b` Aplicar la de tareas y
depuración. `B01` Cargar la cartera real de
clientes (o exportarla de donde esté hoy). `B02` Decidir quién ve qué: asignar
consultores a organizaciones. `B03` Escribir y subir el catálogo de normas.
`B04` Definir la **plantilla de tareas por etapa**: armar bien las tareas de un
proyecto y guardarlas como plantilla de su tipo.

---

# FASE 02 · Sistemas de Gestión

> **3 semanas.** Aquí la app deja de ser un CRM y se vuelve la herramienta de la firma.

## F02·B1 — Catálogo de normas y cláusulas  🟡 *falta el contenido (`C01`)*

⚠️ **Este bloque cambió de forma en la Fase 01** (decisión del dueño, 21 ago
2026). Las tablas `normas` y `norma_clausulas` ya existen —las creó la migración
3, vacías— y **el catálogo no se siembra: se sube**. El importador de `.md` es
F01·B2b. Lo que queda aquí es el contenido y lo que se construye encima.

- `normas` y `norma_clausulas`: el árbol de cada norma — número, título,
  **resumen redactado por Summit**, si es auditable, y su padre.
- ⚠️ **No se copia el texto de la norma.** Ver CLAUDE.md regla 12. Lo que vive en
  la base es la estructura y el resumen propio; el texto licenciado del cliente
  entra como archivo en su bucket privado. Que el catálogo entre por un archivo
  que el dueño sube —y no por un `INSERT` del repositorio— es lo que mantiene ese
  criterio técnico fuera de Git.
- Contenido: el árbol completo de ISO 9001:2015 y 45001:2018 (las dos que la
  firma más implementa) y, de las otras cinco, sus cláusulas de primer y segundo
  nivel. Lo entrega el dueño en el `.md` de la tarea `C01`, y **corregirlo es
  volver a subirlo**: el importador hace `upsert`, no duplica.

## F02·B2 — Control documental  ✅ *código listo, 22 ago 2026*

El corazón de un SGC y la razón por la que un cliente contrata una consultoría.

- `documentos`: código, título, tipo (manual, procedimiento, instructivo,
  formato, registro, política), proceso dueño, cláusulas que cubre.
- `documento_versiones`: cada revisión con su estado
  `borrador → en_revision → aprobado → obsoleto`, quién la elaboró, quién la
  revisó, quién la aprobó y **el control de cambios** (qué cambió respecto a la
  anterior).
- ⚠️ **Nunca se sobrescribe una versión aprobada.** Aprobar una nueva marca la
  anterior `obsoleta` y la conserva. Un auditor externo pide justo eso.
- Lista maestra de documentos, que es un entregable en sí mismo.
- Archivos en el bucket privado `documentos`, con URL firmada.
- **Biblioteca por cliente y por proyecto.** `documentos` cuelga de la
  organización y lleva un `proyecto_id` opcional: el mismo expediente se puede
  mirar entero o filtrado por el contrato que lo produjo.

⚠️ **Cuatro reglas de este bloque las sostiene la BASE, no la pantalla**
(`20260822120000_sistemas_de_gestion.sql`): una versión aprobada no se
sobrescribe (`proteger_version_aprobada()`), aprobar jubila a la anterior y
apunta el documento a la nueva en una sola escritura del cliente
(`jubilar_version_anterior()`), quién aprobó y cuándo lo escribe el servidor
(`sellar_version_documento()`), y un documento con alguna versión aprobada no se
borra (`puedo_borrar_documento()`). La interfaz se limita a no ofrecer botones
que ya están garantizados a fallar.

⚠️ **`documento_versiones.archivo_url` se llama `archivo_ruta`** (22 ago 2026):
el bucket es privado, así que lo que se guarda es la ruta en Storage y la URL se
firma al abrir. Una URL firmada guardada en una columna caduca en una hora.

⚠️ **Subir el ARCHIVO de una versión es la CUARTA excepción consciente a
`offlineWrite`** y sólo una mitad: pesa megabytes, sale de un `File` que sólo
existe en esa pantalla, hay que convertirlo antes de guardarlo y lo hace un
consultor con el Word del cliente delante de su computadora. Todo lo demás
—crear el documento, escribir una versión a mano, mandarla a revisión,
aprobarla, vincular cláusulas— pasa por la cola.

### Markdown como formato de trabajo  ← *propuesto por el dueño, 21 ago 2026*

**Cada versión de documento guarda su `markdown`, además del archivo original.**
No es una comodidad: es la forma en que el contenido de la firma se vuelve
legible para una persona **y** para el asistente de la Fase 07 sin volver a
procesar nada.

- **Entrada `.docx` → Markdown.** Transpilador propio, el inverso del de F07·T7:
  descomprimir el `.docx` y leer `word/document.xml` con RegEx, sin `pandoc` ni
  `docx.js` (docs/07 §Módulo B). ⚠️ Sale limpio en procedimientos, políticas y
  formatos de texto; **las tablas complejas, las imágenes y la numeración
  automática no sobreviven**, y eso se avisa al subir en vez de dejar que el
  consultor lo descubra en el entregable.
- **Entrada PDF → Markdown.** Extracción de texto con `pdfjs-dist`, que ya es
  dependencia del proyecto. ⚠️ **Un PDF escaneado no tiene texto que extraer**:
  eso es OCR y vive en el Módulo C multimodal [F07·T6]. Se detecta —un PDF que
  devuelve tres caracteres por página lo es— y se dice, no se guarda un
  documento vacío.
- **Salida Markdown → `.docx`** con la plantilla de Summit: ya está planeada en
  **F07·T7** y no se duplica aquí. La ida y la vuelta usan el mismo diccionario.
- **Visor y editor de Markdown dentro de la app**, sin dependencias de editor
  enriquecido: el `.md` se lee con formato y se edita como texto. Editar crea una
  **versión nueva**; nunca se sobrescribe una aprobada.
- ⚠️ **El original nunca se tira.** El `.md` es una representación; el archivo
  que firmó el cliente es el `.docx` o el PDF, y es el que un auditor pide.

## F02·B2b — Adjuntos  ✅ *código listo, 22 ago 2026*  ← *adelantado desde F04·B2*

La infraestructura de archivos estaba planeada para la Fase 04, **y llega tarde
para cómo se usa la app**: las evidencias son el pan de cada día desde que hay
tareas y documentos. Se adelanta entera, y la Fase 03 la encuentra hecha en vez
de inventarla para las fotos de campo.

- Bucket privado `evidencias`, **cola propia** en IndexedDB
  (`src/lib/offline/adjuntos.ts`), subida en dos fases.
- ⚠️ **Qué va por cada cola, y por qué** (precisado al implementarlo, 22 ago
  2026): **la FILA** de `adjuntos` viaja por el `outbox` normal —es una escritura
  de tabla y así conserva su ORDEN respecto a las demás—; **el BINARIO** espera
  en la cola propia y sube **después** de que la de datos esté vacía. Si la fila
  fuera también por la cola de binarios, marcar como hecha una tarea con
  evidencia obligatoria llegaría al servidor **antes** que su adjunto y
  `sellar_tarea_hecha()` la rechazaría — justo al recuperar la señal, con el
  auditor ya fuera de la planta. Y al revés: una foto de 4 MB no puede retrasar
  el envío de treinta hallazgos de texto.
- Filtrado por **campo dominante**
  (tarea de etapa → tarea de acción → acción → hallazgo → documento →
  organización), **nunca con un OR**.
- ⚠️ **La tabla nace con las FK que hoy existen**: `tarea_etapa_id` y
  `documento_id`. `hallazgo_id` la añade la Fase 03 y `accion_id`, `tarea_id` y
  `obligacion_id` la 04 y la 05 — una FK a una tabla que no existe es un error
  de migración, no una previsión. El orden completo sí está escrito desde ahora
  en `CAMPOS_DOMINANTES`, para que añadir una sea una línea aquí y otra en
  `heredar_org_del_adjunto()`.
- ⚠️ `adjuntar()` sólo encola; subir es `sincronizarAdjuntos()` y **hay que
  esperarlo** — refrescar sin esperar es el «hay que subirla dos veces» de JDM
  Built.
- **`tareas_etapa.exige_evidencia` entra aquí**, que es cuando deja de ser un
  interruptor muerto: `sellar_tarea_hecha()` rechaza el paso a `hecha` si la
  tarea no tiene ningún adjunto.
- ⚠️ El bucket es privado y se lee con URL firmada: **lo ya subido no se ve sin
  señal**. Tomar la foto y adjuntarla, sí. Es una limitación real que la interfaz
  tiene que decir, no esconder.

## F02·B3 — Matriz de requisitos  ✅ *código listo, 22 ago 2026*

La tabla que contesta *"¿cuánto nos falta para certificarnos?"*.

- Por cada cláusula auditable del alcance del proyecto: estado
  `no_iniciado / documentado / implementado / evidenciado / no_aplica`, con
  justificación obligatoria si es `no_aplica` — **y la exige el CHECK de la
  base**, no la pantalla.
- Documento(s) que la cubren y evidencia que la respalda.
  ⚠️ **El vínculo se declara desde el DOCUMENTO** (`documento_clausulas`), no
  desde la matriz: un documento cubre varias cláusulas y se dice una sola vez,
  en su expediente. La matriz enseña el resultado — y sobre todo **enseña cuándo
  no hay nada**, que es lo que un auditor de certificación va a encontrar.
- Porcentaje de avance por norma y por capítulo — el número que el cliente pide
  en cada reunión.
- **El diagnóstico inicial (etapa 1) es esta matriz recién llenada.** No es un
  documento aparte.

## F02·B4 — Procesos, riesgos e indicadores  ✅ *código listo, 22 ago 2026*

- `procesos`: el mapa de procesos del cliente (estratégicos, operativos, de
  soporte), con su dueño y sus entradas/salidas.
- `riesgos`: riesgos y oportunidades por proceso, con probabilidad, impacto,
  nivel calculado y tratamiento. Cubre 9001 §6.1, 45001 §6.1, 27001 y 37001.
- `indicadores`: objetivos de calidad con su meta, frecuencia, fórmula y
  responsable; y `mediciones` con el valor de cada periodo.
- Semáforo de indicadores: cuáles van fuera de meta. Alimenta la revisión por la
  dirección.

### Criterio de cierre — Fase 02

> Un consultor sube el Manual de Calidad de un cliente **en Word** como versión
> 1: la app lo convierte a Markdown, lo enseña con formato y avisa de lo que no
> sobrevivió la conversión. Lo pasa a revisión, lo aprueba, y luego sube la
> versión 2: la 1 queda **obsoleta y consultable**, con su control de cambios y
> con su archivo original intacto. En la matriz de requisitos marca la
> cláusula 4.1 como `documentado` apuntando a ese manual, y el porcentaje de
> avance de ISO 9001 sube solo.

### Tareas del dueño — Fase 02

`C00` **Aplicar las dos migraciones de la fase**, en orden:
`20260822120000_sistemas_de_gestion.sql` (el esquema) y después
`20260822120100_storage_documentos_y_evidencias.sql` (los buckets y sus
políticas). Van separadas a propósito: la segunda toca `storage.objects`, que no
es un esquema nuestro, y si falla por permisos no puede llevarse por delante el
esquema de la fase. Requiere que `B00b` esté aplicada.
`C01` Validar el árbol de cláusulas (es el criterio técnico de la firma, no puede
salir de un modelo sin revisión). `C02` Definir los estados de la matriz de
requisitos si difieren de los propuestos. `C03` Verificar que el bucket
`documentos` quedó **privado**. `C04` Verificar lo mismo con `evidencias`
—subió desde la Fase 03, donde era `D03`, porque los adjuntos se adelantaron a
F02·B2b—.

---

# FASE 03 · Auditorías

> **3 semanas. El núcleo del producto.** Es la fase que justifica que esto sea una
> PWA offline y no una hoja de cálculo compartida.

## F03·B0 — El esquema de la fase  ✅ *migración escrita y probada, 24 ago 2026*

`20260824120000_auditorias_y_hallazgos.sql` trae **todo** el esquema de la Fase 03
de una vez —igual que se hizo con la Fase 02—, porque las tablas se sostienen
entre sí: `hallazgos` cita a `auditoria_items`, `adjuntos` estrena `hallazgo_id` y
`puedo_borrar_org()` sólo queda bien ampliada si las dos tablas ya existen.

Se validó en un Postgres 17 desechable con las siete anteriores aplicadas en
orden: **42 comprobaciones de comportamiento**, listadas en la tarea del dueño
`D00`. Falta aplicarla contra la base real — eso lo hace el dueño.

## F03·B1 — Programa y plan de auditoría  ✅ *código listo, 24 ago 2026*

- `programa_auditorias`: el programa anual por cliente — qué se audita, cuándo, con
  qué frecuencia, bajo qué criterio. Aprobarlo sella quién y cuándo **en la base**.
- `auditorias`: la auditoría concreta. Tipo (`interna`, `preauditoria`,
  `seguimiento`, `certificacion_acompanamiento`, `proveedor`), criterios, fechas,
  estado, auditor líder.
- `auditoria_normas` · `_sitios` · `_procesos`: el alcance en tablas. De las
  normas sale la lista de verificación.
- `auditoria_equipo`: quién audita y con qué papel, con sus certificaciones para
  el informe.
- `auditoria_agenda`: el plan hora por hora — proceso, auditado, auditor. Es lo
  que se envía al cliente antes de la visita, y después lleva su `cumplido`.
- ⚠️ **El folio lo asigna la base, no el navegador.** `AUD-2026-014` es el
  consecutivo de la firma, y con el RLS de este proyecto un consultor no ve las
  auditorías de los demás para poder contarlo. Una auditoría encolada sin señal
  aparece **sin folio hasta que sincroniza**, y la pantalla lo dice.
- ⚠️ **`/auditorias` NO pide elegir cliente**, al revés que `/sistemas`: la semana
  de un auditor cruza la cartera. Se descarga la lista una vez y se filtra en
  memoria.

## F03·B2 — Lista de verificación  ✅ *código listo, 24 ago 2026*

**Sin migración**: `auditoria_items` y `config_firma.plantillas` ya existían.

- Se **genera** desde las cláusulas del alcance con `generar_lista_verificacion()`
  —escrita en B0—: toma sólo las cláusulas **hoja** auditables y activas, es
  idempotente y **no pisa lo ya evaluado**. Ampliar el alcance y volver a generar
  añade lo que falta.
- `auditoria_items`: cada punto a verificar, con su cláusula, su pregunta, su
  proceso y el espacio para la respuesta.
- Editable: el auditor añade, quita y reordena antes de entrar.
  ⚠️ Reordenar **intercambia el `orden` de dos puntos**, no reescribe la lista:
  con sesenta puntos, lo segundo serían sesenta operaciones en la cola por cada
  flechita. ⚠️ Un punto que ya produjo un hallazgo no se quita — es la cita de
  ese hallazgo, y lo impide la política, no la pantalla.
- **Plantillas por norma y por giro**, en `config_firma.plantillas` (jsonb) bajo
  la llave `verificacion`, **mismo patrón que la plantilla de tareas** de la
  Fase 01: es configuración de la firma, la lee cualquiera con sesión y sólo la
  escribe un socio; una tabla para esto sería una tabla con una fila.
  - **La plantilla se define con el ejemplo**, no en una pantalla de
    configuración: el auditor deja bien la lista de un cliente y la guarda para
    los siguientes. Es el mismo gesto que «Guardar como plantilla» de las tareas,
    y ahorra la pantalla de administración que no llega hasta la Fase 06.
  - ⚠️ **El reparto: la BASE decide QUÉ se audita, la plantilla CÓMO se
    pregunta.** Aplicarla reescribe la redacción de los puntos generados y suma
    las preguntas propias de la firma; una cláusula que la plantilla nombra y que
    **no está en el alcance se omite y se dice**. Al revés, una plantilla vieja
    metería en el recorrido cláusulas fuera del alcance de este cliente, y de ahí
    saldrían hallazgos fuera de alcance.
  - ⚠️ **Tampoco toca un punto ya evaluado.** Si el auditor marcó «conforme» y
    después la plantilla le cambiara la redacción, ese veredicto quedaría
    contestando algo que nadie preguntó.
  - ⚠️ Se guarda el **`numero`** de la cláusula, no su `id`: es lo que un auditor
    reconoce, lo que sobrevive a reimportar el catálogo y lo que hace legible el
    jsonb. Y el **giro se normaliza** —`organizaciones.giro` es texto libre—, con
    `general` de respaldo.
- ⚠️ **Generar pide señal, y la pantalla lo dice y no deja empezar.** Es la quinta
  excepción consciente a `offlineWrite`: es una RPC —la cola sabe reproducir
  insert/update/delete sobre una tabla, no una llamada a función—, escribe
  cientos de filas de golpe, y sobre todo **es lo que se hace en la oficina antes
  de salir**. Editar, añadir y reordenar sí pasan por la cola.

## F03·B3 — Ejecución en campo ⚠️ **offline obligatorio**  ✅ *código listo, 24 ago 2026*

Este es el bloque donde el proyecto se gana o se pierde. Vive en la pestaña
**Recorrido** del expediente de la auditoría: las cinco pestañas anteriores se
preparan una vez en la oficina, ésta se abre en la planta y no se sale de ella en
tres horas. (Las de después —Hallazgos e Informe— salen de lo que pasa aquí.)

**Migración:** `20260824180000_evidencia_de_campo.sql`, tarea del dueño `D04`.

- **Precarga**: un botón que se pulsa en el estacionamiento baja **nueve piezas** a
  la caché —el plan, la lista, la agenda, el alcance, el árbol de cláusulas, el
  equipo, los sitios y contactos, los procesos y los documentos del cliente— y un
  aviso dice **«lista para trabajar sin señal»**.
  - ⚠️ **El aviso se calcula mirando la CACHÉ, no un booleano del componente.**
    Con un `useState`, salir de la pestaña y volver diría «descarga antes de
    entrar» con todo bajado, y en la puerta de una planta eso hace que alguien se
    dé la vuelta. Al revés también: si el navegador vació la caché entre una
    visita y otra, se dice **antes** de bajar al sótano.
  - ⚠️ Es secuencial y **un fallo no aborta el resto**: si los documentos no
    bajan, la lista sí tiene que bajar. Lo que falló se nombra, no se resume en
    «hubo un error».
  - ⚠️ Los **desplegables también se bajan** (sitios, contactos, procesos,
    cláusulas). Regla 3 del offline: sin ellos el guardado muere en la validación
    *antes* de encolarse, y el dato no se encola — se pierde.
  - ⚠️ **Faltan los hallazgos previos del cliente**, que entran con B4: su
    consulta todavía no existe. Es una línea más en `piezasDeLaPrecarga()`.
- Pantalla de recorrido para **una mano y un pulgar**: filas de 56px que se abren
  al tocarlas, y dentro los cuatro veredictos como **botones de 44px en fila**, no
  un desplegable — un `<select>` en un teléfono abre la rueda del sistema y pide
  la segunda mano. Tres filtros grandes: *me faltan · con hallazgo · todos*.
- **Foto con la cámara → adjunto encolado**, sin salir de la pantalla
  (`capture="environment"` abre la cámara trasera directamente). Y **se espera** a
  `sincronizarAdjuntos()`: refrescar sin esperar es el «hay que subirla dos veces»
  de JDM Built.
- **Dictado de nota por voz** con `MediaRecorder`, guardado **como un adjunto
  más**, no en un almacén propio — ver el cambio de plan abajo.
- **Indicador permanente** de cuántos cambios esperan señal, cuántos archivos
  faltan por subir y cuántos fueron rechazados.
  ⚠️ Aquí es **permanente**, al revés que en la Navbar: allá un indicador que
  siempre está se deja de mirar, pero en el recorrido es la única prueba de que
  las tres horas de trabajo siguen ahí.

### Cambio de plan · el audio NO tiene almacén propio

`docs/03` §2 anunciaba un `src/lib/offline/dictados.ts`. Al implementarlo resultó
ser una capa de más: **un dictado es exactamente lo que ya sabe hacer la cola de
adjuntos** —un binario que se encola en IndexedDB, sube *después* de los datos y
hereda su `org_id` del campo dominante—. Darle almacén propio obligaba además a
subir `VERSION_BD` en `idb.ts` otra vez, y ese número, cuando se olvida, **falla
sólo en el teléfono del consultor** —donde la base ya existía— y nunca en un
equipo de desarrollo. La grabadora es un componente; el almacenamiento es el que
ya estaba probado.

### Por qué `adjuntos` necesitó `item_id`

El modelo de datos no lo tenía previsto —la lista de FK saltaba de `hallazgo_id` a
`accion_id`—, y colgar la foto del hallazgo no alcanza. Tres casos que se pierden,
y los tres pasan en una planta:

1. **La foto se toma ANTES de decidir el veredicto.** El auditor fotografía el
   tablero y después piensa si eso es NC menor u observación.
2. **Un `conforme` también se fotografía.** «Sí tenían el registro, aquí está» es
   evidencia de que se verificó, y de un conforme no nace ningún hallazgo.
3. **La nota dictada** es del punto que se está mirando, y muchas veces se dicta
   justo para decidir si hay hallazgo.

⚠️ Y con la columna vino un agujero que hubo que cerrar: **un `on delete cascade`
se salta el RLS**. La política de `adjuntos` sólo deja borrar evidencia a un
socio, pero quitar un punto de la lista lo puede hacer cualquier editor — y el
cascade se habría llevado sus fotos por delante en silencio. La política de
`auditoria_items` ahora exige, además de que no haya hallazgo, que **no haya
adjuntos**.

## F03·B4 — Hallazgos  ✅ *código listo, 24 ago 2026*

**Sin migración**: `hallazgos` y `hallazgos_historial` nacieron en B0, y
`adjuntos.hallazgo_id` en la misma. Esto es sólo código.

- `hallazgos`: tipo (`nc_mayor`, `nc_menor`, `observacion`, `oportunidad_mejora`,
  `conformidad`), **cláusula citada obligatoria**, descripción, evidencia objetiva,
  requisito incumplido, proceso, sitio, responsable del cliente, estado.
  ⚠️ El selector de cláusula ofrece **sólo las normas del alcance**: citar una que
  este cliente no está auditando es levantar un hallazgo fuera de alcance.
- ⚠️ **Un hallazgo no se borra.** Se anula **con motivo** —lo exige el CHECK de la
  base— o se reclasifica, y queda el histórico. **No hay función de borrado en
  `lib/queries/hallazgos.ts` ni botón en la pantalla**, y no es un olvido: la base
  tampoco lo deja, ni a `service_role`.
- **La ayuda de clasificación se pinta al elegir el tipo**, en el momento de
  decidir — es lo que hace que dos auditores clasifiquen igual.
  ⚠️ El texto de arranque es un criterio general y defendible; **el de la firma
  llega con `D02` y se reemplaza en `CRITERIO_HALLAZGO`**. Un campo de ayuda vacío
  esperando a `D02` habría sido peor.
- Numeración por auditoría, estable y offline (`AUD-2026-014 / H-03`): el
  consecutivo se calcula **sobre la caché** —en la planta no hay a quién
  preguntar— y la base **renumera al llegar** si otro auditor se adelantó.
- **Levantar desde el recorrido**: cada punto de la lista tiene su botón, y el
  hallazgo nace con la cláusula y el proceso de ese punto ya puestos. Al guardar,
  el auditor **se queda donde estaba** y se le dice el folio — mandarlo a otra
  pestaña le haría perder el sitio entre sesenta puntos.
- **El tablero del lunes**: pestaña *Hallazgos* de `/auditorias`, con los de toda
  la cartera agrupados **por cliente, por norma o por antigüedad**, y los
  vencidos contados aparte.

### Sobre la vista `hallazgos_abiertos` del modelo de datos

**Se aplaza, y por el mismo motivo que los widgets del tablero** [F01·B3] no
tienen vista: **una vista es otra clave que puede faltar en la caché**, y esta
pantalla se abre el lunes por la mañana con media barra de señal. La antigüedad y
el vencimiento se calculan en memoria (`diasAbierto`) sobre la lista que ya está
bajada. Se moverá a una vista con `security_invoker` el día que una firma tenga
decenas de miles de hallazgos.

## F03·B5 — Informe de auditoría  ✅ *código listo, 30 ago 2026*

**Migración:** `20260830120000_informe_de_auditoria.sql`, tarea del dueño `D05`.
Es la más pequeña de la fase: una columna y un trigger.

Reproduce el **`F-SG-12 Reporte Final de Auditoría Interna`** de la firma, que
llegó con `D01` el 30 ago 2026 junto con el procedimiento `P-SG-03` y otros dos
formatos. Todo está transcrito en
[`docs/formatos_informeAuditorias/`](formatos_informeAuditorias/README.md) — los
originales `.docx`/`.xlsx` no se commitean.

- **Pestaña «Informe»** en `/auditorias/[id]`, la octava y última. Plantilla
  imprimible sin dependencias, con colores literales (`src/lib/plantillas/`).
- Nueve secciones **en el orden del formato original, que no se cambia**: es el
  documento que el cliente ya sabe leer. Objetivo y alcance · reunión de apertura ·
  resumen con la agenda cumplida · fortalezas del SGC · observaciones · no
  conformidades (mayores y menores por separado) · gráficos · conclusión · equipo
  auditor y firma.
- ⚠️ **La misma cadena de HTML se enseña en pantalla y se imprime.** Va en un
  `<iframe sandbox>` sin permisos: lo que se ve es exactamente lo que sale, con un
  solo renderizador, y ni un `<script>` colado en la descripción de un hallazgo
  podría correr. Imprimir abre una **ventana aparte**, que es lo que exige
  docs/05 §6 — la de la app está dentro de un armazón que recorta.
- ⚠️ **Los hallazgos `anulado` NO se imprimen.** Siguen en la base con su motivo y
  su historial —regla 13—, pero no son un resultado de la auditoría: meterlos en
  el documento que ve el cliente convertiría un error del auditor en una acusación
  contra su empresa. Lo que un certificador revisa es el historial, no el informe.
- ⚠️ **Emitir el informe lo fecha el SERVIDOR** (`sellar_emision_informe()`).
  Es una acción de oficina, y el plazo de **una semana** que da P-SG-03 §5.4.5 se
  mide contra esa fecha. Reemitir vuelve a sellar; retractar la deja en null.
  Enseñar el preliminar en la reunión de cierre **no escribe nada**.
- ⚠️ **Se genera el mismo día, en el sitio, con lo que hay en la caché** — y eso
  impone la regla dura del bloque: **el informe no introduce ni una clave de
  consulta nueva**. Sus nueve consultas son literalmente las que baja
  `piezasDeLaPrecarga()`.

### Lo que faltaba en la precarga, y se vio al escribir esto

`config_firma` sólo se leía para su columna `plantillas`, sin clave de caché. Su
**identidad** —razón social y logotipo— no estaba en ningún sitio, así que el
informe que se enseña en la reunión de cierre habría salido **sin membrete**: un
documento anónimo, en el único momento en que el entregable se mira delante de
quien lo paga. Es `src/lib/queries/firma.ts`, su clave `firma.identidad()` y la
**undécima pieza** de la precarga. Se comparte con los ocho entregables
imprimibles que llegan en F06·B2.

### Los «Gráficos de resultados» NO traen librería de gráficas

El formato de la firma tiene una sección con ese nombre, que es exactamente la
condición con la que el aplazamiento del final de este documento las dejaba entrar
(*«si un informe lo exige de verdad»*). Se revisó y **sigue sin aplicar**, por tres
razones y la tercera decide: no romper el bundle; un `canvas` no imprime bien; y
**esto se genera en una planta sin señal**, donde un chunk que se carga bajo
demanda es un chunk que no está. Son barras nativas con su número absoluto al
lado — un porcentaje sobre cuatro hallazgos dice «25%» y suena a mucho.

### Los tres widgets del tablero, que se habían quedado sin conectar

Con B5 escrito, el tablero de inicio **seguía diciendo «llega en la Fase 03»** en
*Mis auditorías*, *Hallazgos abiertos* y *Próxima visita* — y en *Documentos por
aprobar*, de la Fase 02. El campo `fase` del catálogo de widgets dice de dónde
salen los datos, no si el widget está conectado, y conectarlos es parte de cerrar
la fase: lo primero que la firma abre cada mañana no puede anunciar como pendiente
algo que ya está entregado.

- **Mis auditorías** y **Próxima visita** comparten `auditorias.lista()` con
  `/auditorias`, igual que los cuatro de la cartera comparten la suya: el tablero
  no estrena ni una clave. La marca de «lista sin señal» se pregunta a la caché
  con `faltaPorPrecargar()` en cada render — con un `useState` diría «falta
  descargar» sobre una auditoría perfectamente bajada.
- **Hallazgos abiertos** comparte `hallazgosDeLaCartera()` con el tablero del
  lunes y reparte por `TRAMOS_ANTIGUEDAD`, que se subió de la pantalla a
  `lib/auditorias/catalogos.ts` para que el corte de 90 días no pueda moverse en
  una y no en la otra. Sin vista `hallazgos_abiertos`, que sigue aplazada.
- **Documentos por aprobar** [F02·B2] es **la única excepción de todo el tablero**
  y estrena clave, `sistemas.porAprobar()`: `/sistemas` cuelga de un `?org=` y
  esta pregunta cruza la cartera, así que no hay lista suya que compartir. ⚠️ Esa
  clave es **hermana** de `sistemas.documentos(orgId)`, no su hija, así que
  invalidar la del cliente no la toca: aprobar una versión invalida las dos.

Quedaban dos placeholders y ya no queda ninguno: *Acciones de la semana* se
conectó con F04·B1 y *Vencimientos críticos* con F05·B2 (23 sep 2026).

### Criterio de cierre — Fase 03

> Un auditor abre la auditoría en la oficina, ve "lista para trabajar sin señal",
> **pone el teléfono en modo avión**, recorre una planta durante tres horas
> levantando 30 hallazgos con 50 fotos, genera el informe preliminar en el sitio
> y se lo enseña al cliente en la reunión de cierre. Al salir y recuperar señal,
> los 30 hallazgos y las 50 fotos suben **en ese orden** y ninguno se duplica.

### Tareas del dueño — Fase 03

`D04` **Aplicar la migración de B3**, `20260824180000_evidencia_de_campo.sql` —
`adjuntos.item_id` y la política de borrado del punto—. Requiere `D00`.
`D00` **Aplicar la migración de la fase**, `20260824120000_auditorias_y_hallazgos.sql`.
Requiere que `C00` esté aplicada: amplía funciones y una columna que nacen ahí. Es
un solo archivo —no hay una segunda de Storage, porque el bucket `evidencias` ya
se creó con los adjuntos—. ⚠️ **Quita permisos a propósito**: revoca el DELETE de
`hallazgos` y `auditorias` y el INSERT/UPDATE/DELETE del historial **también a
`service_role`**, que se salta el RLS. `D01` ✅ **HECHA** (30 ago 2026): llegó el `F-SG-12`, con el procedimiento y otros
dos formatos. `D02` ✅ **HECHA** (30 ago 2026): `P-SG-03` §3 define NC mayor, NC
menor y observación, y ya está en `CRITERIO_HALLAZGO`. ⚠️ **Falta la mitad**: el
procedimiento no define `oportunidad de mejora` ni `conformidad`, y el informe
necesita los cinco tipos. `D05` ✅ **HECHA** (30 ago 2026): aplicada
`20260830120000_informe_de_auditoria.sql` — `auditorias.objetivo` y el sello de
emisión del informe. Con ella, **ninguna migración del proyecto queda pendiente**. `D03` → **movido a `C04`** (22 ago 2026):
el bucket `evidencias` se creó con los adjuntos, que se adelantaron a F02·B2b.

⚠️ **`C01` bloquea a B2.** La lista de verificación se genera de `norma_clausulas`;
con el catálogo vacío (`B03`), `generar_lista_verificacion()` devuelve cero.

## F03·B6 — Lo que destaparon los formatos de la segunda tanda  ✅ *código listo, 31 ago 2026*

**Añadido el 31 ago 2026, después de transcribir `F-SG-09` y `F-SG-03`.** No es
alcance nuevo inventado: son huecos de la Fase 03 que no se podían ver hasta tener
los formatos en la mano. La fase estaba cerrada por código y esto la reabre por un
lado concreto — **el programa anual y las actas de reunión**, que es justo la parte
que el cliente firma y archiva.

- **B6a · `programa_auditorias.alcance`.** ✅ Columna `text` nullable, y capturable
  en el formulario del programa, junto a objetivo y criterios. El F-SG-09
  imprime criterios, alcance y objetivo juntos y sólo dos están en la tabla. ⚠️ **No
  se puede tomar prestado el de la auditoría**: el programa se escribe antes de que
  exista ninguna, y su alcance es el de la organización entera. Es el mismo error
  que `D05` arregló en `auditorias`, y la misma solución.
- **B6b · `programa_procesos` y la regla de frecuencia.** ✅ La tabla, sus dos
  columnas generadas y la parrilla, que estrena **expediente por query string**
  (`?programa=<id>`): once procesos por doce meses no caben en un modal.
  ⚠️ **La fórmula sale de la hoja, no del texto de `P-SG-03` §5.2**, que dice otra
  cosa: `puntos = valor × NC` y `auditorías = 1 si puntos ≤ 5, si no 2` — nunca
  más de dos. Decisión del dueño, y va en un CHECK.
  - El valor se **propone** desde `procesos.tipo` y las NC del año anterior se
    traen de `hallazgosDeLaCartera()`, **en memoria y sin clave de caché nueva**,
    igual que los widgets del tablero. Los dos se pueden cambiar: son juicio del
    consultor, y el programa aprobado es evidencia que no se puede recalcular sola.
  - Los meses van en una **columna `jsonb`**, no en tabla hija: una tabla
    `(renglón, mes)` caería en la trampa del índice único que no es la PK (§6.1) y
    marcar seis meses serían seis operaciones de la cola en vez de una.
- **B6c · Imprimir el F-SG-09.** ✅ `src/lib/plantillas/programaAnual.ts`. Se
  imprimen **la leyenda de valores y el umbral**, porque son la justificación del
  número de auditorías, y la marca de cada mes lleva su letra además del color —
  este documento acaba fotocopiado en blanco y negro.
- **B6d · Imprimir el F-SG-03, la lista de asistencia.** ✅ Un botón por renglón
  de la agenda: cada renglón es un evento con gente sentada enfrente.
  ⚠️ **Cero esquema y cero claves de caché nuevas** — sale entero de lo que la
  precarga ya baja, y eso es deliberado: la reunión de apertura pasa en la planta.
  **Se imprime prellenado**, no en blanco: evento, objetivo, fecha, lugar y los
  puestos que la app ya sabe; en blanco sólo la columna FIRMA y seis renglones de
  sobra. Una parrilla vacía es un PDF que cualquiera saca de un Word.
- **B6e · Imprimir el F-SG-11.** ✅ No lo destapó esta tanda —el README ya lo
  decía el 30 ago— pero comparte toda la infraestructura con B6c y B6d. La agenda
  se le manda al cliente **antes** de la visita (P-SG-03 §5.3). Un renglón sin
  auditor asignado se imprime con las iniciales del **equipo completo**, que
  resuelve el hueco 8 sin tocar el esquema.

⚠️ **De paso, el membrete y el pie salieron de `informeAuditoria.ts` a
`impresion.ts`** (`membrete()`, `pieConfidencial()`, `tituloSeccion()`,
`rotulo()`). Los cuatro documentos de la firma los quieren idénticos, y un
membrete escrito cuatro veces acaba distinto en cada entregable.

⚠️ **Con B6d y B6e, las reuniones de apertura y clausura dejan de ser un hueco de
evidencia.** Hoy la app no tiene forma de demostrar que ocurrieron, y P-SG-03 §5.4.1
las exige por escrito.

⚠️ **Lo que B6 NO incluye: `fuente_nc`.** Aflojar `hallazgos.auditoria_id` a
nullable para que una NC pueda nacer de una queja o un incidente toca la tabla de
la Fase 03, sí, pero es una decisión de la **Fase 04** y el README avisa desde el
30 ago que hay que tomarla *antes* de esa fase, no dentro. Se decide junto con el
resto del ciclo de acciones.

---

# FASE 04 · Acciones y seguimiento

> **2 semanas.** Cierra el ciclo: un hallazgo sin acción es un hallazgo perdido.
> **Al terminar esta fase la app entra a producción y la firma trabaja en ella.**

## F04·B0 — La fuente de la no conformidad  ✅ *migración escrita y probada, 2 sep 2026*

> **Va ANTES que `acciones`, y ése es el punto.** Una acción cuelga de un
> hallazgo. Si el hallazgo todavía no sabe nacer de una queja, medio ciclo de
> acciones nace amputado y hay que rehacerlo con la fase encima.

Cierra el **hueco 6** del [índice de formatos](formatos_informeAuditorias/README.md),
abierto desde el 30 ago 2026. `hallazgos.auditoria_id` era NOT NULL, así que
**toda** NC colgaba de una auditoría — y el `F-SG-06` pregunta «Fuente de la NC»
de primero, porque una NC nace igual de una queja del cliente, de un servicio no
conforme, de la revisión por la dirección o de un indicador bajo meta.

- `auditoria_id` pasa a **nullable**; `fuente_nc` NOT NULL con **once valores** y
  `fuente_detalle` al lado.
- ⚠️ **Los once valores no se inventaron.** Salen del catálogo documental del
  cliente que trajo el `F-SG-05` (2 sep 2026): nueve de once tienen un formato
  con nombre y número detrás —`F-SG-08` quejas, `F-SG-14` servicio no conforme,
  `F-SG-18` revisión por la dirección, `F-SG-26` seguimiento interno—. Eso es la
  diferencia entre un CHECK que aguanta y uno que hay que abrir con otra
  migración en tres meses.
- **Tres CHECK**, y el que importa es el segundo: `auditoria_id is not null` ⟺ la
  fuente es una de las tres de auditoría. El `F-SG-12` se arma filtrando por
  `auditoria_id`; sin ese candado, una NC de una queja se imprimiría como
  hallazgo de auditoría.
- **Serie de folio propia**: `NC-2026-007`, por organización y año, con la misma
  regla de **renumerar en vez de rechazar**. Y como cuelga de `org_id`, la
  partición de pruebas sale gratis.
- `resolver_org_del_hallazgo()`, `sellar_folio_hallazgo()` y
  `registrar_historial_hallazgo()` se amplían; `heredar_org_de_la_auditoria()`
  **no se toca** (la comparten seis tablas más).

⚠️ **Lo que B0 NO trae, a propósito: pantalla.** No hay forma de levantar una NC
sin auditoría todavía — eso es B1. Aquí sólo se pone el esquema en su sitio para
que B1 se escriba una vez. Es aditiva: el build que ya está en línea no conoce las
columnas nuevas y sigue insertando igual.

## F04·B1 — Acciones correctivas  ✅ *completo, 9 sep 2026*

> Se destrabó el 7 sep 2026 al llegar `P-SG-05`, el único de los ocho
> procedimientos del cliente que faltaba. La migración es
> `20260908120000_acciones_y_ciclo_de_mejora.sql` — **74 comprobaciones** en
> Docker con las quince anteriores en orden y datos sembrados antes.

**Lo construido**, en dos tandas (8 y 9 sep 2026):

- **Acciones**: la tabla con su ciclo completo, el tablero con el contador
  ABIERTAS / CERRADAS / VENCIDAS del `F-SG-17`, y la ficha con avance,
  reprogramación justificada y verificación de eficacia.
- **El análisis de causa** del `F-SG-07` en la ficha del hallazgo, con sus cinco
  pares pregunta/respuesta/evidencia, el bloque «cierre del ciclo» y las tres
  preguntas de impacto.
- **Quejas y sugerencias** (`F-SG-08`), con sus dos ramas: una queja procedente
  **levanta su no conformidad**; una sugerencia procedente se enlaza con un cambio
  al SGC o con un plan de mejora.
- **Planes de mejora** (`F-SG-16`) con la parrilla anual **P/R**, y **cambios al
  SGC** (`F-SG-24`) con sus tres orígenes.
- **La impresión del `F-SG-06` y el `F-SG-07`**, en pareja y con las casillas
  marcadas.
- El widget `acciones_semana`, conectado.

⚠️ **Y con eso la rama `NC-` deja de ser teórica.** `B0` aflojó
`hallazgos.auditoria_id` sin pantalla, a propósito; `LevantarNCDeQueja` es la
primera, así que a partir del 9 sep 2026 **hay folios `NC-2026-00X` emitidos**.

⚠️ **Cinco decisiones que el plan no tenía y que salieron de los formatos:**

1. **El análisis de causa vive en el HALLAZGO, no en la acción**, al revés de lo
   que decía `docs/04`. La razón que decide: un análisis puede concluir que **no
   se requieren acciones correctivas** —`F-SG-07` §4—, y ahí no tendría dónde
   vivir. Ver `docs/04` · Fase 04.
2. **`tareas` no se creó.** Ninguno de los cinco formatos del ciclo tiene
   sub-pasos, y el `F-SG-16` enseña que cuando un conjunto de acciones necesita
   planeación la respuesta es un **contenedor con más acciones**. Regla 11.
3. **`acciones_historial` tampoco**: `registrar_bitacora()` ya guarda `antes` y
   `despues` completos, y `audit_logs` es inmutable.
4. **Dos series de folio por acción.** La nuestra (`ACC-2026-105`) y la del
   cliente (`AC-FA-01-25`, `P-SG-05` §5.2), que se compone sola desde
   `procesos.codigo` y **se cuenta por proceso**. Decisión del dueño, 8 sep 2026.
5. **La pantalla no ofrece «cerrar».** Sólo «verificar eficacia», que cierra si el
   resultado es `eficaz`. Ofrecer el atajo sería institucionalizar el error más
   común de los SGC reales.
6. **`siguienteConsecutivo` NO se extendió a la serie `NC-`**, y `B0` decía que
   habría que hacerlo. Resultó más honesto **no calcularlo en el cliente**: se
   manda `consecutivo: 0`, lo asigna la base y la fila optimista dice «sin folio
   hasta sincronizar». La cuenta local existe porque en la planta no hay a quién
   preguntarle; **una queja se captura en la oficina**, así que ese motivo no
   aplica y no hace falta otra clave en la precarga.

## F04·B1 — el detalle  ✅ *destrabado: `P-SG-05` llegó el 7 sep 2026*

> **El procedimiento que gobierna esta fase ya está en el repositorio.** Ficha en
> [`P-SG-05_procedimiento_acciones_correctivas.md`](formatos_informeAuditorias/P-SG-05_procedimiento_acciones_correctivas.md),
> con el mapeo campo por campo y las ocho columnas que faltan.
>
> ✅ **`E00` está aplicada** (7 sep 2026), así que no hay nada bloqueando.
>
> ⚠️ **Pero este bloque necesita su propia migración** —`acciones`,
> `planes_mejora`, `cambios_sgc`, `quejas`— **y tiene que llevar dentro los huecos
> 15 y 17–19** del [catálogo](formatos_informeAuditorias/README.md): los cuatro
> valores que le faltan a `fuente_nc` (`incumplimiento_legal` es el núcleo de la
> Fase 05), `hallazgos.nc_origen_id`, `hallazgos.aceptada` y las columnas nuevas
> de `acciones`. **Todo es aditivo y ahí cuesta cero; aparte cuesta otra
> migración.**
>
> ⚠️ **Y una decisión del dueño con fecha de caducidad** (hueco 16): el folio real
> del cliente es `AC-FA-01-25` —tipo de acción + proceso + consecutivo **por
> proceso** + año, y es el folio de la *acción*—, no `NC-2026-007`. `B0` se aplicó
> sin pantalla, así que **hoy ninguna fila usa la rama `NC-`**; en cuanto este
> bloque la tenga, hay folios emitidos y un folio emitido no se recalcula.

- `acciones`: nace de un hallazgo (o sola, como acción de mejora). Tipo
  (`correccion`, `accion_correctiva`, `preventiva`, `mejora`), responsable, fecha
  compromiso, estado.
  ✅ **Los cuatro tipos quedan confirmados por tres fuentes independientes**:
  `P-SG-05` §5.3 (corrección inmediata), §5.5 (correctiva), `F-SG-17` col.
  `PREV / CORR` (preventiva) y el `F-SG-16` (mejora).
  ⚠️ **Y `correccion` lleva su PROPIA `fecha_compromiso`** — `P-SG-02` §5.2b:
  «implementar y validar corrección/acción inmediata **con fecha de
  vencimiento**». No es un campo de texto del hallazgo.
- ⚠️ **Ocho columnas más, todas con formato detrás**: `proceso_id` y `avance_pct`
  (`F-SG-17` cols. F y M — el avance de una NC es el **promedio** del de sus
  acciones), `monitoreo` (col. N), `fecha_compromiso_original` + motivo de
  reprogramación (`P-SG-05` §5.6: justificar la demora, y **escalar a Dirección**
  si hay reincidencia o queja de cliente), `requiere_recursos` + detalle (§5.5 y
  `F-SG-07`), `fecha_origen` (`F-SG-20`, distinta de `creado_en`) y
  `plan_mejora_id`.
- ⚠️ **Dos columnas en `hallazgos`**: `nc_origen_id` —si las acciones no fueron
  efectivas se levanta un `F-SG-06` **nuevo** enlazado, no se reabre el viejo
  (§5.7)— y `aceptada`, porque el auditado puede **rechazar** la NC (`F-SG-06`
  «No Conformidad aceptada Sí/No»), que no es lo mismo que anularla (regla 13).
- **Dos tablas contenedoras**, y las tres bocas escriben en las mismas `acciones`:
  `planes_mejora` (`F-SG-16`: alcance, objetivo, año y calendario **P/R** en
  `jsonb`, misma decisión que `D06`) y `cambios_sgc` (`F-SG-24`, con **tres**
  disparadores — acción correctiva, solicitud de cambio documental y sugerencia).
- **Y una fuente de NC con tabla propia**: `quejas` (`F-SG-08`), con dos series de
  folio anuales del cliente, `Q-XX-ZZ` y `S-XX-ZZ`. ⚠️ **Una queja procedente
  genera NC; una sugerencia procedente NO** — va al `F-SG-24` o al `F-SG-16`.
- **Análisis de causa**: 5 porqués, guardados estructurados y no como un párrafo.
  ISO 9001 §10.2 lo exige y un auditor externo lo revisa. ⚠️ **La forma exacta la
  fijó `F-SG-07`** (31 ago 2026): cinco pares pregunta/respuesta **cada uno con su
  propia evidencia**, más un bloque de «cierre del ciclo» con dos booleanos y dos
  preguntas de impacto —¿nuevo riesgo para el SGC? ¿se requieren recursos?—. La
  firma **no usa Ishikawa**: se queda como opción sin plantilla impresa. Ficha en
  `docs/formatos_informeAuditorias/F-SG-07_analisis_causa_raiz.md`.
- ~~`tareas`: los pasos concretos de la acción~~ → **no se creó**, ver arriba.
- **Verificación de eficacia**: fecha, quién verificó, evidencia y veredicto.
  Una acción no se cierra sin esto. Es el error más común en los SGC reales.
  ⚠️ **Y son DOS fechas** (`P-SG-05` §5.7): la programada se fija *después* de
  concluir las acciones, y la real es cuando se comprobó.
- **Reprogramar exige justificar la demora, con un motivo NUEVO cada vez**
  (`P-SG-05` §5.6). Escala a Dirección si hay reincidencia o queja de cliente —
  eso es aviso y pantalla, no esquema.
- **El auditado puede RECHAZAR la NC** (`hallazgos.aceptada`). No es `anulado`:
  anular es del auditor, rechazar es del auditado y el hallazgo sigue en pie.
  ⚠️ **Son DOS fechas, no una** (`P-SG-05` §5.7): la de conclusión de las acciones
  y la de verificación de la efectividad, que el Coordinador SGC fija *después* de
  revisar el resultado. Y **quién verifica depende del origen**: si la NC vino de
  auditoría interna lo hace el **Auditor Interno**, que retroalimenta al
  Coordinador SGC; en los demás casos, el Coordinador SGC.
- ⚠️ **El plazo de 15 días hábiles es sólo del análisis de causa** (`P-SG-05`
  §5.4). El escalonado 15/30/60/90 por tipo de hallazgo de `E03` es criterio de
  Summit, no del cliente: se queda como **valor por defecto configurable** en
  `config_firma.plazos_default`, no como regla.

## F04·B2 — Adjuntos  → **movido a F02·B2b** (21 ago 2026)

La capa de archivos se adelantó a la Fase 02: las evidencias hacen falta en
cuanto hay documentos y tareas, y la Fase 03 necesita la cola de adjuntos para
las fotos de campo antes de que llegue esta fase. Lo que queda aquí es
**conectarla a las acciones**: la evidencia que cierra una acción correctiva y la
que respalda su verificación de eficacia.

## F04·B3 — Notificaciones push  ✅ *código listo, 9 sep 2026*

- VAPID, `worker/index.js` como `customWorkerSrc`, y **suscripción por usuario y
  por aparato** — `push_suscripciones`, una fila por dispositivo.
- ⚠️ **Las categorías se rehicieron contra `P-SG-08` §5.5** (hueco 27). La lista
  de arriba tenía seis y fallaba en tres cosas: el cliente **no pide resumen
  diario**, «acción por vencer» no está como evento —pide **«Estado de las NC»,
  bimestral**— y faltaban cuatro que sí pide. Quedan **trece** en el CHECK, de las
  que **cuatro tienen quien las dispare hoy**; las demás se enseñan apagadas con
  su fase, en vez de ofrecer un interruptor muerto (regla 11).
- **Preferencias en `usuarios.preferencias_aviso` (jsonb), no en una tabla**: una
  tabla `(usuario, categoria)` necesitaría un índice único que no es la PK, y ahí
  la cola resuelve sus `upsert` por la PK (§6.1).
- ⚠️ **Lo ausente está ENCENDIDO.** El silencio por omisión es lo que hace inútil
  un sistema de avisos.
- La pantalla vive en **`/admin?tab=avisos`**, que dejó de ser `PantallaPendiente`.
- ⚠️ **`P-SG-08` §5.5 trae la matriz de comunicación del cliente, y no coincide
  con esta lista** (hueco 27). Faltan cuatro categorías que el cliente sí pide
  —resultados de indicadores (**mensual**), queja de cliente recibida (por evento,
  **a Dirección**), resultados de satisfacción y documento publicado o cambiado—
  y el cliente **no pide resumen diario**: pide **«Estado de las NC» bimestral**.
  [Ficha](formatos_informeAuditorias/P-SG-08_comunicacion.md).
- ⚠️ **El destinatario no siempre es una cuenta de la app.** «Toda la
  organización», «responsables de proceso» y «Dirección» son roles del cliente:
  el aviso va a `contactos` con su `puesto`, que existe desde `F01·B1`.

## F04·B4 — Cron de vencimientos  ✅ *código listo, 9 sep 2026*

- `/api/cron/diario` (Vercel Cron): recorre las acciones y dispara los avisos.
  Toda la lógica vive en la RPC `correr_avisos_programados()`; la ruta sólo hace
  el fan-out de push. Y va con `revoke`: **un usuario no la puede disparar**.
- `/api/cron/resumen`: el digest de la mañana. ⚠️ **No escribe en
  `notificaciones`** — es efímero: se empuja y se olvida. Y **si no tienes nada,
  no se manda**: un resumen que dice «nada» todos los días es el que hace que se
  desactiven las notificaciones.
- ⚠️ **El plan Hobby de Vercel permite exactamente dos crons**, y `vercel.json`
  los declara. El «Estado de las NC» bimestral de `P-SG-08` **no es un tercero**:
  se cuelga del diario con su comprobación de fecha dentro de la RPC.
- ⚠️ **`clave_evento` hace idempotente al cron.** Sin ella, «vence en 3» se
  mandaría el día 12, el 13 y el 14. Comprobado: correr el cron tres veces no
  manda tres avisos.
- Los avisos son **a 7, 3 y 1 día**, y la vencida **una sola vez, el día que
  vence**. Repetirla a diario la silencia, y con ella las que sí importaban.

### Criterio de cierre — Fase 04

> Se levanta un hallazgo de NC mayor y se le asigna acción correctiva con fecha a
> 15 días. El responsable **recibe la notificación en su teléfono**. A los 12 días
> le llega el aviso de "vence en 3". Cierra la acción sin verificación de eficacia
> y **la app no lo deja**. Verifica, adjunta la evidencia, y el hallazgo pasa a
> cerrado con su rastro completo en la bitácora.

### Tareas del dueño — Fase 04

`E00` ✅ **HECHA** (7 sep 2026): `20260902120000_fuente_de_no_conformidad.sql`
aplicada, después de `20260831120000`. Las quince migraciones están en `local =
remote`. ⚠️ **Lo que quedó fuera y va en la migración de `B1`**: los huecos 15 y
17–19 del catálogo —los cuatro valores que faltan en `fuente_nc`,
`hallazgos.nc_origen_id`, `hallazgos.aceptada` y las tres columnas de `acciones`—.
Y el hueco 16, el folio `AC-FA-01-25`, que **es decisión del dueño y caduca en
cuanto `B1` tenga pantalla**. `E01` Generar las llaves VAPID y cargarlas en Vercel.
`E02` Definir `CRON_SECRET`. `E03` ✅ **Decidido el 2 sep 2026: días HÁBILES**, como
dice `P-SG-03` §5.5 — 15 / 30 / 60 / 90 para NC mayor, NC menor, observación y
oportunidad de mejora. `E04` **Declarar la app en producción** y migrar al equipo.

---

# FASE 05 · Cumplimiento normativo y capacitación

> **3 semanas.** Puede solaparse con la Fase 06.
> Es el servicio que más urgencia genera en el cliente: aquí hay multas de por medio.

## F05·B1 — Matriz de obligaciones y evaluación de cumplimiento  ✅ *código listo y migración aplicada, 22 sep 2026*

> ⚠️ Lo que cambió al implementarlo —`aplica` nullable, la RPC que no decide,
> el informe de levantamiento aplazado— está en `docs/13` §0 y manda sobre esta
> lista.

> ⚠️ **REESCRITO EL 22 SEP 2026** con el catálogo del cliente 02 delante.
> 📋 **Especificación completa para implementar:**
> [`13_ESPECIFICACION_F05_B1_B2.md`](13_ESPECIFICACION_F05_B1_B2.md).

**Tres decisiones del dueño fijan el bloque y no se vuelven a discutir:**
**una sola tabla** (`org_noms` y la matriz de obligaciones son la misma),
**área nullable**, y **`tipo` editable** (catálogo, no CHECK).

- ⚠️ **La biblioteca la construye el usuario.** `noms`, `nom_requisitos`,
  `obligacion_tipos` y `cursos` **nacen vacías**, como `normas` (regla 12): pedir
  el catálogo completo es pedir un año de trabajo antes de usar la app, y un
  catálogo sembrado nace viejo —la NOM-035 cambió, la NOM-037 es de 2023—. Alta,
  edición y baja desde la pantalla. **`F01` del dueño dejó de bloquear.**
- ⚠️ **NO se evalúan numerales, se evalúan ELEMENTOS.** El formato real de Summit
  —«Extintores», «Comisión de seguridad e higiene», «Carpeta normativa»— cuelga
  cada elemento de su NOM. Es la diferencia entre auditar un papel y auditar una
  planta, y decide que **`B1` sea pantalla de campo, no de escritorio**.
- `obligaciones`: la matriz, con `aplica` + **justificación obligatoria en ambos
  sentidos**, responsable, **el documento del SGI que la controla**, evidencia
  esperada y cadencia de verificación.
- Evaluación por elemento: `cumple · parcial · no_cumple · en_proceso ·
  sin_evaluar`, ⚠️ **con observación obligatoria cuando es `parcial`**.
- `generar_obligaciones_de_nom()` instancia la plantilla en el cliente —
  **idempotente y sin pisar lo ya evaluado**, como `generar_lista_verificacion()`.
- Semáforo por NOM y por sitio, **calculado en memoria**.
- ⚠️ **Precarga obligatoria.** Sin «Descargar para trabajar sin señal», en la
  planta la pantalla sale vacía y el consultor ya está en un sótano cuando lo
  nota. Siete piezas.
- ⚠️ **El CUÁNDO lo manda el teléfono** (`evaluado_en`), **el QUIÉN el servidor**.
  Regla de fechas de la Fase 03, acción de campo.
- ✅ **`sitios.num_trabajadores` ya existe** y es lo que hace evaluable la
  condición de la NOM-035 («de 16 a 50 trabajadores»). La app **propone**, la
  persona decide, y **se guarda lo decidido**.
- ✅ **La metodología de riesgo ocupacional ya está especificada**: la Matriz
  IPERC del cliente 01 (`P-SG-04` §5.4) y, por encima, la escala unificada 5×5 de
  [`SGI-F-CA-23`](formatos_informeAuditorias/SGI-F-CA-23_matriz_de_riesgos.md),
  que es **Fase 02**. De ahí `B1` sólo toma el **requisito legal por peligro**.

## F05·B2 — Vencimientos  ✅ *código listo, 23 sep 2026 · migración `F00b` por aplicar*

La pantalla que evita una clausura.

- ⚠️ **Una fila por EMISIÓN, y renovar no reescribe** (23 sep 2026, migración
  `20260923120000_renovacion_de_vencimientos.sql`). Reescribir la fila dejaba sin
  avisos el ciclo nuevo —la `clave_evento` del cron lleva el id— y borraba el
  estudio anterior con su PDF; dar de alta otra dejaba la vieja en rojo para
  siempre. La emisión nueva lleva `renueva_id` y la base marca la anterior como
  `renovado` en la misma escritura. Mismo patrón que `documento_versiones`.
- La pestaña **Vencimientos** de `/cumplimiento`: críticos por defecto, lista y
  vista **por mes**, filtros en memoria, adjunto del dictamen con la
  **advertencia de datos personales** (decisión 6, hueco 42).
- ⚠️ **Una sola clave para toda la cartera** (`cumplimiento.vencimientos()`),
  compartida con el widget: el tablero no estrena clave.

- `vencimientos`: todo lo que caduca — estudios (ruido, iluminación, térmicas,
  psicosocial), dictámenes (eléctrico, estructural), licencias (ambiental, de
  funcionamiento, uso de suelo), recargas de extintores, mantenimientos,
  exámenes médicos, capacitaciones obligatorias. ⚠️ **Y lo que el catálogo real
  enseñó que también cabe**: licencias de software y poderes notariales — por eso
  el tipo es editable y la tabla genérica.
- ⚠️ **No es la misma tabla que `obligaciones`.** Una obligación es permanente y
  se verifica con una cadencia; un vencimiento es una cosa concreta que caduca.
  Una obligación genera cero, uno o muchos.
- Cada uno con emisión, vigencia, **vencimiento calculado y guardado**, documento
  asociado y responsable.
- ⚠️ Estas fechas son columnas `date`. Formatearlas con `new Date()` las corre un
  día en México — y aquí un día decide si algo está vencido. Ver CLAUDE.md.
- Calendario de obligaciones + aviso a **90 / 60 / 30 / 7 días**.
  ⚠️ **Cambió de 90/30/7 el 22 sep 2026**: el único documento que lo tabula
  —`SGI-P-TI-01` §5.17.3— dice «alertas a 90, 60 y 30 días». **Gana el formato
  sobre la prosa del plan**, precedente de `D06`; el de 7 días se conserva como
  último recordatorio de Summit.
- ⚠️ **NO hay un tercer cron.** El plan Hobby de Vercel da dos y están ocupados:
  el barrido se cuelga de `correr_avisos_programados()`, como el «Estado de las
  NC» bimestral. Categoría `obligacion_proxima`, **ya en el CHECK aplicado**, con
  `clave_evento` para que correr el cron tres veces no mande tres avisos.
- ⚠️ **Lo vencido avisa UNA VEZ, el día que vence.** Un aviso que se repite se
  silencia, y con él los que sí importaban.
- ⚠️ **Conecta `vencimientos_criticos`, el último placeholder del tablero, en el
  mismo commit.**

## F05·B3 — Capacitación  ✅ *código listo, 23 sep 2026 · migración `F00c` por aplicar*

> 📋 **Lo construido está en [`14_ESPECIFICACION_F05_B3.md`](14_ESPECIFICACION_F05_B3.md)**
> y manda sobre esta lista: instructor externo en texto, catálogo de
> proveedores con su registro STPS, solicitud genérica en CSV y DC-3 sólo
> registrado.

- `cursos`: catálogo de la firma — los de normatividad STPS (NOM-002, 009, 017,
  018, 019, 022, 029, 033, 035, 036) y los de brigadas (montacargas, incendios,
  búsqueda y rescate, extintores, primeros auxilios, multibrigadas, plataformas
  de elevación).
- `dnc`: detección de necesidades y programa anual de capacitación por cliente.
- `sesiones`: cada curso impartido — fecha, instructor, sede, duración, temario.
- `asistentes`: quién asistió, con su calificación y su asistencia.
- ⚠️ **Constancias DC-3: se REGISTRAN, no se generan** (`F03` resuelta el 23
  sep 2026). **Summit no emite DC-3**: lo expide un **agente capacitador
  externo** que Summit contrata. La app guarda, por asistente, el **folio y el
  PDF** que manda el externo, enseña **quién no tiene todavía la suya**, y
  prepara **los datos que el externo necesita para expedirlas** —lo que hoy se
  le manda a mano—. Sin formato oficial, sin registro STPS de la firma, sin
  bucket `constancias`: el PDF es evidencia y va a `evidencias`.

### Criterio de cierre — Fase 05

> Para un cliente se dan de alta sus NOMs en la biblioteca con sus elementos
> verificables, se genera la matriz para un sitio con sus áreas, **se evalúa
> caminando y en modo avión**, la cola sincroniza al recuperar señal y sale el
> semáforo. Se registran sus 6 estudios de higiene con sus vigencias y **la app
> avisa 90 días antes** de que venza el de ruido. Se imparte un curso de brigada
> de incendios a 20 personas, **la app arma en un clic la lista que se le manda
> al agente capacitador externo**, y cuando llegan sus 20 DC-3 se registran con
> folio y PDF — y la app dice cuáles faltan.

✅ **Ya nada está bloqueado** (23 sep 2026). `B1` y `B2` están escritos y
aplicados; `B3` se construye entero, y cambió de forma con la respuesta de `F03`:
**registrar** constancias, no **generarlas**.

### Tareas del dueño — Fase 05

⚠️ **Reescritas el 22 sep 2026. Desde el 23 sep, ninguna bloquea.**
`F01` y `F02` **dejaron de ser entregas de archivo**: las bibliotecas de NOMs y de
cursos las captura el socio en la app, poco a poco. Se arranca con **las ocho
NOMs ya procesadas** del levantamiento del cliente 02 (001, 002, 019, 025, 026,
030, 035 y 037-STPS).
✅ **`F03` se resolvió el 23 sep 2026: Summit NO emite DC-3**, los contrata a un
agente capacitador externo. Ya no hacen falta el número de registro, el formato
vigente ni los catálogos STPS. Quedan cuatro preguntas que afinan B3 sin
bloquearlo (`docs/09` · `F03`).

---

# FASE 06 · Cuentas de cliente y administración

> **4 semanas** (26 dic 2026 – 22 ene 2027). `B1` y la bitácora de `B5` empiezan el 26 dic, sin esperar
> a Summit; las sesiones son del 4 al 8 de enero, la pantalla y los reportes hasta el 15, y los pilotos hasta el 22.
> Es la fase que le abre la puerta al cliente **sin que vea lo de otro**.

⚠️ **Replanteada el 26 dic 2026** (decisión del dueño). Summit pidió una
plataforma donde cada empresa lleve su propio sistema: el correo y el documento de
producto están en `summitSphere/documentos/modulo_clientes/` (fuera de este repositorio). La 06 se queda con **el acceso y la
seguridad**; el producto es la **Fase 09**. Lo que cambió:

- **Portal por enlace `/portal/[token]` → cuentas con correo y contraseña.** Queda
  resuelta la `D14` de TW-CESARROEL: es **con cuenta**.
- **Metas, embudo, finanzas y CFDI se posponen** (ver «Lo que se aplaza»).
- **El acta de revisión por la dirección pasa a `F09·B5`**: necesita los objetivos.

✅ Los demás documentos y `CLAUDE.md` ya describen las cuentas (26 dic 2026). Si alguno
todavía habla del portal por enlace, mandan este plan y `docs/15`.

## F06·B1 — Acceso seguro del cliente

⚠️ **Va primero y completo. Ninguna persona de un cliente recibe cuenta antes.**

**Se construye ya, con las propuestas de `docs/15` §3** (`POR-1` a `POR-6` y `POR-9`). En la duda, lo
más cerrado. Lo que Summit cambie en las sesiones del 4 al 8 de enero se ajusta antes de `B2`.

- **Permisos por rol, impuestos en la base.** Hoy `puedo_editar_org()` sólo mira
  el `papel` de la asignación, no el rol: un usuario `cliente` asignado con un papel
  distinto de `lectura` **podría editar su expediente**. Se cierra aquí.
- **Roles del cliente.** La estructura admite los del documento de producto; en
  esta fase se encienden **administrador, responsable del sistema y colaborador**.
  Dueño de proceso y auditores llegan en la 09, con las pantallas que usan.
- **Lista blanca, no filtro.** El cliente ve lo que se decidió enseñar (`G02`).
  Lo interno de la firma —montos, tareas de método, bitácora del proyecto,
  plantillas— no sale aunque sea de su organización.
- **Privacidad frente a Summit.** Hoy el `socio` ve toda la cartera. Se distingue
  la empresa **de consultoría** (Summit lleva su expediente) de la **de plataforma**
  (lo lleva ella): en la segunda, Summit entra sólo con **soporte autorizado**, con
  vencimiento y registro.
- **Corte al convertir** ✅ *`20261227160000`, aplicada el 28 dic 2026 (`G09`)*. Cuando
  una empresa pasa a plataforma, dejan de servir las contraseñas, sesiones, segundos factores y ligas
  anteriores de su gente: con ellos se podía entrar sin soporte. Y en todas las empresas queda **una sola forma
  de subir archivos**, la que usa la app: nadie deja una subida preparada para terminarla después (`docs/08` §4). ⚠️ Una empresa que ya tuvo administrador no admite otro después, ni con una cuenta nueva: **hasta
  `B2` no se convierte ninguna empresa que ya tenga cuentas**. El detalle, en `docs/08` §5.
- **Bitácora completa** ✅ *`20261227140000` y `20261227150000`, aplicadas el
  28 dic 2026*. Ningún rol de la app puede vaciar una tabla (`TRUNCATE`) ni ponerle un trigger,
  y ya se registran las que faltaban:
  - ⚠️ **`mediciones`**: quedó fuera a propósito en la Fase 02, para no llenar la bitácora de
    números. **Se revirtió** (26 dic 2026): corregir una medición **sobrescribía la anterior y
    no dejaba rastro**, y ese número decide si un indicador cumple. El ruido se resuelve con
    un filtro en la pantalla, no dejando de guardar.
  - Alcance, equipo y agenda de auditorías, `cambios_sgc_documentos`, y los catálogos
    `norma_clausulas` y `nom_requisitos`: un cambio que no cambia nada no deja renglón, para
    que importar no la llene.
  - **Siguen fuera, con motivo:** las respuestas y códigos de los cuestionarios, por el
    **anonimato**; los historiales, que ya son bitácora; y notificaciones y preferencias.
- **Respaldo de fotos y adjuntos**, que la copia diaria no incluye, y una restauración de
  prueba. Antes de que entre un piloto.
- **Quitar `portal` de las rutas públicas** del `matcher` de `src/proxy.ts`. Quedó reservado para el
  portal por enlace: cualquier pantalla que se cree ahí nacería **sin pedir sesión**.
- **Prueba de aislamiento automática** en `rls-check.yml`: dos empresas, todos los
  roles, tablas, Storage y RPC. Ninguna lee ni escribe en la otra.

## F06·B2 — La pantalla del cliente

- Entra con su cuenta y ve sólo su empresa: avance por norma, hallazgos,
  vencimientos, calendario y documentos aprobados, según `G02`.
- **Sube evidencia** de una acción; el responsable de Summit recibe el aviso.
- El administrador de la empresa da de alta y de baja a **su** gente.
- ⚠️ **Recuperar el acceso después de convertir. Requisito antes de convertir la primera empresa que ya
  tenga cuentas:** su gente queda sin forma de entrar (`B1`, «Corte al convertir»). Cada quien pone su
  contraseña **sin que Summit la conozca**, y antes confirma que el correo de acceso es suyo: Summit pudo
  haberlo cambiado. Quien levante el corte vuelve a borrar sesiones, factores y ligas en la misma transacción,
  y no acepta un token emitido antes.
- **Requisitos que deja el corte** (`docs/08` §5):
  - Al nombrar al primer administrador, borrar sus segundos factores, sesiones y ligas anteriores.
  - Poder nombrar a otro administrador cuando el anterior quedó cortado, y rechazar **con su motivo** a una cuenta
    cortada. Hoy la acepta, y esa empresa se queda sin quien entre.
  - `motivoDePlataforma()` (`src/lib/api/usuarios.ts`) dice el motivo real. A un administrador cortado hoy le dice
    que «todavía no activa su segundo factor», y no puede activarlo.
  - Quitar los teléfonos de aviso (`push_suscripciones`) registrados antes del corte.
  - No reutilizar rutas de archivos: una liga de lectura anterior enseña lo que haya en esa ruta.
  - Al abrir Storage a la gente de la empresa, `impedir_archivo_de_plataforma()` deja pasar a quien sí puede
    escribir en ella, y a nadie más. Sólo existe la subida normal (`.upload()`): ni ligas de subida ni subidas por
    partes.
- **Dos detalles de la cola de fotos:** el motivo de una foto rechazada porque la empresa ya se convirtió sale en
  inglés; y, al recargar sin señal, la foto pendiente pierde su etiqueta «Por subir» en la ficha del hallazgo
  (`PanelAdjuntos.tsx`). La foto no se pierde.
- Aviso de privacidad al entrar por primera vez.
- Los cuestionarios e informes NOM-035 se pueden montar aquí después: ya cuelgan
  de `org_id`.

## F06·B3 — Reportes de la firma

- Imprimibles que faltan: informe de avance, matriz de requisitos, lista maestra de
  documentos, matriz de aplicabilidad NOM, plan de acción e **informe de
  levantamiento STPS** (pendiente de F05·B1). Con la identidad de Summit. Lo que
  falta de cada uno, en [`15_INSUMOS_FASE_06.md`](15_INSUMOS_FASE_06.md) §2.
- ⚠️ **La constancia DC-3 no está en la lista**: Summit no la emite (`F03`, 23 sep
  2026). El documento de producto dice lo contrario; se aclara en `POR-10`.

⚠️ En los textos anteriores al 26 dic 2026, «`F06·B1`» es el portal, «`F06·B2`» los
reportes y «`F06·B3`» la administración, que ahora es `F06·B5`.

## F06·B4 — Buscador global  ✅ *código listo y migración `G00` aplicada, 23 sep 2026*

Vista `indice_busqueda_global` + RPC `buscar_global` sobre organizaciones,
proyectos, documentos, hallazgos, acciones y obligaciones. Por **prefijo**
(`'calibr':*`), porque se teclea a medias palabras. Vive en la Navbar.

- ⚠️ **Siete fuentes, no seis: se sumaron las auditorías.** Lo primero que se
  teclea es un folio `AUD-2026-014`, y sin ellas el buscador encontraba sus
  hallazgos pero no la auditoría.
- ⚠️ **Sin señal sigue buscando**, en las listas que ya están en la caché
  (`buscarEnCache()`), con la misma regla de prefijos, y lo dice. Es la regla 7
  del offline llevada al buscador: una búsqueda que sólo va al servidor sale
  vacía en el sótano, y eso se lee como datos perdidos.
- **También encuentra las pantallas**: en el teléfono, Sistemas, Capacitación y
  Admin no caben en la barra inferior.
- Los resultados abren la ficha en su pantalla: se añadieron `?hallazgo=`,
  `?accion=` y `?obligacion=`, que no existían. Sin rutas nuevas (§2.1).
- ⚠️ **Los signos se vuelven espacios antes del `to_tsvector`**: el analizador de
  Postgres leía `AUD-2026-001` como `aud` y los enteros negativos `-2026` y
  `-001`, y ningún folio casaba. Lo destapó la prueba en Docker.

## F06·B5 — Administración de la firma

- **Usuarios** ✅ *código listo, 23 sep 2026*: alta con **contraseña temporal**
  que la persona cambia al entrar (decisión del dueño), roles, reseteo y baja.
  Va por `/api/users` con `service_role` porque toca `auth.users`, y **la baja
  bloquea la cuenta en `auth`**: `activo = false` a secas no le cerraba la puerta
  a un consultor. Desde `F06·B1` (`20261227120000`) `mis_organizaciones()` también mira
  `activo`; el bloqueo en `auth` se queda, porque es el que impide entrar. La asignación a
  organizaciones **se queda en la pestaña Equipo** del expediente.
- **Configuración** ✅ *código listo, 23 sep 2026*: datos de la firma, **logotipo
  incrustado** (un `data:` dentro de la fila, para que el membrete salga sin
  señal) y **plazos por defecto conectados**: el formulario del hallazgo propone
  la fecha compromiso con días hábiles y el calendario de la LFT, más los
  festivos que añada la firma. ⚠️ **Los módulos encendidos NO se pintaron**:
  ninguno de los cuatro existe en el código todavía, y cuatro casillas que no
  encienden nada son un interruptor muerto (regla 11). Cada casilla llega con
  su módulo.
- **Bitácora** 🔨 *construida el 28 dic 2026; falta aplicar `20261228120000_bitacora_legible.sql`*:
  `/admin?tab=bitacora`, **sólo el socio**. La base devuelve lo que cambió con `bitacora_legible()` y
  `src/lib/bitacora/` lo dice en una frase. Mediciones e inicios de sesión, ocultos de entrada (`BIT-1`). No se
  guarda en el teléfono: sin señal lo dice. Fuera: exportar y abrirla a otros roles (`BIT-2`).

### Criterio de cierre — Fase 06

> Una persona de cada uno de los **2 pilotos** entra desde su teléfono con su
> cuenta, ve el estado de su empresa y sube la foto de un registro. En la app de
> Summit, esa foto aparece adjunta a la acción y la bitácora dice **quién** la subió.
> **Ninguna de las dos encuentra nada de la otra empresa**, ni buscándolo por folio
> ni abriendo su dirección directa, y la prueba automática lo confirma.

### Tareas del dueño — Fase 06

El detalle, en [`09_TAREAS_DEL_DUENO.md`](09_TAREAS_DEL_DUENO.md) y
[`15_INSUMOS_FASE_06.md`](15_INSUMOS_FASE_06.md).

`G00` ✅ Migración del buscador. `G01` Reportes: dos documentos y sus decisiones.
`G02` Decidir qué ve y qué hace cada rol del cliente. `G04` Revisar la configuración
de la firma. `G06` Las cuatro sesiones. `G07` Los datos de los 2 pilotos.
`G08` Segundo factor de todo el personal, antes de la primera empresa de plataforma.
`G09` Aplicar el corte de accesos, con su consulta previa.
`J04` Aviso de privacidad y contrato de datos, **antes de que entre un piloto**.
`G03` (facturación) y `G05` (comercial y finanzas): ⏸️ **pospuestas**.

---

# FASE 09 · Plataforma ISO 9001

> **7 semanas** (23 ene – 12 mar 2027): cuatro de construcción y tres con el piloto. **Va después de
> la 06 y antes de la 07.** La empresa deja de mirar su sistema y empieza a
> **llevarlo ella**, de la cláusula 4 a la 10.

Fuente: `summitSphere/documentos/modulo_clientes/` (fuera de este repositorio) (documento de producto del 8 dic 2026 y correo del
director). Es **el mismo código y la misma base** que SummitApp, no una app nueva:
de sus 14 historias, 5 ya existen para el personal de Summit, 4 están a medias y 5
faltan.

**La regla que gobierna la fase:** cada registro sabe de dónde viene. Una plantilla
es un **formulario con campos**, no un archivo de Word; sólo política, alcance,
procedimientos y manuales son texto libre.

## F09·B0 — Mudanza de repositorio y despliegue

Se planea aparte, con el dueño. ⚠️ **Va antes de que un piloto cargue su sistema
real**, para no mudar datos vivos. Alcanza a GitHub, Vercel, variables, crons,
dominio, respaldos y workflows.

## F09·B1 — La base: norma 2026 y correspondencias

- **ISO 9001:2026 como norma nueva** (decisión del dueño, 26 dic 2026). ⚠️ **No
  reemplaza a la 2015**: hay requisitos, auditorías y hallazgos que pueden citarla.
  Entra por el importador, con **redacción propia de Summit** (regla 12, `J01`).
- **Tabla de correspondencia**: un registro ↔ varias cláusulas de varias normas. Hoy
  sólo existe para documentos (`documento_clausulas`); se extiende a riesgos,
  objetivos, indicadores, procesos y demás. Agregar una norma empieza por cargar su
  catálogo; **sus funciones propias sí se programan** (ver «Después del MVP»).
- **Qué contrató cada empresa** 🆕: normas y módulos activos, número de usuarios editores
  y estado de la cuenta (prueba con fecha de término, activa o suspendida). Lo no
  contratado no se pinta ni se consulta. ⚠️ **Suspender no borra**: la empresa puede leer y
  exportar. Se activa a mano; el cobro automático no entra. Resuelve el hueco 39.
- **Varias plantas** 🆕: procesos, riesgos, indicadores y documentos ganan planta
  **opcional**; vacía significa «toda la empresa». Los sitios ya existen, y ya los usan
  auditorías, hallazgos, obligaciones, vencimientos y capacitación. El permiso sigue
  siendo por empresa mientras Summit no decida otra cosa (`POR-5`).

## F09·B2 — La cadena completa

- **Contexto** (4.1, FODA o PESTEL) y **partes interesadas** (4.2).
- **Riesgos** (6.1) ligados a la cuestión o parte que los origina, con acciones de
  verdad en vez del campo de texto `plan`.
- **Objetivos** (6.2) ligados a riesgos, y cada **indicador** a su objetivo.
- Un indicador fuera de meta **propone** una acción correctiva que regresa al riesgo.
- **Vista de la cadena**: parte interesada → riesgo → objetivo → indicador.
- ⚠️ Los riesgos e indicadores ya capturados no tienen origen: se conservan y se
  marcan «sin origen»; no se inventa uno.

## F09·B3 — Plantillas y alta guiada

- La empresa se da de alta, elige ISO 9001 y recibe las plantillas del núcleo, cada
  una con ejemplo y guía corta de qué revisa el auditor.
- Plantillas versionadas: la empresa copia y adapta la suya.
- **Política** con aprobación y **acuse de lectura**, igual que cualquier documento.
- **Matriz de roles y responsabilidades** (5.3) 🆕, ligada a puestos y procesos.

## F09·B4 — Operación

- Puestos y **matriz de competencias** (7.2), plan de comunicación (7.4),
  **proveedores** (8.4), salidas no conformes (8.7) y satisfacción del cliente (9.1.2).
- Se encienden los roles **dueño de proceso** y **auditor interno**.

## F09·B5 — Evaluación y revisión

- **Acta de revisión por la dirección** (9.3) armada con los datos del periodo.
- **Firma del acta** 🆕 (historia 12): la dirección la aprueba con **su propia cuenta** y
  quedan su nombre, la fecha y la **versión aprobada**, que ya no se modifica; un cambio
  posterior es una versión nueva. ⚠️ **No es una firma Part 11** ni se anuncia como tal.
- **Recordatorio de eficacia** a los 90 días. La fecha ya se guarda; falta el aviso,
  que se cuelga del cron diario.
- **Auditor externo invitado**: sólo lectura, con acceso que vence solo.
- **Exportación** 🆕: PDF de **cualquier registro** y Excel de **cualquier tabla**, con una
  pieza común y no pantalla por pantalla. Sale sólo lo que esa persona puede ver.
- **Avisos por correo** 🆕, además de la notificación: vencimientos, acciones y documentos
  por leer. Respeta las preferencias que ya existen y se cuelga del cron diario. ⚠️ Necesita
  un servicio de envío (`J06`) y nunca lleva datos del expediente: sólo el aviso y el enlace.
- **Entrega del expediente** 🆕: una empresa de consultoría pasa a llevar su sistema sin
  volver a capturarlo. Desde ahí, Summit entra sólo con soporte autorizado (`F06·B1`).

### Criterio de cierre — Fase 09

> Una empresa piloto real carga su sistema **ISO 9001:2026** completo y pasa una
> auditoría interna simulada **usando sólo lo que la plataforma genera**, sin Word ni
> Excel por fuera.

### Lo que NO entra en la Fase 09

Cobro automático de suscripciones con CFDI, los módulos de «Después del MVP», Plan
Consultor, inicio de sesión con Microsoft o Google, Moodle, WhatsApp y API pública. Se
deciden cuando los pilotos validen el producto.

⚠️ **Por aclarar con Summit** (`ISO-6`): diseño y desarrollo (8.3) y liberación de producto
(8.6). El documento de producto los pone en el núcleo, pero no en sus plantillas ni en sus
historias. **Hoy no están en el alcance**; si un piloto los necesita, se suman y crece.

### Después del MVP — los módulos que siguen

Todos usan el mismo núcleo. **Sin fecha**: ningún módulo se construye sin clientes pagando
la fase anterior, como pide la hoja de ruta de Summit. El orden es propuesta nuestra (`ISO-7`).

| # | Módulo | Qué hay que construir |
|---|---|---|
| 1 | **Cumplimiento STPS**, la puerta de entrada; se contrata también solo | Cuestionario de alta, expediente para inspección, EPP, comisión mixta, permisos de trabajo, exámenes médicos por puesto y PASST. **Lo demás ya existe** (Fase 05 y cuestionarios NOM-035) |
| 2 | **ISO 45001** | Identificación de peligros, incidentes y accidentes; el incumplimiento de una NOM entra como riesgo |
| 3 | **ISO 14001** | Aspectos e impactos, residuos, emisiones y emergencias |
| 4 | **ISO/IEC 27001** | Inventario de activos y Declaración de Aplicabilidad |
| 5 | **ISO 37301 y 37001** | Debida diligencia, regalos, conflictos de interés y canal de denuncias (tabla propia, ver `docs/16`, tema 8) |
| 6 | **ISO/IEC 42001** | Inventario de sistemas de IA y evaluación de impacto |
| 7 | **Dispositivos médicos** | Expediente del dispositivo, ISO 14971, firmas Part 11 y validación |
| 8 | **Sectoriales** | IATF 16949, ISO 22000, 50001, 14064 y 22301 |

**Cursos y consultoría**, justo después del piloto: entregar a los participantes de un curso
su empresa en prueba por 60 días, empezando **con un solo grupo**. Después, el Plan Consultor
y la conexión con Moodle para que las DC-3 lleguen solas.

### Tareas del dueño — Fase 09

`J00` Mudanza de repositorio y despliegue. `J01` Catálogo ISO 9001:2026 redactado
por Summit. `J02` Contenido de las plantillas. `J03` El sistema actual de cada
piloto. `J05` Acordar la auditoría simulada. `J06` Elegir el servicio de correo. (`J04` se resuelve en la Fase 06.)

---

# FASE 07 · Asistente

> **Va después de la Fase 09.** · **3 semanas**, con Semana Santa en medio. Aquí aterrizan los **Módulos B y C** del plan de automatización.
> Módulo **apagado de fábrica**. Detalle completo en
> [`07_ASISTENTE_Y_AUTOMATIZACION.md`](07_ASISTENTE_Y_AUTOMATIZACION.md).

**La regla que gobierna toda la fase:** el asistente **propone**, una persona
**confirma**. Ninguna escritura llega a la base sin pasar por una pantalla de
confirmación tipada. Un hallazgo firmado por un modelo no vale ante un organismo
certificador.

## F07·T1 — La espina

El camino que todo lo demás reutiliza:

```
entrada (foto · PDF · audio · texto)
      → interpretación del modelo
      → PROPUESTA TIPADA (validada con Zod)
      → pantalla de confirmación
      → offlineWrite  ← la misma escritura de siempre
      → traza en asistente_trazas
```

Más el tope de uso por organización y la oficina `/asistente` con sus pestañas.

## F07·T2 — Biblioteca normativa

- PDF (norma, NOM, reglamento interno del cliente) → markdown consultable **sin
  señal**, con conversión por lotes reanudable.
- Troceado **por cláusula**, no por número de caracteres: la unidad de la norma es
  la cláusula y una cita partida a la mitad no sirve como evidencia.
- Bucket privado por organización. ⚠️ CLAUDE.md regla 12.

## F07·T3 — Búsqueda con cita (Módulo B)

- `pgvector` en Supabase + búsqueda híbrida (semántica + texto completo) fundida
  por **RRF**.
- **Token Diet**: las cláusulas se guardan además en forma condensada
  clave-valor (`[ISO9001|8.5.1|Ctrl_Produccion|Req:Info_Documentada,Monitoreo,Competencia]`)
  para que el prompt lleve cientos de tokens, no miles. Objetivo del plan
  original: **−85% de tokens de entrada**.
- **Toda respuesta cita cláusula y documento.** Sin cita, no se muestra.

## F07·T4 — Informes

Herramientas tipadas cuyo cruce vive **en SQL**, no en el prompt. Tres para
empezar: estado del sistema de un cliente, desempeño de auditorías del periodo,
y rentabilidad de un proyecto. Se releen sin regenerar.

## F07·T5 — Chat, memoria e instrucciones

- Chat con herramientas de **lectura** sobre los siete dominios, todas filtradas
  por el rol y las organizaciones de quien pregunta.
- Chat con herramientas de **escritura**, cada una con su pantalla de
  confirmación: hallazgo, acción, documento, obligación, sesión de capacitación.
- Memoria de la firma e instrucciones editables **sólo por el socio**.
- Se pregunta por texto **o por voz** (dictado + transcripción).

## F07·T6 — Evidencia multimodal (Módulo C)

- Foto o PDF de un registro firmado → el modelo lo compara contra el requisito de
  la cláusula → veredicto `PASS` / `FAIL` + motivo.
- **Salida al flujo normal**: un `FAIL` propone un hallazgo; un `PASS` propone
  marcar el requisito como evidenciado. Ambos pasan por confirmación.
- Procesamiento **efímero**: el archivo va de Storage a memoria y a la API, y se
  libera. No toca disco.

## F07·T7 — Generación de documentos (Módulo B)

- Procedimiento / manual / política redactado en **markdown estricto**, con el
  contexto operativo del cliente y la cláusula condensada.
- Transpilador propio **Markdown → OpenXML** (RegEx, sin `pandoc` ni `docx.js`)
  que inyecta en `word/document.xml` de la plantilla de Summit y recomprime.
- **Trazabilidad**: el `.md` se commitea al repositorio de expedientes por la API
  de GitHub **antes** de liberar el `.docx`.

### Criterio de cierre — Fase 07

> El consultor sube el PDF de la NOM-035 a la biblioteca. Pregunta *"¿qué me falta
> para cumplir la 035 en la planta de Toluca?"* y el asistente responde citando
> cláusula y documento, marcando lo que no tiene evidencia. Le manda la foto de un
> cuestionario aplicado y el asistente dice `PASS` con el motivo. Le pide el
> procedimiento de identificación de factores de riesgo psicosocial y sale un
> `.docx` con la plantilla de Summit — y su `.md` queda commiteado en GitHub. **Y
> el consultor confirmó cada escritura antes de que ocurriera.**

### Tareas del dueño — Fase 07

`H01` Contratar y cargar `GEMINI_API_KEY` y `ANTHROPIC_API_KEY`. `H02` Crear el
bucket `biblioteca` y verificar que es privado. `H03` Aportar las plantillas
`.docx` maestras de Summit con sus estilos nombrados (`Heading1`, `Heading2`,
`ListParagraph`). `H04` Crear el PAT de GitHub para el repo de expedientes. `H05`
⚠️ **Reindexar cada vez que se corrija el texto de una norma** — si no, la
búsqueda sigue citando el párrafo viejo.

---

# FASE 08 · Automatización externa

> **2 semanas.** ⚠️ Depende del permiso de Microsoft de cada cliente (`I01`). El **Módulo A** completo y el cierre del **Módulo C**.
> Módulo **apagado de fábrica**. Es la fase que convierte la app en un sistema
> desatendido.

## F08·B1 — Puente con Microsoft Graph

- Registro de aplicación **Daemon** en Azure Entra ID, flujo
  `client_credentials`, token en caché hasta su expiración.
- Permisos: `OnlineMeetings.Read.All`, `Tasks.ReadWrite`, `Calendars.ReadWrite`,
  `Mail.ReadWrite`, `Mail.Send`.
- Endpoint `/api/graph/webhook` que responde el `validationToken` en texto plano
  y valida el `clientState` en cada notificación.
- ⚠️ **Las suscripciones de Graph expiran en menos de 72 horas.** La renovación se
  cuelga del cron diario existente — no hay un tercer cron en el plan Hobby.

## F08·B2 — De la reunión a las tareas

- Transcripción de Teams → limpieza de metadatos → modelo con instrucción estricta
  de devolver **JSON puro** (sin ```` ```json ````) → tareas, responsables, fechas
  y cláusula relacionada.
- Inyección en MS Planner / To Do / Outlook Calendar del cliente **y** creación de
  las acciones equivalentes en SummitApp.
- ⚠️ Aquí también manda la regla: **el consultor revisa y confirma** el lote de
  tareas antes de que se inyecten en el calendario de un cliente. Una reunión mal
  transcrita metiendo citas falsas en la agenda del director de planta es un
  incidente comercial.
- Objetivo del plan original: **< 45 segundos** desde el fin de la reunión.

## F08·B3 — Buzón de evidencia

- Webhook sobre `auditoria@summit-sphere.com` — notificaciones `created` en Inbox.
- Asunto con el folio (`#ACC-105`) → adjunto a memoria → evaluación multimodal
  (reutiliza F07·T6) → resultado.
- Procesamiento efímero, sin tocar disco.
- Objetivo del plan original: **< 2 minutos** por evidencia.

## F08·B4 — Motor de gamificación: Salud del SGC

Matemática pura, sin motor de reglas externo. Puntaje normalizado **0–1000** por
proceso y por organización.

- `otorgarPuntos(puntaje, complejidad)` — la evidencia entra a tiempo, sube.
- `calcularDecaimiento(puntaje, diasVencido)` — **decaimiento exponencial**
  `puntaje · e^(−λ·dias)`, con `λ = ln(2)/30` (a 30 días de retraso se pierde la
  mitad). Con piso en 0 y sin división por cero.
- Barrido nocturno colgado del cron diario.
- Se pinta en el portal del cliente y en el tablero de la firma. **Sin gráficas
  pesadas**: barras nativas y números absolutos.

## F08·B5 — Despachador de no conformidades

- `FAIL` → penaliza, redacta la notificación de no conformidad, **propone** cita
  de revisión en el calendario del responsable y del consultor.
- `PASS` → suma puntos, marca el requisito evidenciado, responde al cliente.
- ⚠️ **El correo saliente y la cita en el calendario de un cliente requieren
  confirmación de un consultor** por defecto. Existe un modo desatendido, y se
  enciende **por organización** cuando el cliente lo firma — no de fábrica.

### Criterio de cierre — Fase 08

> Termina la reunión de seguimiento en Teams. Antes de que el consultor llegue a
> su coche, tiene en la pantalla el lote de 7 tareas detectadas con su responsable
> y su fecha; confirma 6 y corrige 1; aparecen en el Planner del cliente. Al día
> siguiente el coordinador del cliente manda por correo la foto del registro de
> capacitación al buzón de evidencia con `#ACC-105` en el asunto; en menos de dos
> minutos la acción queda evidenciada y la Salud del SGC de su proceso sube. La
> acción que nadie atendió en 30 días perdió la mitad de su puntaje, y eso se ve
> en el portal.

### Tareas del dueño — Fase 08

`I01` Alta de la aplicación en Azure Entra ID y **consentimiento del
administrador** del tenant del cliente (es una gestión comercial, no técnica).
`I02` Crear el buzón `auditoria@summit-sphere.com`. `I03` Definir con Amara/Manuel
la fórmula final del Score de Calidad y sus pesos. `I04` Decidir por escrito qué
clientes entran a modo desatendido.

---

# Lo que se aplaza a propósito

Registrar esto evita que alguien lo "arregle" dentro de seis meses:

| Aplazado | Por qué | Cuándo se retoma |
|---|---|---|
| **Multi-idioma** | Toda la cartera es mexicana | Si entra un cliente internacional |
| **App nativa (iOS/Android)** | La PWA instalable cubre el caso de campo | Sólo si se necesita hardware que el navegador no da |
| **Firma electrónica avanzada (e.firma) en informes** | La firma con nombre + bitácora inmutable basta para auditoría interna | Si un organismo certificador la exige |
| **Integración con la Academia (LMS)** | Es otro producto, con su propio ciclo | Fase 10, si el LMS existe |
| **Metas, embudo y finanzas de la firma** | Salieron de la Fase 06 el 26 dic 2026: el documento de producto no los pide y no hay insumos de Summit | Cuando el dueño lo pida. Las preguntas siguen en `docs/15` §4 |
| **Facturación CFDI 4.0** | La firma factura hoy por otro medio. Con la plataforma cambia de sentido: serviría para **cobrar suscripciones** | Después de la Fase 09, con pilotos que quieran pagar. Hereda el módulo de JDM Built y sus trampas: cadena original desde el XSLT, `KeyInfo` con `RSAKeyValue` en cancelación, `customid` en el reintento, razón social sin régimen de capital |
| **Portal público por enlace** | Lo sustituyen las cuentas de cliente (F06·B1) | No se retoma, salvo decisión nueva |
| **Módulo médico y firmas 21 CFR Part 11** | Exige software validado; es lo más caro del documento de producto | Con ingresos del núcleo, o con un aliado |
| **Gráficas de librería (Recharts y similares)** | Barras nativas y números absolutos cargan más rápido y no rompen el bundle | ⚠️ **Revisado y confirmado** (30 ago 2026): el informe de F03·B5 tiene su sección «Gráficos de resultados» y aun así no entran — se generan en una planta sin señal, donde un chunk bajo demanda no está |
| **Modo desatendido general del Módulo C** | Un correo automático a un cliente es un riesgo comercial | Por organización, con acuerdo firmado |

---

# Riesgos del plan

| Riesgo | Impacto | Cómo se contiene |
|---|---|---|
| **El offline se subestima** | Fatal: sin él la Fase 03 no sirve y la app no se usa en campo | La capa offline se construye en la Fase 00, no cuando duele. El criterio de cierre de F03 es en modo avión |
| **Fuga entre organizaciones** | Fatal: pierde a un cliente y a la reputación de la firma | RLS cerrado desde la migración 1 + prueba explícita de aislamiento en cada criterio de cierre |
| **Una cuenta de cliente antes de `F06·B1`** | Fatal: hoy podría editar su expediente o ver datos internos | Ninguna cuenta de cliente hasta que pase la prueba de aislamiento |
| **La norma 2026 pisa a la 2015** | Alto: los hallazgos emitidos citarían otra cláusula | Se carga como norma nueva; la vieja no se toca |
| **El MVP crece antes de validarse** | Alto: meses de trabajo sin saber si se vende | «Lo que NO entra» de la Fase 09, y cierre con un piloto real |
| **El catálogo de cláusulas y NOMs no llega** | Bloquea las Fases 02, 03 y 05 | Es tarea del dueño `C01`/`F01`, con fecha. Se arranca con ISO 9001 y 45001 sembradas y se amplía |
| **El asistente escribe algo falso** | Grave: un hallazgo inventado destruye la credibilidad | Confirmación humana obligatoria, cita siempre visible, traza de todo |
| **Copiar texto de normas al repositorio** | Legal | CLAUDE.md regla 12, revisada en cada PR que toque `lib/normas/` |
| **El plan Hobby de Vercel se queda corto** | Medio: dos crons, límites de ejecución | Toda tarea programada se cuelga del cron diario. Si estorba, Pro cuesta menos que una hora de consultor |
| **Se construyen las Fases 07-08 antes que la 03** | Alto: un asistente sin datos que leer | El orden no es negociable. El asistente es útil **porque** hay tres años de auditorías dentro |
