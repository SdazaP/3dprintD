import { Link } from 'react-router'
import { formatMXN } from '../lib/money'
import Icono from '../layout/Icono'
import TituloPagina from '../layout/TituloPagina'
import { useCotizaciones } from './useCotizaciones'
import { useFiguras } from '../figuras/figuras'

export default function CotizacionesPage() {
  const lista = useCotizaciones()
  const figuras = useFiguras()
  if (!lista) return null
  const bases = new Set(figuras?.map((f) => f.baseCotizacionId)) // la base se lee de la figura: si cambia, la etiqueta se mueve
  return (
    <>
    <TituloPagina titulo="Cotizaciones" subtitulo="Lo que has cotizado; desde aquí se fabrica cada pieza.">
      <Link to="/calculadora" className="flex min-h-12 items-center gap-2 rounded-full bg-primary px-5 text-sm"><Icono nombre="mas" className="size-4" />Nueva cotización</Link>
    </TituloPagina>
    <section className="flex flex-col gap-2 pb-10">
      <h2 className="text-lg font-semibold">Historial ({lista.length})</h2>
      {lista.length === 0 && <p className="text-sm text-zinc-600">Aún no hay cotizaciones. Guarda la primera desde la calculadora.</p>}
      <ul className="flex flex-col">
        {lista.map((c) => (
          <li key={c.id}>
            <Link to={`/cotizaciones/${c.id}`} className="fila flex items-center justify-between gap-3 rounded-2xl px-2 py-3 text-sm">
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{c.proyecto}{bases.has(c.id) && <span className="pill ml-2 bg-sky-100 !text-xs !font-medium text-sky-900">Base</span>}{c.usoInterno && <span className="pill ml-2 bg-zinc-100 !text-xs !font-medium text-zinc-800">Uso interno</span>}{c.estado === 'fabricada' && <span className="pill ml-2 bg-green-100 !text-xs !font-medium text-green-900">Fabricada</span>}</span>
                <span className="text-zinc-600">{[c.cliente, c.creado.toLocaleDateString('es-MX'), `${c.piezas} pza${c.piezas === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}</span>
              </span>
              <span className="text-right">
                <span className="block text-base font-semibold tabular-nums">{formatMXN((c.usoInterno ? c.desglose.subtotal : c.desglose.total) * c.piezas)}</span>
                <span className="text-zinc-600">{c.usoInterno ? 'Costo' : `Ganancia ${formatMXN(c.desglose.ganancia * c.piezas)}`}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
    </>
  )
}
