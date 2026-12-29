'use client'

import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useId, useState, type ReactNode } from 'react'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { queryKeys } from '@/lib/query/keys'
import { mensajeDeError } from '@/lib/supabase/errores'
import { useEnLinea } from '@/lib/offline/estado'
import { useEsMovil } from '@/lib/utils/useEsMovil'
import { enlaceDe } from '@/lib/busqueda/buscador'
import { diaEnMexico, horaEnMexico, tituloDeDia } from '@/lib/bitacora/fechas'
import { GRUPOS } from '@/lib/bitacora/tablas'
import { detalleDe, fraseDe, juntar, tipoDeEnlace, valoresDe, type Entrada } from '@/lib/bitacora/traducir'
import { leerBitacora, RENGLONES_POR_PAGINA, type FiltrosBitacora } from '@/lib/queries/bitacoraLegible'
import { listarOrganizaciones, nombreDeOrganizacion } from '@/lib/queries/cartera'
import { listarCuentas } from '@/lib/queries/usuarios'
import Aviso from '@/components/ui/Aviso'
import Button from '@/components/ui/Button'
import Checkbox from '@/components/ui/Checkbox'
import EstadoVacio from '@/components/ui/EstadoVacio'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Skeleton from '@/components/ui/Skeleton'

/** Los filtros viven en la URL: se comparten, y «atrás» los respeta. */
type Parametro = 'cliente' | 'persona' | 'que' | 'desde' | 'hasta' | 'todo'

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

/** Un día que existe. A medio teclear, el navegador entrega años como `0002`. */
function esDia(texto: string | null): texto is string {
  if (!texto || !/^[12]\d{3}-\d{2}-\d{2}$/.test(texto)) return false
  const fecha = new Date(`${texto}T12:00:00Z`)
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().startsWith(texto)
}

/** Lo que se le pide a la base. Un valor de la URL que no sirve no filtra. */
function filtrosDe(params: { get: (nombre: string) => string | null }): FiltrosBitacora {
  const uuid = (nombre: Parametro) => { const v = params.get(nombre); return v && UUID.test(v) ? v : null }
  const dia = (nombre: Parametro) => { const v = params.get(nombre); return esDia(v) ? v : null }
  const que = params.get('que')
  return {
    cliente: uuid('cliente'),
    persona: uuid('persona'),
    que: GRUPOS.some((g) => g.clave === que) ? que : null,
    desde: dia('desde'),
    hasta: dia('hasta'),
    todo: params.get('todo') === '1',
  }
}

/**
 * **La bitácora de la firma** [F06·B5] — `/admin?tab=bitacora`. Sólo la ve un socio.
 *
 * ⚠️ No es `cartera/PanelBitacora`, que es la línea de tiempo de un proyecto y la
 * escribe la gente. Ésta es `audit_logs`: la escribe la base, y aquí sólo se lee.
 *
 * ⚠️ **No se guarda en el aparato**, ni en disco (`persistencia.ts`) ni en memoria al
 * salir de la pestaña (`gcTime: 0`): cerrar sesión no vacía la caché, y quien entrara
 * después en el mismo navegador la encontraría.
 */
export default function PanelBitacoraFirma() {
  const router = useRouter()
  const ruta = usePathname()
  const params = useSearchParams()
  const enLinea = useEnLinea()
  const filtros = filtrosDe(params)
  // Con las fechas al revés no hay nada que pedir: se dice, y no se consulta.
  const alReves = Boolean(filtros.desde && filtros.hasta && filtros.desde > filtros.hasta)
  const hayFiltros = Boolean(filtros.cliente || filtros.persona || filtros.que || filtros.desde || filtros.hasta)

  const consulta = useInfiniteQuery({
    queryKey: queryKeys.bitacora.legible(filtros),
    queryFn: ({ pageParam }) => leerBitacora(filtros, pageParam),
    initialPageParam: null as number | null,
    getNextPageParam: (ultima) => (ultima.length < RENGLONES_POR_PAGINA ? undefined : ultima[ultima.length - 1].id),
    enabled: enLinea && !alReves,
    staleTime: 0,
    gcTime: 0,
  })

  function filtrar(cambios: Partial<Record<Parametro, string>>) {
    const siguientes = new URLSearchParams(params.toString())
    for (const [nombre, valor] of Object.entries(cambios)) {
      if (valor) siguientes.set(nombre, valor)
      else siguientes.delete(nombre)
    }
    router.replace(`${ruta}?${siguientes.toString()}`, { scroll: false })
  }
  const quitarFiltros = () => filtrar({ cliente: '', persona: '', que: '', desde: '', hasta: '' })

  // Se juntan sobre lo ya cargado: los dos renglones de una cuenta pueden caer en
  // páginas distintas.
  const renglones = consulta.data?.pages.flat() ?? []
  const dias = agruparPorDia(juntar(renglones))
  // Si lo que falló fue «Cargar más», el motivo va junto al botón: arriba, a miles de
  // pixeles del dedo, no lo ve nadie.
  const falloLaSiguiente = consulta.isFetchNextPageError
  // Sin red, React Query deja el intento en pausa y lo retoma solo al volver.
  const trayendo = consulta.isFetchingNextPage || consulta.isPaused

  return (
    <>
      <p style={{ fontSize: 13, color: 'var(--texto-dim)', margin: '0 0 12px', lineHeight: 1.5 }}>
        Quién hizo qué y cuándo. La hora es la de Ciudad de México y la de <strong>llegada a la base</strong>: lo
        que se capturó sin señal pudo hacerse antes.
      </p>

      <Filtros params={params} filtros={filtros} alReves={alReves} alFiltrar={filtrar} alQuitar={quitarFiltros} />

      {!enLinea && (
        <div style={{ margin: '12px 0' }}>
          <Aviso tono="advertencia">
            Sin señal. La bitácora necesita conexión: no se guarda en este aparato. En cuanto vuelva la red, se
            carga sola.
          </Aviso>
        </div>
      )}

      {consulta.isError && !falloLaSiguiente && (
        <div style={{ margin: '12px 0', display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-start' }}>
          <Aviso tono="error">No se pudo leer la bitácora: {mensajeDeError(consulta.error)}</Aviso>
          {enLinea && <Button tamano="sm" onClick={() => void consulta.refetch()} cargando={consulta.isFetching}>Reintentar</Button>}
        </div>
      )}

      {alReves ? (
        <EstadoVacio
          titulo="Las fechas están al revés"
          descripcion="«Hasta» es anterior a «Desde», y así no hay ningún día que mostrar. Corrige una de las dos en los filtros."
          accion={<Button onClick={() => filtrar({ desde: '', hasta: '' })}>Quitar las fechas</Button>}
        />
      ) : consulta.isPending ? (
        enLinea && (
          <div role="status" aria-label="Cargando la bitácora" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} alto={44} radio={4} />)}
          </div>
        )
      ) : consulta.data && renglones.length === 0 ? (
        hayFiltros ? (
          <EstadoVacio
            titulo="Nada con estos filtros"
            descripcion={filtros.todo
              ? 'No hay nada que coincida. Prueba con otras fechas, otra persona u otro cliente.'
              : 'No hay nada que coincida. Prueba con otras fechas, o marca la casilla: las mediciones y los inicios de sesión están ocultos.'}
            accion={<Button onClick={quitarFiltros}>Quitar filtros</Button>}
          />
        ) : !filtros.todo ? (
          <EstadoVacio
            titulo="Nada que mostrar por ahora"
            descripcion="Las mediciones y los inicios de sesión están ocultos: si los hay, no aparecen aquí. En cuanto alguien registre o cambie otra cosa, sale con su nombre y su hora."
            accion={<Button onClick={() => filtrar({ todo: '1' })}>Mostrar mediciones e inicios de sesión</Button>}
          />
        ) : (
          <EstadoVacio titulo="La bitácora está vacía" descripcion="En cuanto alguien registre o cambie algo, aparece aquí con su nombre y su hora." />
        )
      ) : (
        dias.map(({ dia, entradas }) => (
          <section key={dia} aria-label={tituloDeDia(dia)}>
            <h2 style={{ fontSize: 15, fontWeight: 700, color: 'var(--texto)', margin: '20px 0 4px' }}>{tituloDeDia(dia)}</h2>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {entradas.map((e) => <Renglon key={e.clave} entrada={e} />)}
            </ul>
          </section>
        ))
      )}

      {consulta.hasNextPage && (
        <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          {!enLinea ? (
            <Aviso tono="advertencia">Sin señal: no se pudo traer lo que sigue. Lo que ya cargaste no se pierde.</Aviso>
          ) : falloLaSiguiente ? (
            <Aviso tono="error">No se pudo cargar más: {mensajeDeError(consulta.error)}</Aviso>
          ) : null}
          {/* Sin `disabled` mientras carga: perdería el foco de quien usa teclado. */}
          <Button
            aria-busy={trayendo}
            onClick={() => { if (!trayendo) void consulta.fetchNextPage() }}
          >
            {consulta.isPaused ? 'Esperando señal…' : consulta.isFetchingNextPage ? 'Cargando…' : !enLinea || falloLaSiguiente ? 'Reintentar' : 'Cargar más'}
          </Button>
        </div>
      )}
      {renglones.length > 0 && !consulta.hasNextPage && !consulta.isError && (
        <p style={{ fontSize: 13, color: 'var(--texto-dim)', textAlign: 'center', margin: '16px 0 0' }}>Es todo.</p>
      )}
    </>
  )
}

/** Conserva el orden en que llegan: del más nuevo al más viejo. */
function agruparPorDia(entradas: Entrada[]): { dia: string; entradas: Entrada[] }[] {
  const dias = new Map<string, Entrada[]>()
  for (const e of entradas) {
    const dia = diaEnMexico(e.principal.creado_en)
    const lista = dias.get(dia)
    if (lista) lista.push(e)
    else dias.set(dia, [e])
  }
  return [...dias].map(([dia, lista]) => ({ dia, entradas: lista }))
}

// ────────────────────────────────────────────────────────────── filtros ──

function Filtros({
  params,
  filtros,
  alReves,
  alFiltrar,
  alQuitar,
}: {
  params: { get: (nombre: string) => string | null }
  filtros: FiltrosBitacora
  alReves: boolean
  alFiltrar: (cambios: Partial<Record<Parametro, string>>) => void
  alQuitar: () => void
}) {
  const esMovil = useEsMovil()
  const [abiertos, setAbiertos] = useState(false)
  const idFiltros = useId()

  const organizaciones = useQuery({ queryKey: queryKeys.cartera.organizaciones(), queryFn: listarOrganizaciones })
  const cuentas = useQuery({ queryKey: queryKeys.admin.usuarios(), queryFn: listarCuentas })
  const clientes = organizaciones.data ?? []
  const personas = cuentas.data ?? []

  const puestos = [filtros.cliente, filtros.persona, filtros.que, filtros.desde, filtros.hasta].filter(Boolean).length

  return (
    <div style={{ marginBottom: 8 }}>
      {esMovil && (
        <Button aria-expanded={abiertos} aria-controls={idFiltros} onClick={() => setAbiertos(!abiertos)}>
          {abiertos ? 'Ocultar filtros' : puestos > 0 ? `Filtros (${puestos})` : 'Filtros'}
        </Button>
      )}

      <div id={idFiltros} hidden={esMovil && !abiertos} style={{ marginTop: esMovil ? 12 : 0 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 170px), 1fr))', gap: 12 }}>
          <Select etiqueta="Cliente" marcador="Todos" value={filtros.cliente ?? ''} onChange={(e) => alFiltrar({ cliente: e.target.value })}>
            {clientes.map((o) => <option key={o.id} value={o.id}>{nombreDeOrganizacion(o)}</option>)}
            {filtros.cliente && !clientes.some((o) => o.id === filtros.cliente) && <option value={filtros.cliente}>Un cliente que no está en la lista</option>}
          </Select>
          <Select etiqueta="Persona" marcador="Todas" value={filtros.persona ?? ''} onChange={(e) => alFiltrar({ persona: e.target.value })}>
            {personas.map((u) => <option key={u.id} value={u.id}>{u.nombre}{u.activo ? '' : ' (baja)'}</option>)}
            {filtros.persona && !personas.some((u) => u.id === filtros.persona) && <option value={filtros.persona}>Alguien que no está en la lista</option>}
          </Select>
          <Select etiqueta="Qué" marcador="Todo" value={filtros.que ?? ''} onChange={(e) => alFiltrar({ que: e.target.value })}>
            {GRUPOS.map((g) => <option key={g.clave} value={g.clave}>{g.etiqueta}</option>)}
          </Select>
          <Input etiqueta="Desde" type="date" value={params.get('desde') ?? ''} onChange={(e) => alFiltrar({ desde: e.target.value })} />
          <Input
            etiqueta="Hasta"
            type="date"
            value={params.get('hasta') ?? ''}
            onChange={(e) => alFiltrar({ hasta: e.target.value })}
            error={alReves ? 'Es anterior a «Desde».' : null}
          />
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 12 }}>
          <Checkbox etiqueta="Mostrar mediciones e inicios de sesión" checked={filtros.todo} onChange={(e) => alFiltrar({ todo: e.target.checked ? '1' : '' })} />
          {puestos > 0 && <Button variante="fantasma" tamano="sm" onClick={alQuitar}>Quitar filtros</Button>}
        </div>
      </div>
    </div>
  )
}

// ──────────────────────────────────────────────────────────── un renglón ──

function Renglon({ entrada }: { entrada: Entrada }) {
  const [abierto, setAbierto] = useState(false)
  const idDetalle = useId()
  const r = entrada.principal
  const { autor, resto } = fraseDe(r)
  const lineas = detalleDe(entrada)
  const contextos = entrada.renglones.flatMap((x) => (x.contexto && x.operacion !== 'inicio_sesion' ? [x.contexto] : []))
  const hayDetalle = lineas.length > 0 || contextos.length > 0
  const tipo = tipoDeEnlace(r)

  return (
    <li style={{ padding: '10px 0', borderBottom: '2px solid rgba(61, 186, 78, .16)', display: 'flex', gap: 12 }}>
      <time dateTime={r.creado_en} className="mono" style={{ flexShrink: 0, fontSize: 13, lineHeight: '21px', color: 'var(--texto-dim)' }}>
        {horaEnMexico(r.creado_en)}
      </time>

      <div style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
        <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: 'var(--texto)' }}>
          <strong style={{ fontWeight: 600 }}>{autor}</strong> {resto}
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, fontSize: 13, color: 'var(--texto-dim)' }}>
          {r.empresa && <span>{r.empresa}</span>}
          {hayDetalle && (
            <BotonTexto expandido={abierto} controla={idDetalle} alPulsar={() => setAbierto(!abierto)}>
              {abierto ? 'Ocultar detalle' : 'Ver detalle'}
            </BotonTexto>
          )}
          {tipo && (
            <Link
              href={enlaceDe({ tipo, id: r.registro_id ?? '', org_id: r.org_id ?? '', auditoria_id: r.auditoria_id ?? '' })}
              style={{ ...ESTILO_ACCION, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minWidth: 44, minHeight: 44 }}
            >
              Abrir
            </Link>
          )}
        </div>

        {hayDetalle && (
          <div id={idDetalle} hidden={!abierto}>
            <dl style={{ margin: '6px 0 0', fontSize: 13, lineHeight: 1.55 }}>
              {lineas.map((l) => (
                <div key={l.clave} style={{ marginBottom: 6 }}>
                  <dt style={{ fontWeight: 600, color: 'var(--texto)' }}>{l.campo}</dt>
                  <dd style={{ margin: 0, color: 'var(--texto-dim)', whiteSpace: 'pre-wrap' }}>{valoresDe(l)}</dd>
                </div>
              ))}
              {contextos.map((c) => (
                <div key={c} style={{ marginBottom: 6 }}>
                  <dt style={{ fontWeight: 600, color: 'var(--texto)' }}>Nota</dt>
                  <dd style={{ margin: 0, color: 'var(--texto-dim)' }}>{c}</dd>
                </div>
              ))}
            </dl>
            {entrada.renglones.length > 1 && (
              <p style={{ margin: '0 0 6px', fontSize: 12.5, color: 'var(--texto-dim)' }}>
                Son {entrada.renglones.length} renglones de la bitácora: lo que hizo la app y lo que anotó la base al hacerlo.
              </p>
            )}
          </div>
        )}
      </div>
    </li>
  )
}

const ESTILO_ACCION = {
  padding: '4px 0',
  fontSize: 13,
  fontWeight: 600,
  color: 'var(--verde-tinta)',
  textDecoration: 'underline',
  textUnderlineOffset: 3,
} as const

function BotonTexto({
  expandido,
  controla,
  alPulsar,
  children,
}: {
  expandido: boolean
  controla: string
  alPulsar: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-expanded={expandido}
      aria-controls={controla}
      onClick={alPulsar}
      style={{ ...ESTILO_ACCION, background: 'none', border: 'none', fontFamily: 'inherit', cursor: 'pointer' }}
    >
      {children}
    </button>
  )
}
