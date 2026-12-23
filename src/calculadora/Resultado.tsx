import type { Desglose, EntradaCotizacion } from '../lib/cotizador'
import { formatHoras } from '../lib/duracion'
import { formatMXN } from '../lib/money'

// Una sola tinta en pasos de opacidad: cada tramo se distingue de su vecino sin salirse de la paleta
const OPACIDADES = [1, 0.62, 0.85, 0.45, 0.72, 0.35, 0.55, 0.9]

// Desglose de una cotización; lo usan la calculadora (en vivo) y el detalle guardado
export default function Resultado({ d, e, margenPct, ivaPct, piezas }: { d: Desglose; e?: Pick<EntradaCotizacion, 'horasPorMes' | 'gastosMensualesCents' | 'horasImpresion'>; margenPct: number; ivaPct: number; piezas: number }) {
  const n = Math.max(1, piezas)
  const fijos = e?.horasPorMes ? `Gastos fijos (${formatHoras(e.horasImpresion)} × ${formatMXN(Math.round(e.gastosMensualesCents / e.horasPorMes))}/h)` : e ? 'Gastos fijos (por pieza)' : 'Gastos fijos'
  const partes = [
    ['Material', d.material], ['Diseño', d.diseno], ['Mano de obra', d.manoDeObra], ['Electricidad', d.electricidad],
    ['Depreciación', d.depreciacion], ['Gastos fijos', d.gastosFijos], ['Empaque', d.empaque], ['Otros', d.otros],
  ] as const
  return (
    <section aria-label="Resultado" className="tarjeta-oscura flex flex-col gap-3 rounded-2xl p-6">
      <h2 className="text-base font-semibold">Precio final</h2>
      <p className="numeral text-[2.25rem]">
        <span className="sr-only">Paga el cliente: </span><span data-testid="total">{formatMXN(d.total * n)}</span>
      </p>
      <p className="mudo text-sm">Paga el cliente · tu ganancia: {formatMXN(d.ganancia * n)}</p>
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-sm tabular-nums [&_dd]:text-right">
        {partes.filter(([nombre, v]) => v > 0 || nombre === 'Material').map(([nombre, v]) => (
          <div key={nombre} className="contents"><dt>{nombre === 'Gastos fijos' ? fijos : nombre}</dt><dd>{formatMXN(v)}</dd></div>
        ))}
        <dt className="font-medium">Subtotal</dt><dd className="font-medium">{formatMXN(d.subtotal)}</dd>
        <dt>+ Margen ({margenPct}%)</dt><dd>{formatMXN(d.margen)}</dd>
        <dt>Precio base</dt><dd>{formatMXN(d.precioBase)}</dd>
        <dt>IVA ({ivaPct}%)</dt><dd>{formatMXN(d.iva)}</dd>
        <dt className="mudo">Envío (referencia)</dt><dd className="mudo">{formatMXN(d.envioReferencia)}</dd>
      </dl>
      <div role="img" aria-label="Distribución de costos" className="flex h-3 overflow-hidden rounded-full bg-zinc-200 barra">
        {partes.map(([nombre, v], i) => v > 0 && <span key={nombre} title={nombre} style={{ width: `${(v / (d.subtotal || 1)) * 100}%`, background: '#fff', opacity: OPACIDADES[i] }} />)}
      </div>
      <p className="mudo text-sm">Total por pieza: <strong data-testid="total-pieza">{formatMXN(d.total)}</strong> · Ganancia por pieza: {formatMXN(d.ganancia)}</p>
    </section>
  )
}
