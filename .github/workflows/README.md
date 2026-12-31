# `.github/workflows/` — automatizaciones del repositorio

Cinco workflows. Ninguno despliega la aplicación —de eso se encarga Vercel solo—;
todos existen para que un error no se quede callado.

| Archivo | Qué hace | Cuándo corre | Necesita |
|---|---|---|---|
| `ci.yml` | Busca credenciales en el código, compila y revisa migraciones | Cada PR y cada push a `main` | **Nada** ✅ |
| `supabase-drift.yml` | Detecta cambios hechos a mano en la base | PR/push que toque `supabase/` | Supabase ✅ |
| `rls-check.yml` · `aislamiento` | Revisa la forma de la base real: RLS, políticas y permisos. Sólo lee | PR/push a `supabase/`, a `src/app/api/`, a la batería o al propio flujo + lunes | Supabase ✅ |
| `rls-check.yml` · `bateria` | Ataca una copia desechable como cada rol: ninguna empresa lee ni escribe en otra | Igual | **Nada** ✅ |
| `backup.yml` | Respalda la base cifrada a R2 | Diario 02:00 CDMX | **Cloudflare R2** ⏳ |
| `restore-test.yml` | Restaura el último respaldo en una base de prueba | Manual, día 1 de cada mes | R2 + proyecto desechable ⏳ |

---

## Qué funciona hoy y qué no

`ci.yml` corre desde el primer push y no pide nada. Mientras no exista
`package.json` se salta la compilación solo y sigue revisando lo demás; el día
que la Fase 00 cree el andamio, se enciende sin que haya que tocarlo.

`supabase-drift.yml` y el trabajo `aislamiento` de `rls-check.yml` funcionan en cuanto
cargues cuatro secretos (abajo). `rls-check` es la regla 1 de
[`CLAUDE.md`](../../CLAUDE.md) convertida en algo que se revisa solo.

El trabajo `bateria` no pide ningún secreto ni toca la base real: levanta la suya, prueba
las migraciones del repositorio y la apaga. ⚠️ No le agregues secretos.

El punto 7 de `aislamiento` depende de `20261227140000_bitacora_completa.sql` y
`20261227150000_sin_permiso_trigger.sql`, aplicadas en la base real el 28 dic 2026.

⚠️ **`backup.yml` va a fallar todas las noches hasta que exista el bucket de R2.**
Es a propósito: un respaldo que no está configurado tiene que verse, no
esconderse. Dos salidas honestas — termina
[`guias/04_CLOUDFLARE.md`](../../guias/04_CLOUDFLARE.md) §4, o comenta el bloque
`schedule:` mientras tanto y déjalo en `workflow_dispatch`. Lo que no vale es
acostumbrarse a la tacha roja.

⚠️ **GitHub apaga los workflows programados en repositorios sin actividad
durante 60 días.** Manda un correo antes. Si el repo se queda quieto una
temporada, revisa que el respaldo diario siga encendido.

---

## Secretos

Repositorio → *Settings* → *Secrets and variables* → **Actions**.

### Ahora — para deriva y RLS

| Secreto | De dónde sale |
|---|---|
| `SUPABASE_DB_URL` | Supabase → *Connect* → **Session pooler**, puerto 5432 |
| `SUPABASE_ACCESS_TOKEN` | supabase.com/dashboard/account/tokens |
| `SUPABASE_DB_PASSWORD` | La de la tarea `A02` |
| `SUPABASE_PROJECT_REF` | La parte `<ref>` de `<ref>.supabase.co` |

⚠️ **De las tres cadenas de conexión que ofrece Supabase, sólo sirve la de en
medio.** La *Direct connection* es IPv6-only y los runners de GitHub son
IPv4-only; el *Transaction pooler* (6543) no soporta prepared statements y
`pg_dump` los necesita. Tabla completa en
[`guias/01_GITHUB.md`](../../guias/01_GITHUB.md) §5.

⚠️ **La contraseña va percent-encoded dentro de la URL.** Si trae `@`, `#`, `/`
o `:`, la URL se parte y el error no dice nada útil.

### Después — para los respaldos

`BACKUP_GPG_PASSPHRASE` · `BACKUP_S3_DEST` · `BACKUP_S3_ENDPOINT` ·
`AWS_ACCESS_KEY_ID` · `AWS_SECRET_ACCESS_KEY` · `AWS_DEFAULT_REGION` (`auto`)
· `RESTORE_TEST_DB_URL`

Opcional como *variable* (no secreto): `BACKUP_RETENTION_DAYS`, default 30.

⚠️ **La passphrase de GPG se guarda en un lugar distinto del bucket.** Un
respaldo cifrado cuya llave está junto al respaldo es un archivo grande.

⚠️ **`RESTORE_TEST_DB_URL` nunca apunta a producción.** El volcado trae
`DROP ... IF EXISTS`. El workflow lo comprueba y aborta, pero el candado de
verdad es no confundirse al pegarla.

---

## Lo que estos workflows NO respaldan

`pg_dump` copia la base. **No copia el Storage**: las fotos de hallazgos, la
evidencia de acciones correctivas y los PDF de constancias viven en buckets de
Supabase y quedan fuera del `.sql.gpg`.

Hoy no importa —esos buckets están vacíos hasta la Fase 03—. **El día que entre
la primera auditoría con fotos, esto pasa a ser un hueco real:** la base
restaurada tendría los hallazgos con sus rutas de adjunto y ningún archivo
detrás. Queda anotado como pendiente de la Fase 03, con dos caminos posibles
—sincronizar los buckets a R2 desde este mismo workflow, o pagar el PITR de
Supabase Pro— y hay que decidir cuál antes de que existan los archivos, no
después.

---

## Cómo se lee un fallo

| Síntoma | Casi siempre es |
|---|---|
| `connection refused` en el respaldo | Se usó la *Direct connection* (IPv6). Cambia al Session pooler |
| `server version mismatch` | El runner usó psql 16. El paso que agrega `/usr/lib/postgresql/17/bin` al PATH no corrió |
| `password authentication failed` | La contraseña trae símbolos sin escapar dentro de la URL |
| El respaldo pesa 400 bytes | El script lo detecta y falla a propósito. Credenciales caducadas |
| `db diff` marca deriva y el PR trae migraciones | Todavía no se aplican. Si todo lo que lista viene de ellas, aplícalas y repite el trabajo; no generes otra migración |
| `db diff` marca deriva y nadie tocó nada | Alguien sí tocó algo desde el SQL Editor. Genera la migración con `supabase db diff -f <nombre>` |
| `rls-check` falla en una tabla nueva | Falta su política. No es un pendiente: es una fuga |
| `aislamiento` falla en «TRUNCATE o TRIGGER» | Faltan por aplicar las migraciones que dice el mensaje, o alguien repitió un `grant all on all tables` |
| `bateria` dice «está declarada en este script» o «quién la llama» | Hay una tabla o función nueva: siémbrala y decláralo en `scripts/verificar_aislamiento.mjs` |
| `bateria` falla en cualquier otra línea | Una fuga, o algo permitido que dejó de funcionar. La línea dice qué cuenta, qué intentó, qué se esperaba y qué pasó |
| `bateria` dice «no levanta …» o «preparar la pila» | Un servicio no arrancó. No probó nada: no es un verde |
