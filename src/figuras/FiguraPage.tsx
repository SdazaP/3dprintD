import { Link, useParams } from 'react-router'
import { useCotizaciones } from '../cotizaciones/useCotizaciones'
import EncabezadoDetalle from '../layout/EncabezadoDetalle'
import { formatHoras } from '../lib/duracion'
import { formatMXN } from '../lib/money'
import { usePiezas } from '../piezas/usePiezas'
import { useVentas } from '../piezas/useVentas'
import { FotoFigura } from './Ficha'
import { useFiguras } from './figuras'

// Detalle de una figura: cuántas hay, dónde están apartadas, y su historial de fabricaciones y ventas
export default function FiguraPage() {
  const { figuraId } = useParams()
  const figuras = useFiguras()
  const cots = useCotizaciones()
  const piezas = usePiezas()
  const ventas = useVentas()
  if (!figuras || !cots || !piezas || !ventas) return null
  const f = figuras.find((x) => x.id === figuraId)
  if (!f) return <p className="text-sm">No se encontró la figura. <Link to="/figuras" className="underline">Volver al catálogo</Link></p>

  const apartadas = cots.filter((c) => (c.apartadas?.[f.id] ?? 0) > 0).map((c) => ({ c, n: c.apartadas![f.id] }))
  const fabricaciones = piezas.flatMap((p) => p.figuras?.filter((x) => x.figuraId === f.id).map((x) => ({ p, n: x.cantidad })) ?? []).sort((a, b) => b.p.creado.getTime() - a.p.creado.getTime())
  const vendidas = ventas.flatMap((v) => v.lineas?.filter((l) => l.figuraId === f.id).map((l) => ({ v, l })) ?? []).reverse()
  const gramos = f.materiales.reduce((s, m) => s + m.gramos, 0)
  const n = f.existencias ?? 0
  const fecha = (d: Date) => d.toLocaleDateString('es-MX')

  return (
    <div className="pb-10">
      <EncabezadoDetalle volver="/figuras" volverTexto="Figuras" titulo={f.nombre} datos={`${gramos} g · ${formatHoras(f.horas)} · ${formatMXN(f.precioUnitCents)} c/u`}
        estado={<span className={`pill ${n > 0 ? 'bg-green-100 text-green-900' : n < 0 ? 'bg-red-100 text-red-800' : 'bg-zinc-100 text-zinc-800'}`}>{n > 0 ? `${n} disponible${n === 1 ? '' : 's'}` : n < 0 ? `${n} (revisar)` : 'Sin disponibilidad'}</span>}>
        {n > 0 && <Link to="/venta" className="grid min-h-12 place-items-center rounded-xl bg-primary px-5 text-sm">Vender</Link>}
        <Link to={`/calculadora?figura=${encodeURIComponent(f.id)}`} className="grid min-h-12 place-items-center rounded-xl border border-zinc-300 px-5 text-sm">Cotizar de nuevo</Link>
        <Link to={`/cotizaciones/${f.baseCotizacionId}`} className="grid min-h-12 place-items-center rounded-xl border border-zinc-300 px-5 text-sm">Cotización base</Link>
      </EncabezadoDetalle>
      <div className="grid items-start gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <div className="lg:sticky lg:top-4">
          <FotoFigura nombre={f.nombre} foto={f.foto} />
          <dl className={`etiqueta grid grid-cols-3 gap-2 ${n > 0 ? '' : apartadas.length ? 'apartada' : 'agotada'}`}>
            {([['Disponibles', n], ['Apartadas', apartadas.reduce((s, x) => s + x.n, 0)], ['Vendidas', vendidas.reduce((s, x) => s + x.l.cantidad, 0)]] as const).map(([t, v]) => (
              <div key={t} className="flex flex-col-reverse"><dt className="text-xs text-zinc-600">{t}</dt><dd className="text-2xl font-extrabold tabular-nums">{v}</dd></div>
            ))}
          </dl>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          {apartadas.length > 0 && (
            <section aria-labelledby="apartadas" className="flex flex-col gap-2 rounded-3xl bg-white p-5">
              <h2 id="apartadas" className="text-lg font-semibold">Apartadas</h2>
              <ul className="text-sm">{apartadas.map(({ c, n }) => <li key={c.id}><Link to={`/cotizaciones/${c.id}`} className="fila flex justify-between gap-3 rounded-xl px-2 py-2"><span>{c.cliente || c.proyecto}</span><span className="tabular-nums">{n}</span></Link></li>)}</ul>
            </section>
          )}
          <section aria-labelledby="fabricaciones" className="flex flex-col gap-2 rounded-3xl bg-white p-5">
            <h2 id="fabricaciones" className="text-lg font-semibold">Fabricaciones ({fabricaciones.length})</h2>
            {fabricaciones.length === 0 && <p className="text-sm text-zinc-600">Aún no se ha fabricado desde el catálogo.</p>}
            <ul className="text-sm">{fabricaciones.map(({ p, n }) => <li key={p.id}><Link to={`/piezas/${p.id}`} className="fila flex justify-between gap-3 rounded-xl px-2 py-2"><span>{fecha(p.creado)}{p.apartada ? ` · para ${p.cliente}` : ''}</span><span className="tabular-nums">{n} pza{n === 1 ? '' : 's'}</span></Link></li>)}</ul>
          </section>
        <section aria-labelledby="ventas" className="flex flex-col gap-2 rounded-3xl bg-white p-5">
          <h2 id="ventas" className="text-lg font-semibold">Ventas ({vendidas.length})</h2>
          {vendidas.length === 0 && <p className="text-sm text-zinc-600">Aún no se vende desde el punto de venta.</p>}
          <ul className="text-sm">{vendidas.map(({ v, l }) => <li key={`${v.id}-${l.cotizacionId ?? ''}`}><Link to={`/ventas/${v.id}`} className="fila flex justify-between gap-3 rounded-xl px-2 py-2"><span>{v.fecha.split('-').reverse().join('/')}{v.cliente ? ` · ${v.cliente}` : ''}</span><span className="tabular-nums">{l.cantidad} × {formatMXN(l.precioUnitCents)}</span></Link></li>)}</ul>
        </section>
        </div>
      </div>
    </div>
  )
}
