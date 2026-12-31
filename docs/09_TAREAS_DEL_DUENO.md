# 09 · Tareas del dueño

**Lo que sólo puedes hacer tú.** Escrito para alguien que no programa.

Ningún programa puede crear tus cuentas, aceptar tus términos, guardar tus
contraseñas ni decidir tu criterio técnico. Esto es esa lista.

> **Si algo "no funciona" en la app y depende de una llave, un bucket o un
> permiso — mira aquí antes de reportar un error.** Nueve de cada diez veces es
> una tarea de esta lista que quedó pendiente.

> ### 📋 Lo que se captura DENTRO de la app vive en otro archivo
>
> Desde el 25 de agosto de 2026, todo lo que es **meter información** —la
> cartera, los proyectos, el catálogo de normas, el alcance, los documentos, las
> auditorías— está en
> [**`11_TAREAS_DEL_CLIENTE.md`**](11_TAREAS_DEL_CLIENTE.md), escrito paso a paso
> y con la navegación de cada pantalla.
>
> **Este archivo se queda con lo técnico**: paneles, llaves, migraciones,
> permisos y buckets. Las tareas que se mudaron dejaron aquí su renglón con el
> enlace, para que las claves que usa `02_PLAN_DE_FASES.md` sigan resolviendo.

---

## Cómo usar esta lista

Cada tarea tiene una clave (`A01`, `B02`…) que se usa en el plan de fases. Las
letras van en orden: las `A` son de la Fase 00, las `B` de la Fase 01, y así.

**Marca cada una cuando la termines.** La columna *Bloquea* dice qué se detiene si
no está hecha.

---

# FASE 00 · Cimientos

### `A01` — Crear las cuentas · **Bloquea: todo** ✅ **HECHA** 

Cuatro cuentas, **todas con el correo de la firma**
(`manuel.garcia@summit-sphere.com`), nunca con un correo personal. Si mañana
alguien cambia de puesto, la cuenta se queda con la empresa.

1. **GitHub** — donde vive el código → [`../guias/01_GITHUB.md`](../guias/01_GITHUB.md)
2. **Supabase** — donde viven los datos → [`../guias/02_SUPABASE.md`](../guias/02_SUPABASE.md)
3. **Vercel** — donde corre la app → [`../guias/03_VERCEL.md`](../guias/03_VERCEL.md)
4. **Cloudflare** — el dominio y la seguridad → [`../guias/04_CLOUDFLARE.md`](../guias/04_CLOUDFLARE.md)

⚠️ **Activa el segundo factor (2FA) en las cuatro, el mismo día que las crees.**
Quien entre a cualquiera de ellas tiene los datos de todos tus clientes.

### `A02` — Guardar la contraseña de la base de datos · **Bloquea: los respaldos** ✅ **HECHA** 

Cuando crees el proyecto de Supabase te va a pedir una contraseña de base de
datos. **Se muestra una sola vez.**

Guárdala en un gestor de contraseñas (1Password, Bitwarden, el llavero de tu
navegador). No en una nota del teléfono, no en un WhatsApp a ti mismo.

Se puede regenerar si se pierde, pero hay que actualizarla en tres lugares y
mientras tanto los respaldos dejan de correr en silencio.

### `A03` — Enrolar tu segundo factor en la app · **Bloquea: tu propio acceso** ✅ **HECHA** 

Antes, una casilla en Supabase: *Authentication* → *Multi-Factor Authentication* →
habilitar **TOTP**. Sin eso la pantalla del segundo factor no puede enrolar a
nadie y te lo va a decir con esas palabras.

La primera vez que entres como `socio`, la app te lleva sola a una pantalla con un
código QR. Escanéalo con Google Authenticator, Microsoft Authenticator o
1Password.

⚠️ **Guarda la clave que aparece bajo *"No puedo escanear el código"*, en tu
gestor de contraseñas.** Supabase no emite códigos de recuperación: esa clave es
lo único que te devuelve el acceso si pierdes el teléfono. Sin ella y sin el
teléfono no entras, y como eres el socio nadie puede devolverte el acceso desde
adentro — hay que borrar el factor desde el panel de Supabase.

### `A04` — Dar de alta al equipo · **Bloquea: que alguien más use la app**

✅ **Desde F06·B3 (23 sep 2026) se hace en la app: *Admin* → *Usuarios* →
*Dar de alta*.** Nombre, correo y rol; la app genera una **contraseña temporal**
que se enseña **una sola vez** para que se la entregues a la persona, y ésta
tiene que poner una propia al entrar. Desde la misma lista se genera otra
temporal si alguien la olvida, se cambia el rol y se da de baja (la baja
**bloquea** la cuenta; no se borra nada).

⚠️ Necesita `SUPABASE_SERVICE_ROLE_KEY` en Vercel — la misma que ya usan los
crons, así que si los avisos llegan, está puesta.

Lo de abajo —el panel de Supabase y el *SQL Editor*— queda sólo para la **primera**
cuenta de socio, que no tiene a nadie que la dé de alta.

### ⚠️ Tu cuenta de socio: el único paso que no se puede automatizar

**Hazlo antes que nada, y con tu cuenta.** Cuando se aplicó la primera migración
la base no tenía ninguna cuenta, así que no había a quién ascender — y ese
arranque automático ya no vuelve a correr. Nadie es `socio` todavía.

1. *Authentication* → *Users* → *Add user* → tu correo de la firma, con
   *Auto Confirm User* marcado.
2. *SQL Editor*, y córrelo tal cual con tu correo:

```sql
update usuarios set rol = 'socio' where correo = 'manuel.garcia@summit-sphere.com';
select correo, rol, activo from usuarios order by creado_en;
```

⚠️ **No se automatiza a propósito.** Cualquier regla del tipo *"el primero que
entre es el socio"* le regala la cartera completa a quien se registre primero si
alguna vez queda abierta el alta pública. Un `update` de una línea, hecho por ti,
no tiene esa ventana.

3. Entra a la app. Como `socio`, te va a mandar sola a la pantalla del segundo
   factor (`A03`).

Desde la Fase 06, todo esto es `/admin?tab=usuarios`. Para cada persona: nombre,
correo, y **su rol**:

| Rol | Dáselo a | Ve |
|---|---|---|
| `socio` | Tú, y sólo tú | **Todo** |
| `consultor` | Quien implementa | Sólo sus clientes asignados |
| `auditor` | Quien audita | Sus clientes; no edita documentos |
| `administracion` | Facturación y cobranza | Lo comercial, **no** los expedientes técnicos |

⚠️ **El rol se puede cambiar después, pero piénsalo dos veces con `socio`.** Es el
único que ve la cartera completa, las finanzas y los datos fiscales.

---

### `A08` — Encender Turnstile en Supabase · ✅ **HECHA** (21 ago 2026)

El captcha está funcionando: el widget de `/login` y la protección de Supabase
están encendidos a la vez. **Lo que sigue queda como referencia** para el día que
haya que rotar la llave, apagarlo o revisar por qué dejó de entrar alguien.

⚠️ **Turnstile son dos mitades y las dos tienen que estar encendidas.** La app
pinta el widget en `/login` y le pasa el token a Supabase; Supabase es quien lo
valida. Con una mitad sola pasa algo peor que no tenerlo:

| Widget en la app | Protección en Supabase | Qué pasa |
|---|---|---|
| sí | sí | ✅ correcto |
| sí | no | El token se ignora. No protege nada |
| no | sí | **Nadie entra**, ni tú |

En Supabase → **Authentication → Attack Protection → Enable Captcha protection**:

1. Provider: **Turnstile by Cloudflare**.
2. Pega el **Secret Key** del widget (Cloudflare → Turnstile → tu widget →
   *Settings*). Es la que empieza por `0x4…`, no la del sitio.
3. Guarda.

La otra llave —la del **sitio**— va como `NEXT_PUBLIC_TURNSTILE_SITE_KEY` en
Vercel y en `.env.local`. Esa sí es pública: viaja al navegador por diseño.

⚠️ Después de guardar, **entra desde una ventana privada antes de cerrar el
panel**. Si algo quedó mal, el login deja de funcionar para todos y la forma de
arreglarlo es volver aquí y apagarlo — que es difícil si no puedes entrar.

⚠️ Y si algún día quitas la variable de Vercel sin apagar esto, la app deja de
mandar token y **nadie entra**. Se apagan juntas, en este orden: primero aquí,
después la variable.

---

### `A09` — Redesplegar Vercel después de tocar las variables · **Bloquea: que la app funcione** ✅ **HECHA** 

⚠️ **Cargar una variable de entorno en Vercel no la aplica al despliegue que ya
está en línea.** Las `NEXT_PUBLIC_*` se incrustan en el código **durante el
build**, y el guard de sesión (`src/proxy.ts`) corre en el Edge, donde no hay
proceso que las lea en caliente. El despliegue que ya existía sigue viendo lo que
había cuando se compiló.

Síntoma exacto: la app responde **503** con el texto *«SummitApp no está
configurada todavía»* y la lista de las variables que faltan — aunque estén
cargadas y bien escritas en el panel.

Arreglo: Vercel → **Deployments** → el último → menú `⋯` → **Redeploy**. O
cualquier `git push`, que compila de nuevo.

Vale para las tres: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` y
`NEXT_PUBLIC_TURNSTILE_SITE_KEY`.

---

### `A10` — Aplicar la partición de pruebas · **Bloquea: que el cliente empiece a capturar en limpio** ✅ **HECHA** (30 ago 2026)

⚠️ **Léela entera antes de correr nada. Al terminar el paso 1, la app se va a ver
vacía — y es lo que tiene que pasar.**

**El problema que resuelve.** Todo lo que hay hoy en la base es la cartera de
demostración con la que se le enseñó el flujo al cliente. Borrarla pierde el único
juego de datos completo que existe para probar; dejarla revuelta mete clientes
inventados en el tablero de una firma que audita de verdad.

**Lo que hace.** Parte la base en dos. A un lado la cartera real; al otro la de
pruebas, que sólo ve una **cuenta marcada como `dev`**. Ninguna de las dos ve a la
otra, y el candado vive en la base de datos, no en una pantalla.

⚠️ **`dev` NO es un rol nuevo: es una marca encima del rol.** Tu cuenta de pruebas
sigue siendo `socio` y conserva todos sus poderes —dar de alta clientes, importar
el catálogo, borrar, repartir equipo— pero sólo dentro de su mitad. Con un sexto
rol no habrías podido probar nada de eso.

```bash
# 1. Las dos migraciones de la partición.
npx supabase db push

# 2. Los tipos, en DOS pasos —el redireccionamiento directo trunca el archivo
#    si el comando falla a media escritura.
npx supabase gen types typescript --linked > /tmp/database.ts && mv /tmp/database.ts src/types/database.ts

# 3. Comparar con lo que dice el repositorio. Si sale distinto, MANDA LO GENERADO.
git diff --stat src/types/database.ts
```

**Son dos archivos y van separados a propósito**, por lo mismo que en `C00`:

| Migración | Qué hace |
|---|---|
| `20260825120000_particion_de_pruebas.sql` | Las columnas, las funciones, los candados y las 41 políticas |
| `20260825120100_storage_particion_de_pruebas.sql` | Las cuatro políticas de los buckets `documentos` y `evidencias` |

**2. Marcar tu cuenta de pruebas.** *SQL Editor* de Supabase, con **el correo de
la cuenta que vas a usar para probar** — no la que va a usar la firma:

```sql
update usuarios set es_dev = true where correo = 'tu-cuenta-de-pruebas@…';
select correo, rol, es_dev from usuarios order by creado_en;
```

⚠️ **No va dentro de la migración a propósito**, igual que ascender al primer
socio (`A04`): decidir qué cuenta vive del lado de pruebas es tuyo, y un `update`
de una línea hecho por ti no tiene la ventana que tendría una regla automática.

**Entre el paso 1 y el paso 2 la app se ve vacía para todo el mundo.** No está
rota: la demostración ya está del otro lado y todavía no hay nadie que pueda
verla. Son treinta segundos.

**3. Comprobar que quedó.** Entra con la cuenta de pruebas y tiene que salir la
cartera de demostración completa; con la cuenta de la firma, limpia.

⚠️ **El distintivo `DEV · datos de prueba` de la barra superior NO aparece hasta
que despliegues el código.** Vive en `src/components/layout/Navbar.tsx`, que va en
el mismo commit que las migraciones. Si aplicaste las migraciones antes de subir
el código —que es perfectamente válido, el aislamiento es de la base y no del
navegador—, **no uses el distintivo como comprobación**: usa el diagnóstico de
aquí abajo.

### Si después de marcar la cuenta la app SIGUE vacía

**Redesplegar Vercel no es la respuesta**, y conviene tenerlo claro para no perder
media hora: `A09` existe porque las `NEXT_PUBLIC_*` se incrustan durante el build.
La partición no es una variable de entorno — vive entera en la base, y el
navegador la ve en la siguiente consulta.

Son dos causas, y esta consulta distingue cuál. **Cambia el correo en la segunda
línea** y córrela en el *SQL Editor* de Supabase:

```sql
do $$
declare
  v_id     uuid;
  v_correo text := 'TU-CORREO-AQUI';          -- ⚠️ cámbialo
begin
  select id into v_id from public.usuarios where correo = v_correo;

  if v_id is null then
    raise notice '❌ NO hay ninguna fila en usuarios con el correo %', v_correo;
    raise notice '   El update afectó CERO filas. Correos que sí existen: %',
      (select string_agg(correo, ', ') from public.usuarios);
    return;
  end if;

  perform set_config('request.jwt.claims',
    json_build_object('sub', v_id::text, 'role', 'authenticated')::text, true);

  raise notice 'rol % · activo % · es_dev %',
    (select rol from public.usuarios where id = v_id),
    (select activo from public.usuarios where id = v_id),
    (select es_dev from public.usuarios where id = v_id);
  raise notice 'es_socio() %  ·  soy_dev() %  ·  clientes que vería %',
    public.es_socio(), public.soy_dev(),
    (select count(*) from public.mis_organizaciones());
  raise notice 'organizaciones % · de ellas es_demo %',
    (select count(*) from public.organizaciones),
    (select count(*) from public.organizaciones where es_demo);
end $$;
```

Simula tu sesión dentro de la transacción y le pregunta a la base lo mismo que le
pregunta la app. Cómo leer lo que salga:

| Lo que dice | Qué pasó | Qué hacer |
|---|---|---|
| «NO hay ninguna fila con el correo…» | **El `update` afectó cero filas.** Es la causa más común, y casi siempre es una mayúscula: `public.usuarios.correo` se copia tal cual de `auth.users.email`, y `where correo = '…'` distingue mayúsculas | Copia el correo de la lista que imprime el propio aviso y vuelve a correr el `update` |
| `es_dev f` | El `update` no llegó a esa fila, o fue contra otra base | Vuelve a correrlo y comprueba con `select correo, es_dev from usuarios` |
| `activo f` | `soy_dev()` exige `activo`. Una cuenta desactivada no ve nada, dev o no | `update usuarios set activo = true where …` |
| `es_socio() f` | La cuenta no es socio. La partición está bien, pero sin clientes asignados no ve nada | Revísalo con `A04` |
| `soy_dev() t` y **clientes que vería 0** | La partición está bien y **la de pruebas está de verdad vacía** | ¿Se aplicó `§5` de la migración? Mira la última columna: si `es_demo` es 0, la cartera se quedó del lado real |
| `soy_dev() t` y **clientes que vería > 0** | ⚠️ **La base está bien: el problema es el navegador** | Ver abajo |

**Si la base contesta bien y la app sigue vacía, es la caché del navegador.** Esta
app guarda su caché en el disco del navegador para poder abrir sin señal
(`src/lib/offline/persistencia.ts`), y una consulta se considera fresca **cinco
minutos**. Si abriste la app entre el paso 1 y el paso 2, se guardó una lista
vacía —que en ese momento era la respuesta correcta— y se sigue sirviendo desde
ahí.

Se cura solo a los cinco minutos con una recarga. Para no esperar: recarga
forzada (`Ctrl`+`Shift`+`R`), o **Borrar datos del sitio** en las herramientas del
navegador, o simplemente cierra sesión y vuelve a entrar.

⚠️ **Esto NO pasa con las cuentas de la firma**, que empiezan de cero y nunca
llegaron a guardar una caché con la cartera vieja. Sólo le pasa a quien tenía la
app abierta mientras se aplicaba la migración — es decir, a ti.

### Lo que hay que rehacer después, y sólo una vez

| Qué | Por qué |
|---|---|
| **Subir otra vez el catálogo de normas** (`B03`) | El catálogo cargado se marcó como parte de la demostración. Se hizo así para que la cartera de prueba se quedara coherente: sus proyectos siguen viendo las normas de su alcance. El `.md` es tuyo y está fuera del repositorio, así que son diez minutos |
| **Volver a guardar las plantillas** de tareas y de listas de verificación (`B04`) | Viven en la fila de configuración de la firma, que es una sola, y se separaron por partición dentro de ella |

### Detalles que conviene tener escritos

- **Los folios de auditoría se numeran por separado.** La partición de pruebas usa
  `DEMO-2026-001`; la real, `AUD-2026-001`. Las auditorías de la demostración se
  renumeraron a `DEMO-` al aplicar la migración, **para que la primera auditoría
  real de la firma sea la 001 y no herede el hueco** — un folio que arranca en el
  dos es lo primero que pregunta un organismo certificador.
- **Lo que NO se parte:** la lista de cuentas de la firma, los datos de la firma y
  los módulos encendidos. Lo que sí, además de la cartera entera: el catálogo de
  normas, la bitácora y las dos plantillas.
- **Una cuenta de pruebas no puede quitarse su propia marca**, ni ponérsela a
  nadie. Eso lo hace un socio del lado real, y es lo que convierte la partición en
  un candado en vez de una cortesía.
- ⚠️ **La llave de servicio se salta la partición**, igual que se salta el
  aislamiento entre clientes. El cron y las rutas de API ven las dos mitades. Es
  el mismo reparto de siempre y no cambia con esto.

**Las dos migraciones se probaron enteras antes de dártelas** (25 ago 2026), en un
Postgres 17 desechable con las diez anteriores aplicadas en orden **y con datos
sembrados antes** —que es el camino real, no una base vacía—. Pasaron **76
comprobaciones de comportamiento**: que la cartera vieja quedara del lado de
pruebas y las cláusulas siguieran a su norma; que la partición la selle la base
aunque el navegador mande otra cosa; que ninguna de las dos mitades vea a la otra
en las treinta y tantas tablas del dominio, en Storage y **en la bitácora**, que
es donde más dolía porque guarda la fila entera; que el cliente pueda subir su
propio `iso_9001` con el de pruebas ya puesto; que la cuenta de pruebas no se
quite su marca; que la primera auditoría real sea `AUD-2026-001`; y **catorce
comprobaciones de regresión** de que no se aflojó nada de lo de antes — el papel
`lectura` sigue sin escribir, un cliente con documentos sigue sin borrarse, y un
hallazgo sigue sin poder borrarse ni con la llave de servicio.

---

# FASE 01 · Cartera

### `B00b` — Aplicar la migración de tareas y depuración · **Bloquea: B5 y B6** ✅ **HECHA** 

`20260821220000_tareas_y_depuracion.sql`: `tareas_etapa` y el borrado de organizaciones y proyectos para el socio.

---

### `B00` — Aplicar la migración de la cartera · ✅ **HECHA** (21 ago 2026)

`20260821180000_cartera_y_proyectos.sql`. **Queda como referencia de cómo se aplica una migración:**

1. En Supabase, confirma que hay un respaldo reciente.
2. Desde la terminal de Linux (nunca mezcles `npm` de Windows sobre esta carpeta: rompe `node_modules`):

```bash
npx supabase db push
```

3. Antes de confirmar, la lista debe tener **sólo** las migraciones que toca. Si aparece otra, cancela.
4. Primero la migración, después el despliegue del código que la usa.

- Si dice *«Cannot find project ref»*: `npx supabase login` y `npx supabase link --project-ref <el ref de tu proyecto>`.
- ⚠️ No regeneres `src/types/database.ts` con `--linked`: sale en otro formato y rompe el build (`CR00`). Se genera contra
  el Supabase local y ya viene en el commit.

### `B01` — Cargar tu cartera real · → **movida a [`11_TAREAS_DEL_CLIENTE.md`](11_TAREAS_DEL_CLIENTE.md) · Pasos 1 a 3** (25 ago 2026)

Las organizaciones, sus plantas, sus contactos y sus proyectos. Es captura dentro
de la app, no un panel ni una llave, así que vive con el resto de lo que se captura
— y allá está con la navegación pantalla por pantalla.

### `B04` — Definir la plantilla de tareas · → **movida a [`11_TAREAS_DEL_CLIENTE.md`](11_TAREAS_DEL_CLIENTE.md) · Paso 7** 

### `B03` — Subir el catálogo de normas · → **movida a [`11_TAREAS_DEL_CLIENTE.md`](11_TAREAS_DEL_CLIENTE.md) · Paso 4**

⚠️ **Y hay que rehacerla después de aplicar `A10`.** El catálogo que está cargado
hoy se marca como parte de la demostración y pasa al lado de pruebas, así que la
partición del cliente arranca con `normas` vacía. Son diez minutos: el archivo
`.md` es de la firma y vive fuera del repositorio. El porqué, en `A10`.

```markdown
# ISO 9001:2015 — Sistemas de gestión de la calidad

## 1 Objeto y campo de aplicación [no auditable]

## 4 Contexto de la organización
El resumen de Summit sobre el capítulo.

### 4.1 Comprensión de la organización y de su contexto
El resumen de esta cláusula.
```

- **Para empezar basta con las siete normas y sus capítulos de primer nivel.** El
  árbol completo es la tarea `C01`, y se hace subiendo el mismo archivo corregido
  las veces que haga falta: el importador **no duplica**, actualiza.
- Antes de escribir nada te enseña el saldo —cuántas cláusulas entran, cuántas
  cambian, cuántas se dan de baja— y decides tú.
- ⚠️ **El resumen lo redactas tú, no se copia el texto de la norma.** Es obra
  protegida; lo que vive en la base es la estructura y el criterio de Summit.
- ⚠️ Cambiar el **nombre** de una norma en el archivo (`ISO 9001`) crea una norma
  nueva en vez de renombrar la que había: el nombre es su identidad. El título y
  la versión sí se pueden corregir libremente.

---

### `B02` — Decidir quién ve qué · → **movida a [`11_TAREAS_DEL_CLIENTE.md`](11_TAREAS_DEL_CLIENTE.md) · Paso 6**

---

# FASE 02 · Sistemas de gestión

### `C00` — Aplicar las dos migraciones de la fase · **Bloquea: TODA la Fase 02** ✅ **HECHA** 

`20260822120000_sistemas_de_gestion.sql` y `20260822120100_storage_documentos_y_evidencias.sql`: el esquema de la fase y sus dos buckets privados. Van separadas porque la segunda toca `storage.objects`, que no es nuestro.

### `C01` — Validar el árbol de cláusulas · → **movida a [`11_TAREAS_DEL_CLIENTE.md`](11_TAREAS_DEL_CLIENTE.md) · Paso 4**

Es la misma tarea que `B03` vista de cerca: subir el archivo, corregirlo y volver
a subirlo hasta que el resumen de cada cláusula diga lo que la firma quiere
defender. Sigue siendo **la tarea más importante de toda la lista** y la única que
no se puede delegar fuera de la firma.

### `C02` — Confirmar los estados de la matriz · → **movida a [`11_TAREAS_DEL_CLIENTE.md`](11_TAREAS_DEL_CLIENTE.md) · «Lo que tienes que decidirme»**

### `C03` — Verificar la carpeta de documentos · **Bloquea: subir documentos** ✅ **HECHA** 

**La crea la migración de `C00`**, ya privada. Lo tuyo es comprobarlo: Supabase →
Storage → `documentos` → tiene que decir **Private**.

⚠️ **Verifica que diga "Private".** Un bucket público deja los documentos de tus
clientes accesibles para cualquiera que tenga el link — y una vez que el link
circuló, cerrarlo después no sirve de nada. La migración lo vuelve a poner en
privado por si alguien lo creó a mano con la casilla equivocada, pero míralo. Paso
a paso en [`../guias/02_SUPABASE.md`](../guias/02_SUPABASE.md).

### `C04` — Verificar la carpeta de evidencias · **Bloquea: adjuntar evidencia** ✅ **HECHA** 

Lo mismo con el bucket `evidencias`, que también crea la migración de `C00`.

⚠️ **Esta tarea era `D03` de la Fase 03.** Subió de fase porque los adjuntos se
adelantaron a F02·B2b: desde que hay tareas y documentos hace falta poder colgar
una foto o un acta firmada, y la Fase 03 se la encuentra hecha en vez de
inventarla para las fotos de campo.

⚠️ **Lo que está subido no se ve sin señal, y no es un fallo.** El bucket es
privado: cada archivo se abre con una liga firmada al momento, que es una llamada
al servidor. Tomar la foto y adjuntarla en la planta, sí; abrir la de la semana
pasada estando sin señal, no. La app lo dice en pantalla.

---

# FASE 03 · Auditorías

### `D00` — Aplicar la migración de la fase · **Bloquea: TODA la Fase 03** ✅ **HECHA** 

`20260824120000_auditorias_y_hallazgos.sql`. ⚠️ Quita a propósito el permiso de borrar hallazgos y auditorías, y de tocar su historial, **también a `service_role`** (regla 13).

### `D04` — Aplicar la migración de la evidencia de campo · **Bloquea: el recorrido en planta** ✅ **HECHA** 

`20260824180000_evidencia_de_campo.sql`: fotos y notas por punto de la lista. Un punto con evidencia ya no se quita.

### `D01` — Entregar el formato de informe de auditoría · ✅ **HECHA** (30 ago 2026)

Llegó el **`F-SG-12 Reporte Final de Auditoría Interna`**, junto con el
procedimiento `P-SG-03` y los formatos `F-SG-11` y `F-SG-06`. Está transcrito, con
su mapeo campo por campo, en
[`formatos_informeAuditorias/`](formatos_informeAuditorias/README.md) — **los
`.docx` y `.xlsx` originales no se commitean**, esos Markdown son su sustituto.

Con eso se construyó F03·B5: la pestaña **Informe** del expediente de cada
auditoría.

### `D02` — Definir los criterios de clasificación · ✅ **HECHA** (30 ago 2026)

Llegó dentro del mismo paquete, y mejor de lo que se pidió: el **`P-SG-03` §3**
define por escrito **NC mayor**, **NC menor** y **observación**, con la frontera
explícita. Ya está dentro de la app, en `CRITERIO_HALLAZGO`
(`src/lib/auditorias/catalogos.ts`), que es la ayuda que se pinta cuando un
auditor elige el tipo de un hallazgo.

⚠️ **Falta la mitad, y es tuya.** El procedimiento **no define
`oportunidad de mejora` ni `conformidad`**, porque el cliente para el que se
escribió no los usa. Nuestro catálogo tiene cinco tipos y el informe necesita los
cinco —la sección «Fortalezas del SGC» sale de `conformidad`—, así que esos dos
siguen con un texto general de arranque. Si la firma tiene criterio propio para
ellos, mándalo y se reemplaza.

### `D05` — Aplicar la migración del informe · ✅ **HECHA** (30 ago 2026)

`20260830120000_informe_de_auditoria.sql`: el objetivo de la auditoría y la fecha de emisión, que pone el servidor.

### `D03` — Crear la carpeta de evidencias · → **movida a `C04`** (22 ago 2026) ✅ **HECHA** 

El bucket `evidencias` se crea con la migración de la Fase 02: los adjuntos se
adelantaron a F02·B2b. Ver `C04`.

### `D06` — Aplicar la migración del programa anual · **Bloquea: la frecuencia por proceso** ✅ **HECHA** 

`20260831120000_programa_anual_por_proceso.sql`: alcance del programa y frecuencia por proceso. La fórmula sale de la hoja `F-SG-09`, no del texto de `P-SG-03` §5.2: `puntos = valor × NC`; una auditoría hasta 5 puntos y dos por encima. Cambiarla pide otra migración.

---

# FASE 04 · Acciones y seguimiento

### `E00` — Aplicar la migración de la fuente de la NC · **Bloquea: toda la Fase 04** ✅ **HECHA** 

`20260902120000_fuente_de_no_conformidad.sql`: una no conformidad puede nacer de una queja, un incidente o un indicador, con su folio `NC-2026-007`.

### `E05` — Aplicar la migración del ciclo de acciones · **Bloquea: `/acciones`** ✅ **HECHA** 

`20260908120000_acciones_y_ciclo_de_mejora.sql`: acciones, planes de mejora, cambios al SGC, quejas y análisis de causa.

⚠️ **QUEDA UNA COSA TUYA, Y NO BLOQUEA NADA.** `AC-FA-01-25` toma las dos letras
de `procesos.codigo`. Llenaste **uno** el 9 sep 2026 para ver el folio funcionando;
faltan los demás. Mientras estén en blanco, sus acciones llevan sólo nuestro folio
(`ACC-2026-105`) y la app funciona igual — pero el Coordinador del SGC del cliente
no reconocerá el número. Se llena desde `/sistemas?tab=procesos`, con las dos
letras de `P-SG-01` §5.2:

| Proceso | Código | Proceso | Código |
|---|---|---|---|
| Dirección | `DI` | Facturación | `FA` |
| Sistema de Gestión de Calidad | `SG` | Contaduría | `CN` |
| Administración | `AD` | Mantenimiento | `MT` |
| Operación | `OP` | Recursos Humanos | `RH` |
| Compras | `CO` | Transporte y Almacén | `AM` |
| Diseño | `DS` | Comercialización | `CM` |

### `E06` — Aplicar la migración de avisos y **redesplegar** · **Bloquea: cerrar la Fase 04**

`supabase/migrations/20260909120000_avisos_y_notificaciones.sql`. Es la
decimoséptima y va después de `20260908120000`, que ya está aplicada.

Qué hace: crea `push_suscripciones` —una fila **por aparato**, no por persona—,
añade las preferencias de aviso a `usuarios`, amplía las categorías de
`notificaciones` según la matriz de comunicación del cliente, y crea las dos
funciones que el cron llama.

✅ **Es aditiva** y no hay ventana de mantenimiento. **Probada en Docker** con las
dieciséis anteriores en orden y datos sembrados antes: **28 comprobaciones**.

⚠️ **Y hay un segundo paso que no es la migración: REDESPLEGAR.** El archivo
`vercel.json` es nuevo y es el que declara los dos crons. Vercel **no los
registra hasta el siguiente despliegue** — es el mismo caso que las variables
`NEXT_PUBLIC_`, `A09`.

**Cómo comprobar que quedó**, en este orden:

1. En Vercel → *Settings* → *Cron Jobs*: tienen que aparecer los dos.
2. Dispáralo a mano una vez, con tu `CRON_SECRET`:

   ```
   curl "https://<tu-dominio>/api/cron/diario?secreto=<CRON_SECRET>"
   ```

   Contesta `{"ok":true,"generados":N,...}`. Si dice `ok:false`, el `motivo` te
   dice exactamente qué falta.
3. Entra a **`/admin`** desde el **teléfono** —tiene que ser la dirección de
   Vercel, HTTPS: desde `192.168…` no hay avisos— y pulsa **«Activar en este
   aparato»**.
4. Vuelve a disparar el cron. Si tienes una acción que vence en 7, 3 o 1 día,
   llega la notificación.

⚠️ **Los avisos se activan POR APARATO, no por cuenta.** El teléfono que llevas a
planta y la computadora de la oficina son dos permisos distintos; activar uno no
activa el otro. Está dicho en la pantalla, pero conviene saberlo antes de
reportarlo como un fallo.

### `E01` — Generar las llaves de notificación · **Bloquea: los avisos al teléfono**  ✅ **HECHA** 

Un comando que corre el desarrollador y produce dos llaves. Tú las guardas y las
cargas en Vercel. Paso a paso en [`../guias/03_VERCEL.md`](../guias/03_VERCEL.md).

### `E02` — Definir el secreto del cron · **Bloquea: los avisos automáticos**  ✅ **HECHA** 

Una contraseña larga al azar, generada y guardada en el gestor. Es lo que impide
que alguien de fuera dispare las tareas automáticas de la app.

### `E03` — Definir los plazos por defecto · ✅ **DECIDIDO el 2 sep 2026**

Cuántos días tiene un cliente para responder a cada tipo de hallazgo:

| Tipo | Plazo | Unidad |
|---|---|---|
| NC mayor | 15 | **días hábiles** |
| NC menor | 30 | **días hábiles** |
| Observación | 60 | **días hábiles** |
| Oportunidad de mejora | 90 | **días hábiles** |

⚠️ **Hábiles, no naturales, y no es un detalle.** `P-SG-03` §5.5 lo dice por
escrito —«15 días hábiles»— y es lo que el cliente va a alegar cuando se le
reclame un plazo vencido. Un plazo de 15 naturales vence **cinco días antes** que
uno de 15 hábiles: la app estaría marcando en rojo acciones que según el
procedimiento de la firma todavía están en tiempo.

Están en *Admin → Configuración*, con el calendario de festivos de ley (`G04`).

### `E04` — Declarar la app en producción · **Bloquea: el resto del proyecto**

⚠️ **La decisión más importante del proyecto después de `C01`.**

Al cerrar la Fase 04 la app ya sirve para trabajar. A partir de aquí, o el equipo
la usa de verdad o el proyecto se convierte en un ejercicio.

**Migrar significa:** dejar de llevar los hallazgos en Excel. Capacitar al equipo
un día completo. Aguantar tres semanas incómodas. Y no mantener los dos sistemas
en paralelo "por si acaso" — eso garantiza que ninguno de los dos esté completo.

---

# FASE 05 · Cumplimiento y capacitación

### `F00` — Aplicar la migración de la fase · ✅ **HECHA** (22 sep 2026)

`20260922120000_cumplimiento_normativo.sql`: NOMs, elementos, áreas, obligaciones y vencimientos, con sus avisos. En qué difiere de la especificación: `docs/13` §0.

> 📋 **Qué pedir exactamente, y a quién, está en
> [`formatos_informeAuditorias/DOCUMENTOS_POR_PEDIR.md`](formatos_informeAuditorias/DOCUMENTOS_POR_PEDIR.md)
> · sección «Fase 05»** (15 sep 2026): las tres tareas de abajo son las
> **imprescindibles** de una lista de doce; el resto, si Summit no lo tiene, se
> diseña y ellos corrigen. Ahí está el mensaje de WhatsApp listo para mandar.
> Lo del cliente (`F-CM-02`, la serie `RH`, la serie `MT`) sólo sirve para
> contrastar.

### `F00b` — Aplicar la migración de la renovación · ✅ **HECHA** (23 sep 2026)

`20260923120000_renovacion_de_vencimientos.sql`: renovar un estudio crea una emisión nueva y marca la anterior como `renovado`. Reescribir la misma fila dejaría sin avisos el ciclo nuevo.

### `F00c` — Aplicar la migración de capacitación · **Bloquea: `/capacitacion`** · ✅ **HECHA** (23 sep 2026)

`20260924120000_capacitacion.sql`: cursos, proveedores, programa anual, sesiones y asistentes con su DC-3. Especificación: `docs/14`.

### `F01` — Dar de alta tus primeras NOMs · **Ya NO bloquea la fase**

⚠️ **CAMBIÓ DE FORMA EL 22 SEP 2026.** Era «entregar el catálogo»; ahora es
**capturarlo en la app, poco a poco**. `noms` y `nom_requisitos` nacen vacías y
las llenas tú, con tus palabras, igual que el catálogo de normas ISO de `C01`.

**Por qué cambió:** pedir la biblioteca completa es pedir un año de trabajo antes
de poder usar la app, y en un año la mitad está desactualizada —la NOM-035 cambió
y la NOM-037 es de 2023—. Así la biblioteca crece con cada cliente y la corriges
sin que nadie toque el código.

**Para arrancar:** las **ocho del levantamiento STPS de César Roel** (001, 002,
019, 025, 026, 030, 035 y 037), que ya vienen con su texto de obligación
redactado. Por cada requisito hacen falta tres cosas: qué se revisa, **qué
evidencia lo demuestra** y **desde qué condición aplica** (número de trabajadores,
giro, actividad).

⚠️ **Y la clave lleva el año dentro** (`NOM-035-STPS-2018`): cuando salga una
versión nueva **se da de alta como otra NOM** y la vieja se marca inactiva. No se
reescribe, porque hay hallazgos citándola.

### `F02` — Dar de alta tus cursos · **Ya NO bloquea capacitación**

⚠️ **Mismo cambio.** `cursos` nace vacía y das de alta los que impartes: nombre,
duración en horas, temario, modalidad y a qué NOM responde. Son seis campos; ni
siquiera hace falta subir un archivo.

### `F03` — ¿Summit emite el DC-3? · ✅ **RESUELTA** (23 sep 2026): **NO. Lo emite un externo que Summit contrata**

La respuesta de Summit: **el DC-3 lo expide un agente capacitador externo**, con
su propio registro ante la STPS. Summit no lo emite, pero **sí lo contrata**. Es
el mismo arreglo que César Roel tiene con su proveedor.

**Lo que esto quita del plan** — ya no hace falta nada de esto:
- El **formato DC-3 vigente** y generarlo en la app.
- El **número de registro de Summit** como agente capacitador.
- Los catálogos de área temática y ocupación de la STPS.
- ⚠️ **El bucket `constancias`** de `guias/02_SUPABASE.md`: si ya lo creaste, no
  estorba, pero **ninguna pantalla lo va a usar**. El PDF del DC-3 que manda el
  externo se guarda como evidencia, igual que una foto o un dictamen.

**Lo que cambia en B3:** la app **registra** los DC-3 que llegan —folio y PDF,
por asistente—, dice **quién no tiene todavía la suya**, y prepara **la lista de
datos que el externo necesita para expedirlas** (hoy se le manda a mano).

**Las cuatro preguntas que quedaban, y sus respuestas** (23 sep 2026) — con ellas
se construyó B3 (`docs/14`):

1. **¿Quién imparte?** → **El instructor es externo**, y es quien imparte. En
   la app es un nombre, no una cuenta de la firma.
2. **¿Uno o varios proveedores?** → **Un catálogo de proveedores**, con su
   registro STPS.
3. **¿Qué piden para expedir?** → **Una lista genérica**: la app la descarga en
   CSV desde la sesión.
4. **¿Constancia propia?** → **No, sólo el DC-3.**

---

# FASE 06 · Cuentas de cliente y administración

> ⚠️ **Replanteada el 26 dic 2026.** El portal por enlace pasó a **cuentas de
> cliente**, y el producto que pidió Summit es la **Fase 09**. El detalle de lo que
> se pide —con su código `REP-`, `POR-`, `BIT-`, `ADM-`, `ISO-`—, el guion de las
> cuatro sesiones y el mensaje para WhatsApp viven en
> [`15_INSUMOS_FASE_06.md`](15_INSUMOS_FASE_06.md).
>
> ⚠️ **No des de alta a nadie con rol `cliente` hasta que `F06·B2` tenga su
> pantalla y sus requisitos previos** (`docs/02`).

### `G00` — Aplicar la migración del buscador global · **Bloquea: el buscador de la barra superior** · ✅ **HECHA** (23 sep 2026)

`20260925120000_buscador_global.sql`. ⚠️ La vista lleva `security_invoker = true`; sin eso enseñaría hallazgos de otros clientes (regla 6). Para comprobarlo:

```sql
select relname, reloptions from pg_class where relname = 'indice_busqueda_global';
-- tiene que decir {security_invoker=true}
```

### `G00b` — Aplicar el arreglo del alta de organizaciones · **Bloquea: dar de alta cualquier cliente** · ✅ **HECHA** (29 sep 2026)

`20260929120000_alta_de_organizacion.sql`: recrea la política de lectura de `organizaciones`, que impedía dar de alta clientes. El porqué, en el encabezado de la migración.

### `G01` — Reportes: dos documentos y nueve decisiones · **Bloquea: los reportes** · 🔄 **REPLANTEADA el 23 sep 2026**

✅ **Los formatos ya llegaron casi todos, sin pedirlos**: el `Template Informe`
y cuatro informes de César Roel (informe de avance), el `F-SG-18` (revisión por
la dirección) y el `F-SG-01` (lista maestra) de ATELIER, el `SGI-F-COM-18` y el
Levantamiento STPS (matriz NOM) y el Análisis de Brechas (matriz de requisitos).
❌ **La constancia DC-3 sale de la lista**: Summit no la emite (`F03`).

**Lo que falta**, con su código en `docs/15` §2:

- 📄 **Un plan de acción ya entregado** (`REP-4`) y **un acta de revisión por la
  dirección llena** (`REP-5`). Opcional: un informe de avance de un cliente ISO
  9001 (`REP-3`).
- 🔑 **La identidad visual**: logotipo en vector, colores oficiales, tipografía
  con su licencia y la leyenda de confidencialidad (`REP-10`).
- ❓ **Dos decisiones que cambian todos los reportes a la vez**: ¿formato y
  código de Summit o del cliente? (`REP-1`) · ¿los retocan en Word? (`REP-11`).
- ❓ **Siete más, una por reporte**: `REP-2`, `REP-4`, `REP-5`, `REP-6`, `REP-7`,
  `REP-8` (el informe de levantamiento que dejó pendiente la Fase 05) y `REP-9`.

### `G04` — Revisar la configuración de la firma · **Bloquea: nada, pero el membrete sale como esté** · 🆕 (23 sep 2026)

*Admin* → *Configuración*. Tres cosas:

1. **Datos y logotipo.** ⚠️ Si el logotipo se había puesto como enlace desde el
   panel de Supabase, **vuelve a subirlo desde aquí**: ahora se guarda dentro de
   la configuración para que el informe salga con logo aunque se imprima sin
   señal. La pantalla avisa si el actual es un enlace.
2. **Plazos por defecto.** Ya vienen con lo que decidiste en `E03` (15/30/60/90
   hábiles). Al levantar un hallazgo, la app **propone** la fecha compromiso con
   ellos; el auditor la puede mover.
3. **Días que la firma no cuenta.** Los festivos de ley ya se descuentan solos.
   Añade los que la ley no fija: jornada electoral, Jueves y Viernes Santo,
   12 de diciembre, cierre de fin de año.

### `G02` — Decidir qué ve y qué hace cada rol del cliente · **Bloquea: la pantalla del cliente** · 🔄 **REPLANTEADA el 26 dic 2026**

⚠️ **Es una decisión comercial, no técnica.** En `docs/15` §3, cada punto con una
propuesta por si no se decide:

- **Qué ve** (`POR-1`), **con cuánto detalle los hallazgos** (`POR-2`) y **qué puede
  hacer** (`POR-3`) cada rol: administrador, responsable del sistema y colaborador.
- **Quién da de alta a la gente de la empresa** y si el segundo factor es obligatorio
  (`POR-4`); si se separa **por planta** (`POR-5`).
- **Quién revisa lo que sube el cliente** (`POR-6`) y el **aviso de privacidad y
  contrato de datos** (`POR-7`).
- ⚠️ **Qué empresas puede ver Summit** (`POR-9`): las de consultoría sí; las que sólo
  usan la plataforma, únicamente con soporte autorizado.

✅ **Ya decidido** (`D14`, 26 dic 2026): el cliente entra **con cuenta**, no por enlace.

### `G03` — Si enciendes facturación · ⏸️ **POSPUESTA** (26 dic 2026): después de la Fase 09, y para cobrar suscripciones

⚠️ **Primero la pregunta** (`FAC-0` en `docs/15` §4.3): ¿facturan desde la app o
lo sigue haciendo su contador? Si es el contador, esta tarea se cierra sin hacer
nada y el módulo se queda apagado.

Si es sí: contratar un PAC autorizado, tramitar el CSD ante el SAT y cargarlo, y
reunir la constancia de situación fiscal de Summit y la de cada cliente, las
series, las claves del SAT por servicio y si cobran en parcialidades
(`FAC-1`–`FAC-7`). ⚠️ **El CSD y su contraseña, en persona o por canal cifrado;
nunca por WhatsApp ni correo.**

⚠️ **Empieza con las credenciales de prueba.** Con ellas es **imposible** emitir
una factura fiscal por accidente. Sólo cámbialas a producción cuando hayas emitido
diez facturas de prueba correctas.

### `G05` — Comercial y finanzas · ⏸️ **POSPUESTA** (26 dic 2026): salió de la Fase 06

**No tenemos nada de Summit sobre esto todavía.** En `docs/15` §4.1 y §4.2:

- 📄 **El catálogo de servicios** con precios (`COM-1`) — es el **hueco 39**, y
  además de alimentar el embudo es el interruptor para encender un módulo sólo en
  los clientes que lo contrataron.
- 📄 **Cómo llevan hoy prospectos y propuestas** (`COM-3`), **una cotización
  enviada** (`COM-4`) y **un mes de ingresos y gastos exportado** (`FIN-4`).
- ❓ Las etapas del embudo (`COM-5`), las metas (`COM-6`), cómo cobran (`FIN-1`),
  qué cuenta como costo (`FIN-2`) y quién ve finanzas (`FIN-5`).
- ⚠️ ❓ **¿Registran horas por consultor y cliente?** (`FIN-3`). **Es la decisión
  que más cambia el alcance**: sin horas hay rentabilidad por cliente, pero no
  por consultor.
- 🔑 **Qué servicio tiene contratado cada cliente** (`COM-2`), capturado en la
  sesión.

### `G06` — Las cuatro sesiones con Summit · **Bloquea: el resto de la fase** · 🆕 (23 sep 2026)

Capacitación · reportes · cuentas de cliente · ISO 9001:2026 y pilotos, **en ese
orden** (la 3 y la 4 cambiaron el 26 dic 2026). El
guion de cada una, qué traer, qué preguntar y qué queda capturado al terminar,
en `docs/15` §5. El mensaje para agendarlas y que lleguen con los archivos está
en `docs/15` §7.

Aprovecha las mismas sesiones para lo que sigue abierto de antes (`docs/15` §6):
**de dónde salieron los PDF de las ISO** (`N1`, regla 12), el Anexo A de 27001
(`N2`), los **códigos de proceso** de ATELIER (`E05`) y la prueba de cierre de la
Fase 05 en el teléfono.

### `G07` — Los datos de los 2 pilotos · **Bloquea: cerrar la fase** · 🆕 (26 dic 2026)

De cada empresa: razón social, plantas, la persona responsable de su sistema (nombre,
correo y teléfono), su permiso por escrito para la prueba, y si es cliente de
consultoría o sólo usará la plataforma (`POR-8`, `POR-9`).

### `G08` — Segundo factor antes de la primera empresa de plataforma · **Bloquea: convertir una empresa a plataforma** · 🆕 (27 dic 2026)

En una empresa de plataforma, Summit entra sólo con soporte autorizado. ⚠️ **Hay algo que la base
no puede impedir:** Summit administra las cuentas de su gente. Podría tomar una que no tenga segundo
factor, crear otra, o nombrar administrador con un correo que no sea de esa persona. Lo acotan tres
medidas (el detalle, en `docs/08` §5):

1. **Todo el personal de Summit activa su segundo factor** antes de la primera empresa de plataforma.
   Para ver quién falta, en el *SQL Editor* (tiene que salir vacío):

```sql
select u.nombre, u.correo, u.rol
  from public.usuarios u
 where u.activo and u.rol <> 'cliente'
   and not exists (select 1 from auth.mfa_factors f
                    where f.user_id = u.id and f.status = 'verified');
```

2. **Cada administrador de una empresa se nombra con la persona presente**: confirma su correo, pone su contraseña con la
   liga y activa el suyo.
3. **Se le explica a Summit en la sesión 3** (`docs/15` §5).

### `G09` — Aplicar el corte de accesos al convertir · **Bloquea: convertir una empresa a plataforma** · ✅ aplicada (28 dic 2026)

`20261227160000_corte_al_convertir.sql`, con las otras cuatro de `F06·B1`. Probada con `dev`: documento y foto, bien. Qué
hace: `docs/08` §4 y §5. **Lo que sigue vigente:**

- ⚠️ Ninguna empresa se convierte a plataforma antes del **30 dic 2026**: las ligas de subida pedidas antes de aplicarla
  siguen vivas hasta que vencen.
- ⚠️ Ninguna que **ya tenga cuentas**, hasta cerrar `F06·B2`: a su gente se le devuelve el acceso con `G12` y la pantalla de `T41`.

**(a) Si un día nadie puede subir archivos** (*«new row violates row-level security policy»*), revisa si Storage sigue
informando la operación. Sólo lee; `veces` debe ser mayor que 0:

```sql
select (select count(*) from storage.migrations where name in ('operation-function', 'operation-ergonomics')) as versiones,
       (select coalesce(sum(calls), 0) from extensions.pg_stat_statements
         where query like '%set_config(''storage.operation''%' and query like '%storage.allow_delete_query%') as veces;
```

También en *Logs* → *Storage*: una subida reciente tiene que decir `storage.object.upload` en `operation`.

**(c) Para regresar esas tres políticas**, si dejó de informarla. ⚠️ Mientras estén así **no conviertas ninguna empresa**;
al volver a poner la lista, espera otro día. Avísale a Monik.

```sql
begin;
drop policy documentos_subir on storage.objects;
create policy documentos_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'documentos' and public.puedo_editar_org(public.org_de_la_ruta(name)));
drop policy documentos_reemplazar on storage.objects;
create policy documentos_reemplazar on storage.objects for update to authenticated
  using      (bucket_id = 'documentos' and public.puedo_editar_org(public.org_de_la_ruta(name)))
  with check (bucket_id = 'documentos' and public.puedo_editar_org(public.org_de_la_ruta(name)));
drop policy evidencias_subir on storage.objects;
create policy evidencias_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'evidencias' and public.puedo_editar_org(public.org_de_la_ruta(name)));
commit;
```

### `G10` — Aplicar la bitácora legible · ✅ **HECHA** (29 dic 2026)

`20261228120000_bitacora_legible.sql`, la **vigésima novena**: dos funciones de lectura y un índice. En producción y probada.

### `G11` — Aplicar los candados de `F06·B2` · ✅ **HECHA** (29 dic 2026)

Son la **trigésima** y la **trigésima primera**, en este orden. Agregan triggers, funciones y una tabla; no tocan datos:

1. `20261229110000_configuracion_de_la_firma.sql`: una cuenta `dev` no cambia la configuración real de la firma.
2. `20261229120000_correo_de_acceso.sql`: el correo de acceso de un cliente lo cambia un socio. Qué hace: `docs/08` §5.

**(a) Antes**, en el editor SQL. Sólo lee; las cinco columnas deben decir `true`. Si alguna dice `false`, no apliques la
segunda y avísale a Monik:

```sql
select has_table_privilege('postgres', 'auth.users', 'UPDATE') and has_table_privilege('postgres', 'auth.users', 'TRIGGER') as cuentas,
       has_table_privilege('postgres', 'auth.identities', 'UPDATE') as identidades,
       has_table_privilege('postgres', 'auth.sessions', 'DELETE') and has_table_privilege('postgres', 'auth.sessions', 'TRIGGER') and has_table_privilege('postgres', 'auth.refresh_tokens', 'DELETE') as sesiones,
       (select bool_and(has_table_privilege('postgres', c.oid, 'DELETE') and has_table_privilege('postgres', c.oid, 'TRIGGER')) and count(*) >= 2
          from pg_class c where c.relnamespace = 'auth'::regnamespace and c.relname in ('one_time_tokens', 'flow_state', 'oauth_authorizations')) as ligas,
       (select rolbypassrls from pg_roles where rolname = 'postgres') as sin_rls;
```

**(b) Aplica las dos y después publica la app.** Al revés no se rompe nada: sólo falla «Cambiar correo de acceso».

**(c) Prueba:** `docs/12`, recorrido I, paso 3, con una cuenta de pruebas.

### `G12` — Aplicar «Olvidé mi contraseña» y nombrar administrador · ✅ **APLICADA** (30 dic 2026) · falta la prueba, (e)

`20261230120000_recuperar_acceso.sql`, la **trigésima segunda**. Agrega dos columnas, funciones, dos triggers en `auth` y
uno en las asignaciones; no toca datos. Qué hace: `docs/08` §5. **En este orden:** `J06` (a) a (e), la migración, la app y la plantilla.

**(a) Antes**, en el editor SQL. Sólo lee; las tres columnas deben decir `true`. Si alguna dice `false`, no la apliques y
avísale a Monik:

```sql
select has_table_privilege('postgres', 'auth.mfa_amr_claims', 'TRIGGER') and has_table_privilege('postgres', 'auth.one_time_tokens', 'TRIGGER') as candados,
       has_table_privilege('postgres', 'auth.sessions', 'SELECT') and has_table_privilege('postgres', 'auth.flow_state', 'SELECT') as sesiones,
       (select rolbypassrls from pg_roles where rolname = 'postgres') as sin_rls;
```

**(b) En Supabase**, *Authentication* → *Sign In / Providers* → *Email*: *Secure email change* **encendido**, y *Email OTP
Expiration* en `3600` (la liga dura una hora). No cambies el primero después.

**(c) Aplica la migración y luego publica la app.** Al revés, «Nombrar administrador» y la contraseña temporal de un cliente de
plataforma dan error hasta aplicarla.

**(d) Pega la plantilla** de `J06`, (f). ⚠️ Antes de publicar la app no: la liga abriría una página que no existe.

**(e) Prueba:** `docs/12`, recorrido I, pasos 4 y 5, con cuentas de pruebas.

### `G13` — Aplicar «Gente»: el administrador maneja a la suya · ✅ **APLICADA** (30 dic 2026) · falta la prueba, (c)

`20261231120000_gente_de_la_empresa.sql`, la **trigésima tercera**, después de `G12`. Agrega funciones y triggers; no toca datos.
Qué hace: `docs/08` §5.

**(a) Antes**, en el editor SQL. Sólo lee; las dos columnas deben decir `true`. Si alguna dice `false`, no la apliques y
avísale a Monik:

```sql
select has_table_privilege('postgres', 'auth.users', 'INSERT') and has_table_privilege('postgres', 'auth.users', 'UPDATE') as cuentas,
       has_table_privilege('postgres', 'auth.identities', 'INSERT') and has_table_privilege('postgres', 'auth.identities', 'UPDATE') as identidades;
```

**(b) Aplica la migración y luego publica la app.** Al revés sólo falla la pantalla «Gente», que hoy no ve nadie.

**(c) Prueba:** `docs/12`, recorrido I, paso 6, con cuentas de pruebas.

---

# FASE 09 · Plataforma ISO 9001

> Va **después de la 06 y antes de la 07**. El alcance está en
> [`02_PLAN_DE_FASES.md`](02_PLAN_DE_FASES.md) · Fase 09.

### `J00` — Mudanza de repositorio y despliegue · **Bloquea: que un piloto cargue su sistema real** · 🆕 (26 dic 2026)

Se planea aparte. Alcanza al repositorio de GitHub, el proyecto de Vercel, variables,
crons, dominio, respaldos y workflows. Las llaves las tecleas tú.

### `J01` — El catálogo ISO 9001:2026 · **Bloquea: `F09·B1`** · 🆕 (26 dic 2026)

Lo entrega Summit en el mismo `.md` de `B03`, con **resumen de su propia redacción**:
el texto de la norma no se copia (regla 12). Se sube como **norma nueva**. ⚠️ **No
corrijas la 2015 con este archivo**: el importador actualiza lo que ya existe, y los
hallazgos emitidos citarían otra cosa.

### `J02` — El contenido de las plantillas · **Bloquea: `F09·B3`** · 🆕 (26 dic 2026)

Por cada plantilla del núcleo: sus campos, un ejemplo lleno y la guía corta de qué
revisa el auditor. La lista está en el documento de producto, «Biblioteca de plantillas».

### `J03` — El sistema actual de cada piloto · **Bloquea: la prueba del MVP** · 🆕 (26 dic 2026)

Lo que hoy tengan, tal cual esté: política, procesos, riesgos, indicadores y
procedimientos. Dice qué tan grande es la carga.

### `J04` — Aviso de privacidad y contrato de datos · **Bloquea: la prueba de cierre de la Fase 06** · 🆕 (26 dic 2026)

⚠️ **Se necesita antes de que entre el primer piloto**, no al final de la Fase 09.
Summit los revisa con su abogado: aviso de privacidad y contrato de encargado de datos
con cada empresa (LFPDPPP).

### `J05` — Acordar la auditoría simulada · **Bloquea: cerrar la Fase 09** · 🆕 (26 dic 2026)

Quién la hace, cuándo y con qué criterio se da por aprobada.

### `J06` — Configurar el servicio de correo · ✅ **CONFIGURADO** con Resend (30 dic 2026) · falta ver llegar un correo

Para que un cliente recupere su acceso sin que Summit conozca su contraseña, Supabase le manda una liga por correo a través
de **Resend**. La llave va sólo en Supabase: ni en Vercel, ni en `.env.local`, ni en el chat.

**(a) Resend.** Crea la cuenta y agrega un **subdominio** sólo para esto (por ejemplo `acceso.<dominio de Summit>`): así la
reputación de estos correos no se mezcla con la del correo normal. Deja **apagado** el rastreo de aperturas y de clics: reescribe
las ligas y dejan de servir.

**(b) DNS.** Copia en el panel del dominio los registros que enseñe Resend, tal cual. ⚠️ Sólo **agrega**: no borres ni
cambies los que ya están, y menos los `MX` del correo de Summit. Espera a que Resend marque el dominio como verificado.

**(c) Llave.** En Resend crea una API key con el permiso más corto que ofrezca para enviar, limitada a ese dominio. Se enseña
una sola vez.

**(d) Supabase** → *Authentication* → *Email* → *SMTP Settings*:

| Campo | Valor |
|---|---|
| Sender email | `no-responder@acceso.summit-sphere.com`: lo que va después de la `@` tiene que ser el dominio verificado en Resend |
| Sender name | `SummitApp` |
| Host · Port | `smtp.resend.com` · `465` |
| Username | `resend` |
| Password | la API key |

**(e) Comprueba** en *Authentication* → *URL Configuration* que *Site URL* sea la dirección real de producción: con ella se
arma la liga.

**(f) La plantilla**, después de publicar la app (`G12`): *Authentication* → *Email* → *Templates* → *Reset password*. Asunto:
`Pon tu contraseña nueva de SummitApp`. Cuerpo, tal cual:

```html
<div style="max-width:480px;margin:0 auto;padding:24px;font-family:Arial,sans-serif;font-size:15px;line-height:1.55;color:#0b1f33">
  <p style="font-size:20px;font-weight:bold;margin:0 0 16px">SummitApp</p>
  <p>Hola:</p>
  <p>Alguien pidió poner una contraseña nueva para la cuenta que entra con este correo. Si fuiste tú, sigue aquí:</p>
  <p style="margin:24px 0">
    <a href="{{ .SiteURL }}/restablecer#token_hash={{ .TokenHash }}"
       style="background:#0b1f33;color:#ffffff;padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:bold">Poner mi contraseña</a>
  </p>
  <p>La liga sirve una sola vez y vence en una hora. Si pides otra, sólo sirve la última.</p>
  <p>Si no fuiste tú, ignora este correo: tu contraseña sigue igual. No le reenvíes la liga a nadie; Summit nunca te la va a pedir.</p>
  <p style="font-size:13px;color:#55677a">¿El botón no abre? Copia esta dirección en tu navegador:<br>
    <span style="word-break:break-all">{{ .SiteURL }}/restablecer#token_hash={{ .TokenHash }}</span></p>
</div>
```

⚠️ No cambies `{{ .SiteURL }}/restablecer#token_hash={{ .TokenHash }}` por `{{ .ConfirmationURL }}`: ésa se gasta sola cuando un
filtro de correo la revisa. *Site URL* va **sin diagonal al final**. El correo no lleva nombres, empresa ni datos del
expediente: déjalo así.

Con SMTP propio, Supabase manda hasta 30 correos por hora; Resend gratis, 100 al día y 3,000 al mes. El mismo servicio servirá para los avisos
de `F09·B5`.

---

# FASE 07 · Asistente

### `H01` — Contratar las llaves de los modelos · **Bloquea: el asistente**

Google (Gemini) y Anthropic (Claude). Se paga por uso. **Pon un límite de gasto
mensual desde el primer día** — la app también trae su propio tope por
organización, pero el del proveedor es el que de verdad frena.

### `H02` — Crear la carpeta de la biblioteca · **Bloquea: la biblioteca**

Bucket `biblioteca`, **privado**. Igual que `C03`.

### `H03` — Entregar las plantillas Word maestras · **Bloquea: generar documentos**

Los `.docx` de Summit con su portada, su encabezado y su pie.

⚠️ **Detalle que parece menor y no lo es:** los estilos del documento tienen que
llamarse `Heading1`, `Heading2`, `ListParagraph` y `Quote`. Si en tu plantilla se
llaman "Título 1" o algo personalizado, los documentos generados van a salir
**válidos y sin ningún formato**. Díselo al desarrollador y que lo verifique
juntos con un documento de prueba.

### `H04` — Crear el token de GitHub · **Bloquea: la trazabilidad documental**

Un token de acceso al repositorio donde se archivan los procedimientos generados.
Paso a paso en [`../guias/01_GITHUB.md`](../guias/01_GITHUB.md).

### `H05` — Reindexar cuando corrijas una norma · **PERMANENTE**

⚠️ **Esta no se marca y se olvida: se repite para siempre.**

Cada vez que corrijas el texto de una norma o de un documento en la biblioteca,
hay que **reindexar**. Si no, el asistente sigue citando la versión vieja — y lo
hace con toda seguridad, sin avisar de nada.

Es un botón en la pestaña Biblioteca. Ya mordió en el proyecto hermano.

---

# FASE 08 · Automatización

### `I01` — Alta en Azure y consentimiento del cliente · **Bloquea: el Módulo A**

⚠️ **Es una gestión comercial, no técnica, y es la más lenta de toda la lista.**

Para que la app lea las reuniones de Teams de un cliente y le escriba en su
Planner, **el administrador de sistemas de ese cliente tiene que autorizarlo
explícitamente** en su tenant de Microsoft.

Eso significa: explicarle a un área de TI ajena qué permisos pides y por qué,
probablemente firmar algo, y esperar. **Cuenta semanas, no días.** Empiézalo
mucho antes de que el desarrollo lo necesite.

### `I02` — Crear el buzón de evidencia · **Bloquea: el buzón**

Una cuenta de correo `auditoria@summit-sphere.com` en el Microsoft 365 de la
firma. No un alias: un buzón con su propio inicio de sesión.

### `I03` — Definir la fórmula de la Salud del SGC · **Bloquea: la gamificación**

⚠️ **Criterio técnico, tuyo y de Amara.**

El sistema propone: 0 a 1000 puntos, se pierde la mitad a los 30 días de retraso,
sube con la evidencia entregada a tiempo.

Lo que tienen que decidir ustedes es **el peso**: ¿un retraso en el registro de
calibración pesa igual que uno en el simulacro de evacuación? Casi seguro que no.
Esa tabla de pesos es de la firma.

⚠️ Y una advertencia: **un puntaje visible que baja solo incentiva a cerrar
acciones por cerrarlas.** Por eso la app exige verificar la eficacia y es la
verificación la que suma, no el cierre. No lo cambien.

### `I04` — Decidir quién entra a modo desatendido · **Bloquea: nada. Es un freno**

⚠️ **De fábrica, la app NO manda correos automáticos a tus clientes.** Un
consultor revisa y confirma.

El modo desatendido —donde la app responde sola una no conformidad— se enciende
**por cliente**, y sólo con ese cliente de acuerdo por escrito.

Un correo automático diciéndole "no conformidad" al director de una planta sin que
nadie lo haya leído es la clase de error que cuesta una cuenta. Ponlo por escrito
antes de encenderlo.

---

# TW-CESARROEL · Cuestionarios NOM-035 (César Roel Abogados)

> Trabajo rápido aparte del plan de fases: el motor de cuestionarios (Guías I y
> III de la NOM-035) y su pantalla pública. El plan y sus decisiones viven en
> `tech_works/cesarRoel/docs/PLAN.md`, fuera de este repositorio.

### `CR00` — Aplicar la migración de cuestionarios · **Bloquea: `/c/[token]` y la API de envío** · ✅ **HECHA** (8 dic 2026)

`20261208120000_cuestionarios_nom035.sql`, la **vigésima tercera** (B1). Seis
tablas nuevas `cuest_*`, sus funciones y políticas. **No toca nada existente.**
✅ **Ya está aplicada** en la base real (8 dic 2026, commit `dd469ee`). **No la
vuelvas a correr**: fallaría porque las tablas `cuest_*` ya existen.

⚠️ **Sigue sin convenir `npx supabase gen types typescript --linked`.**
`src/types/database.ts` ya trae las tablas y funciones `cuest_*` (se generaron
del Supabase local, con las 23 migraciones), y `--linked` produce el archivo en
**otro formato** que rompe el build. Si hay que regenerarlos, se hace contra el
Supabase local.

Probada en local (8 dic 2026) con las 22 anteriores. B2 la probó de punta a
punta: `supabase/pruebas/b2_cuestionarios/punta_a_punta.sh`.

### `CR01` — Poner la llave secreta de Turnstile en Vercel · **Bloquea: que alguien envíe un cuestionario** 🆕 (8 dic 2026)

✅ **Hecho** (8 dic 2026): llave en Production y Preview; probado con un envío real de la Guía III en el Preview.

La pantalla pública de cuestionarios (`/c/[token]`) usa el **mismo widget de
Turnstile** que `/login` (`A08`), pero aquí **no hay Supabase Auth de por
medio**: quien comprueba el token es la propia app, en
`/api/cuestionarios/enviar`. Para eso necesita la llave secreta:

1. Cloudflare → **Turnstile** → tu widget → *Settings*: copia el **Secret Key**
   (el que empieza por `0x4…`; el mismo que pegaste en Supabase en `A08`).
2. Vercel → **Settings → Environment Variables** → nueva variable
   `TURNSTILE_SECRET_KEY` con ese valor, marcando **Production y Preview**.
   ⚠️ **Sin** el prefijo `NEXT_PUBLIC_`: es secreta y no debe llegar al navegador.
3. **Redesplegar** (`A09`): una variable nueva no la ve el despliegue que ya corre.

⚠️ **Falla cerrada:** en producción, sin esta variable **todo envío se
rechaza** («No se pudo completar la comprobación de seguridad»). Es a propósito:
sin ella cualquiera podría mandar respuestas en automático contra los links.

Para probar en tu compu no hace falta la llave real: Cloudflare publica llaves
de prueba (sitio `1x00000000000000000000AA`, secreta
`1x0000000000000000000000000000000AA`) que se pasan en la línea de comando al
`npm run dev`, nunca en un archivo.

### `CR02` — Instalar `qrcode` · **Bloquea: el panel de cuestionarios (B3) y el build** 🆕 (8 dic 2026)

✅ **`npm install` hecho** (8 dic 2026): `tsc`, `lint` y `build` quedan limpios. **Falta sólo** que `package-lock.json` vaya en el mismo commit que B3.

✅ **Cerrada** (9 dic 2026): lock regenerado con npm 11 (conserva los 77 `libc`; el npm 10 local los borra), commit `b7fa392` y merge a `main`. En este repo, instalar con `npx npm@11 install …`.

El panel de Summit (`/cumplimiento/cuestionarios`, B3) dibuja el QR de cada
código de la Guía III **en el servidor** con la librería `qrcode` (aprobada
para B3). `package.json` ya la declara, pero **el agente no instala
dependencias**: sin esto, `npx tsc --noEmit` y `npm run build` fallan con
`Cannot find module 'qrcode'`. Desde `summitApp/`:

```bash
npm install
```

Con eso npm baja `qrcode` y `@types/qrcode` y actualiza `package-lock.json`,
que va **en el mismo commit** que B3. Comprueba: `npx tsc --noEmit` y
`npm run build` sin errores.

### `CR03` — Dar de alta a Manuel García como lector de la Guía I · **Bloquea: cargar el personal de la Guía I** 🆕 (8 dic 2026)

✅ **Hecho** (9 dic 2026): Manuel dado de alta y comprobado en la app.

La Guía I con nombre **sólo la ve Manuel García** (D12). La lista
`cuest_lectores_gr1` nace vacía y **desde la app no se escribe**: es un
`insert` directo en Supabase → **SQL Editor** (cambia el correo si no es ése y
revisa la razón social exacta del cliente):

```sql
insert into public.cuest_lectores_gr1 (org_id, usuario_id)
select o.id, u.id
  from public.organizaciones o, public.usuarios u
 where o.razon_social = 'César Roel Abogados'
   and u.correo = '<correo de Manuel en la app>';
```

Debe decir `INSERT 0 1`. Si dice `INSERT 0 0`, la razón social o el correo no
casan: búscalos con `select id, razon_social from organizaciones;`. Sin esta
fila, en la aplicación de la Guía I **no aparece** la sección del personal para
nadie, y la API rechaza cargar personas o regenerar links (es a propósito).

### `CR04` — Límite de intentos por IP en Vercel para los cuestionarios · **Defensa extra, no bloquea** 🆕 (8 dic 2026)

🟡 **A medias** (9 dic 2026): regla de `/c` publicada. La de `/api/cuestionarios/` pide plan de pago de Vercel: Charles lo ve con Summit.

Adivinar un link (256 bits) o un código (60 bits) no es viable, pero un límite
de intentos frena a quien lo intente y a un robot que martille la API. Un
contador en la app **no sirve en Vercel** (cada instancia lleva el suyo) y no se
agrega tabla ni dependencia: lo hace el **Firewall de Vercel**.

1. Vercel → el proyecto → **Firewall** → **Configure** → **+ New Rule**.
2. Regla «Cuestionarios públicos»: *If* **Request Path** *starts with* `/c/`
   **or** *Request Path* *equals* `/c` → *Then* **Rate Limit**: **Fixed Window**,
   **60 peticiones por 60 s**, por **IP**, acción **Deny** (429).
   Una persona abre su link, recarga un par de veces y envía: 60 por minuto
   sobra para una oficina entera detrás de la misma IP (el despacho entra por
   una sola salida a internet; con ~50 personas contestando a la vez cabe).
3. Regla «API de cuestionarios»: *Request Path* *starts with*
   `/api/cuestionarios/` → **Rate Limit** **20 peticiones por 60 s** por **IP**,
   **Deny**. Un envío es una petición; el panel de Summit hace una por botón.
4. **Save** y **Publish** (las reglas del Firewall no necesitan redesplegar).

**Cómo comprobarla** (desde tu compu, contra producción; usa un código falso):

```bash
for i in $(seq 1 70); do curl -s -o /dev/null -w '%{http_code}\n' https://<tu-dominio>/c/PRUEBA0000000; done | sort | uniq -c
```

Debe salir ~60 veces `200` y el resto `429`. En **Firewall → Overview** se ve
la regla disparada. Pasado el minuto vuelve a responder `200`.

⚠️ Si el despacho reporta «Too Many Requests» el día de la aplicación (mucha
gente detrás de la misma IP), sube el número de la primera regla; no la quites.

### `CR05` — Revisar los informes de B4 e imprimir uno en tu Chrome · **Bloquea: entregar informes a César Roel** 🆕 (17 dic 2026)

B4 (rama `roel-informes`) **no trae migración ni dependencias**. Trae la
fuente **TeX Gyre Schola** (aprobada por ti, licencia GUST) en
`public/cuestionarios/fuentes/` con su `GUST-FONT-LICENSE.txt`: va **en el
mismo commit** que el código.

1. Compara las muestras de `cesarRoel/trabajo/B4/muestras/` (PDF y la imagen
   lado a lado con el `SGI-P-CA-01`).
2. Ya desplegado: abre una aplicación cerrada → **Ver resultados e informes →
   Informe del centro de trabajo**, teclea código `SGI-INF-AAAA-##`, emisión y
   versión, y **Imprimir / guardar PDF**. En el diálogo: Carta, márgenes
   «Predeterminados», **sin** «Encabezados y pies de página». Debe salir el pie
   con «Página N de M» y «Confidencial» en cada hoja.
3. Constancias y cuestionarios contestados de la Guía I: sólo los abre Manuel
   (`CR03`); con otra cuenta deben dar «Esta pantalla no existe». En
   «Cuestionarios contestados» primero se elige a la persona (o «Todas»).
4. Con la Guía III **abierta**, el panel sólo enseña la participación; los
   resultados (y sólo por grupo de trabajo) aparecen al cerrarla.

Nada de lo tecleado se guarda: si se reimprime, se vuelve a teclear.

### `CR06` — Ensayo en producción con respuestas falsas · **Bloquea: abrir el piloto con César Roel** 🆕 (18 dic 2026)

Antes del piloto, tú (y Manuel, sentado contigo) ven en **producción** una
aplicación cerrada con datos creíbles: panel, informe, constancias y
cuestionarios contestados. Todo pasa en la **organización de demostración**
(el lado de pruebas): el lado real no ve nada. Las respuestas falsas las mete
un `.sql` que arma `supabase/pruebas/b5_ensayo/generar.ts` (rama
`roel-ensayo`, en tu compu); otras 2 + 2 las contestas tú desde el teléfono.

⚠️ **Lo que se siembra NO se borra.** Las aplicaciones abiertas o cerradas no
se pueden borrar y se conservan 5 años (D9). Quedan del lado de pruebas, con
nombres «Prueba Uno… Prueba Doce». Haz el ensayo **una sola vez**.

**Preparación (una vez)**

1. Tu cuenta de pruebas debe ser `socio` con `es_dev = true` (`A10`, paso 2).
   Compruébalo en el *SQL Editor*:
   `select correo, rol, es_dev from usuarios where correo = '<tu cuenta de pruebas>';`
   → `socio | true`.
2. Busca la organización de demostración:
   `select id, razon_social from organizaciones where es_demo;`
   Anota su `razon_social`.
3. Hazte lector de la Guía I **en esa organización** (como `CR03`, pero con tu
   cuenta de pruebas; Manuel no tiene cuenta de pruebas y ve todo contigo):
   ```sql
   insert into public.cuest_lectores_gr1 (org_id, usuario_id)
   select o.id, u.id from public.organizaciones o, public.usuarios u
    where o.razon_social = '<razón social del paso 2>' and o.es_demo
      and u.correo = '<tu cuenta de pruebas>';
   ```
   Debe decir `INSERT 0 1`.

**Crear las dos aplicaciones (en la app, con tu cuenta de pruebas)**

4. *Cumplimiento → Cuestionarios* → la organización de demostración. Crea
   **Guía III** con el preajuste **César Roel Abogados** y el periodo. Genera
   **14 códigos**. Abre **«Ver los códigos»**, selecciona el texto y cópialo.
   Imprime la hoja si quieres el QR. Ábrela con **14 convocados**.
5. En tu compu, desde `summitApp/` en la rama `roel-ensayo`, crea el archivo
   `supabase/pruebas/b5_ensayo/privado/credenciales.txt` (esa carpeta no
   se sube a git) y pega los 14 códigos. Si los tecleas de la hoja, uno por
   renglón; con o sin guiones, da igual.
6. Saca la lista del personal: `node supabase/pruebas/b5_ensayo/generar.ts --lista`
   (12 renglones, de «Prueba Uno» a «Prueba Doce»).
7. Crea la **Guía I** (mismo preajuste y periodo). En «Pegar la lista del
   personal» pega esos 12 renglones → **Cargar y generar links** → **Copiar
   todos (nombre y link)** → pégalo en `credenciales.txt` debajo de los
   códigos. Ábrela.
8. Copia el id de cada aplicación: es lo que sigue a `/cumplimiento/cuestionarios/`
   en la barra de direcciones.

**Sembrar las respuestas falsas**

9. En tu compu:
   ```bash node supabase/pruebas/b5_ensayo/generar.ts --gr1 eb5f0a4c-a46b-4850-a6ec-9041b1c15b37 --gr3 1e95789b-26f3-489c-9e28-f8859743a289
   ```
   Debe decir `Listo: …/privado/ensayo.sql`, los **2 códigos sin usar** y
   «Para contestar por /c: Prueba Once, Prueba Doce». Anota esos 2 códigos.
10. Abre `privado/ensayo.sql`, copia **todo**, pégalo en el *SQL Editor* de
    Supabase y **Run**. Debe salir una tabla de 2 renglones: Guía I con
    `contestaron` **10** y Guía III con **12**.
    Si sale `ENSAYO ABORTADO: …`, no se escribió nada: lee el motivo (no es de
    demostración, no está abierta, ya tiene respuestas…) y corrígelo.
11. Borra `privado/credenciales.txt` y `privado/ensayo.sql`.

**Contestar 2 + 2 por `/c` (tu teléfono, con Turnstile real)**

12. Guía III, con los 2 códigos del paso 9 (en `/c`, tecleados o con el QR):
    responde **«Algunas veces» en todo** y **«No»** en las dos preguntas de
    filtro. Grupo: en una, **Consultoría y Contact Center**; en la otra,
    **Recepción y Archivo**. Tipo de puesto y antigüedad, los que quieras.
13. Guía I, con los links de **Prueba Once** y **Prueba Doce** (están en lo que
    copiaste en el paso 7): Prueba Once contesta **«Sí» en I.2 (Asaltos) y en
    II.1**, «No» en todo lo demás; Prueba Doce, **«No»** en toda la Sección I.
    En el consentimiento escribe el nombre de cada uno.

**Revisar con las aplicaciones abiertas**

14. *Ver resultados e informes* de la Guía III: Convocados **14**, Contestaron **14**,
    Participación **100.0 %** y el aviso de que los resultados salen al
    cerrar. **Ningún promedio ni grupo.**
15. *Ver resultados e informes* de la Guía I: **5 de 12 requieren valoración clínica**
    (Prueba Cuatro, Cinco, Seis, Siete y Once).
16. Cierra las dos aplicaciones.

**Revisar con las aplicaciones cerradas e imprimir**

17. Guía III, resultados: calificación final promedio **101.1 (Alto)**;
    distribución **Nulo 2 · Bajo 3 · Medio 3 · Alto 4 · Muy alto 2**; por
    grupo, **sólo «Litigio, Amparos y Asistentes»** (6 respuestas, 106.0 Alto)
    y el aviso de grupos ocultos. **No** deben aparecer Consultoría (5) ni
    Recepción (3): Consultoría tiene 5, pero si se viera, Recepción (3) saldría
    por resta. Eso es la supresión complementaria.
18. Informe del centro de trabajo: **14 · 14 · 100.0 %** y el periodo; en la
    tabla de Medio o más, **Factores propios de la actividad (Medio), Carga de
    trabajo (Alto), Organización del tiempo de trabajo (Muy alto), Jornada de
    trabajo (Alto) e Interferencia en la relación trabajo-familia (Alto)**.
    Imprímelo como en `CR05`, pasos 2 a 4.
19. Constancias de canalización: salen **5** (Cuatro, Cinco, Seis, Siete y
    Once). Imprime una. Cuestionarios contestados: **12** personas.

**Si en el paso 12 los grupos te quedaron distintos** (todo lo demás igual):

| Tus 2 respuestas de la Guía III | Grupos que se ven | Ocultos |
|---|---|---|
| 1 en Consultoría y 1 en Recepción (lo indicado) | Litigio (6) | Consultoría (5, por complemento), Recepción (3) |
| Las 2 en Litigio | Litigio (8) | Consultoría (4), Recepción (2) |
| Las 2 en Consultoría | Litigio (6) | Consultoría (6, por complemento), Recepción (2) |
| Las 2 en Recepción | Litigio (6) | Consultoría (4), Recepción (4) |
| 1 en Litigio y 1 en Consultoría | Litigio (7) | Consultoría (5, por complemento), Recepción (2) |
| 1 en Litigio y 1 en Recepción | Litigio (7) | Consultoría (4), Recepción (3) |

Con otras respuestas en el paso 12 o 13, cambian la distribución, los
promedios y el número de constancias; los 12 + 10 del `.sql` no cambian
(`generar.ts --resumen` los lista). Probado de punta a punta en local:
`supabase/pruebas/b5_ensayo/punta_a_punta.sh`.

---

# Permanente

| Tarea | Cada cuánto |
|---|---|
| Verificar que el respaldo de anoche corrió | Semanal — un vistazo a GitHub Actions |
| Revisar la prueba de restauración | Mensual — llega sola; si falla, avisa |
| Revisar los avisos de seguridad de Supabase | Mensual — Advisors → Security |
| Dar de baja las cuentas de quien deja la empresa cliente | Cuando cambie alguien en el cliente |
| Revisar el gasto de los modelos | Mensual, si el asistente está encendido |
| Reindexar la biblioteca al corregir una norma (`H05`) | Cada vez |
| Rotar el token de GitHub | Anual |
| Dar de baja a quien deja la firma | **El mismo día** |
