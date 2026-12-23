import type { Desglose, EntradaCotizacion } from '../lib/cotizador'
import { formatHoras } from '../lib/duracion'
import { contarPlacas } from './mayoreo'
import { formatMXN } from '../lib/money'

// Una sola tinta en pasos de opacidad: cada tramo se distingue de su vecino sin salirse de la paleta
const OPACIDADES = [1, 0.62, 0.85, 0.45, 0.72, 0.35, 0.55, 0.9]

// Desglose de una cotización; lo usan la calculadora (en vivo) y el detalle guardado
export default function Resultado({ d, e, margenPct, ivaPct, piezas, porPlaca = 0 }: { d: Desglose; e?: Pick<EntradaCotizacion, 'horasPorMes' | 'gastosMensualesCents' | 'horasImpresion'>; margenPct: number; ivaPct: number; piezas: number; porPlaca?: number }) {
  const n = Math.max(1, piezas)
  const placas = porPlaca ? contarPlacas(porPlaca, n) : 0
  const nPiezas = `${n} pieza${n === 1 ? '' : 's'}`
  const fijos = e?.horasPorMes ? `Gastos fijos (${formatHoras(e.horasImpresion)} × ${formatMXN(Math.round(e.gastosMensualesCents / e.horasPorMes))}/h)` : e ? 'Gastos fijos (por pieza)' : 'Gastos fijos'
  const partes = [
    ['Material', d.material], ['Diseño', d.diseno], ['Mano de obra', d.manoDeObra], ['Electricidad', d.electricidad],
    ['Depreciación', d.depreciacion], ['Gastos fijos', d.gastosFijos], ['Empaque', d.empaque], ['Otros', d.otros],
  ] as const
  return (
    <section aria-label="Resultado" className="tarjeta-oscura flex flex-col gap-3 rounded-2xl p-6">
      <h2 className="text-base font-semibold">Precio final</h2>
      <p className="numeral text-[2.75rem]">
        <span className="sr-only">Paga el cliente: </span><span data-testid="total">{formatMXN(d.total * n)}</span>
      </p>
      {n > 1 && <p className="text-sm tabular-nums">{formatMXN(d.total)} × {nPiezas}{placas ? ` en ${placas} placa${placas === 1 ? '' : 's'}` : ''}</p>}
      <p className="mudo text-sm">Paga el cliente · tu ganancia: {formatMXN(d.ganancia * n)}</p>
      {n > 1 && <h3 className="text-sm font-semibold">Por pieza</h3>}
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-sm tabular-nums [&_dd]:text-right">
        {partes.filter(([nombre, v]) => v > 0 || nombre === 'Material').map(([nombre, v]) => (
          <div key={nombre} className="contents"><dt>{nombre === 'Gastos fijos' ? fijos : nombre}</dt><dd>{formatMXN(v)}</dd></div>
        ))}
        <dt className="font-medium">Subtotal</dt><dd className="font-medium">{formatMXN(d.subtotal)}</dd>
        <dt>+ Margen ({margenPct}%)</dt><dd>{formatMXN(d.margen)}</dd>
        <dt>Precio base</dt><dd>{formatMXN(d.precioBase)}</dd>
        <dt>IVA ({ivaPct}%)</dt><dd>{formatMXN(d.iva)}</dd>
        {n > 1 && (
          <>
            <dt className="font-medium">Total por pieza</dt><dd className="font-medium">{formatMXN(d.total)}</dd>
            <dt>× {nPiezas}</dt><dd />
            <dt className="font-semibold">Total del pedido</dt><dd className="font-semibold">{formatMXN(d.total * n)}</dd>
            <dt>Ganancia</dt><dd>{formatMXN(d.ganancia)} × {n} = {formatMXN(d.ganancia * n)}</dd>
          </>
        )}
        <dt className="mudo">Envío (referencia)</dt><dd className="mudo">{formatMXN(d.envioReferencia)}</dd>
      </dl>
      <div role="img" aria-label="Distribución de costos" className="flex h-3 overflow-hidden rounded-full bg-zinc-200 barra">
        {partes.map(([nombre, v], i) => v > 0 && <span key={nombre} title={nombre} style={{ width: `${(v / (d.subtotal || 1)) * 100}%`, background: '#fff', opacity: OPACIDADES[i] }} />)}
      </div>
      {n === 1 && <p className="mudo text-sm">Total por pieza: <strong data-testid="total-pieza">{formatMXN(d.total)}</strong> · Ganancia por pieza: {formatMXN(d.ganancia)}</p>}
    </section>
  )
}
