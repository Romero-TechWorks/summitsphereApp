'use client'

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import type { ParaPantalla } from '@/lib/cuestionarios/credencial'
import { avance, limpiarBorrador, puedeEnviar } from '@/lib/cuestionarios/flujo'
import type { Borrador } from '@/lib/cuestionarios/flujo'
import { borrarBorrador, guardarBorrador, leerBorrador } from '@/lib/cuestionarios/borradorLocal'
import type { Almacen } from '@/lib/cuestionarios/borradorLocal'
import FormularioCuestionario, { PieConfidencialidad, TextoAviso } from '@/components/cuestionarios/FormularioCuestionario'
import BarraAvance from '@/components/cuestionarios/BarraAvance'
import BloqueConsentimiento from '@/components/cuestionarios/BloqueConsentimiento'
import Mensaje from '@/components/cuestionarios/Mensaje'
import { Tarjeta } from '@/components/cuestionarios/MarcoCuestionario'
import { textosPantalla } from '@/components/cuestionarios/textosPantalla'
import Turnstile from '@/components/auth/Turnstile'
import { ACCION_TURNSTILE } from '@/lib/cuestionarios/turnstile'
import { limpiarCacheCuestionario, vigilarCacheCuestionario } from './limpiarCache'

/**
 * El flujo de la pantalla pública [TW-CESARROEL · B2]: aviso → consentimiento
 * (sólo si la definición lo pide) → cuestionario → acuse.
 *
 * Lo reutilizable vive en `src/components/cuestionarios/`; aquí sólo lo que es
 * de esta ruta: el token, el guardado en el teléfono, Turnstile y el envío.
 */
export default function Contestar(props: { token: string; claveAlmacen: string; pantalla: ParaPantalla }) {
  // El borrador vive en `localStorage`, que en el servidor no existe. El flujo
  // se monta sólo en el navegador para leerlo al iniciar sin desajuste de
  // hidratación (y sin `setState` dentro de un efecto).
  const enNavegador = useSyncExternalStore(suscribirNada, () => true, () => false)
  // La URL lleva el token: que no se quede en la caché del service worker.
  useEffect(() => vigilarCacheCuestionario(), [])
  if (!enNavegador) return null
  return <Flujo {...props} />
}

const suscribirNada = () => () => {}

function almacenLocal(): Almacen | null {
  try {
    return window.localStorage
  } catch {
    // Safari en modo privado antiguo o cookies bloqueadas: sin guardado local.
    return null
  }
}

type Paso = 'aviso' | 'consentimiento' | 'cuestionario' | 'acuse' | 'no_disponible'

const LLAVE_SITIO = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY

function Flujo({ token, claveAlmacen, pantalla }: { token: string; claveAlmacen: string; pantalla: ParaPantalla }) {
  const { definicion: def, catalogos, nombreParticipante } = pantalla
  const pideConsentimiento = def.textos.consentimiento

  const [paso, setPaso] = useState<Paso>(pideConsentimiento ? 'aviso' : 'cuestionario')
  const [borrador, setBorrador] = useState<Borrador>(() => {
    const guardado = leerBorrador(almacenLocal(), claveAlmacen)
    // Guía I: el nombre del propio participante viene ya puesto; se puede corregir.
    if (nombreParticipante && def.datosGenerales.some((c) => c.id === 'nombre') && !guardado.datosGenerales.nombre) {
      return { ...guardado, datosGenerales: { ...guardado.datosGenerales, nombre: nombreParticipante } }
    }
    return guardado
  })
  const [guardaLocal, setGuardaLocal] = useState(true)
  const [consentimiento, setConsentimiento] = useState({ aceptado: false, nombre: '' })
  const [turnstile, setTurnstile] = useState<string | null>(null)
  const [reinicioTurnstile, setReinicioTurnstile] = useState(0)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [acuse, setAcuse] = useState<{ folio: string; fecha: string } | null>(null)

  const alCambiarTurnstile = useCallback((t: string | null) => setTurnstile(t), [])

  const irA = (siguiente: Paso) => {
    setPaso(siguiente)
    window.scrollTo({ top: 0 })
  }

  const cambiar = (siguiente: Borrador) => {
    setBorrador(siguiente)
    setGuardaLocal(guardarBorrador(almacenLocal(), claveAlmacen, siguiente))
  }

  const borrarTodo = () => {
    if (!window.confirm(textosPantalla.envio.confirmarBorrar)) return
    borrarBorrador(almacenLocal(), claveAlmacen)
    setBorrador({ datosGenerales: {}, respuestas: {} })
    setError(null)
  }

  const consentimientoListo = !pideConsentimiento || (consentimiento.aceptado && consentimiento.nombre.trim() !== '')
  const completo = puedeEnviar(def, catalogos, borrador, consentimientoListo)
  const verificado = !LLAVE_SITIO || Boolean(turnstile)
  const progreso = avance(def, borrador)

  async function enviar() {
    if (!completo || !verificado || enviando) return
    setEnviando(true)
    setError(null)
    const limpio = limpiarBorrador(def, borrador)
    let estado = 0
    let cuerpo: unknown = null
    try {
      const r = await fetch('/api/cuestionarios/enviar', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({
          token,
          datosGenerales: limpio.datosGenerales,
          respuestas: limpio.respuestas,
          ...(pideConsentimiento ? { consentimiento: { aceptado: true, nombre: consentimiento.nombre.trim() } } : {}),
          ...(turnstile ? { turnstile } : {}),
        }),
      })
      estado = r.status
      cuerpo = await r.json().catch(() => null)
    } catch {
      estado = 0
    }
    setEnviando(false)

    const folio = cuerpo && typeof cuerpo === 'object' && 'folio' in cuerpo && typeof cuerpo.folio === 'string' ? cuerpo.folio : null
    if (estado === 200 && folio) {
      borrarBorrador(almacenLocal(), claveAlmacen)
      void limpiarCacheCuestionario()
      setAcuse({ folio, fecha: hoyEnMexico() })
      irA('acuse')
      return
    }
    // El token de Turnstile ya se gastó: cualquier reintento necesita otro.
    setTurnstile(null)
    setReinicioTurnstile((n) => n + 1)
    if (estado === 404) {
      // Ya usado, falso o cerrado: lo guardado aquí ya no sirve para nada.
      borrarBorrador(almacenLocal(), claveAlmacen)
      irA('no_disponible')
      return
    }
    setError(
      estado === 403 ? textosPantalla.errores.verificacion
        : estado === 400 ? textosPantalla.errores.datos
          : textosPantalla.errores.envio,
    )
  }

  if (paso === 'no_disponible') {
    return <Mensaje titulo={textosPantalla.noDisponible.titulo} texto={textosPantalla.noDisponible.texto} />
  }

  if (paso === 'acuse' && acuse) {
    return (
      <Tarjeta destacada>
        <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 14 }}>{textosPantalla.acuse.titulo}</h1>
        <p style={{ fontSize: 14, color: 'var(--texto-dim)' }}>{textosPantalla.acuse.folio}</p>
        <p className="mono" style={{ fontSize: 28, fontWeight: 500, letterSpacing: '0.06em', marginBottom: 12, wordBreak: 'break-all' }}>{acuse.folio}</p>
        <p style={{ fontSize: 14, color: 'var(--texto-dim)' }}>{textosPantalla.acuse.fecha}</p>
        <p style={{ fontSize: 18, marginBottom: 16 }}>{acuse.fecha}</p>
        <p style={{ fontSize: 16, lineHeight: 1.55 }}>{textosPantalla.acuse.linkUsado}</p>
      </Tarjeta>
    )
  }

  if (paso === 'aviso') {
    return (
      <>
        <Tarjeta>
          <p className="mono" style={{ fontSize: 13, color: 'var(--texto-dim)', marginBottom: 4 }}>{def.codigoFormato}</p>
          <h1 style={{ fontSize: 21, lineHeight: 1.3, fontWeight: 700 }}>{def.titulo}</h1>
          <TextoAviso texto={def.textos.aviso} />
        </Tarjeta>
        <Tarjeta destacada>
          <h2 style={{ fontSize: 14, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'var(--texto-dim)', marginBottom: 10 }}>
            {textosPantalla.avisoPrivacidad.titulo}
          </h2>
          <p style={{ fontSize: 16.5, lineHeight: 1.55, fontWeight: 600, color: 'var(--advertencia)' }}>{textosPantalla.avisoPrivacidad.texto}</p>
        </Tarjeta>
        <BotonPrincipal onClick={() => irA('consentimiento')}>{textosPantalla.pasos.continuar}</BotonPrincipal>
      </>
    )
  }

  if (paso === 'consentimiento' && pideConsentimiento) {
    return (
      <>
        <BloqueConsentimiento
          consentimiento={pideConsentimiento}
          aceptado={consentimiento.aceptado}
          nombre={consentimiento.nombre}
          alCambiar={setConsentimiento}
        />
        {!consentimientoListo && <p style={{ fontSize: 14.5, color: 'var(--texto-dim)', marginBottom: 10 }}>{textosPantalla.consentimiento.falta}</p>}
        <BotonPrincipal onClick={() => irA('cuestionario')} disabled={!consentimientoListo}>{textosPantalla.pasos.continuar}</BotonPrincipal>
        <BotonSecundario onClick={() => irA('aviso')}>{textosPantalla.pasos.regresar}</BotonSecundario>
      </>
    )
  }

  const faltan = progreso.total - progreso.contestadas
  return (
    <>
      <BarraAvance avance={progreso} />
      <FormularioCuestionario
        def={def}
        catalogos={catalogos}
        borrador={borrador}
        alCambiar={cambiar}
        mostrarAviso={!pideConsentimiento}
      />

      <Tarjeta>
        <div style={{ marginBottom: 12 }}>
          <Turnstile alCambiarToken={alCambiarTurnstile} reinicio={reinicioTurnstile} action={ACCION_TURNSTILE} />
        </div>
        {error && <p role="alert" style={{ fontSize: 15.5, color: 'var(--error)', marginBottom: 10 }}>{error}</p>}
        {!completo && faltan > 0 && <p style={{ fontSize: 15, color: 'var(--texto-dim)', marginBottom: 10 }}>{textosPantalla.envio.faltan(faltan)}</p>}
        {completo && !verificado && <p style={{ fontSize: 15, color: 'var(--texto-dim)', marginBottom: 10 }}>{textosPantalla.envio.faltaVerificacion}</p>}
        <BotonPrincipal onClick={enviar} disabled={!completo || !verificado || enviando}>
          {enviando ? textosPantalla.envio.enviando : textosPantalla.envio.enviar}
        </BotonPrincipal>
        <p style={{ fontSize: 13.5, color: guardaLocal ? 'var(--texto-dim)' : 'var(--advertencia)', margin: '10px 0' }}>
          {guardaLocal ? textosPantalla.envio.guardadoLocal : textosPantalla.envio.sinGuardadoLocal}
        </p>
        <BotonSecundario onClick={borrarTodo} disabled={enviando}>{textosPantalla.envio.borrar}</BotonSecundario>
      </Tarjeta>

      <PieConfidencialidad texto={def.textos.pieConfidencialidad} />
    </>
  )
}

/** El día de hoy en México, sin hora: el acuse no lleva hora (D12). */
function hoyEnMexico(): string {
  return new Intl.DateTimeFormat('es-MX', { timeZone: 'America/Mexico_City', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())
}

function BotonPrincipal({ children, onClick, disabled = false }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      style={{
        width: '100%',
        minHeight: 54,
        borderRadius: 12,
        border: 'none',
        background: disabled ? 'var(--superficie-3)' : 'var(--verde)',
        color: disabled ? 'var(--texto-dim)' : 'var(--sobre-acento)',
        fontSize: 18,
        fontWeight: 700,
        cursor: disabled ? 'not-allowed' : 'pointer',
        marginBottom: 10,
      }}
    >
      {children}
    </button>
  )
}

function BotonSecundario({ children, onClick, disabled = false }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      style={{
        width: '100%',
        minHeight: 48,
        borderRadius: 12,
        border: '2px solid var(--borde-fuerte)',
        background: 'var(--superficie)',
        color: 'var(--texto)',
        fontSize: 16,
        fontWeight: 600,
        cursor: disabled ? 'not-allowed' : 'pointer',
      }}
    >
      {children}
    </button>
  )
}
