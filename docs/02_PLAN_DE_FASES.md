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

# FASES 00 a 05 · Construidas

> **En producción.** Aquí queda sólo qué entregó cada bloque y lo que sigue abierto. El porqué de cada decisión está en
> [`16_DECISIONES_POR_FASE.md`](16_DECISIONES_POR_FASE.md); el modelo, en `docs/04`; las pantallas, en `docs/06`. El
> texto completo del plan, hasta el 29 dic 2026: `git show c479463:docs/02_PLAN_DE_FASES.md`.

## FASE 00 · Cimientos  ✅

- **B0** Infraestructura: GitHub, Supabase, Vercel, Cloudflare (`guias/`). **B1** Andamio Next.js y PWA. **B2** Armazón fijo.
- **B3** Sesión, roles y segundo factor. **B4** Capa sin señal: caché, cola y sincronización.
- **B5** Esquema base y bitácora inmutable. **B6** Tablero con widgets reordenables.

## FASE 01 · Cartera  ✅

- **B0** Lenguaje visual y kit de captura. **B1** Organizaciones, sitios, contactos y equipo. **B2** Proyectos y alcance.
- **B2b** Importador del catálogo de normas. **B3** Tablero de la cartera. **B4** Bitácora del proyecto.
- **B5** Tareas por etapa, con plantilla. **B6** Dar de baja y borrar lo que no es evidencia.

## FASE 02 · Sistemas de gestión  ✅ · 🟡 *falta contenido*

- **B1** Normas y cláusulas: la estructura está; **falta que Summit suba y valide el catálogo** (`C01`). Sin él no se
  genera la lista de verificación.
- **B2** Control documental, con versiones y Markdown. **B2b** Adjuntos y evidencias, adelantado desde la Fase 04.
- **B3** Matriz de requisitos. **B4** Procesos, riesgos e indicadores.

## FASE 03 · Auditorías  ✅

- **B0** Esquema. **B1** Programa y plan. **B2** Lista de verificación. **B3** Recorrido en planta sin señal.
- **B4** Hallazgos: se anulan, no se borran. **B5** Informe `F-SG-12`.
- **B6** Programa anual por proceso e impresión de `F-SG-09`, `F-SG-03` y `F-SG-11`.
- **Abierto:** el criterio de la firma para «oportunidad de mejora» y «conformidad» (`D02`).

## FASE 04 · Acciones y seguimiento  ✅

- **B0** Una no conformidad puede nacer fuera de una auditoría. **B1** Acciones, análisis de causa, quejas, planes de
  mejora y cambios al SGC. **B2** Se movió a F02·B2b. **B3** Avisos al teléfono. **B4** Crons de vencimientos y resumen.
- **Abierto:** confirmar los avisos y los dos crons en Vercel (`E06`), declarar la app en producción con el equipo
  (`E04`) y los códigos de proceso que faltan (`E05`).

## FASE 05 · Cumplimiento y capacitación  ✅

- **B1** Matriz de obligaciones y evaluación en planta. **B2** Vencimientos, con avisos a 90, 60, 30 y 7 días
  ([`docs/13`](13_ESPECIFICACION_F05_B1_B2.md); el §0 manda).
- **B3** Capacitación: las DC-3 se registran, no se generan ([`docs/14`](14_ESPECIFICACION_F05_B3.md)).
- **Abierto:** el informe de levantamiento STPS, que pasó a `F06·B3`, y el **criterio de cierre, sin probar en una planta**:

> Se genera la matriz de un sitio, se evalúa **caminando y en modo avión**, la cola sincroniza y sale el semáforo. La app
> avisa 90 días antes de que venza un estudio. De un curso a 20 personas sale la lista para el agente externo, se
> registran sus DC-3 con folio y PDF, y la app dice cuáles faltan.

### Cuatro trampas que sólo estaban escritas en este plan

- El `TouchSensor` del tablero lleva `activationConstraint` con retardo: sin él, deslizar sobre un widget lo arrastra.
- Lo que lee `useSearchParams()` (pestañas y fichas por URL) va dentro de `<Suspense>`, o **el build falla**.
- Los campos llevan `fontSize: 16`: con menos, Safari en iOS amplía la página y el armazón fijo no deja deshacerlo.
- Reordenar la lista de verificación **intercambia el `orden` de dos puntos**; no reescribe la lista entera en la cola.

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

## F06·B1 — Acceso seguro del cliente  ✅ *en producción, 28 dic 2026*

Permisos por rol en la base, lista blanca (`cliente_*`), empresas de consultoría y de plataforma con soporte de 7 días,
corte de accesos al convertir, bitácora completa, una sola forma de subir archivos y prueba de aislamiento automática.
Migraciones `20261227120000` a `20261227160000`. **Las reglas vigentes: `docs/08` §4 y §5**; el porqué, `docs/16`, tema 2.

- ⚠️ **Ninguna cuenta `cliente` hasta que `B2` tenga pantalla y requisitos.** Hasta entonces tampoco se convierte a
  plataforma una empresa que ya tenga cuentas; ninguna, antes del 30 dic 2026.
- ⚠️ **Falta**, y va antes de que entre un piloto: **respaldar fotos y adjuntos**, que la copia diaria no incluye, y
  probar una restauración (`F06-T45`).
- Fuera de la bitácora, con motivo: respuestas y códigos de los cuestionarios (**anonimato**), los historiales,
  notificaciones y preferencias.

## F06·B2 — La pantalla del cliente

**En cuatro tandas** (decisión del dueño, 29 dic 2026). Las dos primeras no dependen de Summit:

| Tanda | Qué | Cuándo |
|---|---|---|
| **1 · Candados** | `T46` una cuenta `dev` no cambia la configuración real de la firma · `T47` el correo de acceso lo cambia Summit, no el cliente | 29 dic – 3 ene |
| **2 · Cuentas** | `J06` elegir el servicio de correo · `T48` recuperar el acceso y nombrar administrador · `T41` el administrador da de alta y de baja a su gente | 4 – 8 ene |
| **3 · Pantalla** | `T39` vista de la empresa · `T40` abrir archivos y subir evidencia. Con lo que Summit decida en las sesiones | 9 – 13 ene |
| **4 · Cierre** | `T16` revisión final · `T17` firma | 14 – 15 ene |

- ⚠️ **En una empresa de plataforma, Summit no cambia el correo de nadie.** La contraseña se recupera por correo: quien
  pudiera cambiarlo entraría a la cuenta. El de la gente lo cambia su administrador (`T41`).
- **Nombrar administrador** (decisión del dueño, 29 dic 2026): Summit sólo si nadie ha administrado la empresa **desde
  que se convirtió**, aunque quien la administraba se haya ido antes. Si no, un socio podría dar de baja al administrador, nombrar a otro y autorizarse el
  soporte. A los demás les devuelve el acceso su administrador.
- **Si el único administrador pierde su correo:** contraseña temporal de un socio, y entra con su segundo factor. Si pierde
  los dos, sólo la consola SQL, por el dueño.
- **El servicio de correo se adelanta desde la Fase 09**, sólo para las ligas de acceso. Los avisos por correo siguen en
  `F09·B5`.

**Lo que entrega y lo que hereda:**


- Entra con su cuenta y ve sólo su empresa: avance por norma, hallazgos,
  vencimientos, calendario y documentos aprobados, según `G02`.
- **Sube evidencia** de una acción; el responsable de Summit recibe el aviso.
- El administrador de la empresa da de alta y de baja a **su** gente.
- ⚠️ **Recuperar el acceso después de convertir. Requisito antes de convertir la primera empresa que ya
  tenga cuentas:** su gente queda sin forma de entrar (`docs/08` §5). Cada quien pone su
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
- **Heredado de `B1` y `B5`, además de lo anterior:**
  - **Correo de acceso:** el cliente no cambia el suyo; lo cambia Summit, sólo en consultoría. El rechazo va en el servidor (Auth acepta el
    cambio directo), y el cambio actualiza la cuenta y `usuarios.correo` a la vez.
  - Con soporte, los archivos se abren con `.download()`, no con liga firmada (`queries/adjuntos.ts`,
    `queries/documentos.ts`). La pantalla de soporte enseña siempre el correo junto al nombre.
  - Al quitar gente de una empresa, `cuentas_de_plataforma()` vuelve a enseñar sus inicios de sesión y su teléfono en
    la bitácora: cerrarlo y sumar el caso a `f06_b5/correr.sh`.
  - Medir cuánto tarda en salir una cuenta dada de baja con la pantalla abierta.
  - Textos para el cliente en `/mfa`, y los del portal en `src/app/(dashboard)/page.tsx` y `next.config.mjs`.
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

## F06·B4 — Buscador global  ✅ *en producción, 23 sep 2026*

Siete fuentes y las pantallas, por prefijo; sin señal busca en lo descargado. Detalle: `docs/16`, tema 9.

## F06·B5 — Administración de la firma  ✅ *en producción, 29 dic 2026*

- **Usuarios** y **Configuración** (23 sep 2026). Los módulos encendidos no se pintaron: cada casilla llega con su módulo.
- **Bitácora legible** (`20261228120000`): `/admin?tab=bitacora`, sólo el socio. Mediciones e inicios de sesión, ocultos de
  entrada (`BIT-1`). Fuera: exportar y abrirla a otros roles (`BIT-2`). La app ya no se recarga sola al volver la señal.
- **Decidido (29 dic 2026):** una cuenta `dev` no cambia la configuración real de la firma. Se construye en `F06·B2`, `T46`.
- **Por decidir (dueño):** ver en la app quién borró una empresa.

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
`G09` y `G10` ✅ Corte de accesos y bitácora legible, aplicados.
`J04` Aviso de privacidad y contrato de datos, **antes de que entre un piloto**.
`J06` Configurar Resend, el servicio de correo, **antes de probar `T48`**.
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
  el servicio de envío (`J06`, elegido en `F06·B2`) y nunca lleva datos del expediente: sólo el aviso y el enlace.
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
piloto. `J05` Acordar la auditoría simulada. (`J04` y `J06` se resuelven en la Fase 06.)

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
