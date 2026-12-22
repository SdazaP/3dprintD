import { deleteField, doc, setDoc } from 'firebase/firestore'
import { useState } from 'react'
import { Link } from 'react-router'
import CampoNumero from '../config/CampoNumero'
import { tarifaVencida } from '../config/tipos'
import { useConfig } from '../config/useConfig'
import { nombreFilamento, pocoFilamento } from '../filamentos/tipos'
import { useFilamentos } from '../filamentos/useFilamentos'
import { db } from '../firebase'
import { saved } from '../lib/saved'
import { useInversiones } from '../inversiones/useInversiones'
import { formatMXN } from '../lib/money'
import Icono from '../layout/Icono'
import { useNegocio } from '../negocio/context'
import { energiaPorMes, formatKwh } from '../piezas/energia'
import { usePiezas } from '../piezas/usePiezas'
import { useCotizaciones } from '../cotizaciones/useCotizaciones'
import { useVentas } from '../piezas/useVentas'
import { mesActual, mesesParaRecuperar, porMes, proyectar, resumen, ritmoMensual, sumaMeses } from './balance'

const nombreMes = (mes: string) => {
  const [y, m] = mes.split('-').map(Number)
  return new Date(y, m - 1).toLocaleDateString('es-MX', { month: 'long', year: 'numeric' })
}
const color = (cents: number) => (cents < 0 ? 'text-red-700' : 'text-green-800')

export default function Dashboard() {
  const ventas = useVentas()
  const inversiones = useInversiones()
  const piezas = usePiezas()
  const filamentos = useFilamentos()
  const { config, tarifa } = useConfig()
  const cotizaciones = useCotizaciones()
  if (!ventas || !inversiones || !config) return null
  return <Contenido ventas={ventas} inversiones={inversiones} guardado={config.proyeccionMensualCents ?? null} piezas={piezas ?? []} filamentos={filamentos ?? []} tarifaFecha={tarifa?.fecha ?? null} cotizaciones={cotizaciones ?? []} />
}

type Props = {
  ventas: NonNullable<ReturnType<typeof useVentas>>
  inversiones: NonNullable<ReturnType<typeof useInversiones>>
  guardado: number | null
  piezas: NonNullable<ReturnType<typeof usePiezas>>
  filamentos: NonNullable<ReturnType<typeof useFilamentos>>
  tarifaFecha: Date | null
  cotizaciones: NonNullable<ReturnType<typeof useCotizaciones>>
}

function Contenido({ ventas, inversiones, guardado, piezas, filamentos, tarifaFecha, cotizaciones }: Props) {
  const { id } = useNegocio()
  const [hoy] = useState(() => mesActual())
  const [ahora] = useState(() => new Date())
  const [manual, setManual] = useState<number | null>(guardado)
  const [key, setKey] = useState(0)
  const [error, setError] = useState('')

  const r = resumen(ventas, inversiones)
  const meses = porMes(ventas, inversiones, hoy)
  const auto = ritmoMensual(ventas, hoy)
  const ritmo = manual ?? auto
  const futuro = proyectar(r.balance, ritmo, hoy)
  const faltan = mesesParaRecuperar(r.balance, ritmo)

  async function persistir(valor: number | null) {
    setError('')
    try {
      await saved(setDoc(doc(db, 'negocios', id, 'config', 'negocio'), { proyeccionMensualCents: valor ?? deleteField() }, { merge: true }))
    } catch {
      setError('No se pudo guardar el ritmo. Intenta de nuevo.')
    }
  }

  if (!ventas.length && !inversiones.length) {
    return (
      <div className="flex flex-col gap-5">
        <Titulo />
        <div className="grid overflow-hidden rounded-2xl bg-white md:grid-cols-[1fr_1.1fr]">
          <div className="flex flex-col items-start justify-center gap-4 p-6 lg:p-8">
          <h2 className="text-xl font-semibold tracking-tight">Aquí verás si ya recuperaste lo invertido</h2>
          <p className="max-w-prose text-[0.9375rem] text-zinc-600">Aún no hay inversiones ni ventas. Registra el costo de tu impresora en Configuración y cotiza tu primera pieza; cada venta que registres mueve el balance.</p>
          <div className="flex flex-wrap gap-2">
            <Link to="/config" className="grid min-h-11 place-items-center rounded-full bg-primary px-5">Registrar mi impresora</Link>
            <Link to="/calculadora" className="grid min-h-11 place-items-center rounded-full border border-zinc-300 px-5">Cotizar una pieza</Link>
          </div>
          </div>
          <img src="/img/mesa.webp" alt="Piezas impresas en verde y blanco sobre una mesa de trabajo, con un carrete, una báscula y la libreta de precios" className="h-56 w-full object-cover md:h-full" />
        </div>
      </div>
    )
  }

  const porVender = piezas.filter((p) => p.estado === 'fabricada' && !p.enExistencias)
  // El filamento ya cuenta en lo invertido: las herramientas solo se informan, no se restan del balance
  const internas = piezas.filter((p) => p.estado === 'interna')
  const materialInterno = internas.reduce((t, p) => t + (p.costoMaterialRealCents ?? p.costoRealCents), 0)
  const pocos = filamentos.filter(pocoFilamento)
  const luzVencida = tarifaFecha ? tarifaVencida(tarifaFecha, ahora) : false
  const atender = [
    porVender.length > 0 && { to: '/piezas', texto: `${porVender.length} ${porVender.length === 1 ? 'pieza fabricada espera' : 'piezas fabricadas esperan'} venderse`, detalle: `Costo real: ${formatMXN(porVender.reduce((t, p) => t + p.costoRealCents, 0))}`, accion: 'Registrar venta' },
    ...pocos.map((f) => ({ to: '/filamentos', texto: `Poco ${nombreFilamento(f)}`, detalle: `Quedan ${f.restanteGramos} g de ${f.carreteGramos} g`, accion: 'Ver inventario' })),
    luzVencida && { to: '/config', texto: 'Revisa la tarifa de luz', detalle: 'Pasaron más de 2 meses desde la última revisión', accion: 'Actualizar' },
  ].filter((x): x is { to: string; texto: string; detalle: string; accion: string } => Boolean(x))

  let mensaje: string
  if (r.invertido === 0) mensaje = 'Registra tu inversión en Inversiones para calcular la recuperación.'
  else if (faltan === 0) mensaje = 'Ya recuperaste lo invertido.'
  else if (faltan === null) mensaje = ventas.length ? 'Con un ritmo de ventas de cero no hay recuperación. Captura un ritmo mensual mayor.' : 'Aún no registras ventas. Con la primera podrás proyectar cuándo recuperas la inversión, o captura abajo el ritmo que esperas.'
  else mensaje = `Con ${formatMXN(ritmo)} de ventas netas al mes recuperas lo invertido en ${faltan} ${faltan === 1 ? 'mes' : 'meses'} (${nombreMes(sumaMeses(hoy, faltan))}).`

  const recuperado = r.invertido > 0 ? Math.min(1, r.ventasNetas / r.invertido) : 0
  const ultimos = meses.slice(-4)
  const barras = [
    ...ultimos.map((m) => ({ mes: m.mes, cents: m.ventasCents, tipo: m.mes === hoy ? 'actual' : 'pasado' })),
    ...futuro.slice(0, 7 - ultimos.length).map((f) => ({ mes: f.mes, cents: ritmo, tipo: 'proyectado' })),
  ] as { mes: string; cents: number; tipo: 'actual' | 'pasado' | 'proyectado' }[]
  const [primero, ...resto] = atender
  const energia = energiaPorMes(piezas, new Map(cotizaciones.map((c) => [c.id, c])))
  const luzHoy = energia.find((m) => m.mes === hoy)
  const sinDatos = energia.reduce((t, m) => t + m.sinDatos, 0)

  return (
    <div className="flex flex-col gap-4">
      <Titulo />

      <section aria-label="Resumen" className="sin-tarjeta grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,2.4fr)]">
        <div className="tarjeta-oscura flex flex-col justify-between gap-3 rounded-2xl p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="font-semibold">Balance de caja</p>
            {r.enRojo ? <span className="pill bg-[#fff] text-[#831c1e]">En rojo</span> : <span className="pill bg-[#fff] text-[#13502f]">En verde</span>}
          </div>
          <p className={`numeral text-[2.25rem] ${color(r.balance)}`} data-testid="balance">{formatMXN(r.balance)}</p>
          <p className="mudo text-sm">{r.roi === null ? 'Sin inversión registrada' : `ROI ${(r.roi * 100).toFixed(1)} % · ventas netas menos lo invertido`}</p>
        </div>
        <div className="grid grid-cols-1 rounded-2xl bg-white sm:grid-cols-3">
          <Kpi titulo="Invertido" valor={formatMXN(r.invertido)} nota={`${inversiones.length} ${inversiones.length === 1 ? 'inversión' : 'inversiones'}`} to="/inversiones" />
          <Kpi titulo="Ventas netas" valor={formatMXN(r.ventasNetas)} nota={`${ventas.length} ${ventas.length === 1 ? 'venta' : 'ventas'}, sin IVA`} to="/piezas" />
          <Kpi titulo="Ganancia real" valor={formatMXN(r.ganancia)} nota={ventas.length ? `${formatMXN(Math.round(r.ganancia / ventas.length))} por venta en promedio` : 'Aún sin ventas'} to="/piezas" />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.6fr_1fr] xl:grid-cols-[1.6fr_1fr_1fr]">
        <section className="flex flex-col gap-4 rounded-2xl bg-white p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 className="text-base font-semibold">Ventas netas por mes</h2>
            <p className="flex flex-wrap gap-3 text-xs text-zinc-600">
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[var(--green-pale)]" />Vendido</span>
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[var(--bar-now)]" />Este mes</span>
              <span className="flex items-center gap-1.5"><span className="rayado size-2.5 rounded-sm" />Proyectado</span>
            </p>
          </div>
          <Barras barras={barras} />
        </section>

        <section aria-label="Por atender" className="flex flex-col gap-3 rounded-2xl bg-white p-5">
          <h2 className="text-base font-semibold">Por atender</h2>
          {primero ? (
            <>
              <p className="text-lg font-semibold leading-snug">{primero.texto}</p>
              <p className="text-sm text-zinc-600">{primero.detalle}</p>
              <Link to={primero.to} className="mt-1 grid min-h-11 place-items-center rounded-full bg-primary px-5 text-sm">{primero.accion}</Link>
              {resto.map((a) => (
                <Link key={a.texto} to={a.to} className="fila -mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-2.5 text-sm">
                  <span>
                    <span className="block font-medium">{a.texto}</span>
                    <span className="text-zinc-600">{a.detalle}</span>
                  </span>
                  <Icono nombre="flecha" className="size-4 shrink-0 text-zinc-600" />
                </Link>
              ))}
            </>
          ) : (
            <p className="text-sm text-zinc-600">Todo al día: no hay piezas esperando venta, filamento por acabarse ni tarifa por revisar.</p>
          )}
        </section>

        <section className="flex flex-col gap-3 rounded-2xl bg-white p-5 lg:col-span-2 xl:col-span-1">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold">Por vender <span className="font-normal text-zinc-600">{porVender.length}</span></h2>
            <Link to="/calculadora" className="flex min-h-9 items-center gap-1 rounded-full border border-zinc-300 px-3 text-sm"><Icono nombre="mas" className="size-4" />Nueva</Link>
          </div>
          {porVender.length === 0 && <p className="text-sm text-zinc-600">No hay piezas fabricadas esperando venta.</p>}
          <ul className="flex flex-col">
            {porVender.slice(0, 5).map((p) => (
              <li key={p.id}>
                <Link to={`/piezas/${p.id}`} className="fila -mx-2 flex items-baseline justify-between gap-3 rounded-lg px-2 py-2.5">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{p.proyecto}</span>
                    <span className="text-xs text-zinc-600">{p.cliente || 'Sin cliente'} · fabricada {p.creado.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}</span>
                  </span>
                  <span className="shrink-0 text-right text-sm tabular-nums">{formatMXN(p.precioCotizadoCents)}<span className="block text-xs text-zinc-600">cotizado</span></span>
                </Link>
              </li>
            ))}
          </ul>
          {porVender.length > 5 && <Link to="/piezas" className="text-sm font-medium text-[var(--green)] underline">Ver las {porVender.length}</Link>}
          {internas.length > 0 && <p data-testid="herramientas" className="mt-auto border-t border-[var(--line)] pt-3 text-sm text-zinc-600">Material en herramientas: <strong className="font-semibold text-[var(--ink)] tabular-nums">{formatMXN(materialInterno)}</strong> ({internas.length} {internas.length === 1 ? 'pieza' : 'piezas'} de uso interno)</p>}
        </section>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1fr] xl:grid-cols-[1.25fr_1fr_1fr]">
        <section className="flex flex-col gap-3 rounded-2xl bg-white p-5 xl:order-1">
          <h2 className="text-base font-semibold">Por mes</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm tabular-nums">
              <thead className="text-xs text-zinc-600"><tr><th className="py-1 pr-3 font-medium">Mes</th><th className="px-2 text-right font-medium">Ventas</th><th className="px-2 text-right font-medium">Invertido</th><th className="px-2 text-right font-medium">Flujo</th><th className="pl-2 text-right font-medium">Acumulado</th></tr></thead>
              <tbody>
                {[...meses].reverse().slice(0, 6).map((m) => (
                  <tr key={m.mes} className="border-t border-zinc-200">
                    <td className="py-2.5 pr-3 whitespace-nowrap first-letter:uppercase">{nombreMes(m.mes)}</td>
                    <td className="px-2 text-right">{formatMXN(m.ventasCents)}</td>
                    <td className="px-2 text-right">{formatMXN(m.invertidoCents)}</td>
                    <td className="px-2 text-right">{formatMXN(m.flujoCents)}</td>
                    <td className="pl-2 text-right font-medium">{formatMXN(m.acumuladoCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-zinc-500">Balance de caja: ventas netas menos todo lo invertido. No resta luz, empaque ni gastos fijos, porque no se registran como gasto.</p>
        </section>

        <section className="flex flex-col items-center gap-2 rounded-2xl bg-white p-5 xl:order-2">
          <h2 className="self-start text-base font-semibold">Recuperación de lo invertido</h2>
          <Medidor valor={recuperado} />
          <p className="flex flex-wrap justify-center gap-4 text-xs text-zinc-600">
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[var(--green)]" />Recuperado {formatMXN(Math.min(r.ventasNetas, r.invertido))}</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[var(--track)]" />Falta {formatMXN(Math.max(0, r.invertido - r.ventasNetas))}</span>
          </p>
        </section>

        <section aria-label="Proyección" className="flex flex-col gap-3 rounded-2xl bg-white p-5 lg:col-span-2 xl:order-3 xl:col-span-1">
          <h2 className="text-base font-semibold">Proyección</h2>
          <p className="numeral text-[1.75rem]">{faltan === null || r.invertido === 0 ? '—' : faltan === 0 ? 'Listo' : `${faltan} ${faltan === 1 ? 'mes' : 'meses'}`}</p>
          <p data-testid="mensaje" className="text-sm text-zinc-600">{mensaje}</p>
          <CampoNumero key={key} etiqueta="Ritmo de ventas netas al mes" unidad="$" dinero valor={ritmo} onCambio={setManual} />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => persistir(manual)} disabled={manual === null || manual === guardado} className="min-h-11 rounded-xl bg-primary px-4 text-sm disabled:opacity-50">Guardar ritmo</button>
            <button
              type="button"
              onClick={() => {
                setManual(null)
                setKey((k) => k + 1)
                if (guardado !== null) persistir(null)
              }}
              disabled={manual === null && guardado === null}
              className="min-h-11 rounded-xl border border-zinc-300 px-4 text-sm disabled:opacity-50"
            >
              Usar promedio ({formatMXN(auto)})
            </button>
          </div>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <p className="text-xs text-zinc-600">Por defecto, el promedio de los últimos 3 meses. Supone que no habrá nuevas inversiones.</p>
        </section>

        {energia.length > 0 && (
          <section aria-labelledby="energia" className="flex flex-col gap-4 rounded-2xl bg-white p-5 lg:col-span-2 xl:order-4 xl:col-span-3 md:flex-row md:items-start md:gap-8">
            <div className="flex shrink-0 flex-col gap-1">
              <h2 id="energia" className="text-base font-semibold">Energía</h2>
              <p className="text-sm text-zinc-600 first-letter:uppercase">{nombreMes(hoy)}</p>
              <p className="numeral text-[1.75rem]" data-testid="luz-mes">{formatMXN(luzHoy?.cents ?? 0)}</p>
              <p className="text-sm text-zinc-600">{formatKwh(luzHoy?.kwh ?? 0)}{luzHoy?.internaCents ? ` · ${formatMXN(luzHoy.internaCents)} en herramientas del taller` : ''}</p>
            </div>
            <div className="min-w-0 flex-1 overflow-x-auto">
              <table className="w-full text-left text-sm tabular-nums">
                <thead className="text-xs text-zinc-600"><tr><th className="py-1 pr-3 font-medium">Mes</th><th className="px-2 text-right font-medium">Luz</th><th className="px-2 text-right font-medium">kWh</th><th className="pl-2 text-right font-medium">Del taller</th></tr></thead>
                <tbody>
                  {energia.slice(0, 6).map((m) => (
                    <tr key={m.mes} className="border-t border-zinc-200">
                      <td className="py-2.5 pr-3 whitespace-nowrap first-letter:uppercase">{nombreMes(m.mes)}</td>
                      <td className="px-2 text-right">{formatMXN(m.cents)}</td>
                      <td className="px-2 text-right">{formatKwh(m.kwh)}</td>
                      <td className="pl-2 text-right">{formatMXN(m.internaCents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-xs text-zinc-600">
                Estimado de las piezas fabricadas: horas de impresión × watts de la impresora × la tarifa con que se cotizó. Ya está dentro del costo de cada pieza, así que no se resta otra vez del balance.
                {sinDatos > 0 && ` ${sinDatos} ${sinDatos === 1 ? 'pieza no suma porque su cotización' : 'piezas no suman porque su cotización'} se archivó.`}
              </p>
            </div>
          </section>
        )}
      </div>
    </div>
  )
}

function Titulo() {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="titulo-pantalla">Resumen</h1>
        <p className="mt-1 text-[0.9375rem] text-zinc-600">¿Ya recuperaste lo invertido? Ventas, inversión y lo que sigue.</p>
      </div>
      <div className="flex gap-2">
        <Link to="/calculadora" className="flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm"><Icono nombre="mas" className="size-4" />Cotizar pieza</Link>
        <Link to="/piezas" className="grid min-h-11 place-items-center rounded-full border border-zinc-300 px-5 text-sm">Registrar venta</Link>
      </div>
    </div>
  )
}

// Una celda del contenedor dividido: etiqueta (enlace a su pantalla), cifra y lo que la explica
function Kpi({ titulo, valor, nota, to }: { titulo: string; valor: string; nota: string; to: string }) {
  return (
    <Link to={to} className="group flex items-center justify-between gap-3 border-[var(--line)] p-5 not-first:border-t hover:bg-[var(--raised)] sm:flex-col sm:items-start sm:justify-start sm:not-first:border-t-0 sm:not-first:border-l">
      <span className="text-sm text-zinc-600 group-hover:text-[var(--ink)]">{titulo}<span aria-hidden="true"> ›</span></span>
      <span className="text-right sm:text-left">
        <span className="numeral block text-[1.375rem] sm:text-[1.625rem]">{valor}</span>
        <span className="block text-xs text-zinc-600">{nota}</span>
      </span>
    </Link>
  )
}

// Columnas por mes: los vendidos en verde pálido, el mes actual en el verde de la marca, la proyección rayada; cada una con su monto
function Barras({ barras }: { barras: { mes: string; cents: number; tipo: 'actual' | 'pasado' | 'proyectado' }[] }) {
  const max = Math.max(1, ...barras.map((b) => b.cents))
  return (
    <div className="flex h-52 items-end justify-between gap-2 sm:gap-3" role="img" aria-label={barras.map((b) => `${nombreMes(b.mes)}: ${formatMXN(b.cents)}${b.tipo === 'proyectado' ? ' proyectado' : ''}`).join('; ')}>
      {barras.map((b) => {
        const alto = Math.max(3, (b.cents / max) * 100)
        const fondo = b.tipo === 'proyectado' ? 'rayado' : b.tipo === 'actual' ? 'bg-[var(--bar-now)]' : 'bg-[var(--green-pale)]'
        return (
          <div key={b.mes} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
            <span className={`text-[0.6875rem] tabular-nums sm:text-xs ${b.tipo === 'actual' ? 'font-semibold' : 'text-zinc-600'}`}>{formatMXN(b.cents).replace(/\.\d\d$/, '')}</span>
            <div className={`w-full max-w-16 rounded-t-md ${fondo}`} style={{ height: `${alto}%` }} />
            <span className={`text-xs capitalize ${b.tipo === 'actual' ? 'font-semibold' : 'text-zinc-600'}`}>{nombreMes(b.mes).slice(0, 3)}</span>
          </div>
        )
      })}
    </div>
  )
}

// Medio anillo delgado: lo recuperado en verde sobre la pista
function Medidor({ valor }: { valor: number }) {
  const r = 80, c = Math.PI * r
  return (
    <div className="relative w-full max-w-60">
      <svg viewBox="0 0 200 110" className="w-full" aria-hidden="true">
        <path d="M20 100a80 80 0 0 1 160 0" fill="none" stroke="var(--track)" strokeWidth="14" />
        <path d="M20 100a80 80 0 0 1 160 0" fill="none" stroke="var(--green)" strokeWidth="14" strokeDasharray={`${valor * c} ${c}`} style={{ opacity: valor > 0 ? 1 : 0 }} />
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center">
        <p className="numeral text-[1.75rem]">{Math.round(valor * 100)} %</p>
        <p className="text-xs text-zinc-600">recuperado</p>
      </div>
    </div>
  )
}
