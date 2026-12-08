'use client'

import type { Definicion } from '@/lib/cuestionarios/esquema'
import { estiloInput } from './FormularioCuestionario'
import { Tarjeta } from './MarcoCuestionario'
import { textosPantalla } from './textosPantalla'

/**
 * Consentimiento expreso [TW-CESARROEL · B2, D8]: el texto exacto de la
 * definición (`textos.consentimiento.texto`), una casilla con su `aceptacion` y
 * el nombre escrito. Sólo existe si la definición lo pide.
 *
 * ⚠️ El texto dice «Al firmar»: el nombre escrito hace de firma. La palabra no
 * se cambia (decisión abierta de Charles).
 */
export default function BloqueConsentimiento({
  consentimiento,
  aceptado,
  nombre,
  alCambiar,
}: {
  consentimiento: NonNullable<Definicion['textos']['consentimiento']>
  aceptado: boolean
  nombre: string
  alCambiar: (siguiente: { aceptado: boolean; nombre: string }) => void
}) {
  return (
    <Tarjeta destacada>
      <h2 style={{ fontSize: 14, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'var(--texto-dim)', marginBottom: 10 }}>
        {textosPantalla.consentimiento.titulo}
      </h2>
      <p style={{ fontSize: 16.5, lineHeight: 1.6, marginBottom: 16 }}>{consentimiento.texto}</p>

      <label
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          minHeight: 52,
          padding: '10px 12px',
          borderRadius: 10,
          border: `2px solid ${aceptado ? 'var(--verde-hondo)' : 'var(--borde-fuerte)'}`,
          background: aceptado ? 'var(--verde)' : 'var(--superficie)',
          color: aceptado ? 'var(--sobre-acento)' : 'var(--texto)',
          fontSize: 17,
          fontWeight: 600,
          cursor: 'pointer',
          marginBottom: 14,
        }}
      >
        <input
          type="checkbox"
          checked={aceptado}
          onChange={(e) => alCambiar({ aceptado: e.target.checked, nombre })}
          style={{ width: 22, height: 22, accentColor: 'var(--navy)', flexShrink: 0 }}
        />
        <span>{consentimiento.aceptacion}</span>
      </label>

      <label htmlFor="consentimiento-nombre" style={{ display: 'block', fontSize: 17, fontWeight: 500, marginBottom: 6 }}>
        {textosPantalla.consentimiento.nombreEscrito}
      </label>
      <input
        id="consentimiento-nombre"
        type="text"
        value={nombre}
        maxLength={200}
        autoComplete="off"
        onChange={(e) => alCambiar({ aceptado, nombre: e.target.value })}
        style={estiloInput}
      />
    </Tarjeta>
  )
}
