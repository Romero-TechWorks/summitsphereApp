'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { mensajeDeError } from '@/lib/supabase/errores'
import {
  cambiarCorreoPersona,
  cambiarRolPersona,
  clavesEmpresa,
  darDeAltaPersona,
  darDeBajaPersona,
  devolverAcceso,
  listarGente,
  reactivarPersona,
  type DatosPersona,
  type PersonaDeEmpresa,
} from '@/lib/queries/empresa'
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
import { IconoEquipo } from '@/components/ui/Iconos'
import MovimientosGente from './MovimientosGente'
import { etiquetaRolEmpresa, ROLES_EMPRESA } from './roles'

const FORMULARIO = 'form-gente'

/**
 * Lo escrito vive aquí, en el diálogo: si algo falla o se va la señal, no se pierde y se
 * vuelve a intentar con el mismo botón.
 */
type Dialogo =
  | { tipo: 'alta'; datos: DatosPersona }
  | { tipo: 'rol'; persona: PersonaDeEmpresa; rol: string }
  | { tipo: 'correo'; persona: PersonaDeEmpresa; nuevo: string; confirmar: boolean }
  | { tipo: 'baja' | 'reactivar' | 'devolver'; persona: PersonaDeEmpresa }
  | { tipo: 'como-entra'; nombre: string; correo: string; rol: string | null; titulo: string }
  | null

const TITULOS = {
  alta: 'Dar de alta a alguien',
  rol: 'Cambiar rol',
  correo: 'Cambiar correo',
  baja: 'Dar de baja',
  reactivar: 'Reactivar',
  devolver: 'Devolver el acceso',
}

/**
 * **Gente** [F06·B2] — `/empresa?tab=gente`. El administrador da de alta y de baja a su gente.
 *
 * ⚠️ Nadie conoce la contraseña de nadie: la cuenta nace sin ella y su dueño la pone con
 * «Olvidé mi contraseña». Por eso aquí no hay contraseñas temporales, ni se le agregan.
 */
export default function PanelGente() {
  const cliente = useQueryClient()
  const enLinea = useEnLinea()
  const esMovil = useEsMovil()
  const [dialogo, setDialogo] = useState<Dialogo>(null)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Quiso cerrar el alta con algo escrito: se pregunta antes de perderlo.
  const [porDescartar, setPorDescartar] = useState(false)
  const gente = useQuery({ queryKey: clavesEmpresa.gente(), queryFn: listarGente, staleTime: 0, retry: false })

  function abrir(d: Dialogo) {
    setError(null)
    setPorDescartar(false)
    setDialogo(d)
  }

  /** Escape, la X, tocar fuera y «Cancelar». Con la pregunta a la vista, los tres primeros regresan a lo escrito. */
  function cerrar() {
    if (ocupado) return
    if (porDescartar) setPorDescartar(false)
    else if (dialogo?.tipo === 'alta' && Object.values(dialogo.datos).some((v) => v.trim() !== '')) setPorDescartar(true)
    else abrir(null)
  }
  // ⚠️ `Modal` recibe siempre la misma función: con una nueva en cada tecla se vuelve a montar y se lleva el foco.
  const cerrarDeHoy = useRef(cerrar)
  useEffect(() => { cerrarDeHoy.current = cerrar })
  const alCerrar = useCallback(() => cerrarDeHoy.current(), [])

  async function correr(accion: () => Promise<unknown>, despues: Dialogo = null) {
    setOcupado(true)
    setError(null)
    try {
      await accion()
      setDialogo(despues)
    } catch (problema) {
      setError(mensajeDeError(problema))
    } finally {
      setOcupado(false)
      // También si falló: sin respuesta de la red, puede que sí se haya hecho.
      void cliente.invalidateQueries({ queryKey: clavesEmpresa.todo() })
    }
  }

  function enviar() {
    if (!dialogo || dialogo.tipo === 'como-entra') return
    if (dialogo.tipo === 'alta') {
      const d = { ...dialogo.datos, nombre: dialogo.datos.nombre.trim(), correo: dialogo.datos.correo.trim().toLowerCase() }
      void correr(() => darDeAltaPersona(d), { tipo: 'como-entra', nombre: d.nombre, correo: d.correo, rol: d.rol, titulo: 'Cuenta creada' })
      return
    }
    const p = dialogo.persona
    if (dialogo.tipo === 'rol') void correr(() => cambiarRolPersona(p.cuenta, dialogo.rol))
    if (dialogo.tipo === 'baja') void correr(() => darDeBajaPersona(p.cuenta))
    if (dialogo.tipo === 'reactivar') void correr(() => reactivarPersona(p.cuenta))
    if (dialogo.tipo === 'devolver') void correr(() => devolverAcceso(p.cuenta, p.correo), { tipo: 'como-entra', nombre: p.nombre, correo: p.correo, rol: p.rol_cliente, titulo: 'Acceso devuelto' })
    if (dialogo.tipo === 'correo') {
      const nuevo = dialogo.nuevo.trim().toLowerCase()
      if (!dialogo.confirmar) {
        if (nuevo === p.correo.toLowerCase()) setError('Ése ya es su correo.')
        else abrir({ ...dialogo, nuevo, confirmar: true })
        return
      }
      void correr(() => cambiarCorreoPersona(p.cuenta, nuevo))
    }
  }

  const lista = gente.data ?? []

  return (
    <>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 8 }}>
        <p style={{ flex: '1 1 240px', fontSize: 13, color: 'var(--texto-dim)', margin: 0, lineHeight: 1.5 }}>
          Las personas de tu empresa que pueden entrar a la app. Tú decides quién entra y qué ve.
        </p>
        <Button variante="primario" tamano="sm" disabled={!enLinea} onClick={() => abrir({ tipo: 'alta', datos: { nombre: '', correo: '', rol: '' } })}>
          Dar de alta
        </Button>
      </div>

      {!enLinea && <div style={{ margin: '8px 0' }}><Aviso tono="advertencia">Sin conexión. Para manejar a tu gente necesitas internet.</Aviso></div>}

      {gente.isError && <div style={{ margin: '8px 0' }}><Aviso tono="error">No se pudo leer la lista: {mensajeDeError(gente.error)}</Aviso></div>}
      {gente.isError && <Button tamano="sm" disabled={!enLinea} onClick={() => void gente.refetch()}>Volver a intentar</Button>}
      {gente.isPending ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>{[0, 1, 2].map((i) => <Skeleton key={i} alto={44} radio={4} />)}</div>
      ) : gente.isSuccess && lista.length === 0 ? (
        <EstadoVacio titulo="Nadie todavía" descripcion="Da de alta a la primera persona de tu empresa." />
      ) : (
        <Lista etiqueta="Gente de la empresa">
          {lista.map((p) => <Persona key={p.cuenta} persona={p} esMovil={esMovil} enLinea={enLinea} abrir={abrir} />)}
        </Lista>
      )}

      <MovimientosGente />

      <Modal
        abierto={dialogo !== null}
        alCerrar={alCerrar}
        titulo={dialogo ? (dialogo.tipo === 'como-entra' ? dialogo.titulo : TITULOS[dialogo.tipo]) : ''}
        pie={dialogo?.tipo === 'como-entra' ? (
          <Button variante="primario" onClick={() => setDialogo(null)}>Entendido</Button>
        ) : porDescartar ? (
          <>
            <Button variante="fantasma" onClick={() => abrir(null)}>Descartar</Button>
            <Button variante="primario" onClick={() => setPorDescartar(false)}>Seguir escribiendo</Button>
          </>
        ) : dialogo && (
          <>
            <Button
              variante="fantasma"
              disabled={ocupado}
              onClick={() => { if (dialogo.tipo === 'correo' && dialogo.confirmar) abrir({ ...dialogo, confirmar: false }); else cerrar() }}
            >
              {dialogo.tipo === 'correo' && dialogo.confirmar ? 'Corregir' : 'Cancelar'}
            </Button>
            <Button variante={dialogo.tipo === 'baja' ? 'peligro' : 'primario'} type="submit" form={FORMULARIO} cargando={ocupado} disabled={!enLinea}>
              {dialogo.tipo === 'alta' ? 'Dar de alta' : dialogo.tipo === 'correo' && !dialogo.confirmar ? 'Continuar' : TITULOS[dialogo.tipo]}
            </Button>
          </>
        )}
      >
        {porDescartar && (
          <div style={{ marginBottom: 12 }}>
            <Aviso tono="advertencia">Todavía no das de alta a esta persona. Si cierras, se pierde lo que escribiste.</Aviso>
          </div>
        )}
        {!enLinea && dialogo && dialogo.tipo !== 'como-entra' && (
          <div style={{ marginBottom: 12 }}>
            <Aviso tono="advertencia">Sin conexión. Lo que escribiste sigue aquí: cuando vuelva el internet, continúa.</Aviso>
          </div>
        )}
        {error && <div style={{ marginBottom: 12 }}><Aviso tono="error">{error}</Aviso></div>}
        {dialogo?.tipo === 'como-entra' ? <ComoEntra {...dialogo} /> : dialogo && (
          <form id={FORMULARIO} onSubmit={(e) => { e.preventDefault(); if (!porDescartar) enviar() }} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Contenido dialogo={dialogo} alCambiar={abrir} />
          </form>
        )}
      </Modal>
    </>
  )
}

function Persona({ persona: p, esMovil, enLinea, abrir }: { persona: PersonaDeEmpresa; esMovil: boolean; enLinea: boolean; abrir: (d: Dialogo) => void }) {
  const boton = (texto: string, d: Dialogo) => (
    <Button variante="fantasma" tamano="sm" disabled={!enLinea} aria-label={`${texto}: ${p.nombre}`} onClick={() => abrir(d)}>{texto}</Button>
  )
  const acciones = p.soy_yo ? null : (
    <span style={{ display: 'inline-flex', gap: 4, flexWrap: 'wrap', justifyContent: esMovil ? 'flex-start' : 'flex-end' }}>
      {p.activo && p.cortada && boton('Devolver acceso', { tipo: 'devolver', persona: p })}
      {p.activo && boton('Rol', { tipo: 'rol', persona: p, rol: p.rol_cliente ?? '' })}
      {p.activo && p.puede_correo && boton('Correo', { tipo: 'correo', persona: p, nuevo: '', confirmar: false })}
      {p.activo && !p.cortada && p.sin_contrasena && boton('Cómo entra', { tipo: 'como-entra', nombre: p.nombre, correo: p.correo, rol: p.rol_cliente, titulo: 'Cómo entra' })}
      {p.activo ? boton('Dar de baja', { tipo: 'baja', persona: p }) : boton('Reactivar', { tipo: 'reactivar', persona: p })}
    </span>
  )

  return (
    <Fila
      Icono={IconoEquipo}
      titulo={<span style={{ opacity: p.activo ? 1 : 0.6, overflowWrap: 'anywhere' }}>{p.nombre}{p.soy_yo ? ' (tú)' : ''}</span>}
      meta={
        <>
          <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{p.correo}</span>
          <span>{etiquetaRolEmpresa(p.rol_cliente)}</span>
          <Estado persona={p} />
          {esMovil && acciones && <span style={{ flexBasis: '100%', marginLeft: -12 }}>{acciones}</span>}
        </>
      }
      derecha={esMovil ? undefined : acciones}
    />
  )
}

function Estado({ persona: p }: { persona: PersonaDeEmpresa }) {
  if (!p.activo) return <Badge tono="neutro">De baja</Badge>
  if (p.cortada) return <Badge tono="advertencia">Sin acceso</Badge>
  if (p.sin_contrasena) return <Badge tono="info">Falta que entre</Badge>
  return <Badge tono="exito">Activa</Badge>
}

const PARRAFO = { margin: 0, lineHeight: 1.55, overflowWrap: 'anywhere' } as const

function Contenido({ dialogo: d, alCambiar }: { dialogo: Exclude<Dialogo, null | { tipo: 'como-entra' }>; alCambiar: (d: Dialogo) => void }): ReactNode {
  switch (d.tipo) {
    case 'alta':
      return (
        <>
          <Input etiqueta="Nombre" required maxLength={120} autoComplete="off" value={d.datos.nombre} onChange={(e) => alCambiar({ ...d, datos: { ...d.datos, nombre: e.target.value } })} />
          <Input
            etiqueta="Correo"
            type="email"
            required
            maxLength={254}
            autoComplete="off"
            value={d.datos.correo}
            onChange={(e) => alCambiar({ ...d, datos: { ...d.datos, correo: e.target.value } })}
            ayuda="Con este correo entra, y ahí le llega la liga para poner su contraseña. Que sea sólo suyo."
          />
          <SelectorRol valor={d.datos.rol} alCambiar={(rol) => alCambiar({ ...d, datos: { ...d.datos, rol } })} />
          <p style={{ ...PARRAFO, fontSize: 13, color: 'var(--texto-dim)' }}>
            La contraseña la pone la propia persona: ni tú ni Summit la conocen. Al terminar te damos el mensaje para mandárselo.
          </p>
        </>
      )
    case 'rol':
      return (
        <>
          <p style={PARRAFO}><strong>{d.persona.nombre}</strong> es hoy {etiquetaRolEmpresa(d.persona.rol_cliente)}. El cambio vale de inmediato.</p>
          <SelectorRol valor={d.rol} alCambiar={(rol) => alCambiar({ ...d, rol })} />
          {d.rol === 'administrador' && d.persona.rol_cliente !== 'administrador' && (
            <Aviso tono="advertencia">Va a poder dar de alta y de baja a cualquiera, también a ti. Y su correo ya no se podrá cambiar desde aquí.</Aviso>
          )}
        </>
      )
    case 'correo':
      return d.confirmar ? (
        <>
          <p style={PARRAFO}>Revisa el correo de <strong>{d.persona.nombre}</strong> letra por letra: si está mal, no podrá entrar.</p>
          <Datos filas={[['Anterior', d.persona.correo], ['Nuevo', d.nuevo]]} />
          <p style={PARRAFO}>Se cierran sus sesiones abiertas. Entra con el correo nuevo y su misma contraseña: avísale tú.</p>
        </>
      ) : (
        <>
          <p style={PARRAFO}><strong>{d.persona.nombre}</strong> entra hoy con {d.persona.correo}.</p>
          <Input etiqueta="Correo nuevo" type="email" required maxLength={254} autoComplete="off" value={d.nuevo} onChange={(e) => alCambiar({ ...d, nuevo: e.target.value })} ayuda="Es con lo que va a entrar." />
        </>
      )
    case 'baja':
      return (
        <p style={PARRAFO}>
          <strong>{d.persona.nombre}</strong> deja de entrar en cuanto confirmes, también en los aparatos donde la tenga abierta. No se
          borra nada de lo que hizo, y puedes reactivar su cuenta cuando quieras.
        </p>
      )
    case 'reactivar':
      return (
        <p style={PARRAFO}>
          <strong>{d.persona.nombre}</strong> vuelve a entrar como {etiquetaRolEmpresa(d.persona.rol_cliente)}, con {d.persona.correo} y la contraseña que tenía.
        </p>
      )
    case 'devolver':
      return (
        <>
          <p style={PARRAFO}>Su acceso se cortó cuando la empresa cambió de servicio con Summit. Confirma que este correo es suyo: quien lo reciba va a poder entrar.</p>
          <Datos filas={[['Persona', d.persona.nombre], ['Entra con', d.persona.correo]]} />
          <p style={PARRAFO}>Su contraseña anterior ya no sirve. Pone una nueva con la liga que le llega a ese correo.</p>
        </>
      )
  }
}

function Datos({ filas }: { filas: [string, string][] }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '6px 12px', alignItems: 'baseline' }}>
      {filas.map(([que, valor], i) => (
        <span key={que} style={{ display: 'contents' }}>
          <span style={{ fontSize: 13, color: 'var(--texto-dim)' }}>{que}</span>
          <span style={{ overflowWrap: 'anywhere', fontWeight: i === filas.length - 1 ? 700 : 400 }}>{valor}</span>
        </span>
      ))}
    </div>
  )
}

function SelectorRol({ valor, alCambiar }: { valor: string; alCambiar: (rol: string) => void }) {
  return (
    <Select etiqueta="Qué va a poder hacer" required marcador="Elige un rol" value={valor} onChange={(e) => alCambiar(e.target.value)} ayuda={ROLES_EMPRESA.find((r) => r.clave === valor)?.ayuda}>
      {ROLES_EMPRESA.map((r) => <option key={r.clave} value={r.clave}>{r.etiqueta}</option>)}
    </Select>
  )
}

/** El mensaje para mandárselo a la persona. No lleva ninguna contraseña: no existe todavía. */
function ComoEntra({ nombre, correo, rol }: { nombre: string; correo: string; rol: string | null }) {
  const [copiado, setCopiado] = useState<'si' | 'no' | null>(null)
  const pasos = [
    `Abre ${window.location.origin}/recuperar`,
    `Escribe ${correo} y toca «Mandarme la liga».`,
    'Abre la liga que te llega a ese correo y pon tu contraseña. Nadie más la conoce.',
    'Entra con tu correo y esa contraseña.',
    ...(rol === 'administrador' ? ['Como vas a administrar la empresa, te va a pedir activar un código en tu teléfono con una app de autenticación.'] : []),
  ]
  const mensaje = [`Hola, ${nombre}. Ya tienes cuenta en SummitApp. Para entrar:`, ...pasos.map((p, i) => `${i + 1}. ${p}`)].join('\n')

  async function copiar() {
    try {
      await navigator.clipboard.writeText(mensaje)
      setCopiado('si')
    } catch {
      setCopiado('no')
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <p style={PARRAFO}>A <strong>{nombre}</strong> no le llega ningún aviso. Mándale este mensaje:</p>
      <p style={{ ...PARRAFO, whiteSpace: 'pre-line', borderLeft: '2px solid var(--verde)', paddingLeft: 12, userSelect: 'text' }}>{mensaje}</p>
      <div><Button tamano="sm" onClick={() => void copiar()}>{copiado === 'si' ? 'Copiado' : 'Copiar mensaje'}</Button></div>
      {copiado === 'no' && <Aviso tono="info">Este navegador no dejó copiar. Selecciona el texto y cópialo a mano.</Aviso>}
    </div>
  )
}
