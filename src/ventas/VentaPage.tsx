import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useAuth } from '../auth/context'
import ConfirmarArchivado from '../auditoria/ConfirmarArchivado'
import EncabezadoDetalle from '../layout/EncabezadoDetalle'
import { formatMXN } from '../lib/money'
import { useNegocio } from '../negocio/context'
import { useVentas } from '../piezas/useVentas'
import { anularVentaFiguras } from './armarVenta'

// Detalle de una venta del punto de venta: sus figuras, la ganancia y la anulación (archiva y devuelve las unidades)
export default function VentaPage() {
  const { ventaId } = useParams()
  const ventas = useVentas()
  const negocio = useNegocio()
  const user = useAuth()!
  const navigate = useNavigate()
  const [anulando, setAnulando] = useState(false)
  const [error, setError] = useState('')
  if (!ventas) return null
  const v = ventas.find((x) => x.id === ventaId)
  if (!v) return <p className="text-sm">No se encontró la venta; puede que se haya anulado. <Link to="/venta" className="underline">Ir al punto de venta</Link></p>
  if (v.piezaId) return <p className="text-sm">Esta venta es de una pieza por lote. <Link to={`/piezas/${v.piezaId}`} className="underline">Ver la pieza</Link></p>

  async function anular(motivo: string) {
    setError('')
    try {
      await anularVentaFiguras(negocio.id, v!, motivo, { uid: user.uid, email: user.email })
      navigate('/venta')
    } catch {
      setError('No se pudo anular. Intenta de nuevo.')
      setAnulando(false)
    }
  }

  const fecha = new Date(`${v.fecha}T12:00`).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })
  return (
    <div className="pb-10">
      <EncabezadoDetalle volver="/venta" volverTexto="Punto de venta" titulo="Venta" datos={[v.cliente, fecha].filter(Boolean).join(' · ')}>
        <button type="button" onClick={() => setAnulando(true)} className="min-h-12 rounded-xl border border-zinc-300 px-5 text-sm text-red-700">Anular venta</button>
      </EncabezadoDetalle>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="lineas" className="flex flex-col gap-2 rounded-3xl bg-white p-5">
          <h2 id="lineas" className="text-lg font-semibold">Figuras vendidas</h2>
          <ul className="flex flex-col text-sm">
            {(v.lineas ?? []).map((l) => (
              <li key={`${l.cotizacionId ?? ''}${l.figuraId}`} className="flex justify-between gap-3 py-2">
                <span><Link to={`/figuras/${l.figuraId}`} className="font-medium underline">{l.nombre}</Link>{l.cotizacionId && <span className="text-zinc-600"> · <Link to={`/cotizaciones/${l.cotizacionId}`} className="underline">apartada</Link></span>}<span className="block text-zinc-600">{l.cantidad} × {formatMXN(l.precioUnitCents)}</span></span>
                <span className="tabular-nums">{formatMXN(l.cantidad * l.precioUnitCents)}</span>
              </li>
            ))}
          </ul>
        </section>
        <section aria-label="Ganancia real" className="tarjeta-oscura flex flex-col gap-3 rounded-2xl p-6">
          <p className="text-base font-semibold">Ganancia real</p>
          <p className={`numeral text-[2.25rem] ${v.gananciaRealCents < 0 ? 'text-red-700' : ''}`}>{formatMXN(v.gananciaRealCents)}</p>
          <dl className="grid grid-cols-[1fr_auto] gap-y-1 text-sm">
            <dt>Cobrado{v.incluyeIva ? ' (con IVA)' : ''}</dt><dd className="text-right tabular-nums">{formatMXN(v.cobradoCents)}</dd>
            <dt>Neto sin IVA</dt><dd className="text-right tabular-nums">{formatMXN(v.netoCents)}</dd>
            {v.costoRealCents !== undefined && <><dt>Costo</dt><dd className="text-right tabular-nums">{formatMXN(v.costoRealCents)}</dd></>}
          </dl>
        </section>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      {anulando && <ConfirmarArchivado titulo="¿Anular esta venta?" boton="Anular venta" onConfirmar={anular} onCancelar={() => setAnulando(false)} />}
    </div>
  )
}
