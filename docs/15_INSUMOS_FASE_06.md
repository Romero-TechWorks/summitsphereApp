# 15 · Fase 06 — qué tenemos, qué falta y qué decidir

> Escrito el 23 sep 2026, con `F06·B3` (Configuración y Usuarios) y `F06·B4`
> (buscador) ya construidos y aplicados. **Es la hoja que se lleva a las
> sesiones de capacitación y de pruebas con Summit.** No trae código: trae lo
> que hay que pedir, lo que ya está en la carpeta y **para qué sirve cada cosa**.
>
> Las tareas del dueño que salen de aquí están en
> [`09_TAREAS_DEL_DUENO.md`](09_TAREAS_DEL_DUENO.md) · Fase 06 (`G01`–`G06`). Los
> formatos de los clientes ya analizados, en
> [`formatos_informeAuditorias/`](formatos_informeAuditorias/README.md).

---

> ⚠️ **Actualizada el 26 dic 2026.** Cambiaron §0, §3, §5 y §7: el portal por enlace
> pasó a **cuentas de cliente** y se sumó lo que hay que pedir para la **Fase 09 ·
> Plataforma ISO 9001** (§4.6). Comercial, finanzas y facturación (§4.1 a §4.3)
> quedan **pospuestos**: se conservan, pero **no se piden en estas sesiones**.

## Cómo usar esta hoja en una sesión

1. **Se pide de más a propósito.** En las fases 03, 04 y 05, cada formato que
   llegó corrigió algo ya construido. Cuesta menos que sobre a que falte.
2. **Si algo no lo tienen, no lo hacen.** Dicen «no tenemos» y nosotros
   proponemos, ellos corrigen, igual que con la plantilla de listas de
   verificación. **Lo que sí tengan, tal cual esté**: un archivo lleno de un
   cliente real, aunque sea un Excel a medias, sirve más que una plantilla en
   blanco.
3. **Las decisiones (❓) valen más que los archivos.** Casi todos los formatos
   de esta fase **ya llegaron**. Lo que detiene la fase son preguntas de negocio
   que sólo Summit puede contestar. Llévalas escritas y anota la respuesta
   **con sus palabras**, fecha y quién la dio.
4. **Nada sensible por WhatsApp.** La contraseña del CSD, las credenciales del
   PAC y cualquier dato bancario **se entregan en persona o por un canal
   cifrado**, nunca en un chat ni en un correo normal.

**Leyenda**

| Marca | Qué es |
|---|---|
| ✅ | **Ya lo tenemos** y se va a usar |
| 📄 | **Documento** por pedir |
| ❓ | **Decisión** de Summit, sin la cual no se construye |
| 🔑 | **Dato o credencial** que hay que capturar o entregar |
| 🧪 | **Se prueba** en la sesión, con la app delante |

---

## §0 · Dónde está la fase

| Bloque | Estado | Qué lo detiene |
|---|---|---|
| **B1 · Acceso seguro del cliente** | ✅ Código listo (28 dic 2026); faltan por aplicar sus cinco migraciones | Nada para empezar: se construye con las propuestas de §3. `POR-9` se confirma en la sesión 3 |
| **B2 · Pantalla del cliente** | ❌ Sin empezar | Las decisiones de §3 |
| **B3 · Reportes de la firma** | 🟡 Cinco imprimibles hechos; **seis más** por hacer | **Dos documentos** y las decisiones de §2. `REP-5` (el acta) pasa a la Fase 09 |
| **B4 · Buscador global** | ✅ Construido y aplicado | Nada. 🧪 Recorrido J de `docs/12` |
| **B5 · Usuarios y Configuración** | ✅ Construidos | Nada. 🧪 Probar en sesión; revisar logotipo, plazos y festivos (`G04`) |
| **B5 · Bitácora legible** | ❌ Sin empezar | Dos decisiones cortas (§4.4) |
| Comercial, finanzas y CFDI | ⏸️ Pospuestos | Salieron de la fase el 26 dic 2026 |

⚠️ **El criterio de cierre de la fase son los 2 pilotos**: una persona de cada empresa
entra con su cuenta desde su teléfono, sube una foto y **no encuentra nada de la otra**.

---

## §1 · Lo que YA TENEMOS y se va a usar

No se vuelve a pedir. Se usa así:

| ✅ Qué | De quién | Se usa para | Ficha |
|---|---|---|---|
| **`Template Informe`** + los **4 informes** entregados (mayo-jun, jul 2025; general 2025-26; STPS) | Cliente 02 (César Roel) | **El informe de avance mensual.** Es una plantilla que los cuatro siguen renglón por renglón: la app la reproduce y el consultor sólo escribe las conclusiones | [informes_de_avance](formatos_informeAuditorias/informes_de_avance.md) |
| **`Informe General de Avances`** (consolidado) | Cliente 02 | La versión **consolidada** del informe y su **tabla de estado documental** (conteos de procedimientos, formatos, riesgos, indicadores…), que la app saca sola | idem §3 |
| **`F-SG-18`** Revisión por la Dirección + **`F-SG-20`** Minuta de Junta | Cliente 01 (ATELIER) | **El acta de revisión por la dirección.** Doce de sus dieciséis bloques salen de datos que la app ya tiene: es el entregable con más valor de la fase | [F-SG-18](formatos_informeAuditorias/F-SG-18_revision_por_la_direccion.md) |
| **`F-SG-01`** Lista Maestra de Documentos | Cliente 01 | **La lista maestra de documentos**, con sus columnas reales | [P-SG-01 §5](formatos_informeAuditorias/P-SG-01_control_documental.md) |
| **`SGI-F-COM-18`** Matriz de obligaciones + **Levantamiento STPS** | Cliente 02 | **La matriz de aplicabilidad NOM** y el **informe de levantamiento**. Los datos ya viven en `/cumplimiento` | [COM-02](formatos_informeAuditorias/SGI-P-COM-02_obligaciones_de_compliance.md) · [STPS](formatos_informeAuditorias/levantamiento_cumplimiento_STPS.md) |
| **Análisis de Brechas Documentales** | Cliente 02 | **La matriz de requisitos vista como brechas**: «qué requisito no cubre ningún documento». Hoy Summit lo escribe a mano en Word | [serie CA §3](formatos_informeAuditorias/serie_CA_multinorma.md) |
| **`F-SG-16`** Plan de Mejora + **`F-SG-17`** Base de datos de NC | Cliente 01 | Los dos candidatos a **«plan de acción»** —hay que decidir cuál es (`REP-4`)— | [F-SG-16](formatos_informeAuditorias/F-SG-16_plan_de_mejora.md) · [F-SG-17](formatos_informeAuditorias/F-SG-17_base_de_datos_nc.md) |
| `F-SG-12`, `F-SG-09`, `F-SG-11`, `F-SG-03`, `F-SG-06` + `F-SG-07` | Cliente 01 | **Ya construidos**: informe de auditoría, programa anual, planeación y agenda, lista de asistencia, reporte de NC con su análisis de causa | README del catálogo |
| **El principio de lista blanca** | Nosotros | El cliente sólo recibe lo que se decidió enseñar. El diseño de `08` §5 era para el portal por enlace: con cuentas se rehace en `F06·B1` | [`08` §5](08_SEGURIDAD_Y_RLS.md) |
| **El módulo de facturación de JDM Built** | Proyecto hermano | Se hereda entero **si** se enciende, con sus trampas ya pagadas | `docs/02` · F06·B3 |
| **Logotipo, datos y plazos de la firma** | Summit, en la app | El membrete de todos los reportes. **Se captura en *Admin → Configuración***, no se manda por archivo | `G04` |

**Lo que eso deja fuera de la lista de pedidos:**

- ❌ **La constancia DC-3 ya no es un entregable.** Summit no la emite; la emite
  el agente capacitador externo (decisión del 23 sep 2026, `F03`). Sale de la
  lista de `F06·B2`.
- ❌ **El catálogo de NOMs y el de cursos** no se piden: los construye Summit en
  la app (decisión del 22 sep 2026).
- ❌ **La Salud del SGC** es Fase 08. La pantalla del cliente sale sin ella.

---

## §2 · B3 — Reportes: qué falta

Los reportes nuevos, y lo que le falta a cada uno. El **acta de revisión por la
dirección** se construye en la Fase 09 (`F09·B5`); los otros seis, en ésta:

| Reporte | Formato | Datos en la app | Lo que falta |
|---|---|---|---|
| **Informe de avance** | ✅ | 🟡 Faltan `% hecho` por actividad y las conclusiones | `REP-2`, `REP-9` |
| **Acta de revisión por la dirección** | ✅ plantilla | 🟡 No hay dónde guardar la **reunión** ni sus asistentes | `REP-5` |
| **Lista maestra de documentos** | ✅ | 🟡 Faltan responsable, almacenamiento, copias y retención (hueco 24) | `REP-6` |
| **Matriz de aplicabilidad NOM** | ✅ | ✅ Ya está todo en `/cumplimiento` | `REP-1` nada más |
| **Matriz de requisitos / brechas** | ✅ | 🟡 No sabe qué requisito es **obligatorio para certificar** (hueco 38) | `REP-7` |
| **Plan de acción** | ❓ | ✅ Las acciones existen | **`REP-4`: ¿qué documento es?** |
| **Informe de levantamiento STPS** | ✅ | 🟡 Su prosa no tiene dónde vivir | `REP-8` |

### Las preguntas y los pedidos

| # | Tipo | Qué pedir o preguntar | Por qué importa | Si no lo tienen |
|---|---|---|---|---|
| **REP-1** | ❓ | **¿Cada entregable sale con el formato y el código de Summit, o con el del cliente?** Ej.: el acta de revisión, ¿lleva `F-SG-18` de ATELIER o un código de Summit? | Decide si el formato es **uno por firma** o **uno por cliente**. Es la diferencia entre una plantilla y una plantilla configurable por cliente, y cambia todos los reportes a la vez | — Sin esto no se empieza ningún reporte |
| **REP-2** | ❓ | **¿El informe de avance se entrega cada mes por contrato, o por hito?** ¿Y las 61 minutas del Anexo A existen como lista o sólo como archivos? | Si es mensual, el informe es un registro con **fecha de corte** y calendario; si es por hito, es un botón de imprimir. Las minutas deciden si el Anexo A lo genera la app o se adjunta | Se construye por hito, que es lo más simple |
| **REP-3** | 📄 | **Un informe de avance de un cliente de ISO 9001** (ATELIER u otro), si existe | La plantilla que tenemos es de un despacho multinorma. Con uno de una constructora sabemos si es **la misma** para todos o cambia por servicio | Se asume la misma |
| **REP-4** | ❓📄 | **«Plan de acción», ¿qué documento es exactamente?** ¿El `F-SG-16` Plan de Mejora? ¿La base de datos de NC `F-SG-17`? ¿El «plan de atención» de los 16 hallazgos STPS que el cliente nunca aprobó? **Y uno ya entregado**, si lo hay | Son tres documentos distintos con el mismo nombre coloquial. Sin saber cuál, se construye el que no es | Se propone el del plan de atención STPS: es el que hoy falta y el que duele |
| **REP-5** | 📄❓ | **Un acta de revisión por la dirección LLENA**, de cualquier cliente. Y: ¿quién la conduce, Summit o el cliente? ¿La minuta de la junta trimestral también la quieren en la app? | Lo que analizamos es la plantilla del formato. Una llena enseña cuánto texto es de la app y cuánto del cliente. Si Summit la conduce, la reunión y sus compromisos se capturan en la app | Se construye desde la plantilla y se corrige |
| **REP-6** | ❓ | **Lista maestra: ¿qué columnas usan de verdad?** Responsable, almacenamiento (electrónico/físico), número de copias controladas, tiempo de retención. ¿Llevan copias controladas en papel? | Cada columna que sí usan es un dato más que capturar por documento. Mejor preguntar que añadir cuatro campos que nadie llena (regla 11) | Sólo código, título, versión, fecha y proceso — lo que ya existe |
| **REP-7** | ❓ | **Matriz de requisitos: ¿marcan qué requisito es obligatorio para certificar?** En el análisis de brechas lo llaman «prioridad Alta». ¿Lo decide el consultor por cliente o es fijo por norma? | Es lo que convierte la matriz en el análisis de brechas que hoy escriben a mano | Sin prioridad: la matriz sale, el análisis de brechas no |
| **REP-8** | ❓ | **Informe de levantamiento: ¿es una vez por cliente, o se repite?** (anual, por sitio, antes de cada auditoría STPS). ¿Quién escribe el objetivo del recorrido, los desafíos y las recomendaciones? | Su prosa no tiene dónde vivir en la app. Si se repite, necesita su propio registro con fecha. Es lo único que dejó pendiente la Fase 05 (docs/13 §0, #6) | Se guarda como una sola vez por cliente |
| **REP-9** | ❓ | **Tabla de actividades del informe: el «% hecho», ¿lo estiman ustedes o sale solo?** (p. ej. 3 de 5 tareas = 60 %) | Hoy una tarea está hecha o no. El informe pide porcentaje (hueco 35) | Sale calculado |
| **REP-10** | 🔑 | **La identidad visual de Summit**: logotipo en **vector** (SVG o PDF) y en PNG sobre fondo claro; **colores oficiales** en HEX; **tipografía** corporativa con su licencia; y su **leyenda de confidencialidad** revisada | El plan pide los reportes «con la esfera, la paleta y la tipografía de Summit». La app usa la paleta de pantalla, que puede no ser la oficial. Una tipografía sin licencia **no se incrusta** en un documento que se entrega | Se usa lo de la app y la leyenda que ya imprime el informe |
| **REP-11** | ❓ | **¿Necesitan editar los reportes en Word después de generarlos?** | ⚠️ **Es la pregunta más cara de la lista.** Hoy todo sale en PDF desde el navegador. Si el consultor retoca el informe en Word antes de mandarlo, hay que generar `.docx`, y eso es otra tecnología | Se queda en PDF, y las conclusiones se escriben dentro de la app |

---

## §3 · B1 y B2 — Cuentas de cliente: qué decidir (`G02`)

✅ **Ya decidido:** se entra **con cuenta**, una por persona (`D14`, 26 dic 2026).

| # | Tipo | Pregunta | Por qué importa | Propuesta si no deciden |
|---|---|---|---|---|
| **POR-1** | ❓ | **¿Qué ve cada rol?** Marcar por rol (administrador, responsable, colaborador): avance por norma · hallazgos · acciones · vencimientos · semáforo NOM · calendario de visitas · documentos aprobados · informes emitidos · DC-3 pendientes | Cada renglón es una pieza de la lista blanca. Lo que no se marque **no sale** | Administrador y responsable, todo lo de la lista; colaborador, documentos aprobados y sus acciones |
| **POR-2** | ❓ | **Los hallazgos, ¿con cuánto detalle?** Folio, tipo y fecha · también la descripción · también la evidencia y el responsable | La transparencia genera confianza, pero también la llamada del director a las 8 de la noche | Folio, tipo, descripción y fecha compromiso |
| **POR-3** | ❓ | **¿Qué puede HACER en esta fase?** Subir evidencia de una acción · de un vencimiento · aceptar o rechazar una NC · confirmar que recibió un informe | Cada acción es una escritura que se diseña y se prueba aparte. Llevar su sistema completo es la Fase 09 | Sólo subir evidencia de una acción |
| **POR-4** | ❓ | **¿Quién da de alta a la gente de la empresa?** ¿El segundo factor es opcional u obligatorio para el administrador? | El administrador ve todo lo de su empresa: si le roban la contraseña, se va completa | Summit crea al administrador y él a los demás. Segundo factor obligatorio sólo para él |
| **POR-5** | ❓ | **¿Se separa por planta?** | Un corporativo puede no querer que la planta A vea los hallazgos de la B | No por ahora: por empresa |
| **POR-6** | ❓ | **La evidencia que suben, ¿quién la revisa y cómo se entera?** ¿Qué archivos y de qué tamaño? | Una foto que llega y nadie mira es peor que no tener la pantalla | Aviso al responsable de la acción; fotos y PDF hasta 10 MB |
| **POR-7** | ❓📄 | **Aviso de privacidad y contrato de encargado de datos**: ¿los tienen? | Suben datos de su empresa y de su gente. Sin esto no entran datos reales (`J04`) | — Los revisa Summit con su abogado |
| **POR-8** | 🔑🧪 | **Los 2 pilotos**: empresa, plantas, persona responsable con correo y teléfono, y su permiso por escrito | Son el criterio de cierre (`G07`) | — Se pide con tiempo |
| **POR-9** | ❓ | ⚠️ **¿Qué empresas puede ver Summit?** El documento de producto dice que Summit no ve los datos de las empresas salvo soporte autorizado; en consultoría sí lleva su expediente. ¿Qué es cada piloto? ¿Quién autoriza el soporte y cuánto dura? | **Es la que más cambia los permisos**: hoy un socio ve todo | Consultoría: Summit ve. Plataforma: sólo con permiso del administrador, 7 días y con registro |
| **POR-10** | ❓ | **¿Summit emite la DC-3 o no?** El 23 sep 2026 dijeron que la emite un externo; el documento de producto dice que Summit es el agente capacitador | Si la emite, cambia capacitación. Si no, se corrige el documento | Se queda como está: la app **registra**, no genera |

---

## §4 · B5 — Administración: qué falta

### 4.1 · Metas y comercial (`G05`) · ⏸️ POSPUESTO

Hoy **no tenemos nada** de Summit sobre esto. Lo que el plan pide: metas de venta,
embudo de propuestas y tasa de cierre.

| # | Tipo | Qué pedir o preguntar | Para qué |
|---|---|---|---|
| **COM-1** | 📄 | **El catálogo de servicios de Summit**: implantación de SGC, auditoría interna, cumplimiento NOM, capacitación, continuidad, datos personales, compliance… Con **precio o tabulador**, si lo hay, y cuáles se venden como «extra» | Es el **hueco 39** (`servicios`). Sin él no hay embudo, ni «qué le vendemos a quién», ni se puede encender un módulo sólo para los clientes que lo contrataron |
| **COM-2** | ❓🔑 | **Qué servicio tiene contratado cada cliente de hoy**, desde cuándo y quién lo lleva | Es la primera carga de `org_servicios`, y se hace en la sesión con la cartera delante |
| **COM-3** | 📄 | **Cómo llevan hoy los prospectos y las propuestas**: el Excel, el CRM, la libreta. Tal cual | Enseña las etapas reales del embudo y qué datos capturan de verdad |
| **COM-4** | 📄 | **Una propuesta o cotización ya enviada** a un cliente | Es el documento que sale del embudo. Puede ser el séptimo reporte de la fase |
| **COM-5** | ❓ | **Las etapas del embudo y qué cuenta como «cerrado»** (propuesta enviada → negociación → ganada / perdida…). ¿Registran **por qué** se pierde una? | Sin etapas definidas no hay tasa de cierre |
| **COM-6** | ❓ | **Las metas de venta**: ¿por mes o por año? ¿En pesos o en número de clientes? ¿Por socio, por servicio o de la firma entera? | Una meta mal definida es un tablero que nadie mira |

### 4.2 · Finanzas (`G05`) · ⏸️ POSPUESTO

La pregunta que tiene que contestar: **«¿este cliente nos deja dinero?»**.

| # | Tipo | Qué pedir o preguntar | Para qué |
|---|---|---|---|
| **FIN-1** | ❓ | **¿Cómo cobran?** Monto total por proyecto · iguala mensual · por hito · mezcla | Los proyectos ya tienen `monto` y `moneda`, pero no el calendario de cobro. Sin esto no hay «ingreso del mes» |
| **FIN-2** | ❓ | **¿Qué cuenta como costo de un cliente?** Horas de consultor, honorarios de externos, viáticos, laboratorios de estudios (ruido, iluminación), el agente capacitador… | Define las categorías de gasto |
| **FIN-3** | ❓ | ⚠️ **¿Registran las horas que cada consultor dedica a cada cliente?** Si no, ¿estarían dispuestos a hacerlo? | **Sin horas no hay rentabilidad por consultor**, sólo por cliente. La otra salida es repartir el costo fijo de cada consultor entre sus clientes, que es menos exacto. **Es la decisión que más cambia el alcance** del bloque |
| **FIN-4** | 📄 | **Dónde viven hoy ingresos y gastos**: el Excel, CONTPAQi, el contador externo. **Un mes exportado**, de ejemplo | Decide si la app captura o **importa**. Capturar dos veces lo que ya lleva el contador es la manera más rápida de que nadie use el módulo |
| **FIN-5** | ❓ | **¿Quién ve finanzas?** Propuesta: socio y administración, con segundo factor. Nunca un consultor | Confirma el candado antes de construirlo |

### 4.3 · Facturación CFDI 4.0 (`G03`) — sólo si la quieren · ⏸️ POSPUESTO

⚠️ **Primero la pregunta, después la lista.** Si la respuesta es «lo hace nuestro
contador», **no se pide nada más** y el módulo se queda apagado.

| # | Tipo | Qué | Para qué |
|---|---|---|---|
| **FAC-0** | ❓ | **¿Quieren facturar desde la app, o lo sigue haciendo su contador?** | Si es el contador, se acaba aquí |
| **FAC-1** | 🔑 | **Constancia de situación fiscal de Summit**: RFC, razón social tal cual la tiene el SAT, régimen fiscal y código postal del domicilio fiscal | Los datos del emisor en cada factura. ⚠️ La razón social va **sin el régimen de capital** («SA de CV»): es una de las trampas que ya costaron en JDM |
| **FAC-2** | 🔑 | **El PAC** contratado y sus **credenciales de prueba** | ⚠️ Se empieza con las de prueba: con ellas es **imposible** timbrar una factura real por accidente |
| **FAC-3** | 🔑 | **El CSD** (`.cer`, `.key` y su contraseña) | Firma cada factura. ⚠️ **En persona o por canal cifrado, nunca por WhatsApp ni correo.** Se sube a un almacén que nadie puede volver a descargar |
| **FAC-4** | ❓ | **Series y folios** que usan, y si quieren una serie por tipo de servicio | Numeración de las facturas |
| **FAC-5** | ❓ | **Clave de producto/servicio y unidad del SAT** que usan para cada servicio | Cada renglón de la factura la lleva |
| **FAC-6** | ❓ | **¿Cobran en una sola exhibición (PUE) o en parcialidades (PPD)?** | Con parcialidades hacen falta los **complementos de pago** |
| **FAC-7** | 🔑 | **Los datos fiscales de cada cliente**: la constancia de situación fiscal de ATELIER y de César Roel | Receptor de la factura: RFC, razón social, régimen, código postal y uso del CFDI |

### 4.4 · Bitácora legible

| # | Tipo | Pregunta | Para qué |
|---|---|---|---|
| **BIT-1** | ❓ | **¿Qué quieren leer en la bitácora?** Todo · sólo cambios de hallazgos, acciones y documentos · también los inicios de sesión | La bitácora guarda todo; la pantalla decide qué enseña. Enseñarlo todo es ruido |
| **BIT-2** | ❓ | **¿Quién la consulta?** Sólo el socio · también administración | Hoy lo que no cuelga de un cliente sólo lo ve el socio |

### 4.5 · Usuarios y Configuración — ya construidos, se CAPTURAN en la sesión

| # | Tipo | Qué | Dónde |
|---|---|---|---|
| **ADM-1** | 🔑🧪 | **La lista del equipo**: nombre, correo, rol, teléfono y **certificaciones** tal como deben salir impresas («Auditor líder ISO 9001») | *Admin → Usuarios*. Se dan de alta en la sesión y cada quien cambia su contraseña ahí mismo (`A04`) |
| **ADM-2** | 🔑🧪 | **El logotipo** en PNG, y los datos de la firma | *Admin → Configuración* (`G04`) |
| **ADM-3** | ❓🧪 | **¿Los plazos 15/30/60/90 días hábiles siguen valiendo?** Y **los días que la firma no trabaja** además de los de ley: Jueves y Viernes Santo, 12 de diciembre, cierre de fin de año | Idem. La app ya descuenta sola los festivos de ley |

### 4.6 · Fase 09 — lo que conviene pedir desde ahora

| # | Tipo | Qué | Para qué |
|---|---|---|---|
| **ISO-1** | 📄 | **El catálogo ISO 9001:2026**: número, título y resumen **redactado por Summit**, sin copiar el texto de la norma. ¿Quién lo escribe y para cuándo? | Sin él no arranca `F09·B1` (`J01`) |
| **ISO-2** | 📄 | **El contenido de las plantillas**: campos, un ejemplo lleno y qué revisa el auditor. Empezar por contexto, partes interesadas, riesgos y objetivos | Son los formularios de la plataforma (`J02`) |
| **ISO-3** | 📄 | **El sistema actual de cada piloto**, tal cual esté | Dice qué tan grande es la carga (`J03`) |
| **ISO-4** | ❓ | **¿Los pilotos están certificados?** ¿En qué versión y cuándo es su próxima auditoría? | Si están en la 2015, su paso a la 2026 es parte de la prueba |
| **ISO-5** | ❓ | **¿Quién hace la auditoría simulada y con qué criterio se aprueba?** | Es el cierre del MVP (`J05`) |
| **ISO-6** | ❓ | **¿Los pilotos necesitan diseño y desarrollo (8.3) y liberación de producto (8.6)?** | El documento de producto los pone en el núcleo, pero no en las plantillas ni en las historias. Si los necesitan, crece el alcance |
| **ISO-7** | ❓ | **¿Les parece bien el orden de los módulos?** Proponemos STPS primero | Su hoja de ruta no ubica 37301, 37001 ni 42001 |

---

## §5 · Guion por sesión

Cuatro sesiones, en este orden. **Cada una termina con algo capturado en la
app**, no sólo con notas.

### Sesión 1 · Capacitación: cuentas, configuración y buscador  *(con el socio)*

- **Traer:** la lista del equipo (`ADM-1`), el logotipo (`ADM-2`).
- **Hacer:** dar de alta a cada persona; que cada una entre con su contraseña
  temporal y ponga la suya (recorrido **I** de `docs/12`). Revisar
  Configuración (`ADM-2`, `ADM-3`). Buscar folios y clientes (recorrido **J**).
- **Preguntar:** `BIT-1`, `BIT-2`.

### Sesión 2 · Reportes  *(con quien escribe los informes)*

- **Enseñar primero** los cinco imprimibles que ya existen: el informe de
  auditoría, el programa anual, la planeación, la lista de asistencia y el
  reporte de NC. Es más fácil contestar sobre algo que se ve.
- **Preguntar**, en este orden: `REP-1` y `REP-11` (cambian todo), después
  `REP-4`, `REP-2`, `REP-9`, `REP-5`, `REP-6`, `REP-7` y `REP-8`.
- **Pedir:** `REP-3`, `REP-4` (uno entregado), `REP-5` (acta llena), `REP-10`.

### Sesión 3 · Cuentas de cliente  *(con el socio; es decisión comercial)*

- **Enseñar** el criterio de cierre (§0) para aterrizar de qué se habla.
- **Decidir** `POR-9` primero, y después `POR-1` a `POR-6`, **renglón por
  renglón**: si no lo marcan, no sale.
- **Explicar** el límite de `POR-9`. En una empresa de plataforma, Summit no ve el expediente sin permiso,
  pero sí administra las cuentas de su propia gente y crea la del primer administrador. La app no puede
  impedir por sí sola que alguien use una de esas cuentas. Por eso se acuerdan dos medidas:
  - **Todo el personal de Summit activa su segundo factor** antes de la primera empresa de plataforma.
  - **Cada administrador activa el suyo durante el alta**, no después.
- **Pedir** `POR-7` y aclarar `POR-10`.

### Sesión 4 · ISO 9001:2026 y pilotos  *(con el socio y quien domine la norma)*

- **Repasar** qué entra y qué no en la Fase 09 (`docs/02`).
- **Pedir:** `POR-8`, `ISO-1`, `ISO-2`, `ISO-3`, con nombre y fecha de entrega.
- **Decidir:** `ISO-4`, `ISO-5`, `ISO-6`, `ISO-7`.

---

## §6 · Lo que sigue abierto de fases anteriores — aprovechar las sesiones

No es Fase 06, pero las mismas personas lo contestan:

| # | Qué | Desde |
|---|---|---|
| **N1** | ⚠️ **¿De dónde salieron los PDF de las cuatro ISO** de la carpeta `Normas/`, y tienen licencia? El de 27001 trae el nombre de un sitio de descargas piratas | 22 sep 2026 · regla 12 |
| **N2** | ¿El **Anexo A de ISO 27001** (93 controles) se carga como una norma más? | 22 sep 2026 |
| **E05** | **Los códigos de proceso** de ATELIER: sólo uno está lleno, y sin ellos las acciones no llevan el folio que el cliente reconoce (`AC-FA-01-25`) | `docs/09` · `E05` |
| **2a·2b** | **El control de vencimientos** que llevan de un cliente, y cada cuánto vence cada cosa. Ya no bloquea: arranca mejor | [DOCUMENTOS_POR_PEDIR](formatos_informeAuditorias/DOCUMENTOS_POR_PEDIR.md) |
| — | **El criterio de cierre de la Fase 05**, en el teléfono y en una planta | `docs/02` · Fase 05 |

---

## §7 · Mensaje listo para WhatsApp

Para mandar **antes** de las sesiones, de modo que lleguen con los archivos.
Va con `*negritas*` de WhatsApp, para pegar tal cual.

```text
Hola, Manuel. Ya revisé el documento de la plataforma y lo integré al plan de la app. Queda en dos pasos: primero, que las empresas entren *con su propia cuenta y vean sólo lo suyo*; después, la *plataforma ISO 9001:2026* completa, probada con los 2 pilotos.

Ya empezamos con la parte de seguridad. Para lo que sigue necesito agendar cuatro sesiones cortas con ustedes. La regla de siempre: *si algo no lo tienen, no lo hagan*. Me dicen "no tenemos" y lo proponemos nosotros. Lo que sí tengan, tal cual esté.

*1. CAPACITACIÓN (con el socio)*
· La lista del equipo de Summit: nombre, correo, rol, teléfono y certificaciones tal como deben salir en los informes. Ese día les damos de alta.
· El logotipo de Summit.

*2. REPORTES*
· Un *plan de acción* que ya hayan entregado. Necesito saber cuál documento es, porque hay tres que se llaman parecido.
· Un *acta de revisión por la dirección llena*, de cualquier cliente.
· Si tienen, un *informe de avance de un cliente de ISO 9001*.
· El *logotipo en vector* (SVG o PDF), los *colores oficiales* y la *tipografía*.
Y una pregunta importante: ¿los informes los retocan en Word antes de mandarlos, o los mandan como salen?

*3. CUENTAS DE CLIENTE*
Son decisiones, más un documento:
· Qué ve y qué puede hacer cada persona de la empresa.
· En qué casos puede Summit ver la información de una empresa y en cuáles sólo con su permiso.
· Si ya tienen *aviso de privacidad* y *contrato de manejo de datos*, tráiganlos.
· El documento dice que Summit emite las DC-3, y antes me habían dicho que las emite un externo. ¿Cuál es la correcta?

*4. ISO 9001:2026 Y PILOTOS*
· De cada *piloto*: empresa, plantas, persona responsable con correo y teléfono, y si está certificado, en qué versión.
· Lo que cada piloto tenga hoy de su sistema: política, procesos, riesgos, indicadores, procedimientos.
· Quién de ustedes va a escribir el *catálogo de cláusulas de la 2026* y los *ejemplos de las plantillas*. Con sus palabras: el texto de la norma no se puede copiar.

*Y DOS PENDIENTES DE ANTES*
· ¿De dónde salieron los PDF de las normas ISO de la carpeta de César Roel? Uno trae el nombre de un sitio de descargas.
· Los códigos de proceso de ATELIER: sólo hay uno capturado.

¿Qué días les acomodan? Me gustaría que fuera la semana del 4 de enero. Lo que marca las fechas es tener estas respuestas y los documentos.
```
