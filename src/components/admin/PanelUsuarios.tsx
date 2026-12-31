'use client'

import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/query/keys'
import { aplicarEscritura } from '@/lib/query/cache'
import { mensajeDeError } from '@/lib/supabase/errores'
import { DESCRIPCION_ROL, esRol, etiquetaRol, ROLES } from '@/lib/auth/roles'
import {
  actualizarPerfil,
  cambiarActivoCuenta,
  cambiarCorreoDeAcceso,
  cambioElCorreo,
  cuentasDePlataforma,
  darDeAltaCuenta,
  empresasParaNombrar,
  listarCuentas,
  nombrarAdministrador,
  nuevaContrasenaTemporal,
  obtenerUsuarioActual,
  type EmpresaParaNombrar,
  type Usuario,
} from '@/lib/queries/usuarios'
import { useEnLinea } from '@/lib/offline/estado'
import { useEsMovil } from '@/lib/utils/useEsMovil'
import Aviso from '@/components/ui/Aviso'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import EstadoVacio from '@/components/ui/EstadoVacio'
import Input from '@/components/ui/Input'
import Lista, { Fila } from '@/components/ui/Lista'
import Modal from '@/components/ui/Modal'
import Select from '@/components/ui/Select'
import Skeleton from '@/components/ui/Skeleton'
import Textarea from '@/components/ui/Textarea'
import { IconoEquipo } from '@/components/ui/Iconos'

const FORM_ALTA = 'form-alta-cuenta'
const FORM_PERFIL = 'form-perfil-cuenta'
const FORM_CORREO = 'form-correo-cuenta'
const FORM_NOMBRAR = 'form-nombrar-administrador'

type Dialogo =
  | { tipo: 'alta' }
  | { tipo: 'perfil'; usuario: Usuario }
  | { tipo: 'confirmar-contrasena'; usuario: Usuario }
  | { tipo: 'confirmar-baja'; usuario: Usuario }
  | { tipo: 'correo'; usuario: Usuario; nuevo: string; confirmar: boolean }
  | { tipo: 'nombrar'; usuario: Usuario; empresas: EmpresaParaNombrar[]; elegida: EmpresaParaNombrar | null }
  | { tipo: 'nombrado'; usuario: Usuario; en: EmpresaParaNombrar }
  | { tipo: 'contrasena'; nombre: string; correo: string; contrasena: string; nueva: boolean }
  | null

/**
 * **Usuarios** [F06·B3] — `/admin?tab=usuarios`. Sólo la ve un socio.
 *
 * Decisión del dueño (23 sep 2026): **el socio da de alta la cuenta con una
 * contraseña temporal**, se la entrega a la persona, y ésta la cambia al entrar
 * (`src/proxy.ts` → `/contrasena`). La temporal se enseña **una sola vez**: no
 * se guarda en ningún sitio, y si se pierde se genera otra.
 *
 * Qué va por dónde, y por qué:
 *
 * - **Alta, contraseña temporal, correo de acceso y baja** → `/api/users`, con `service_role`.
 *   Tocan `auth.users`, y la baja además **bloquea** la cuenta: `activo = false`
 *   a secas no le cierra la puerta a un consultor (ver la ruta).
 * - **Nombre, teléfono, rol y certificaciones** → la cola, como cualquier fila.
 *   El RLS y `proteger_rol_usuario()` ya deciden quién puede.
 *
 * - **Nombrar administrador** de una empresa de plataforma [F06·B2] → la base, con la
 *   sesión del socio: ella decide si se puede. La persona entra con «Olvidé mi contraseña».
 *
 * ⚠️ **La asignación a clientes NO está aquí**, sigue en la pestaña Equipo de
 * cada expediente: se decide mirando al cliente, no a la persona (F01·B1).
 */
export default function PanelUsuarios() {
  const cliente = useQueryClient()
  const [dialogo, setDialogo] = useState<Dialogo>(null)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [avisos, setAvisos] = useState<string[]>([])
  const enLinea = useEnLinea()
  const esMovil = useEsMovil()

  const { data: yo } = useQuery({ queryKey: queryKeys.usuario.actual(), queryFn: obtenerUsuarioActual })
  const cuentas = useQuery({ queryKey: queryKeys.admin.usuarios(), queryFn: listarCuentas })
  // Cuelga de la lista: se vuelve a pedir con ella.
  const plataforma = useQuery({ queryKey: [...queryKeys.admin.usuarios(), 'plataforma'], queryFn: cuentasDePlataforma, enabled: yo?.rol === 'socio' })

  function refrescar() {
    void cliente.invalidateQueries({ queryKey: queryKeys.admin.usuarios() })
    void cliente.invalidateQueries({ queryKey: queryKeys.cartera.usuariosFirma() })
  }

  function poner(fila: Usuario, encolado: boolean) {
    aplicarEscritura<Usuario>({
      cliente,
      clave: queryKeys.admin.usuarios(),
      encolado,
      actualizar: (p) => p.map((u) => (u.id === fila.id ? fila : u)),
      ademasInvalidar: [queryKeys.cartera.usuariosFirma()],
    })
  }

  async function correr(accion: () => Promise<void>) {
    setOcupado(true)
    setError(null)
    setAvisos([])
    try {
      await accion()
    } catch (problema) {
      setError(mensajeDeError(problema))
    } finally {
      setOcupado(false)
    }
  }

  const alta = (datos: { nombre: string; correo: string; rol: string; telefono: string }) => correr(async () => {
    const r = await darDeAltaCuenta(datos)
    setAvisos(r.avisos ?? [])
    refrescar()
    setDialogo({ tipo: 'contrasena', nombre: datos.nombre, correo: datos.correo.toLowerCase(), contrasena: r.contrasena, nueva: true })
  })

  const guardarPerfil = (u: Usuario, datos: Pick<Usuario, 'nombre' | 'telefono' | 'rol' | 'certificaciones'>) => correr(async () => {
    const { fila, encolado } = await actualizarPerfil(u, datos)
    poner(fila, encolado)
    setDialogo(null)
  })

  const resetear = (u: Usuario) => correr(async () => {
    const r = await nuevaContrasenaTemporal(u.id)
    setAvisos(r.avisos ?? [])
    setDialogo({ tipo: 'contrasena', nombre: u.nombre, correo: u.correo, contrasena: r.contrasena, nueva: false })
  })

  const alternarActivo = (u: Usuario) => correr(async () => {
    const r = await cambiarActivoCuenta(u.id, !u.activo)
    setAvisos(r.avisos ?? [])
    poner(r.usuario, false)
    setDialogo(null)
  })

  const cambiarCorreo = (u: Usuario, nuevo: string) => correr(async () => {
    const r = await cambiarCorreoDeAcceso(u.id, nuevo)
    setAvisos(r.avisos ?? [])
    poner(r.usuario, false)
    setDialogo(null)
  })

  const abrirNombrar = (u: Usuario) => correr(async () => {
    const empresas = await empresasParaNombrar(u.id)
    setDialogo({ tipo: 'nombrar', usuario: u, empresas, elegida: null })
  })

  const nombrar = (u: Usuario, en: EmpresaParaNombrar) => correr(async () => {
    try {
      await nombrarAdministrador(en.org_id, u.id, en.correo)
    } catch (fallo) {
      // Otro socio le cambió el correo mientras tanto: se vuelve a pedir, para confirmar sobre el de hoy.
      if (cambioElCorreo(fallo)) setDialogo({ tipo: 'nombrar', usuario: u, empresas: await empresasParaNombrar(u.id), elegida: null })
      throw fallo
    }
    setDialogo({ tipo: 'nombrado', usuario: u, en })
  })

  const lista = cuentas.data ?? []

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginBottom: 8 }}>
        <p style={{ fontSize: 13, color: 'var(--texto-dim)', margin: 0, lineHeight: 1.5 }}>
          Las cuentas de la firma. Qué clientes ve cada quien se decide en la pestaña <strong>Equipo</strong> de
          cada expediente.
        </p>
        <Button variante="primario" tamano="sm" onClick={() => { setError(null); setDialogo({ tipo: 'alta' }) }}>
          Dar de alta
        </Button>
      </div>

      {error && !dialogo && <div style={{ margin: '8px 0' }}><Aviso tono="error">{error}</Aviso></div>}
      {avisos.map((a) => <div key={a} style={{ margin: '8px 0' }}><Aviso tono="advertencia">{a}</Aviso></div>)}

      {cuentas.isPending ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {[0, 1, 2].map((i) => <Skeleton key={i} alto={44} radio={4} />)}
        </div>
      ) : cuentas.isError ? (
        <Aviso tono="error">No se pudo leer la lista de cuentas: {mensajeDeError(cuentas.error)}</Aviso>
      ) : lista.length === 0 ? (
        <EstadoVacio titulo="Sin cuentas" descripcion="Da de alta a la primera persona de la firma." />
      ) : (
        <Lista etiqueta="Cuentas de la firma">
          {lista.map((u) => {
            const soyYo = u.id === yo?.id
            const acciones = (
              <span style={{ display: 'inline-flex', gap: 4, flexWrap: 'wrap', justifyContent: esMovil ? 'flex-start' : 'flex-end' }}>
                {!u.activo && <Badge tono="neutro">Baja</Badge>}
                <Button variante="fantasma" tamano="sm" onClick={() => { setError(null); setDialogo({ tipo: 'perfil', usuario: u }) }}>
                  Editar
                </Button>
                {!soyYo && u.activo && u.rol === 'cliente' && (
                  <Button variante="fantasma" tamano="sm" disabled={ocupado} onClick={() => void abrirNombrar(u)}>
                    Nombrar administrador
                  </Button>
                )}
                {!soyYo && u.activo && (
                  <Button variante="fantasma" tamano="sm" onClick={() => { setError(null); setDialogo({ tipo: 'confirmar-contrasena', usuario: u }) }}>
                    Contraseña
                  </Button>
                )}
                {!soyYo && (
                  <Button
                    variante="fantasma"
                    tamano="sm"
                    disabled={ocupado}
                    onClick={() => { setError(null); if (u.activo) setDialogo({ tipo: 'confirmar-baja', usuario: u }); else void alternarActivo(u) }}
                  >
                    {u.activo ? 'Baja' : 'Reactivar'}
                  </Button>
                )}
              </span>
            )
            return (
              <Fila
                key={u.id}
                Icono={IconoEquipo}
                titulo={<span style={{ opacity: u.activo ? 1 : 0.55 }}>{u.nombre}{soyYo ? ' (tú)' : ''}</span>}
                meta={
                  <>
                    <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{u.correo}</span>
                    <span>{etiquetaRol(u.rol)}</span>
                    {u.es_dev && <span className="mono">DEV</span>}
                    {!u.activo && <span>Dada de baja</span>}
                    {/* En el teléfono van abajo: a la derecha tapaban el correo. */}
                    {esMovil && <span style={{ flexBasis: '100%', marginLeft: -10 }}>{acciones}</span>}
                  </>
                }
                derecha={esMovil ? undefined : acciones}
              />
            )
          })}
        </Lista>
      )}

      {/* ── Alta ─────────────────────────────────────────────────────────── */}
      <Modal
        abierto={dialogo?.tipo === 'alta'}
        alCerrar={() => setDialogo(null)}
        titulo="Nueva cuenta"
        pie={
          <>
            <Button variante="fantasma" onClick={() => setDialogo(null)}>Cancelar</Button>
            <Button variante="primario" type="submit" form={FORM_ALTA} cargando={ocupado}>Dar de alta</Button>
          </>
        }
      >
        {error && <div style={{ marginBottom: 12 }}><Aviso tono="error">{error}</Aviso></div>}
        {dialogo?.tipo === 'alta' && <FormularioAlta alEnviar={alta} />}
      </Modal>

      {/* ── Perfil ───────────────────────────────────────────────────────── */}
      <Modal
        abierto={dialogo?.tipo === 'perfil'}
        alCerrar={() => setDialogo(null)}
        titulo={dialogo?.tipo === 'perfil' ? dialogo.usuario.nombre : ''}
        pie={
          <>
            <Button variante="fantasma" onClick={() => setDialogo(null)}>Cancelar</Button>
            <Button variante="primario" type="submit" form={FORM_PERFIL} cargando={ocupado}>Guardar</Button>
          </>
        }
      >
        {error && <div style={{ marginBottom: 12 }}><Aviso tono="error">{error}</Aviso></div>}
        {dialogo?.tipo === 'perfil' && (
          <FormularioPerfil
            key={dialogo.usuario.id}
            usuario={dialogo.usuario}
            soyYo={dialogo.usuario.id === yo?.id}
            alCambiarCorreo={() => {
              setError(null)
              setDialogo({ tipo: 'correo', usuario: dialogo.usuario, nuevo: '', confirmar: false })
            }}
            alEnviar={(datos) => guardarPerfil(dialogo.usuario, datos)}
          />
        )}
      </Modal>

      {/* ── Correo de acceso: se escribe, y luego se confirma ────────────── */}
      <Modal
        abierto={dialogo?.tipo === 'correo'}
        alCerrar={() => setDialogo(null)}
        titulo="Cambiar correo de acceso"
        pie={dialogo?.tipo === 'correo' && (
          <>
            <Button
              variante="fantasma"
              disabled={ocupado}
              onClick={() => { setError(null); setDialogo(dialogo.confirmar ? { ...dialogo, confirmar: false } : null) }}
            >
              {dialogo.confirmar ? 'Corregir' : 'Cancelar'}
            </Button>
            {dialogo.confirmar ? (
              <Button key="cambiar" variante="primario" cargando={ocupado} disabled={!enLinea} onClick={() => void cambiarCorreo(dialogo.usuario, dialogo.nuevo)}>
                Cambiar correo
              </Button>
            ) : (
              <Button key="continuar" variante="primario" type="submit" form={FORM_CORREO} disabled={!enLinea}>Continuar</Button>
            )}
          </>
        )}
      >
        {!enLinea && (
          <div style={{ marginBottom: 12 }}>
            <Aviso tono="advertencia">Sin conexión. Cambiar el correo de acceso necesita internet.</Aviso>
          </div>
        )}
        {error && <div style={{ marginBottom: 12 }}><Aviso tono="error">{error}</Aviso></div>}
        {dialogo?.tipo === 'correo' && (dialogo.confirmar ? (
          <ConfirmacionCorreo usuario={dialogo.usuario} nuevo={dialogo.nuevo} />
        ) : (
          <FormularioCorreo
            usuario={dialogo.usuario}
            inicial={dialogo.nuevo}
            dePlataforma={plataforma.data?.includes(dialogo.usuario.id) ?? false}
            alContinuar={(nuevo) => { setError(null); setDialogo({ ...dialogo, nuevo, confirmar: true }) }}
          />
        ))}
      </Modal>

      {/* ── Nombrar administrador: se elige la empresa, y luego se confirma ── */}
      <Modal
        abierto={dialogo?.tipo === 'nombrar'}
        alCerrar={() => setDialogo(null)}
        titulo="Nombrar administrador"
        pie={dialogo?.tipo === 'nombrar' && (
          <>
            <Button
              variante="fantasma"
              disabled={ocupado}
              onClick={() => { setError(null); setDialogo(dialogo.elegida ? { ...dialogo, elegida: null } : null) }}
            >
              {dialogo.elegida ? 'Regresar' : 'Cancelar'}
            </Button>
            {dialogo.elegida ? (
              <Button key="nombrar" variante="primario" cargando={ocupado} disabled={!enLinea} onClick={() => { if (dialogo.elegida) void nombrar(dialogo.usuario, dialogo.elegida) }}>
                Nombrar
              </Button>
            ) : dialogo.empresas.some((e) => !e.motivo) && (
              <Button key="continuar" variante="primario" type="submit" form={FORM_NOMBRAR} disabled={!enLinea}>Continuar</Button>
            )}
          </>
        )}
      >
        {!enLinea && (
          <div style={{ marginBottom: 12 }}>
            <Aviso tono="advertencia">Sin conexión. Nombrar administrador necesita internet.</Aviso>
          </div>
        )}
        {error && <div style={{ marginBottom: 12 }}><Aviso tono="error">{error}</Aviso></div>}
        {dialogo?.tipo === 'nombrar' && (dialogo.elegida ? (
          <ConfirmacionAdministrador usuario={dialogo.usuario} en={dialogo.elegida} />
        ) : (
          <FormularioNombrar
            usuario={dialogo.usuario}
            empresas={dialogo.empresas}
            alContinuar={(elegida) => { setError(null); setDialogo({ ...dialogo, elegida }) }}
          />
        ))}
      </Modal>

      <Modal
        abierto={dialogo?.tipo === 'nombrado'}
        alCerrar={() => setDialogo(null)}
        titulo="Ya es administrador"
        pie={<Button variante="primario" onClick={() => setDialogo(null)}>Entendido</Button>}
      >
        {dialogo?.tipo === 'nombrado' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, lineHeight: 1.55 }}>
            <p style={{ margin: 0 }}>
              <strong>{dialogo.usuario.nombre}</strong> administra <strong>{dialogo.en.empresa}</strong>. Avísale que ya
              puede entrar, así:
            </p>
            <ol style={{ margin: 0, paddingLeft: 20, listStyle: 'decimal' }}>
              <li>En la pantalla de entrada, <strong>Olvidé mi contraseña</strong>.</li>
              <li>Escribe <span className="mono" style={{ overflowWrap: 'anywhere' }}>{dialogo.en.correo}</span> y abre la liga que le llega.</li>
              <li>Pone su contraseña, entra y activa su segundo factor.</li>
            </ol>
          </div>
        )}
      </Modal>

      {/* ── Confirmaciones ──────────────────────────────────────────────── */}
      <Modal
        abierto={dialogo?.tipo === 'confirmar-contrasena' || dialogo?.tipo === 'confirmar-baja'}
        alCerrar={() => setDialogo(null)}
        titulo={dialogo?.tipo === 'confirmar-baja' ? 'Dar de baja' : 'Contraseña temporal nueva'}
        pie={
          <>
            <Button variante="fantasma" onClick={() => setDialogo(null)}>Cancelar</Button>
            <Button
              variante="primario"
              cargando={ocupado}
              onClick={() => {
                if (dialogo?.tipo === 'confirmar-baja') void alternarActivo(dialogo.usuario)
                if (dialogo?.tipo === 'confirmar-contrasena') void resetear(dialogo.usuario)
              }}
            >
              {dialogo?.tipo === 'confirmar-baja' ? 'Dar de baja' : 'Generar'}
            </Button>
          </>
        }
      >
        {error && <div style={{ marginBottom: 12 }}><Aviso tono="error">{error}</Aviso></div>}
        {dialogo?.tipo === 'confirmar-baja' && (
          <p style={{ margin: 0, lineHeight: 1.55 }}>
            <strong>{dialogo.usuario.nombre}</strong> deja de poder entrar a la app en cuanto confirmes. Su cuenta
            no se borra —lo que firmó sigue firmado con su nombre— y se puede reactivar desde esta lista.
          </p>
        )}
        {dialogo?.tipo === 'confirmar-contrasena' && (
          <p style={{ margin: 0, lineHeight: 1.55 }}>
            La contraseña actual de <strong>{dialogo.usuario.nombre}</strong> deja de servir. Recibirás una temporal
            para entregársela, y la app le pedirá cambiarla al entrar.
          </p>
        )}
      </Modal>

      {/* ── La contraseña, una sola vez ─────────────────────────────────── */}
      <Modal
        abierto={dialogo?.tipo === 'contrasena'}
        alCerrar={() => setDialogo(null)}
        titulo={dialogo?.tipo === 'contrasena' && dialogo.nueva ? 'Cuenta creada' : 'Contraseña temporal'}
        pie={<Button variante="primario" onClick={() => setDialogo(null)}>Ya la entregué</Button>}
      >
        {dialogo?.tipo === 'contrasena' && <ContrasenaUnaVez {...dialogo} />}
      </Modal>
    </>
  )
}

function FormularioAlta({ alEnviar }: { alEnviar: (d: { nombre: string; correo: string; rol: string; telefono: string }) => void }) {
  const [nombre, setNombre] = useState('')
  const [correo, setCorreo] = useState('')
  const [rol, setRol] = useState('consultor')
  const [telefono, setTelefono] = useState('')

  return (
    <form
      id={FORM_ALTA}
      onSubmit={(e) => { e.preventDefault(); alEnviar({ nombre: nombre.trim(), correo: correo.trim(), rol, telefono: telefono.trim() }) }}
      style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
    >
      <Input etiqueta="Nombre" required value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="off" />
      <Input
        etiqueta="Correo"
        type="email"
        required
        value={correo}
        onChange={(e) => setCorreo(e.target.value)}
        autoComplete="off"
        ayuda="Es con lo que va a entrar. No se le manda ningún correo."
      />
      <SelectorRol valor={rol} alCambiar={setRol} />
      <Input etiqueta="Teléfono" type="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
    </form>
  )
}

function FormularioPerfil({
  usuario,
  soyYo,
  alCambiarCorreo,
  alEnviar,
}: {
  usuario: Usuario
  soyYo: boolean
  alCambiarCorreo: () => void
  alEnviar: (d: Pick<Usuario, 'nombre' | 'telefono' | 'rol' | 'certificaciones'>) => void
}) {
  const [nombre, setNombre] = useState(usuario.nombre)
  const [telefono, setTelefono] = useState(usuario.telefono ?? '')
  const [rol, setRol] = useState(usuario.rol)
  const [certificaciones, setCertificaciones] = useState(usuario.certificaciones.join('\n'))

  return (
    <form
      id={FORM_PERFIL}
      onSubmit={(e) => {
        e.preventDefault()
        alEnviar({
          nombre: nombre.trim() || usuario.nombre,
          telefono: telefono.trim() || null,
          rol,
          certificaciones: certificaciones.split('\n').map((c) => c.trim()).filter(Boolean),
        })
      }}
      style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span style={{ minWidth: 0, fontSize: 13, color: 'var(--texto-dim)', overflowWrap: 'anywhere' }}>{usuario.correo}</span>
        {!soyYo && <Button tamano="sm" onClick={alCambiarCorreo}>Cambiar correo de acceso</Button>}
      </div>
      <Input etiqueta="Nombre" required value={nombre} onChange={(e) => setNombre(e.target.value)} />
      <Input etiqueta="Teléfono" type="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
      {soyYo ? (
        // Un socio que se quita el rol a sí mismo pierde en ese instante la
        // pantalla desde la que podría devolvérselo.
        <p style={{ margin: 0, fontSize: 13, color: 'var(--texto-dim)' }}>
          Rol: <strong>{etiquetaRol(usuario.rol)}</strong>. Tu propio rol lo cambia otro socio.
        </p>
      ) : (
        <SelectorRol valor={rol} alCambiar={setRol} />
      )}
      <Textarea
        etiqueta="Certificaciones"
        rows={3}
        value={certificaciones}
        onChange={(e) => setCertificaciones(e.target.value)}
        ayuda="Una por renglón. Salen impresas en el informe: «Auditor líder ISO 9001»."
      />
    </form>
  )
}

function FormularioCorreo({
  usuario,
  inicial,
  dePlataforma,
  alContinuar,
}: {
  usuario: Usuario
  inicial: string
  dePlataforma: boolean
  alContinuar: (nuevo: string) => void
}) {
  const [nuevo, setNuevo] = useState(inicial)
  const [problema, setProblema] = useState<string | null>(null)

  return (
    <form
      id={FORM_CORREO}
      onSubmit={(e) => {
        e.preventDefault()
        // En minúsculas, como lo guarda la base: la confirmación enseña lo que va a quedar.
        const limpio = nuevo.trim().toLowerCase()
        if (limpio === usuario.correo) { setProblema('Ése ya es su correo.'); return }
        alContinuar(limpio)
      }}
      style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
    >
      {problema && <Aviso tono="error">{problema}</Aviso>}
      <p style={{ margin: 0, lineHeight: 1.55, overflowWrap: 'anywhere' }}>
        <strong>{usuario.nombre}</strong> entra hoy con {usuario.correo}.
      </p>
      {dePlataforma && (
        <Aviso tono="advertencia">
          Esta cuenta es, o fue, de una empresa de plataforma. Si todavía lo es, Summit no le cambia el correo y aquí se va
          a rechazar: el de su gente lo cambia el administrador de la empresa, y el de un administrador no se cambia desde la app.
        </Aviso>
      )}
      <Input
        etiqueta="Correo nuevo"
        type="email"
        required
        maxLength={254}
        value={nuevo}
        onChange={(e) => { setNuevo(e.target.value); setProblema(null) }}
        autoComplete="off"
        ayuda="Es con lo que va a entrar. No se le manda ningún correo."
      />
    </form>
  )
}

function ConfirmacionCorreo({ usuario, nuevo }: { usuario: Usuario; nuevo: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <p style={{ margin: 0, lineHeight: 1.55 }}>
        Revisa el correo de <strong>{usuario.nombre}</strong> letra por letra: si está mal, no podrá entrar.
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '6px 12px', alignItems: 'baseline' }}>
        <span style={{ fontSize: 13, color: 'var(--texto-dim)' }}>Anterior</span>
        <span className="mono" style={{ overflowWrap: 'anywhere' }}>{usuario.correo}</span>
        <span style={{ fontSize: 13, color: 'var(--texto-dim)' }}>Nuevo</span>
        <span className="mono" style={{ overflowWrap: 'anywhere', fontWeight: 700 }}>{nuevo}</span>
      </div>
      <p style={{ margin: 0, lineHeight: 1.55 }}>
        Se cierran sus sesiones abiertas y dejan de servir las ligas que tuviera pendientes. Entra con el correo
        nuevo y su misma contraseña: avísale tú.
      </p>
    </div>
  )
}

function FormularioNombrar({
  usuario,
  empresas,
  alContinuar,
}: {
  usuario: Usuario
  empresas: EmpresaParaNombrar[]
  alContinuar: (en: EmpresaParaNombrar) => void
}) {
  const libres = empresas.filter((e) => !e.motivo)
  const [orgId, setOrgId] = useState(libres.length === 1 ? libres[0].org_id : '')

  if (libres.length === 0) {
    return (
      <p style={{ margin: 0, lineHeight: 1.55 }}>
        {empresas.length === 1
          ? <><strong>{empresas[0].empresa}</strong>: {empresas[0].motivo}.</>
          : <>No hay ninguna empresa de plataforma donde nombrar a <strong>{usuario.nombre}</strong>: la suya no lo es, o todas ya tuvieron administrador desde que lo son.</>}
      </p>
    )
  }

  return (
    <form
      id={FORM_NOMBRAR}
      onSubmit={(e) => {
        e.preventDefault()
        const elegida = libres.find((x) => x.org_id === orgId)
        if (elegida) alContinuar(elegida)
      }}
      style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
    >
      <p style={{ margin: 0, lineHeight: 1.55 }}>
        <strong>{usuario.nombre}</strong> va a administrar la empresa: decide quién entra y si Summit puede darle soporte.
      </p>
      <Select
        etiqueta="Empresa"
        required
        value={orgId}
        onChange={(e) => setOrgId(e.target.value)}
        marcador="Elige la empresa"
        ayuda="Sólo salen las de plataforma donde todavía puedes nombrar."
      >
        {libres.map((e) => <option key={e.org_id} value={e.org_id}>{e.empresa}</option>)}
      </Select>
    </form>
  )
}

function ConfirmacionAdministrador({ usuario, en }: { usuario: Usuario; en: EmpresaParaNombrar }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <p style={{ margin: 0, lineHeight: 1.55 }}>
        Confirma con la empresa que este correo es de esa persona: quien lo reciba será el administrador.
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '6px 12px', alignItems: 'baseline' }}>
        <span style={{ fontSize: 13, color: 'var(--texto-dim)' }}>Persona</span>
        <span style={{ overflowWrap: 'anywhere' }}>{usuario.nombre}</span>
        <span style={{ fontSize: 13, color: 'var(--texto-dim)' }}>Empresa</span>
        <span style={{ overflowWrap: 'anywhere' }}>{en.empresa}</span>
        <span style={{ fontSize: 13, color: 'var(--texto-dim)' }}>Entra con</span>
        <span className="mono" style={{ overflowWrap: 'anywhere', fontWeight: 700 }}>{en.correo}</span>
      </div>
      <Aviso tono="advertencia">
        Después ya no podrás nombrar a otro, ni cambiarle el correo. Su contraseña actual, también la temporal, deja de
        servir: pondrá la suya con la liga que le llegue.
      </Aviso>
    </div>
  )
}

function SelectorRol({ valor, alCambiar }: { valor: string; alCambiar: (rol: string) => void }) {
  return (
    <Select
      etiqueta="Rol"
      required
      value={valor}
      onChange={(e) => alCambiar(e.target.value)}
      ayuda={esRol(valor) ? DESCRIPCION_ROL[valor].ayuda : undefined}
    >
      {/* Un rol que la base tenga y el código no conozca se enseña, no se pierde. */}
      {!esRol(valor) && <option value={valor}>{valor}</option>}
      {ROLES.map((r) => <option key={r} value={r}>{DESCRIPCION_ROL[r].etiqueta}</option>)}
    </Select>
  )
}

/**
 * La contraseña temporal, **una sola vez**. No se guarda en la caché ni en
 * ningún estado que sobreviva al cerrar este diálogo.
 */
function ContrasenaUnaVez({ nombre, correo, contrasena }: { nombre: string; correo: string; contrasena: string }) {
  const [copiado, setCopiado] = useState<'si' | 'no' | null>(null)

  async function copiar() {
    try {
      await navigator.clipboard.writeText(`Correo: ${correo}\nContraseña temporal: ${contrasena}`)
      setCopiado('si')
    } catch {
      // Sin permiso de portapapeles —o sin HTTPS— el navegador no deja. Se dice,
      // y la contraseña sigue en pantalla para copiarla a mano.
      setCopiado('no')
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <p style={{ margin: 0, lineHeight: 1.55 }}>
        Entrégale a <strong>{nombre}</strong> estos datos. Al entrar, la app le pedirá poner una contraseña propia.
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '6px 12px', alignItems: 'baseline' }}>
        <span style={{ fontSize: 13, color: 'var(--texto-dim)' }}>Correo</span>
        <span className="mono" style={{ wordBreak: 'break-all' }}>{correo}</span>
        <span style={{ fontSize: 13, color: 'var(--texto-dim)' }}>Contraseña</span>
        <span className="mono" style={{ fontSize: 18, fontWeight: 700, letterSpacing: '.04em' }}>{contrasena}</span>
      </div>
      <div>
        <Button tamano="sm" onClick={copiar}>{copiado === 'si' ? 'Copiados' : 'Copiar los dos'}</Button>
      </div>
      {copiado === 'no' && (
        <Aviso tono="info">Este navegador no dejó copiar. Selecciónala y cópiala a mano.</Aviso>
      )}
      <Aviso tono="advertencia">
        <strong>No se vuelve a enseñar.</strong> Si se pierde, genera otra desde la lista. No la mandes por el mismo
        canal que el correo si puedes evitarlo.
      </Aviso>
    </div>
  )
}
