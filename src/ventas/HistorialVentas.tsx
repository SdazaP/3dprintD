import { useState } from 'react'
import { Link } from 'react-router'
import { tituloMes } from '../calendario/calendario'
import { nombreCuenta } from '../cuentas/cuentas'
import { useCuentas } from '../cuentas/useCuentas'
import { formatMXN } from '../lib/money'
import { limpiar } from '../lib/texto'
import type { Venta } from '../piezas/useVentas'

// Todas las ventas, de la más reciente a la más antigua, con los totales de lo que se está viendo
export default function HistorialVentas({ ventas }: { ventas: Venta[] }) {
  const cuentas = useCuentas()
  const [buscar, setBuscar] = useState('')
  const [mes, setMes] = useState('')
  const q = limpiar(buscar)
  const meses = [...new Set(ventas.map((v) => v.fecha.slice(0, 7)))].sort().reverse()
  const vistas = ventas
    .filter((v) => (!mes || v.fecha.startsWith(mes)) && (!q || limpiar(`${v.proyecto} ${v.cliente ?? ''}`).includes(q)))
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado.getTime() - a.creado.getTime())
  const cobrado = vistas.reduce((s, v) => s + v.cobradoCents, 0)
  const ganancia = vistas.reduce((s, v) => s + v.gananciaRealCents, 0)

  if (ventas.length === 0) return <p className="rounded-2xl bg-white p-5 text-sm text-zinc-600">Aún no hay ventas. La primera que registres aparecerá aquí.</p>
  return (
    <section aria-label="Historial de ventas" className="sin-tarjeta flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <select aria-label="Mes" value={mes} onChange={(e) => setMes(e.target.value)} className="min-h-11 rounded-full border border-zinc-300 px-4 text-base">
          <option value="">Todos los meses</option>
          {meses.map((m) => <option key={m} value={m}>{tituloMes(m)}</option>)}
        </select>
        <input type="search" aria-label="Buscar venta" placeholder="Buscar figura o cliente…" value={buscar} onChange={(e) => setBuscar(e.target.value)} className="min-h-11 min-w-[12rem] flex-1 rounded-full border border-zinc-300 px-4 text-base sm:max-w-72" />
      </div>
      <dl data-testid="totales" className="tarjeta-oscura grid grid-cols-[auto_1fr_1fr] gap-x-6 rounded-2xl p-5 text-sm sm:max-w-2xl">
        {[['Ventas', vistas.length], ['Cobrado', formatMXN(cobrado)], ['Ganancia real', formatMXN(ganancia)]].map(([t, v]) => (
          <div key={t} className="flex flex-col"><dt className="mudo">{t}</dt><dd className="text-xl font-extrabold tabular-nums sm:text-3xl">{v}</dd></div>
        ))}
      </dl>
      {vistas.length === 0 && <p className="rounded-2xl bg-white p-5 text-sm text-zinc-600">Ninguna venta coincide.</p>}
      {vistas.length > 0 && (
        <ul className="flex flex-col rounded-3xl bg-white p-2">
          {vistas.map((v) => (
            <li key={v.id}>
              <Link to={v.piezaId ? `/piezas/${v.piezaId}` : `/ventas/${v.id}`} className="fila flex items-center justify-between gap-3 rounded-2xl px-3 py-3 text-sm">
                <span className="min-w-0">
                  <span className="block truncate text-[0.9375rem] font-bold">{v.proyecto}</span>
                  <span className="block truncate text-zinc-600">{[v.fecha.split('-').reverse().join('/'), v.cliente || 'Sin cliente', nombreCuenta(cuentas, v.cuentaId)].join(' · ')}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-base font-extrabold tabular-nums">{formatMXN(v.cobradoCents)}</span>
                  <span className={`tabular-nums ${v.gananciaRealCents < 0 ? 'text-red-700' : 'text-zinc-600'}`}>Ganancia {formatMXN(v.gananciaRealCents)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
