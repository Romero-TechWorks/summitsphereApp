# 03 · Arquitectura

Las referencias **§X.Y** que aparecen en `CLAUDE.md` y en el resto de la
documentación apuntan a las secciones de este archivo.

---

## §1 · Stack

| Capa | Elección | Por qué |
|---|---|---|
| Framework | **Next.js 16** (App Router) | Servidor y cliente en un repo; Vercel despliega en cada push |
| Lenguaje | **TypeScript**, cero `any` | Los tipos salen del esquema de la base y atrapan los errores caros |
| Base de datos | **Supabase** (PostgreSQL 17) | Postgres real con RLS, Auth, Storage y `pgvector` en el mismo lugar |
| Estado servidor | **TanStack React Query 5** | Es la caché, y la caché es la fuente de verdad offline |
| Persistencia local | **IndexedDB** | Sobrevive al cierre de la app; `localStorage` no aguanta el volumen |
| PWA | **@ducanh2912/next-pwa** | Fork mantenido de `next-pwa`, con `customWorkerSrc` |
| Estilos | **Variables CSS + estilos inline**, Tailwind 4 sólo en `ui/` | §5 |
| Validación | **Zod 4** | Las propuestas del asistente se validan antes de tocar la base |
| Errores | **Sentry** | Los fallos de campo no se reportan solos |
| Arrastrar y soltar | **@dnd-kit** | Widgets del tablero y orden de la lista de verificación |

### Dependencias exactas (F00·B1)

```json
{
  "dependencies": {
    "@dnd-kit/core": "^6.3.1",
    "@dnd-kit/sortable": "^10.0.0",
    "@dnd-kit/utilities": "^3.2.2",
    "@ducanh2912/next-pwa": "^10.2.9",
    "@sentry/nextjs": "^10.66.0",
    "@supabase/ssr": "^0.10.2",
    "@supabase/supabase-js": "^2.104.0",
    "@tanstack/react-query": "^5.101.2",
    "next": "^16.2.6",
    "pdfjs-dist": "^5.7.284",
    "react": "19.2.4",
    "react-dom": "19.2.4",
    "web-push": "^3.6.7",
    "zod": "^4.3.6"
  },
  "devDependencies": {
    "@tailwindcss/postcss": "^4",
    "@types/node": "^20",
    "@types/react": "^19",
    "@types/react-dom": "^19",
    "@types/web-push": "^3.6.4",
    "eslint": "^9",
    "eslint-config-next": "16.2.4",
    "sharp": "^0.34.5",
    "supabase": "^2.109.1",
    "tailwindcss": "^4",
    "typescript": "^5"
  },
  "scripts": {
    "dev": "next dev -H 0.0.0.0 --webpack",
    "build": "next build --webpack",
    "start": "next start",
    "lint": "eslint"
  }
}
```

⚠️ **`--webpack` no se quita.** El fork de PWA no funciona con Turbopack en esta
versión.

---

## §2 · Estructura de carpetas

```
src/
  app/(auth)/           login · mfa
  app/(dashboard)/      todo lo que exige sesión
    page.tsx            tablero con widgets
    cartera/            organizaciones · proyectos · contactos
    cartera/[id]/       expediente de una organización
    sistemas/           documentos · requisitos · procesos · riesgos · indicadores
    auditorias/         programa · auditorías · hallazgos
    auditorias/[id]/    ejecución de una auditoría
    cumplimiento/       matriz NOM · obligaciones · dictámenes
    capacitacion/       cursos · programa · sesiones · constancias
    acciones/           planes de acción
    acciones/[id]/      una acción con su causa y sus tareas
    admin/              metas · finanzas · facturación · usuarios · bitácora · config
    asistente/          la oficina (excepción consciente, ver §2.1)
  app/api/
    users/              alta de usuarios con service_role
    push/               subscribe · send · test
    cron/               diario · resumen
    fiscal/             credenciales · sellar · timbrar · cancelar
    asistente/          interpretar · chat · informe · embeber · transcribir
    graph/              webhook · suscripciones   [Fase 08]
  components/           por dominio; ui/ es la biblioteca común
  lib/
    queries/            TODA consulta a Supabase vive aquí
    supabase/           client.ts (navegador) · server.ts (servidor)
    offline/            idb · cola · mutate · sync · persistencia · adjuntos
                        ⚠️ sin `dictados`: una nota de voz es un adjunto más [F03·B3]
    query/              keys.ts · QueryProvider.tsx
    normas/             importador del catálogo de normas
    documentos/         zip · docx · pdf · markdown · convertir   [F02·B2]
    sistemas/           catálogos de la Fase 02 (documentos, requisitos, riesgos…)
    auditorias/         catálogos de la Fase 03 · precarga.ts · informe.ts [F03·B5]
                        programaAnual.ts (la regla de frecuencia)     [F03·B6]
    asistente/          proveedor · esquemas · instrucciones · herramientas
    plantillas/         impresion.ts (paleta · escapado · membrete · ventana)
                        informeAuditoria [B5] · programaAnual · listaAsistencia
                        · planeacionAgenda [B6] · el resto llega en F06·B2
    utils/              helpers puros
    validation/         esquemas Zod compartidos
  types/database.ts     todos los tipos, generados desde el esquema
  proxy.ts              el middleware (§7.1)
worker/index.js         oyentes push del service worker
supabase/migrations/    esquema versionado y aditivo
```

### §2.1 · Los dominios son pestañas, no carpetas

Se navega con query string: `/auditorias?tab=hallazgos`. **Agregar una sección es
una pestaña más en su dominio, no una carpeta nueva.** Las únicas rutas propias
son las de detalle (`[id]`) y `/asistente`. La dirección de la pantalla del cliente
se decide en el encargo de `F06·B2`.

`/asistente` es una excepción consciente: cruza los siete dominios, así que no
pertenece a ninguno. Vive en `src/app/(dashboard)/asistente/` —dentro del grupo de
ruta— para heredar el guard de sesión y el armazón. Se entra desde el 🤖 del
header. **La `BottomNav` tiene cinco destinos y no hay un sexto.**

---

## §3 · Multi-tenencia

La decisión de arquitectura más importante del proyecto.

**Una sola instancia sirve a toda la cartera de Summit.** No hay un despliegue por
cliente. Esto la separa de JDM Built, donde cada taller tiene su clon y su
Supabase, y donde por eso el RLS operativo podía estar abierto.

### Cómo se garantiza el aislamiento

```
auth.uid()
   │
   ▼
usuarios_organizaciones (usuario_id, org_id)
   │
   ▼
mis_organizaciones()  ← función SQL STABLE, SECURITY DEFINER
   │
   ▼
POLICY ... USING (org_id IN (SELECT mis_organizaciones()))
```

Tres reglas, sin excepciones:

1. **Toda tabla de dominio lleva `org_id NOT NULL`** con FK a `organizaciones`.
2. **Toda tabla de dominio tiene RLS activo** y sus políticas filtran por
   `mis_organizaciones()`.
3. **El rol `socio` ve todo** — pero por una rama explícita, nunca por ausencia
   de política. ⚠️ **Desde `A10` esa rama vive DENTRO de `mis_organizaciones()`,
   no suelta en cada política.** Una tabla nueva escribe
   `USING (org_id IN (SELECT mis_organizaciones()))` y nada más: añadirle
   `OR es_socio()` abre una puerta lateral que se salta la partición de pruebas.
   Desde `F06·B1` la función exige además `soy_interno()`: a un `cliente` o a una
   cuenta de baja no le devuelve nada.

⚠️ Una tabla nueva sin `org_id` y sin política **es una fuga, no un pendiente**.
Detalle y plantillas de política en [`08_SEGURIDAD_Y_RLS.md`](08_SEGURIDAD_Y_RLS.md);
la partición de pruebas, en su §2.1.

---

## §4 · Modelo de datos

Ver [`04_MODELO_DE_DATOS.md`](04_MODELO_DE_DATOS.md) para el detalle tabla por
tabla. Aquí, las decisiones estructurales:

### §4.1 · Migraciones aditivas y versionadas

`supabase/migrations/AAAAMMDDHHMMSS_descripcion.sql`. **Aditivas**: se agrega, no
se reescribe. Una migración aplicada no se edita — se corrige con otra.

### §4.2 · Catálogos: `text` + `CHECK`, nunca `enum`

Postgres no permite usar un valor de enum en la misma transacción que lo crea, lo
que obliga a partir migraciones en dos y ya costó caro en el proyecto hermano.
**Decisión de proyecto: cero enums de dominio.** Todos los catálogos son
`text` con `CHECK (col IN (...))`.

Los `CHECK` son listas cerradas **a propósito**: abrir un valor nuevo obliga a
pasar por una migración, y esa fricción evita que aparezcan estados que nadie
pinta.

### §4.3 · Nada se borra

- `audit_logs` sin UPDATE ni DELETE en RLS.
- `hallazgos` y `acciones`: `estado` + tabla de historial. Anular es un estado.
- `documento_versiones`: aprobar una nueva marca la anterior obsoleta; no la
  sustituye.

En una firma de auditoría esto no es higiene, es el producto.

### §4.4 · Las vistas llevan `security_invoker = true`

Sin eso, una vista corre con los permisos de quien la creó y se convierte en la
puerta trasera de la multi-tenencia. Al recrear una vista, se mantiene la
propiedad.

---

## §5 · Estilos

El patrón del proyecto es **estilos inline con variables CSS**, y las variables
llevan su nombre en español, como todo lo demás:

```tsx
<div style={{
  color: 'var(--texto)',
  borderBottom: '2px solid rgba(61, 186, 78, .16)',
}}>
```

⚠️ **Sin tarjetas: ni `background` de contenedor, ni `borderRadius`, ni bordes de
cuatro lados** alrededor de contenido. Cada bloque o fila se delimita por debajo
con la hairline verde — `src/components/tablero/RejillaTablero.tsx` para bloques,
`src/components/ui/Lista.tsx` para filas. Los controles de formulario sí llevan
marco, y el modal su superficie: son las dos excepciones, y son mecánicas.
[`05_SISTEMA_DE_DISENO.md`](05_SISTEMA_DE_DISENO.md) §4.3.

**No mezclar Tailwind en componentes existentes.** Los nuevos de
`src/components/ui/` pueden usarlo si respetan las variables. Todo lo que hace
falta saber está en [`05_SISTEMA_DE_DISENO.md`](05_SISTEMA_DE_DISENO.md).

---

## §6 · Consultas

Toda consulta a Supabase vive en `src/lib/queries/`. Un componente **nunca**
importa el cliente de Supabase directamente.

```ts
// lib/queries/hallazgos.ts
export async function listarHallazgosAbiertos(orgId: string) {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('hallazgos')
    .select('*, clausula:norma_clausulas(numero, titulo)')
    .eq('org_id', orgId)
    .in('estado', ['abierto', 'en_accion'])
    .order('creado_en', { ascending: false })
  if (error) throw error
  return data
}
```

Y se consume siempre con `useQuery` y una clave de `lib/query/keys.ts`:

```ts
const { data, isLoading } = useQuery({
  queryKey: queryKeys.hallazgos.abiertos(orgId),
  queryFn: () => listarHallazgosAbiertos(orgId),
})
```

⚠️ **Nunca `useEffect` + `useState` para cargar datos.** Sin señal no hay caché, y
sin caché no hay app en campo.

### §6.1 · Insert-o-update decidido en el cliente, no `upsert`

Dos tablas de la Fase 02 tienen un índice único que **no es su clave primaria**:
`requisitos (proyecto_id, clausula_id)` y `mediciones (indicador_id, periodo)`.
Con esas, **no se usa `upsert`**.

El motivo es la cola: `ejecutarOperacion()` reproduce un `upsert` sin
`onConflict`, así que Postgres lo resuelve por la clave primaria. Un segundo
cambio sin señal sobre la misma cláusula llegaría con otro `id` generado y
chocaría contra el índice único — un rechazo que aparece media hora después,
al reconectar, sin nadie mirando.

En su lugar se mira **la fila que ya está en la caché** —que es la fuente de
verdad— y se elige `insert` o `update` en el cliente. El mismo gesto funciona
igual con señal y sin ella.

---

## §7 · Rutas y guardas

### §7.1 · `src/proxy.ts`

El middleware de Next.js 16 se llama `proxy.ts` y exporta `proxy`. Hace cinco
cosas: refresca la sesión de Supabase; redirige a `/login` sin sesión; manda a
`/contrasena` a quien entró con una temporal; exige `aal2` a los roles `socio` y
`administracion`, y al `cliente` que administra su empresa (lo pregunta a
`cliente_mi_acceso()`; el personal no paga esa consulta); y a quien entró con la
liga de «Olvidé mi contraseña» sólo lo deja llegar a `/restablecer`, pasando antes
por `/mfa` si tiene segundo factor. Sin sesión sólo existen `/login`, `/recuperar`
y `/restablecer`.

Su `matcher` **excluye**:

| Excluido | Por qué |
|---|---|
| `sw.js`, `workbox-*`, `worker-*`, `swe-worker-*`, `manifest.json` | Si el guard los redirige, el navegador recibe HTML donde espera JS y **el service worker no se registra en la pantalla de login** |
| `monitoring` | Túnel de Sentry, va sin sesión a propósito |
| `api/cron` | Lo dispara Vercel, llega sin sesión; se autentica con `CRON_SECRET` |
| `_next/static`, `_next/image`, imágenes | Estáticos |

⚠️ **Toda ruta pública nueva se suma a esta lista en el mismo commit que la crea.**

---

## §8 · Notas por área

### §8.1 · Armazón fijo

El `div` raíz mide la ventana y recorta. El documento **no scrollea**; el único
elemento con scroll es el que marca `src/lib/utils/appScroll.ts`. Sin esto, el
navegador móvil recoge su barra de URL al scrollear y el header y la barra
inferior se mueven — `dvh` no lo arregla, porque corrige cuánto miden las cosas,
no contra qué se anclan.

- `window.scrollTo` **no hace nada** dentro del dashboard: usa `getAppScroller()`.
- Ningún `vh` crudo: `var(--vh-full)`.
- Un contenedor con scroll dentro de un flex necesita `minHeight: 0`.
- Para librar la barra inferior: `var(--bottom-nav-total)`.

### §8.2 · RLS por organización

Ver §3 y [`08_SEGURIDAD_Y_RLS.md`](08_SEGURIDAD_Y_RLS.md).

### §8.3 · Secretos

Sólo `NEXT_PUBLIC_*` llega al navegador. `SUPABASE_SERVICE_ROLE_KEY` salta todo
el RLS y **sólo** se usa en API routes. Tabla completa en
[`../guias/05_VARIABLES_DE_ENTORNO.md`](../guias/05_VARIABLES_DE_ENTORNO.md).

### §8.4 · Bitácora

Trigger genérico `registrar_bitacora()` enganchado a cada tabla de dominio.
Registra tabla, id, operación, `auth.uid()`, y el `jsonb` de antes y después. Se
consulta traducida a lenguaje natural en `/admin?tab=bitacora`.

### §8.5 · Cuentas de cliente  [F06]

⚠️ **Cambió el 26 dic 2026**: el portal por enlace `/portal/[token]` **no se construye**.
Cada persona de la empresa entra **con su cuenta**, por el mismo login que la firma.

- Los permisos los impone la base, por organización **y por rol**.
- **Lista blanca, no filtro**: el cliente no lee tablas; lee las funciones `cliente_*`,
  con las columnas escritas una por una. Una tabla nueva nace cerrada para él.
- `anon` **sigue sin ninguna política operativa**.
- Summit entra a las empresas **de plataforma** sólo con soporte autorizado.

El detalle, en [`08_SEGURIDAD_Y_RLS.md`](08_SEGURIDAD_Y_RLS.md) §5.

### §8.6 · Normas bajo licencia

En la base viven número, título, resumen propio y relaciones. **El texto íntegro
no.** El PDF licenciado del cliente entra a su bucket privado. Ver CLAUDE.md
regla 12.

### §8.7 · Hallazgos y folios  [F03]

Numeración estable y calculable **sin red** (`AUD-2026-014 / H-03`): se compone
del folio de la auditoría, que ya existe en la caché, más un consecutivo local.
Un hallazgo no se borra: se anula con motivo o se reclasifica, y queda su
historial.

Las **dos mitades del folio no funcionan igual**, y la diferencia es deliberada:

| | Quién lo pone | Único | Por qué |
|---|---|---|---|
| `auditorias.folio` | La base (`asignar_folio_auditoria()`) | **Sí** | Es el consecutivo de la FIRMA. Un consultor sólo ve las auditorías de sus clientes: contarlas en la caché daría un número ya usado en un expediente que no puede mirar. La función es `SECURITY DEFINER` y lleva un `pg_advisory_xact_lock` por año |
| `hallazgos.folio` | El teléfono, y la base renumera si choca | **No** | Se levanta en modo avión, donde no hay a quién preguntar |

⚠️ **No hay `unique (auditoria_id, consecutivo)`, y ésa es la decisión que salva
el criterio de cierre de la fase.** Dos auditores en la misma planta sin señal
levantan los dos un `H-03`. Con índice único, el segundo en sincronizar recibiría
un rechazo media hora después y sin nadie mirando. `sellar_folio_hallazgo()`
**renumera al llegar**: el auditor vio un H-03 en el campo y en el informe sale un
H-07. Un número corrido es un detalle de edición; un hallazgo perdido no se
recupera.

⚠️ **Y la fecha de un hallazgo la manda el teléfono.** `detectado_en` y
`auditoria_items.evaluado_en` son el reloj del auditor, no `now()` del servidor:
se evaluó a las 10:15 en la planta y la fila llegó a las 14:00. **El QUIÉN sí lo
sella siempre la base.** Ver docs/04 · Fase 03 para la regla completa.

### §8.8 · Adjuntos — cinco reglas  [F02·B2b]

1. El bucket `evidencias` es **privado** (guarda evidencia de auditoría). Se lee
   con URL firmada, así que **las fotos ya subidas no se ven sin señal**;
   tomarlas sí. La pantalla lo dice.
2. **La subida va en DOS FASES, por DOS colas distintas**, y el reparto importa:

   | Qué | Por dónde | Por qué |
   |---|---|---|
   | La **fila** de `adjuntos` | el `outbox` normal, con `offlineWrite` | Es una escritura de tabla y así conserva su ORDEN respecto a las demás |
   | El **binario** | cola propia, `src/lib/offline/adjuntos.ts` | Pesa megabytes; se vacía **después** de los datos |

   ⚠️ Si la fila fuera también por la cola de binarios, marcar como hecha una
   tarea con `exige_evidencia` llegaría al servidor **antes** que su adjunto y
   `sellar_tarea_hecha()` la rechazaría — justo al recuperar la señal, con el
   auditor ya fuera de la planta. Y al revés: una foto de 4 MB no puede retrasar
   el envío de treinta hallazgos de texto.
3. La lista local y la del servidor filtran con `campoDominante()`
   (tarea de etapa → tarea de acción → acción → hallazgo → documento →
   organización), **nunca con un OR**. ⚠️ De esos seis, **hoy existen dos**:
   `tarea_etapa_id` y `documento_id`. Los demás los añaden las Fases 03, 04 y 05
   —una FK a una tabla que no existe no se puede escribir—, pero el orden
   completo ya está en `CAMPOS_DOMINANTES` y en `heredar_org_del_adjunto()`.
4. **`adjuntar()` sólo encola; subir es `sincronizarAdjuntos()` y hay que
   esperarlo** — refrescar sin esperar es el "hay que subirla dos veces".
5. La ruta empieza **siempre** por la `org_id`: es de lo único que cuelga la
   política de Storage (§8 de docs/08). Y lleva un `uuid`, no el nombre del
   archivo: dos fotos de un teléfono se llaman las dos `IMG_0421.jpg`.

⚠️ **Esta capa se adelantó de la Fase 04 a la Fase 02** (21 ago 2026): las
evidencias hacen falta en cuanto existen tareas y documentos, y la Fase 03 la
necesita para las fotos de campo. La Fase 04 sólo la conecta a las acciones.

⚠️ **`ALMACEN_ADJUNTOS` obligó a subir `VERSION_BD` de 1 a 2** en
`src/lib/offline/idb.ts`. Añadir un `createObjectStore` sin tocar el número no
hace nada: el navegador sólo llama a `onupgradeneeded` cuando la versión cambia,
y la primera lectura de ese almacén falla con `NotFoundError` **en el teléfono
del consultor y en ningún equipo de desarrollo** —donde la base se creó de cero—.

### §8.8.1 · Documentos y Markdown

Cada versión de documento guarda **el archivo original y su Markdown**. El
original es lo que firmó el cliente y lo que pide un auditor; el `.md` es lo que
se lee en el teléfono, se edita sin Word y alimenta al asistente [Fase 07] sin
volver a procesar nada.

| Dirección | Cómo | Dónde |
|---|---|---|
| `.docx` → Markdown | `src/lib/documentos/zip.ts` + `docx.ts`: lector de ZIP propio (~80 líneas, `DecompressionStream('deflate-raw')`) y `word/document.xml` con RegEx | F02·B2 ✅ |
| PDF → Markdown | `src/lib/documentos/pdf.ts`: `pdfjs-dist` (ya es dependencia), líneas y párrafos reconstruidos por la coordenada vertical | F02·B2 ✅ |
| Markdown → bloques para leerlo | `src/lib/documentos/markdown.ts` + `components/sistemas/VisorMarkdown.tsx` | F02·B2 ✅ |
| Markdown → `.docx` | el transpilador a OpenXML de la plantilla de Summit | F07·T7 |

⚠️ **El visor devuelve ESTRUCTURA, no HTML, y es una decisión de seguridad.** El
texto viene del Word que mandó un cliente por correo; un conversor que produjera
una cadena de HTML obligaría a pintarla con `dangerouslySetInnerHTML`, y bastaría
un `<img onerror=…>` escondido en un manual de calidad para ejecutar código en la
sesión de un consultor que ve los expedientes de **todos** los clientes.

⚠️ **La conversión ocurre en el NAVEGADOR.** El `.docx` no viaja a ningún
servidor para convertirse: un manual de calidad es información del cliente.

⚠️ **Sin `pandoc`, sin `docx.js` y sin `jszip`** — es la misma decisión que ya
estaba tomada para la ida (docs/07 §Módulo B): manipulación directa de OpenXML.
`jszip` son 100 KB minificados de los que la mitad sirve para *escribir* ZIPs,
que aquí no se hace nunca, y los descarga un auditor en una nave industrial con
media barra de señal.

⚠️ **Un PDF escaneado no tiene texto que extraer.** Se detecta —tres caracteres
por página lo delatan— y se dice; convertirlo es OCR, y eso es el Módulo C
multimodal [F07·T6].

⚠️ **La conversión pierde cosas**: tablas complejas, imágenes y numeración
automática. Se avisa **al subir**, en la pantalla, y se guarda la lista de avisos
en la versión. Descubrirlo en el entregable que ya se le mandó al cliente es otra
cosa.

### §8.9 · Capa offline

```
componente
   │ useQuery / offlineWrite
   ▼
lib/queries/*  ──── online ────▶ Supabase
   │
   └─ sin señal ─▶ outbox (IndexedDB) ─▶ sync al volver la red
```

`offlineWrite` recibe `tabla`, `operacion`, `valores`, `filtro`, una etiqueta
legible en español, el camino `online` y la fila optimista `offline`. Devuelve la
fila y además dice si viajó o si se encoló.

Los archivos, y qué hace cada uno:

| Archivo | Qué es |
|---|---|
| `offline/idb.ts` | IndexedDB a mano, dos almacenes: `cache` y `cola` |
| `offline/cola.ts` | El *outbox*, con su espejo en memoria para la interfaz |
| `offline/mutate.ts` | `offlineWrite` y la reproducción de una operación |
| `offline/sync.ts` | El vaciado: al volver la red, al volver la app al frente, y cada 30 s. Tras enviar o rechazar algo relee las listas, sólo con la cola sin pendientes |
| `offline/persistencia.ts` | La caché de React Query en IndexedDB (`dehydrate`/`hydrate`) |
| `offline/estado.ts` | Los hooks del indicador, con `useSyncExternalStore` |
| `supabase/errores.ts` | `mensajeDeError`, `esFalloDeRed` y `exigirFilas` — quién decide si algo se reintenta |
| `app/~offline/page.tsx` | La pantalla de respaldo que sirve el service worker |
| `query/cliente.ts` | El `QueryClient` y sus ajustes de offline |
| `components/ProveedorConsultas.tsx` | Lo monta todo; `EsperaCache` retrasa **sólo** el contenido |

⚠️ **Cinco cosas que parecen detalle y no lo son:**

1. `networkMode: 'offlineFirst'`. Con el valor por defecto, React Query deja la
   consulta en `paused` sin conexión y **no entrega la caché**: la pantalla se
   queda cargando para siempre con los datos ahí al lado.
2. `gcTime` **mayor** que el `MAX_EDAD` de la persistencia, o la caché restaurada
   se recoge sola y el offline dura lo que dure la pestaña.
3. `offlineWrite` encola **aunque haya señal** si la cola no está vacía. Mandar
   por la vía directa mientras algo espera rompe el orden: el UPDATE llegaría
   antes que el INSERT de la misma fila.
4. **`esFalloDeRed()` es quien decide si algo se reintenta o se da por perdido**,
   y se equivoca en silencio. Un fallo de `fetch` llega desde postgrest-js como
   **objeto plano** —no como `Error`— con `code: ''` y el mensaje dentro; leerlo
   con `String(error)` da `"[object Object]"` y el corte de red pasa por rechazo
   del servidor. Dónde muerde: en `sync.ts`, que sólo corre con el navegador en
   línea, así que un tropiezo al reconectar marcaría la cola entera como
   RECHAZADA. **Siempre `mensajeDeError()`.** CLAUDE.md · trampas heredadas.
5. **Sin sesión, `sync.ts` no reproduce nada.** Las políticas son todas
   `TO authenticated`: reproducir la cola antes de que el token esté listo haría
   que el RLS rechazara cada operación con un 42501 legítimo, y `marcarFallo` las
   daría por perdidas. Eso no es un rechazo, es no haberse presentado.

### §8.10 · Claves de caché

Todas en `src/lib/query/keys.ts`. Una clave inventada en un componente es un dato
que no se invalida cuando debe.

⚠️ **El tablero de inicio no tiene claves propias, salvo una.** Cada widget lee
la consulta de su pantalla —los de la cartera la de `/cartera?tab=proyectos`, los
de auditorías la de `/auditorias`— y calcula lo suyo en memoria
(`src/lib/tablero/calculos.ts`): abrir el dominio deja el tablero listo y al
revés, y no hay ninguna clave de más que pueda faltar la mañana que se abre la
app con media barra de señal. La excepción es `sistemas.porAprobar()`, porque
`/sistemas` cuelga de un `?org=` y ese widget cruza la cartera.

⚠️ **Una clave hermana no se invalida invalidando a su vecina.** El prefijo va de
padre a hijo: invalidar `['sistemas','documentos', orgId]` **no** toca
`['sistemas','documentos','por-aprobar']`. Aprobar una versión invalida las dos a
mano, en `ExpedienteDocumento.tsx`.

### §8.11 · Precarga de auditoría  [F03·B3]

⚠️ Regla propia de este proyecto, y la que decide si la Fase 03 sirve. La caché
sólo tiene **lo que alguien ya abrió**: si el auditor entra a la planta sin haber
tocado la pestaña del recorrido, esa clave no está y en modo avión la pantalla
sale vacía — no es que se hayan perdido los datos, es que nunca se bajaron. Y para
cuando se nota, ya está en un sótano.

Por eso se baja **todo de golpe y a propósito**, con un botón que se pulsa en el
estacionamiento. Vive en `src/lib/auditorias/precarga.ts` y son **once** piezas:
el plan, la lista de verificación, la agenda, el alcance, el árbol de cláusulas,
el equipo, los sitios y contactos del cliente, el mapa de procesos, sus
documentos, **los hallazgos ya levantados** y **el membrete de la firma**.
Un aviso explícito confirma **«lista para trabajar sin señal»**.

Cuatro cosas que no son obvias:

- **El aviso sale de la CACHÉ, no de un `useState`** (`faltaPorPrecargar()`). Con
  un booleano en el componente, salir de la pestaña y volver diría «descarga antes
  de entrar» con todo bajado, y eso hace que alguien se dé la vuelta en la puerta.
  Al revés también: si el navegador vació la caché entre visitas, se dice antes de
  bajar al sótano.
- **`ensureQueryData`, no `prefetchQuery`.** El primero propaga el error, así que
  la pantalla puede decir *qué* falló. `prefetchQuery` se lo traga, y una precarga
  que dice «listo» habiéndose dejado los ítems fuera es peor que no tenerla.
- **Secuencial, y un fallo no aborta el resto.** Nueve consultas simultáneas por
  media barra de señal se estorban; y si los documentos no bajan, la lista sí
  tiene que bajar.
- **Los desplegables cuentan como datos** (sitios, contactos, procesos,
  cláusulas). Regla 3 del offline: sin ellos el guardado muere en la validación
  antes de encolarse.

⚠️ Los **hallazgos ya levantados** entraron con F03·B4, y son la pieza que más
falta hace en el piso por partida doble: sin ellos el auditor no puede comprobar
si lo de ayer sigue abierto, y el recorrido **no puede calcular el consecutivo del
siguiente hallazgo** — que es lo único que hace que el folio salga sin red.

**Y la del recorrido de cumplimiento** [F05·B1], con el mismo patrón y en
`src/lib/cumplimiento/precarga.ts`: **siete** piezas —la matriz, los sitios y sus
áreas, la biblioteca de NOMs, los tipos de obligación, el equipo, los documentos
del cliente y la evidencia ya subida—, con su propio `faltaPorPrecargarRecorrido()`.
⚠️ **Cuelga de la organización, no del sitio**: se baja la matriz entera y el
sitio y el área se filtran en memoria, así que una sola descarga sirve para los
tres sitios del día y cambiar de sitio en la planta no deja la pantalla vacía. Por
lo mismo, la evidencia previa es **una** consulta por cliente
(`cumplimiento.adjuntos(orgId)`) y no una por obligación. ⚠️ **El membrete de la
firma todavía no está**: sólo lo consume el informe de levantamiento, que no se
construyó en B1 (docs/13 §10); entra en la misma entrega que el informe.

### §8.12 · Reglas del offline

Las siete de CLAUDE.md. La que más se rompe: **copiar `data` a un `useState`**.

**La pantalla de respaldo.** `src/app/~offline/page.tsx`, declarada en
`next.config.mjs` como `fallbacks.document`. El worker la precachea al instalarse
y la sirve cuando una navegación no está ni en la red ni en la caché — que es lo
normal la primera vez que alguien toca un destino que nunca visitó, porque la
caché de páginas sólo tiene lo que ya se abrió o lo que Next precargó al ver un
link. Sin ella, ahí aparece la pantalla de error del navegador, que no nombra la
app ni dice que lo guardado sigue a salvo.

⚠️ Va **fuera de `(dashboard)`** (se pinta sin red: no puede depender de validar
una sesión) y **excluida del matcher** junto con el `fallback-*.js` que genera el
build — que lo carga el propio `sw.js` con `importScripts`, así que si el guard lo
redirigiera fallaría la instalación entera del service worker.

⚠️ **La app no se recarga al volver la red** [F06·B5]: `reloadOnOnline: false` en
`next.config.mjs`. El plugin lo trae encendido y hacía `location.reload()` con cada
`online`. En una planta la señal va y viene, y cada vuelta borraba lo que no está en
disco: un formulario a medias y las páginas ya cargadas de la bitácora. Para ponerse
al día no hace falta: `sync.ts` vacía la cola y React Query vuelve a pedir las listas
con más de cinco minutos (`staleTime`), los dos con el mismo evento `online`.
**La única excepción es la pantalla de respaldo**: no monta nada de eso ni tiene nada
que perder, así que se recarga ella misma (`src/app/~offline/RecargaAlVolver.tsx`). Se
abre la pantalla que se había pedido, y ésa vacía la cola. Recarga una vez por evento
`online`, sin temporizador: si la red vuelve sin internet, cae otra vez en el respaldo
y espera al siguiente evento, o a que se toque «Volver al inicio».

⚠️ **Y nada de esto existe fuera de contexto seguro.** Un service worker sólo se
registra en `https://` o `localhost`. Desde el teléfono, contra
`http://192.168.x.x:3000`, no hay worker: ni caché de pantallas, ni pantalla de
respaldo, ni push. El modo avión ahí da la pantalla de error del navegador con la
capa offline perfectamente sana. Se prueba en la URL de Vercel.

### §8.13 · Notificaciones push

`public/sw.js` lo **regenera el build**: los oyentes propios van en
`worker/index.js` (`customWorkerSrc`). El push exige **HTTPS o `localhost`** — no
se prueba desde una IP de red local.

### §8.14 · Cron

Dos rutas y **el plan Hobby de Vercel permite exactamente dos crons**: lo que
necesite tiempo se cuelga del diario. Toda la lógica vive en la RPC
`correr_avisos_programados()`; la ruta sólo hace el fan-out de push y se autentica
con `CRON_SECRET`.

### §8.15 · Plantillas y reportes

Render **sin dependencias y con colores literales** — la ventana de impresión no
hereda `globals.css` (docs/05 §6). Los cimientos están en
`src/lib/plantillas/impresion.ts`: la paleta en hexadecimal, `esc()` para escapar
**cada** interpolación, el armazón `@page` con sus reglas de salto, la apertura de
la ventana y **el membrete y el pie compartidos** (`membrete()`,
`pieConfidencial()`, `tituloSeccion()`, `rotulo()`).

⚠️ **Esos cuatro nacieron dentro de `informeAuditoria.ts` y salieron en F03·B6**,
cuando hubo un segundo documento que los quería idénticos: un membrete escrito
cuatro veces acaba distinto en cada entregable, y la identidad de la firma es lo
primero que el cliente mira.

Los cuatro formatos de la firma ya están: el informe (`informeAuditoria.ts`,
F03·B5), el programa anual, la lista de asistencia y la planeación y agenda
(F03·B6). Los ocho restantes llegan con F06·B2, más el catálogo en código y su
configuración en `config_firma`.

Tres reglas que ya se pagaron al escribir el primero:

- ⚠️ **Una plantilla devuelve una CADENA, no JSX**, y esa misma cadena se enseña
  en pantalla dentro de un `<iframe sandbox>` vacío. Así hay **un solo
  renderizador** —lo que se ve es lo que sale por la impresora— y el documento
  queda sin permisos, que es lo que corresponde a un texto que escribieron
  personas. Es la misma cautela que el visor de documentos de F02·B2.
- ⚠️ **Cada interpolación pasa por `esc()`.** Aquí no protege React: el HTML se
  arma concatenando, y la descripción de un hallazgo o la razón social de un
  cliente son texto de una persona.
- ⚠️ **Una plantilla no consulta.** Todo entra por parámetro, desde la caché. El
  informe se genera en una planta sin señal; una consulta dentro de la plantilla
  sería un documento en blanco en la reunión de cierre.

### §8.16 · Buscador global

Vista `indice_busqueda_global` + RPC `buscar_global`. Por **prefijo**
(`'calibr':*`), no `websearch_to_tsquery`: se teclea a medias palabras. Vive en la
Navbar, no en un FAB [F06·B4].

- **La vista es `security_invoker = true` y la RPC `SECURITY INVOKER`**: cada una
  de las siete tablas aplica su RLS a quien busca, partición de pruebas incluida
  (regla 6).
- **Sin índice**: el `tsvector` se calcula al vuelo sobre
  `texto_busqueda()` —minúsculas, sin acentos, sólo `[a-z0-9]`—, que es
  IMMUTABLE para poder convertirse en columna generada el día que haga falta.
- **Dos caminos en el cliente** (`src/lib/busqueda/buscador.ts`): con señal, la
  RPC; sin señal —o mientras contesta—, `buscarEnCache()` sobre las listas ya
  bajadas, con el mismo criterio de prefijos. La clave `busqueda.global(texto)`
  es la única con el texto dentro y **no se persiste**
  (`src/lib/offline/persistencia.ts`).

### §8.17 · El asistente

Ver [`07_ASISTENTE_Y_AUTOMATIZACION.md`](07_ASISTENTE_Y_AUTOMATIZACION.md). Las
tres reglas que no se negocian: **propone, no escribe**; **cita siempre**; **todo
deja traza**.

---

## §9 · Entornos

| Entorno | Dónde | Para qué |
|---|---|---|
| **Local** | `npm run dev` en `localhost:3000` | Desarrollo diario |
| **Preview** | Vercel, una URL por rama | Revisar un cambio antes de fusionar |
| **Producción** | `app.summit-sphere.com` | La firma |

⚠️ **Preview apunta al mismo Supabase que producción.** Una rama que borre datos
los borra de verdad. Cuando el volumen lo justifique, se abre un proyecto de
Supabase de staging (ver [`../guias/02_SUPABASE.md`](../guias/02_SUPABASE.md)).

---

## §10 · Cómo se trabaja

**Antes:** lee la sección relevante · `git pull origin main` · si tocas Supabase
valida contra `src/types/database.ts` · si dudas del patrón visual mira 2-3
componentes similares · si el cambio afecta documentación, actualízala en el mismo
commit.

**Después:** `npm run lint` · `npm run build` · commit
`feat|fix|chore: descripción corta` · `git push`.

⚠️ **No corras `npm run build` con un `npm run dev` encendido sobre el mismo
repo.** Los dos escriben en `.next` y el resultado son errores en tiempo de
ejecución cuyo número de línea no corresponde al archivo.
