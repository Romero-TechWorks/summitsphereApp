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

La segunda migración de la fase (`20260821220000_tareas_y_depuracion.sql`): crea
`tareas_etapa` y abre el borrado de organizaciones y proyectos para el socio.
Mismos pasos que `B00`, desde la terminal de WSL:

```bash
npx supabase db push
npx supabase gen types typescript --linked > /tmp/database.ts && mv /tmp/database.ts src/types/database.ts
git diff --stat src/types/database.ts
```

Sin ella, la pestaña de tareas de un proyecto falla contra la base y el botón de
eliminar devuelve *«la operación no tocó ninguna fila»* — que es el RLS
rechazando en silencio, exactamente como está descrito en las trampas heredadas.

---

### `B00` — Aplicar la migración de la cartera · ✅ **HECHA** (21 ago 2026)

Aplicada y verificada: `npx supabase migration list --linked` da las cinco
migraciones con `local = remote`, y los tipos regenerados salieron **idénticos**
a los del repositorio. **Lo que sigue queda como referencia** para la próxima
migración, que la hay en cada fase.

El código de una fase espera tablas que todavía no existen en tu base. La
migración se escribe y se prueba en el repositorio; aplicarla es tuyo, como todo
lo que sale hacia fuera.

```bash
# 1. Sube el esquema nuevo a Supabase
npx supabase db push

# 2. Vuelve a generar los tipos de TypeScript desde la base ya actualizada.
#    En DOS pasos, a propósito — ver el aviso de abajo.
npx supabase gen types typescript --linked > /tmp/database.ts && \
  mv /tmp/database.ts src/types/database.ts

# 3. Comprueba si la base dice algo distinto de lo que dice el repositorio
git diff --stat src/types/database.ts
```

⚠️ **Esto se corre desde la terminal de WSL** (Debian), que es donde vive el
entorno de este proyecto: ahí `npx supabase` ya está instalado y el proyecto ya
está enlazado, con su token guardado. Si el comando responde *"no se reconoce
mv"*, no estás en WSL sino en CMD — abre la terminal correcta antes que buscar
otro comando.

⚠️ **Y NO mezcles npm entre Windows y WSL sobre esta carpeta.** `node_modules`
tiene binarios nativos compilados para Linux —el CLI de Supabase, `sharp`,
`esbuild`, el compilador de Next—; un `npm install` desde PowerShell los
sustituye por los de Windows y el siguiente `npm run build` en WSL falla con
errores que no se parecen a su causa. Salir de ahí obliga a borrar `node_modules`
y reinstalar desde un solo lado.

Si aun así hace falta correrlo desde Windows, el paso 2 cambia — `mv` no existe
en CMD:

```bat
:: CMD
npx supabase gen types typescript --linked > tipos.tmp && move /Y tipos.tmp src\types\database.ts
```

```powershell
# PowerShell
npx supabase gen types typescript --linked | Set-Content -Encoding utf8 tipos.tmp
Move-Item -Force tipos.tmp src\types\database.ts
```

⚠️ **En PowerShell, `>` no.** La versión que trae Windows (5.1) escribe el
archivo en UTF-16: el `database.ts` queda ilegible para las herramientas y el
`git diff` sale entero en rojo aunque no haya cambiado nada. `Set-Content
-Encoding utf8` lo evita.

⚠️ **`gen types` escribe a la pantalla, no a un archivo.** Si lo corres sin el
`>` te imprime miles de líneas de TypeScript en la terminal y no cambia nada. Eso
es normal, no es un error.

⚠️ **Y por eso va en dos pasos:** `comando > archivo` **vacía el archivo antes de
ejecutar el comando**. Si `gen types` falla a media faena —sesión caducada,
proyecto sin enlazar, un corte de red— te quedas con un `database.ts` vacío, y a
partir de ahí no compila nada con un error que no se parece a su causa. Con el
archivo temporal, si falla, el bueno sigue en su sitio.

⚠️ **El paso 2 no es opcional ni cosmético.** `src/types/database.ts` se escribió
a mano para poder programar contra tablas que aún no estaban aplicadas; el
generador es la única fuente de verdad. Si al regenerarlo aparece un `git diff`,
gana lo generado — y avísalo, porque significa que la base y el repositorio no
dicen lo mismo.

Si te pide iniciar sesión o dice *"Cannot find project ref"*, falta enlazar el
proyecto: `npx supabase login` y después
`npx supabase link --project-ref <el ref de tu proyecto>`.

⚠️ **Esto no cambia lo que hay en línea.** La app desplegada en Vercel sigue
siendo el código del último `push`: la base ya tiene las tablas, pero las
pantallas nuevas no llegan hasta que subas el código. `A09` —el redespliegue— es
sólo para las variables de entorno, no para el esquema.

Qué crea: `sitios`, `contactos`, `proyectos`, `proyecto_normas`,
`proyecto_sitios`, `bitacora_proyecto`, `normas` y `norma_clausulas` — estas dos
últimas **vacías**, que se llenan subiendo tu `.md` (ver `C01`).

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

⚠️ **Van en este orden, y `B00b` tiene que estar aplicada antes.** La segunda
amplía funciones que nacen en la migración de tareas.

```bash
# 1. El esquema del dominio: documentos, versiones, adjuntos, requisitos,
#    procesos, riesgos, indicadores y mediciones. Y amplía puedo_borrar_org()
#    para que una organización con documentos ya no se pueda borrar.
npx supabase db push

# 2. Los tipos, en DOS pasos —el redireccionamiento directo trunca el archivo
#    si el comando falla a media escritura.
npx supabase gen types typescript --linked > /tmp/database.ts && mv /tmp/database.ts src/types/database.ts

# 3. Comparar con lo que dice el repositorio. Si sale distinto, MANDA LO GENERADO.
git diff --stat src/types/database.ts
```

**Son dos archivos y van separados a propósito:**

| Migración | Qué hace |
|---|---|
| `20260822120000_sistemas_de_gestion.sql` | El esquema completo de la fase |
| `20260822120100_storage_documentos_y_evidencias.sql` | Los buckets `documentos` y `evidencias` y sus políticas |

⚠️ **Por qué separadas:** la segunda escribe políticas sobre `storage.objects`,
que es un esquema de Supabase y no nuestro. Según cómo esté configurado el
proyecto puede fallar por permisos, y dentro de la migración grande se llevaría
por delante el esquema entero de la fase. Si la segunda falla, el dominio ya está
aplicado y los buckets se crean a mano (`C03` y `C04`) — sólo faltarían las
políticas, y ahí sí avísame.

⚠️ `src/types/database.ts` ya trae los tipos de esta fase **escritos a mano** con
la forma del generador, para que el código compile antes de que apliques nada. Al
aplicarla se regeneran de verdad; **manda lo generado**, no lo que hay.

**Las dos migraciones se probaron enteras antes de dártelas** (22 ago 2026), en un
Postgres 17 desechable con las seis anteriores aplicadas en orden. Pasaron 17
comprobaciones de comportamiento: la herencia de `org_id`, el sello de la firma de
aprobación, que aprobar una versión jubile a la anterior, que una versión aprobada
no se deje editar, que un `no aplica` sin justificación se rechace, que una tarea
con evidencia obligatoria no se pueda dar por hecha sin adjunto, y que una
organización con documentos ya no se pueda borrar. Y los tipos generados desde ese
esquema salieron **idénticos** a los del repositorio. Eso no sustituye a aplicarla
—tu base tiene datos y la mía estaba vacía—, pero sí quiere decir que no vas a
encontrarte un error de sintaxis a media aplicación.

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

⚠️ **Va después de `C00`.** Amplía `puedo_borrar_org()`, `puedo_borrar_proyecto()`
y `heredar_org_del_adjunto()`, y añade la columna `hallazgo_id` a `adjuntos` —
las cuatro nacen en la migración de la Fase 02.

```bash
# 1. El esquema completo de la fase: programa, auditorías, alcance, equipo,
#    agenda, lista de verificación, hallazgos y su historial. Más la RPC
#    generar_lista_verificacion() y los dos candados de la regla 13.
npx supabase db push

# 2. Los tipos, en DOS pasos —el redireccionamiento directo trunca el archivo
#    si el comando falla a media escritura.
npx supabase gen types typescript --linked > /tmp/database.ts && mv /tmp/database.ts src/types/database.ts

# 3. Comparar con lo que dice el repositorio. Si sale distinto, MANDA LO GENERADO.
git diff --stat src/types/database.ts
```

**Es un solo archivo**: `20260824120000_auditorias_y_hallazgos.sql`. No hay una
segunda de Storage — el bucket `evidencias` ya se creó con los adjuntos en `C00`,
y las fotos de campo van ahí.

⚠️ **Esta migración QUITA permisos, y es a propósito.** Al final revoca el DELETE
de `hallazgos` y `auditorias`, y el INSERT/UPDATE/DELETE de `hallazgos_historial`,
a `anon`, `authenticated` **y `service_role`**. No es una restricción de más: sin
política de DELETE se detiene a `authenticated` y a nadie más, porque
`service_role` **se salta el RLS**. Es el mismo par de candados que ya protege a
`audit_logs` —quitar el permiso y un trigger que grita—, y por el mismo motivo:
en una firma de auditoría que un hallazgo no se pueda destruir no es higiene, es
el producto (CLAUDE.md regla 13).

**La migración se probó entera antes de dártela** (24 ago 2026), en un Postgres 17
desechable con las siete anteriores aplicadas en orden. Pasaron **42
comprobaciones de comportamiento**. Las que más importan:

- El folio `AUD-2026-001` lo asigna la base, el consecutivo avanza y **cruza
  organizaciones** —es el consecutivo de la firma—, y un folio ya puesto no se
  recalcula.
- **Dos auditores sin señal levantan el mismo `H-01` y la base RENUMERA en vez de
  rechazar.** Ésta es la que salva los 30 hallazgos del criterio de cierre.
- `generar_lista_verificacion()` toma sólo las cláusulas **hoja** auditables y
  activas, es idempotente y **no pisa lo ya evaluado**.
- Un hallazgo sin cláusula, con la evidencia en blanco o anulado sin motivo se
  rechaza.
- El historial lo escribe la base, una fila por campo que cambió, con su motivo y
  con quién lo hizo.
- **Ni `authenticated` ni el socio ni `service_role` borran un hallazgo o una
  auditoría, ni reescriben el historial.**
- Una organización o un proyecto con auditorías ya no se borra.

Eso no sustituye a aplicarla —tu base tiene datos y la mía estaba vacía—, pero sí
quiere decir que no vas a encontrarte un error de sintaxis a media aplicación.

### `D04` — Aplicar la migración de la evidencia de campo · **Bloquea: el recorrido en planta** ✅ **HECHA** 

⚠️ **Va después de `D00`.** Le pone una clave foránea a `auditoria_items`, que
nace ahí.

```bash
npx supabase db push
npx supabase gen types typescript --linked > /tmp/database.ts && mv /tmp/database.ts src/types/database.ts
git diff --stat src/types/database.ts
```

Un solo archivo: `20260824180000_evidencia_de_campo.sql`. Es corta y hace dos
cosas:

1. **`adjuntos.item_id`** — la foto y la nota dictada de un punto de la lista de
   verificación. Sin ella, la pantalla de recorrido no puede guardar una foto
   tomada antes de decidir el veredicto, ni la de un `conforme`, ni el audio de
   una nota.
2. **Un punto con evidencia ya no se quita de la lista.** ⚠️ Esto cierra un
   agujero: un `on delete cascade` **se salta el RLS**. La política de `adjuntos`
   sólo deja borrar evidencia a un socio, pero quitar un punto lo puede hacer
   cualquier editor — y el cascade se habría llevado sus fotos por delante en
   silencio, sin pasar por esa política.

**Se probó entera antes de dártela** (24 ago 2026), aplicando las nueve en orden
sobre un Postgres 17 desechable: **53 comprobaciones**, las 42 de `D00` más 11
nuevas. Las que importan: la foto de un punto hereda la organización del punto y
no la que manda el cliente; con hallazgo y punto a la vez **manda el hallazgo**
—es el campo más específico—; un punto con evidencia devuelve **cero filas** al
intentar borrarlo y sus fotos siguen ahí; uno en blanco sí se quita; y el
recorrido guarda **la hora del auditor**, no la del servidor.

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

`20260830120000_informe_de_auditoria.sql`. Es la más pequeña de todas: añade la
columna `auditorias.objetivo` y un trigger que fecha la emisión del informe en el
servidor.

**Por qué hacía falta.** Los dos formatos de la firma abren con «Objetivo», y
hasta ahora el objetivo sólo vivía en el programa anual — que puede no existir:
una preauditoría o una de seguimiento no cuelgan de ningún programa. Y
`informe_emitido_en` existía desde la Fase 03 sin que nadie la escribiera nunca,
así que la pestaña Plan llevaba desde entonces diciendo «Sin emitir» sin manera de
cambiarlo.

**Con ésta, las trece migraciones del proyecto están aplicadas y no queda
ninguna pendiente.**

**Comprobado antes de mandártela:** se aplicó en un Postgres 17 desechable con las
doce anteriores en orden y pasó **18 comprobaciones de comportamiento** — que el
servidor descarta la fecha de emisión que mande el navegador, que reemitir vuelve
a sellar, que retractar no re-sella, que editar cualquier otra cosa no toca esa
fecha, y **once de regresión**: el folio, el sello de cierre, la partición de
pruebas y que ni `authenticated` ni `service_role` puedan borrar evidencia.

### `D03` — Crear la carpeta de evidencias · → **movida a `C04`** (22 ago 2026) ✅ **HECHA** 

El bucket `evidencias` se crea con la migración de la Fase 02: los adjuntos se
adelantaron a F02·B2b. Ver `C04`.

### `D06` — Aplicar la migración del programa anual · **Bloquea: la frecuencia por proceso** ✅ **HECHA** 

`20260831120000_programa_anual_por_proceso.sql`. Sale de leer el `F-SG-09` que
mandaste el 31 ago 2026. Añade dos cosas:

1. **`programa_auditorias.alcance`** — el formato imprime criterios, alcance y
   objetivo juntos, y en la tabla sólo estaban dos. Es el mismo hueco que `D05`
   cerró en las auditorías.
2. **`programa_procesos`** — el renglón por proceso: su valor, las no
   conformidades del año anterior, cuántas auditorías le tocan y en qué meses.

**Cómo se aplica.** Igual que las anteriores: pégala en el editor SQL de Supabase
y ejecútala, o `npx supabase db push` si trabajas con la CLI.

✅ **Se puede aplicar sin prisa y sin avisar a nadie: es puramente aditiva.** Una
columna nullable y una tabla nueva. El despliegue que ya está en línea no las
conoce y sigue funcionando exactamente igual mientras tanto — no hay ventana en
la que la app quede a medias.

⚠️ **La decisión que quedó grabada aquí, y conviene que la confirmes.** Tu hoja de
cálculo y el texto de `P-SG-03` §5.2 no dicen lo mismo sobre la frecuencia:

| | Con 4 NC en un proceso de servicio (valor 2) |
|---|---|
| El texto del procedimiento | 8 auditorías al año |
| **Tu hoja `F-SG-09`** | **2 auditorías al año** |

Se codificó **la hoja**, tal como pediste: `puntos = valor × NC`, y `1 auditoría`
hasta 5 puntos, `2` por encima — nunca más de dos. Va en un CHECK de la base, así
que un 8 no se puede ni teclear. Si algún día el procedimiento se reescribe, esto
se cambia con una migración.

**Comprobado antes de mandártela:** se aplicó en un Postgres 17 desechable con las
trece anteriores en orden y pasó **47 comprobaciones de comportamiento** — la
fórmula y su frontera exacta en 5 puntos, que las columnas calculadas no se
puedan escribir a mano, que un proceso de otro cliente se rechace, que la cuenta
de pruebas no vea ni toque los renglones del cliente real, que el papel `lectura`
no pueda capturar, y que un programa aprobado ya no suelte sus procesos. **Nueve
de ellas son de regresión**: que el sello del informe, la partición de pruebas y
los candados de los hallazgos sigan intactos.

---

# FASE 04 · Acciones y seguimiento

### `E00` — Aplicar la migración de la fuente de la NC · **Bloquea: toda la Fase 04** ✅ **HECHA** 

`supabase/migrations/20260902120000_fuente_de_no_conformidad.sql`. Va **después**
de `20260831120000_programa_anual_por_proceso.sql`, que también está pendiente —
las migraciones se aplican en orden y ésa es la anterior.

Qué hace: deja que una no conformidad nazca de una queja, un incidente o un
indicador, y no sólo de una auditoría. Añade `fuente_nc` y `fuente_detalle` a
`hallazgos`, afloja `auditoria_id`, y le da a esas NC su propia serie de folio
(`NC-2026-007`, por cliente y año).

✅ **Es aditiva y se puede aplicar sin avisar a nadie.** Aflojar un NOT NULL nunca
rechaza una fila que antes pasaba, y las dos columnas nuevas tienen valor por
defecto. El despliegue que ya está en línea no las conoce y sigue funcionando
exactamente igual — no hay ventana de mantenimiento ni pantalla nueva que probar.

**Probada en Docker** con las catorce anteriores en orden **y con datos sembrados
antes de aplicarla** —el camino real, no una base vacía—: **41 comprobaciones de
comportamiento**, veinte de ellas de regresión.

⚠️ **Después de aplicarla, revisa que el relleno haya quedado bien.** La migración
deriva la fuente de las NC que ya existen a partir del tipo de su auditoría. En el
editor SQL de Supabase:

```sql
select a.tipo as tipo_auditoria, h.fuente_nc, count(*)
  from public.hallazgos h
  join public.auditorias a on a.id = h.auditoria_id
 group by 1, 2 order by 1;
```

Lo esperado: `interna` · `preauditoria` · `seguimiento` → `auditoria_interna`;
`certificacion_acompanamiento` → `auditoria_externa`; `proveedor` →
`auditoria_proveedor`. Si alguna auditoría estaba clasificada con un tipo que no
le tocaba, aquí se ve — y se corrige cambiando el tipo de la auditoría, no la
fuente del hallazgo.

### `E05` — Aplicar la migración del ciclo de acciones · **Bloquea: `/acciones`** ✅ **HECHA** 

`supabase/migrations/20260908120000_acciones_y_ciclo_de_mejora.sql`. Es la
decimosexta y va después de `20260902120000`, que ya está aplicada.

Qué hace: crea `acciones`, `planes_mejora`, `cambios_sgc`,
`cambios_sgc_documentos` y `quejas`; le añade a `hallazgos` el análisis de causa
raíz del `F-SG-07`, las tres preguntas de impacto, la aceptación del auditado y el
enlace de reincidencia; amplía el CHECK de `fuente_nc` de once a quince valores; y
le da a `adjuntos` su `accion_id`.

✅ **Es aditiva.** Tablas y columnas nuevas con valor por defecto, y un CHECK que
se **amplía** — ampliar nunca rechaza una fila que antes pasaba. El despliegue que
ya está en línea no conoce nada de esto y sigue funcionando igual.

**Probada en Docker** con las quince anteriores en orden **y con datos sembrados
antes de aplicarla**: **74 comprobaciones de comportamiento**, veinte de ellas de
regresión.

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

**Lo que arrastra, y se construye en F04·B1:** hace falta un calculador de días
hábiles y un calendario de días festivos oficiales de México. No es difícil, pero
no es aritmética de fechas y por eso se anota — con la trampa de siempre encima:
estas fechas son columnas `date` y formatearlas con `new Date()` las corre un día
(CLAUDE.md · trampas heredadas).

Los cuatro números van a `config_firma.plazos_default`, que ya existe como
columna. **Todavía no los escribe nadie**: se siembran en B1, junto con el código
que los lee — un valor de configuración que ninguna pantalla consulta es un
interruptor muerto (regla 11).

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

`20260922120000_cumplimiento_normativo.sql`. ⚠️ **Va después de la de avisos**
(`20260909120000`, aplicada el ~15 sep 2026), que es la decimoséptima.

**Qué crea:** los catálogos de la firma (`noms`, `nom_requisitos`,
`obligacion_tipos` — **los tres vacíos**), `sitio_areas`, `obligaciones`,
`vencimientos`, la RPC `generar_obligaciones_de_nom()`, el barrido de
vencimientos dentro de `correr_avisos_programados()`, y `adjuntos.obligacion_id`
/ `adjuntos.vencimiento_id`. **De paso amplía** el CHECK de
`notificaciones.categoria` con las cuatro categorías multinorma (hueco 29).

**Cómo se aplica.** Igual que las anteriores: pégala en el editor SQL de Supabase
y ejecútala, o `npx supabase db push` si trabajas con la CLI.

✅ **Es aditiva**: tablas nuevas, columnas nullable o con default y un CHECK que
se **amplía**. El despliegue en línea no la conoce y sigue igual mientras tanto.
⚠️ Pero el código de `/cumplimiento` **sí la necesita**: si despliegas el código
antes de aplicarla, esa pantalla falla al consultar tablas que no existen. El
orden es **primero la migración, después el push**.

**Tres cosas que salieron distintas de la especificación, y por qué:**

1. ⚠️ **`obligaciones.aplica` admite `null` = «sin decidir».** La spec pedía a la
   vez que la justificación fuera obligatoria siempre y que la RPC la dejara
   vacía: con `aplica NOT NULL` el INSERT de la RPC chocaba contra el CHECK. Con
   el tercer estado, la RPC genera los renglones sin decidir, la pantalla
   **propone** (trabajadores del sitio contra el rango del elemento) y en cuanto
   alguien decide —aplica o no aplica— la base exige la justificación. Además,
   **no se puede evaluar lo que no aplica**.
2. ⚠️ **`riesgos.tipo` NO se amplió.** Esa columna es la polaridad
   `riesgo/oportunidad`, no la categoría: meterle `continuidad` y `ambiental`
   mezclaría dos cosas. Los 19 tipos de `SGI-F-CA-23` necesitan columna propia y
   se deciden con el resto de esa matriz (Fase 02).
3. ✅ **`puedo_borrar_org()` recupera la partición de pruebas**, que la migración
   de acciones había perdido al reescribirla. No era explotable desde la app, pero
   la función tiene que ser verdad por sí sola.

**Comprobado antes de mandártela** (22 sep 2026): Postgres 17 desechable, las
diecisiete anteriores en orden **y datos sembrados antes de aplicarla**, con el
`auth.uid()` que lee la sesión simulada: **80 comprobaciones**, las catorce de la
spec más la regresión del cron de acciones, los adjuntos, las categorías y el
borrado de organizaciones. `src/types/database.ts` regenerado desde ese esquema:
**527 líneas añadidas, ninguna quitada**.

⚠️ **Y después de aplicarla, regenera los tipos contra la base real** para
confirmar que no hay diferencia: `npx supabase gen types typescript --linked`.


> 📋 **Qué pedir exactamente, y a quién, está en
> [`formatos_informeAuditorias/DOCUMENTOS_POR_PEDIR.md`](formatos_informeAuditorias/DOCUMENTOS_POR_PEDIR.md)
> · sección «Fase 05»** (15 sep 2026): las tres tareas de abajo son las
> **imprescindibles** de una lista de doce; el resto, si Summit no lo tiene, se
> diseña y ellos corrigen. Ahí está el mensaje de WhatsApp listo para mandar.
> Lo del cliente (`F-CM-02`, la serie `RH`, la serie `MT`) sólo sirve para
> contrastar.

### `F00b` — Aplicar la migración de la renovación · ✅ **HECHA** (23 sep 2026)

`20260923120000_renovacion_de_vencimientos.sql`. ⚠️ **Va después de `F00`**, y
**antes del push** del código de B2: la pestaña Vencimientos manda la columna
`renueva_id` al registrar una renovación, y sin la migración esa escritura se
rechaza.

**Qué hace.** Un estado más, `renovado`, y una columna, `renueva_id`. Cuando se
registra la renovación de un estudio, se da de alta **la emisión nueva** apuntando
a la anterior, y la base marca la anterior como renovada en la misma escritura.

**Por qué hacía falta, y no se vio al especificar.** Con lo que había, renovar un
estudio tenía dos caminos y los dos fallaban:

| Camino | Qué salía mal |
|---|---|
| Reescribir la misma fila con la fecha nueva | **Los avisos del ciclo nuevo no se mandaban nunca**: el cron marca cada aviso con el id del vencimiento para no repetirlo, y el de «vence en 90» ya se había mandado en el ciclo anterior. Y el estudio viejo, con su PDF, dejaba de verse |
| Dar de alta otro | El viejo se quedaba **en rojo como vencido para siempre**, en la lista, en el widget del tablero y en el semáforo |

✅ **Es aditiva**: una columna nullable y un CHECK que se amplía. El cron no se
toca — ya no mira los renovados.

**Comprobado antes de mandártela** (23 sep 2026), en dos corridas sobre Postgres 17:
aplicándola sobre una base que ya tenía vencimientos, **94 comprobaciones** —las 80
de `F00` más 14 nuevas: la anterior pasa a renovada, el cron no la toca ni avisa,
quitar la renovación la devuelve a su ciclo, no se renueva uno de otra
organización ni a sí mismo, el papel `lectura` no renueva—; y con las diecinueve
aplicadas desde cero, **las 80 de regresión**. `src/types/database.ts`: **10 líneas
añadidas, ninguna quitada**.

### `F00c` — Aplicar la migración de capacitación · **Bloquea: `/capacitacion`** · ✅ **HECHA** (23 sep 2026)

`20260924120000_capacitacion.sql`. ⚠️ **Va después de `F00b`, y antes del push**:
la pantalla `/capacitacion` consulta tablas que sin ella no existen.

**Qué crea:** los catálogos de la firma `cursos` y `proveedores_capacitacion`
(**vacíos**, los llenas tú), y por cliente `dnc` (programa anual), `sesiones` y
`asistentes` —con el folio y la fecha del DC-3 que manda el proveedor—; más
`adjuntos.sesion_id` y `adjuntos.asistente_id` para las fotos y el PDF del DC-3.
Ahora una organización con **sesiones impartidas** tampoco se borra.

✅ **Es aditiva.** Cómo se aplica: igual que las anteriores.

**Comprobado antes de mandártela** (23 sep 2026): sobre una base con todo lo de
B1 y B2 ya capturado, **125 comprobaciones** (las 94 anteriores más 31 de
capacitación: la CURP mal formada se rechaza, no hay DC-3 para quien no asistió,
un curso de pruebas no se cuela en un cliente real, un asistente con su DC-3
registrado no se quita, el papel `lectura` no captura…); y con las veinte
aplicadas desde cero, **las 94 de regresión**. `src/types/database.ts`: **398
líneas añadidas, ninguna quitada**. Especificación: `docs/14`.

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
> ⚠️ **No des de alta a nadie con rol `cliente` hasta que `F06·B1` esté en
> producción.** Hoy, según el papel que se le asigne, podría editar su expediente.

### `G00` — Aplicar la migración del buscador global · **Bloquea: el buscador de la barra superior** · ✅ **HECHA** (23 sep 2026)

`20260925120000_buscador_global.sql`, la **vigésima primera**. ⚠️ **Primero la
migración, después el push**: sin ella el buscador no se rompe, pero con señal
cada búsqueda responde «el servidor no contestó» y sólo busca en lo que el
aparato tiene descargado.

**Qué crea:** una función (`texto_busqueda`), una vista
(`indice_busqueda_global`) y una RPC (`buscar_global`). **No toca ninguna
tabla.** ✅ Es aditiva. Cómo se aplica: igual que las anteriores.

⚠️ **La vista lleva `security_invoker = true`, y es lo único que no se puede
perder** (regla 6): sin eso, el buscador enseñaría hallazgos de clientes que no
te tocan. Para comprobarlo después de aplicar, en el *SQL Editor*:

```sql
select relname, reloptions from pg_class where relname = 'indice_busqueda_global';
-- tiene que decir {security_invoker=true}
```

**Comprobado antes de mandártela** (23 sep 2026), con las veinte anteriores en
orden y datos sembrados: **17 comprobaciones**. Entre ellas: un consultor sólo
encuentra sus clientes asignados; la cuenta de pruebas sólo la partición demo;
«calibracion» sin acento encuentra «Calibración»; un folio a medias
(«AUD-2026-0») encuentra su auditoría; comillas y signos no rompen nada; y ni
`anon` ni un enlace sin sesión pueden llamarla. `src/types/database.ts`: **51
líneas añadidas, ninguna quitada**.

### `G00b` — Aplicar el arreglo del alta de organizaciones · **Bloquea: dar de alta cualquier cliente** · ✅ **HECHA** (29 sep 2026)

`20260929120000_alta_de_organizacion.sql`, la **vigésima segunda**. Sólo recrea
la política de lectura de `organizaciones`. **No toca ninguna tabla ni los
tipos.** ✅ Es aditiva. Cómo se aplica: igual que las anteriores. No necesita
push: el arreglo está entero en la base.

**Qué arregla:** desde `A10` (25 ago 2026), dar de alta un cliente fallaba con
«new row violates row-level security policy for table "organizaciones"» —
**en las dos particiones**, la de pruebas y la real—. La pantalla pide la fila
de vuelta al guardarla, y la política de lectura preguntaba a
`mis_organizaciones()`, que todavía no ve la fila que se está insertando. El
encabezado de la migración lo explica entero.

**Comprobado antes de mandártela** (29 sep 2026), con las veintiuna anteriores
en orden: sin ella, el alta falla para el socio de pruebas y el real; con ella,
pasan las dos, la real sigue sin ver la demo ni la demo la real, y un consultor
sigue sin poder dar de alta ni ver nada.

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
factor, crear otra, o usar la primera contraseña del administrador de la empresa. Lo acotan tres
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

2. **Cada administrador de una empresa activa el suyo durante el alta**, con la persona presente. Hasta
   entonces, Summit conoce su contraseña temporal.
3. **Se le explica a Summit en la sesión 3** (`docs/15` §5).

### `G09` — Aplicar el corte de accesos al convertir · **Bloquea: convertir una empresa a plataforma** · ✅ aplicada (28 dic 2026)

> ✅ La prueba (b) pasó el 28 dic 2026: con `dev` se subió un documento y una foto. La espera de un día y lo que sigue bloqueado hasta `F06·B2` siguen vigentes.

`20261227160000_corte_al_convertir.sql`, la **vigésima octava**. Va después de las otras cuatro de
`F06·B1` (`20261227120000` a `20261227150000`), y ninguna empresa se convierte antes de aplicarla:
las que ya fueran de plataforma no se cortan. ✅ No borra datos; reemplaza tres políticas de Storage. Se aplica
igual que las anteriores.

**Qué hace:** cuando una empresa pasa a plataforma, dejan de servir las contraseñas, sesiones, segundos
factores y ligas anteriores de su gente. Y en todas las empresas deja una sola forma de subir archivos, la que
usa la app (`docs/08` §4 y §5). ⚠️ **Esa gente no puede volver a entrar hasta `F06·B2`**, y si la empresa ya tuvo
administrador no admite otro, ni con una cuenta nueva: **hasta entonces no conviertas ninguna empresa que
ya tenga cuentas**.

**Antes de aplicarla**, en el *SQL Editor*. Sólo lee. **Tiene que salir vacío**; si sale algo, no la
apliques y pásame el resultado. Comprueba que `postgres`, el dueño de la función, puede en el esquema
`auth`: leer y cambiar `users`, leer y borrar en las tablas con `user_id`, poner un trigger en `users`,
`sessions` y `mfa_factors`, y saltarse el RLS. También que puede leer `storage.objects` y ponerle
un trigger, y que Storage guarda ahí quién sube cada archivo (`owner_id`).

```sql
with tablas as (
  select c.oid, c.relname, c.relrowsecurity
    from pg_class c
   where c.relnamespace = 'auth'::regnamespace and c.relkind in ('r','p')
     and (c.relname = 'users' or exists (select 1 from pg_attribute a
           where a.attrelid = c.oid and a.attname = 'user_id' and not a.attisdropped))
)
select 'auth.' || t.relname || ': falta ' || p as falta
  from tablas t, unnest(array['SELECT','UPDATE','DELETE','TRIGGER']) p
 where not has_table_privilege('postgres', t.oid, p)
   and (p = 'SELECT'
        or (p = 'UPDATE'  and t.relname = 'users')
        or (p = 'DELETE'  and t.relname <> 'users')
        or (p = 'TRIGGER' and t.relname in ('users','sessions','mfa_factors')))
union all
select 'no existe auth.' || x from unnest(array['users','sessions','refresh_tokens','mfa_factors','one_time_tokens','identities','flow_state']) x
 where to_regclass('auth.' || x) is null
union all
select 'auth.users no tiene ' || x
  from unnest(array['encrypted_password','phone','phone_confirmed_at','confirmation_token','recovery_token','reauthentication_token','email_change',
                    'email_change_token_new','email_change_token_current','email_change_confirm_status','phone_change','phone_change_token']) x
 where not exists (select 1 from pg_attribute where attrelid = 'auth.users'::regclass and attname = x and not attisdropped)
union all
select 'storage.objects: falta ' || p from unnest(array['SELECT','TRIGGER']) p where not has_table_privilege('postgres', 'storage.objects', p)
union all
select 'storage.objects no tiene owner_id'
 where not exists (select 1 from pg_attribute where attrelid = 'storage.objects'::regclass and attname = 'owner_id' and not attisdropped)
union all
select 'Storage no guarda quién sube: ninguno de los ' || count(*) || ' archivos trae owner_id'
  from storage.objects o having count(*) > 0 and count(to_jsonb(o) ->> 'owner_id') = 0
union all
select 'postgres no se salta el RLS' where not (select rolbypassrls or rolsuper from pg_roles where rolname = 'postgres')
union all
select 'quien corre esto no es postgres, sino ' || current_user where current_user <> 'postgres';
```

⚠️ **Desde esta migración, si el Storage real no informa `storage.operation`, nadie de Summit puede subir
archivos**: ni documentos ni evidencias. Por eso, tres pasos más.

**(a) Confírmalo antes de aplicar.** También en el *SQL Editor*, y sólo lee:

```sql
select (select count(*) from storage.migrations where name in ('operation-function', 'operation-ergonomics')) as versiones,
       (select coalesce(sum(calls), 0) from extensions.pg_stat_statements
         where query like '%set_config(''storage.operation''%' and query like '%storage.allow_delete_query%') as veces;
```

| Sale | Qué significa |
|---|---|
| `veces` mayor que 0 | Storage la está informando. **Aplica.** |
| `veces` 0 y `versiones` 2 | Tu Storage es de una versión que la informa, pero la base no guardó la prueba. Confírmalo con la bitácora de Storage, abajo |
| `versiones` 0 o 1, y `veces` 0 | **No apliques** y pásame el resultado |
| Un error | Pásamelo; no apliques todavía |

En la bitácora: *Logs* → *Storage*, abre el renglón de una subida reciente (`POST` a `/object/documentos/…` o
`/object/evidencias/…`) y busca `operation`. Tiene que decir `storage.object.upload`. Si no lo encuentras, no
apliques y dímelo.

**(b) Pruébalo en cuanto la apliques**, con tu cuenta `dev` y en una empresa de prueba: sube el archivo de una
versión de documento y una foto de evidencia, y abre los dos. Si alguno dice *«new row violates row-level
security policy»*, corre (c). Una foto que no entró sigue en el teléfono: se reintenta desde el panel.

**(c) Para regresar sólo esas tres políticas**, si (b) falla. Lo demás de la migración se queda. ⚠️ Mientras
estén así, **no conviertas ninguna empresa**, y avísame.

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

⚠️ **No conviertas ninguna empresa hasta un día después de aplicarla.** Una liga de subida pedida antes sigue
viva hasta que vence, y con ella todavía se puede perder un archivo. La documentación de Supabase dice 2 horas para
las ligas y hasta 24 para las subidas por partes; la vigencia de tu proyecto no la hemos comprobado. La app nunca
ha pedido ligas de ésas. Si usaste (c), el día se cuenta desde que la lista vuelva a quedar puesta.

### `G10` — Aplicar la bitácora legible · **Bloquea: desplegar *Admin → Bitácora*** · 🆕 (28 dic 2026)

`20261228120000_bitacora_legible.sql`, la **vigésima novena**. ✅ No borra ni cambia datos: añade dos funciones de
lectura y un índice. Se aplica **antes** de desplegar; sin ella, la pestaña da error. La app anterior funciona igual con ella.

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

### `J06` — Elegir el servicio de correo · **Bloquea: los avisos por correo de `F09·B5`** · 🆕 (26 dic 2026)

La app manda notificaciones, pero no correos. Hace falta contratar un servicio de envío y
dar de alta el dominio de Summit para que no caigan en spam. Al llegar a `B5` se te
presentan opciones con su costo; tú eliges, y la llave la tecleas tú.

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
