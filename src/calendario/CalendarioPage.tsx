import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { formatMXN } from '../lib/money'
import { formatKwh } from '../piezas/energia'
import Icono from '../layout/Icono'
import TituloPagina from '../layout/TituloPagina'
import { compactMXN, diaLocal, fechaLarga, COLOR_FILTRO, FILTROS, gananciaPorDia, luzMes, monthGrid, NOMBRE_FILTRO, nombreMes, ORDEN_TIPOS, porDia, resumenMes, sumarMes, TIPOS, tituloMes, type Evento, type Filtro } from './calendario'
import { useEventos } from './useEventos'

const SEMANA = ['D', 'L', 'M', 'M', 'J', 'V', 'S']

// Fondo según la ganancia del día, relativo al mejor día del mes; las pérdidas en rojo
function fondo(ganancia: number | undefined, max: number) {
  if (ganancia === undefined || ganancia === 0) return undefined
  if (ganancia < 0) return 'var(--neg-bg)'
  return `color-mix(in srgb, var(--green) ${Math.round(12 + 30 * (ganancia / max))}%, transparent)`
}

export default function CalendarioPage() {
  const eventos = useEventos()
  const [hoy] = useState(() => diaLocal(new Date()))
  const mesActual = hoy.slice(0, 7)
  // El mes va en la URL para que al volver de un detalle se quede donde estabas
  const [params, setParams] = useSearchParams()
  const pedido = params.get('mes') ?? ''
  const mes = /^\d{4}-\d{2}$/.test(pedido) && pedido <= mesActual ? pedido : mesActual
  const [elegido, setElegido] = useState('')
  // Sin ?tipos= se ven todos; ?tipos= vacío es "ninguno"
  const activos = params.has('tipos') ? FILTROS.filter((t) => params.get('tipos')!.split(',').includes(t)) : FILTROS
  const alternar = (t: Filtro) => {
    const siguientes = activos.includes(t) ? activos.filter((x) => x !== t) : FILTROS.filter((x) => x === t || activos.includes(x))
    const p = new URLSearchParams(params)
    if (siguientes.length === FILTROS.length) p.delete('tipos')
    else p.set('tipos', siguientes.join(','))
    setParams(p, { replace: true })
  }

  const irA = (delta: -1 | 1) => {
    setElegido('')
    const p = new URLSearchParams(params)
    p.set('mes', sumarMes(mes, delta))
    setParams(p, { replace: true })
  }

  const ultimoDia = monthGrid(mes).flat().filter(Boolean).at(-1)!
  const seleccionado = elegido.startsWith(mes) ? elegido : mes === mesActual ? hoy : ultimoDia
  const todosDelMes = eventos?.filter((e) => e.fecha.startsWith(mes)) ?? []
  const delMes = todosDelMes.filter((e) => activos.includes(e.tipo))
  const dias = porDia(delMes)
  const delDia = dias[seleccionado] ?? []
  const ganancias = gananciaPorDia(delMes)
  const max = Math.max(1, ...Object.values(ganancias))
  const r = resumenMes(delMes)
  const luz = luzMes(todosDelMes)

  return (
    <>
      <TituloPagina titulo="Calendario" subtitulo="Qué se cotizó, fabricó, vendió e invirtió cada día." />
      <div className="grid items-start gap-4 pb-10 lg:grid-cols-3">
        <section aria-label="Calendario" className="rounded-3xl bg-white p-4 sm:p-5 lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <button type="button" onClick={() => irA(-1)} aria-label="Mes anterior" className="grid size-11 place-items-center rounded-xl hover:bg-[var(--active)]">
              <Icono nombre="flecha" className="size-5 -rotate-135" />
            </button>
            <h2 className="!text-xl !font-extrabold">{tituloMes(mes)}</h2>
            <button type="button" onClick={() => irA(1)} disabled={mes >= mesActual} aria-label="Mes siguiente" className="grid size-11 place-items-center rounded-xl hover:bg-[var(--active)] disabled:opacity-30">
              <Icono nombre="flecha" className="size-5 rotate-45" />
            </button>
          </div>

          {!eventos ? (
            <p className="py-6 text-center text-zinc-600">Cargando…</p>
          ) : todosDelMes.length === 0 ? (
            <div className="py-6 text-center">
              <p className="text-zinc-600">No hay registros en {nombreMes(mes)}.</p>
              <Link to="/calculadora" className="mt-2 inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-medium underline">Hacer una cotización</Link>
            </div>
          ) : (
            <>
              <div role="group" aria-label="Mostrar" className="mt-3 flex flex-wrap gap-2">
                {FILTROS.map((t) => {
                  const on = activos.includes(t)
                  return (
                    <button key={t} type="button" aria-pressed={on} onClick={() => alternar(t)} className={`flex min-h-10 items-center gap-2 rounded-full px-3 text-sm ${on ? 'bg-[var(--active)] font-medium text-[var(--ink)]' : 'text-zinc-600 hover:bg-[var(--active)]'}`}>
                      <span className="size-2.5 rounded-full" style={on ? { background: COLOR_FILTRO[t] } : { boxShadow: `inset 0 0 0 1.5px ${COLOR_FILTRO[t]}` }} aria-hidden="true" />
                      {NOMBRE_FILTRO[t]}
                    </button>
                  )
                })}
              </div>
              {activos.length === 0 ? (
                <p className="py-6 text-center text-zinc-600">Elige al menos un tipo para ver el calendario.</p>
              ) : (
              <>
              {activos.includes('venta') && <p className="mt-4 text-sm text-zinc-600">
                {r.ventas === 0 ? `Sin ventas en ${nombreMes(mes)}` : <>{r.ganancia < 0 ? 'Perdiste' : 'Ganaste'} <span className={`mx-1 text-4xl font-extrabold tracking-tight tabular-nums ${r.ganancia < 0 ? 'text-red-700' : 'text-[var(--ink)]'}`} data-testid="ganancia-mes">{formatMXN(Math.abs(r.ganancia))}</span> en {nombreMes(mes)}</>}
              </p>}
              <p className="mt-1 text-sm text-zinc-600 tabular-nums">
                {[
                  activos.includes('venta') && `${r.ventas} venta${r.ventas === 1 ? '' : 's'}`,
                  activos.includes('fabricacion') && `${r.fabricadas} fabricada${r.fabricadas === 1 ? '' : 's'}`,
                  activos.includes('cotizacion') && `${r.cotizadas} cotizada${r.cotizadas === 1 ? '' : 's'}`,
                  activos.includes('inversion') && `invertido ${formatMXN(r.invertido)}`,
                  activos.includes('luz') && `luz ${formatMXN(luz.cents)} (${formatKwh(luz.kwh)})`,
                ].filter(Boolean).join(' · ')}
              </p>
              <div role="grid" aria-label={`Calendario de ${nombreMes(mes)}`} className="mt-3">
                <div role="row" className="grid grid-cols-7 text-center text-xs font-medium text-zinc-600">
                  {SEMANA.map((d, i) => <span key={i} role="columnheader" className="py-1">{d}</span>)}
                </div>
                {monthGrid(mes).map((semana, w) => (
                  <div key={w} role="row" className="mt-1 grid grid-cols-7 gap-1">
                    {semana.map((dia, i) => {
                      if (!dia) return <span key={`v${i}`} role="gridcell" />
                      const tipos = ORDEN_TIPOS.filter((t) => dias[dia]?.some((e) => e.tipo === t))
                      const g = ganancias[dia]
                      return (
                        <button
                          key={dia}
                          type="button"
                          role="gridcell"
                          onClick={() => setElegido(dia)}
                          aria-selected={dia === seleccionado}
                          aria-label={`${fechaLarga(dia)}, ${g !== undefined ? `ganancia ${formatMXN(g)}, ` : ''}${tipos.length ? tipos.map((t) => TIPOS[t].plural.toLowerCase()).join(', ') : 'sin registros'}`}
                          style={{ background: fondo(g, max) }}
                          className={`flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-lg bg-[var(--page)] text-sm hover:bg-[var(--active)] lg:min-h-20 lg:text-base ${dia === seleccionado ? 'ring-2 ring-[var(--green)]' : ''} ${dia === hoy ? 'font-bold text-[var(--green)]' : ''}`}
                        >
                          <span>{Number(dia.slice(8))}</span>
                          {g !== undefined && <span className={`text-[0.6875rem] font-semibold leading-tight lg:text-xs tabular-nums ${g < 0 ? 'text-red-700' : ''}`}>{compactMXN(g)}</span>}
                          <span className="flex h-1.5 gap-0.5" aria-hidden="true">
                            {tipos.map((t) => <span key={t} className="size-1.5 rounded-full" style={{ background: TIPOS[t].color }} />)}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                ))}
              </div>
              </>
              )}
            </>
          )}
        </section>

        {eventos && todosDelMes.length > 0 && activos.length > 0 && (
          <section aria-labelledby="dia-elegido" className="rounded-3xl bg-white p-5 lg:sticky lg:top-6">
            <h2 id="dia-elegido" className="mb-2 text-lg font-semibold">
              {fechaLarga(seleccionado)}
              {ganancias[seleccionado] !== undefined && <> · <span className={`tabular-nums ${ganancias[seleccionado] < 0 ? 'text-red-700' : ''}`}>{formatMXN(ganancias[seleccionado])}</span></>}
            </h2>
            {delDia.length === 0 ? (
              <p className="text-sm text-zinc-600">Sin registros este día.</p>
            ) : (
              <ul className="-mx-2 flex flex-col">
                {delDia.map((e) => <FilaEvento key={e.id} e={e} />)}
              </ul>
            )}
          </section>
        )}
      </div>
    </>
  )
}

function FilaEvento({ e }: { e: Evento }) {
  return (
    <li>
      <Link to={e.href} className="fila flex min-h-12 items-center gap-3 rounded-2xl px-2 py-2 text-sm">
        <span className="size-2 shrink-0 rounded-full" style={{ background: TIPOS[e.tipo].color }} aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{e.titulo}</span>
          <span className="text-zinc-600">{TIPOS[e.tipo].nombre}</span>
        </span>
        <span className="shrink-0 text-right font-medium tabular-nums">
          {formatMXN(e.montoCents)}
          <span className="block text-xs font-normal text-zinc-600">{e.tipo === 'venta' ? 'ganancia' : e.tipo === 'fabricacion' ? 'costo' : e.tipo === 'cotizacion' ? 'cotizado' : 'invertido'}</span>
        </span>
      </Link>
    </li>
  )
}
