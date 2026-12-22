import { Link } from 'react-router'
import { formatHoras } from '../lib/duracion'
import { formatMXN } from '../lib/money'
import Icono from '../layout/Icono'
import TituloPagina from '../layout/TituloPagina'
import { useFiguras, type Figura } from './figuras'

const gramos = (f: Figura) => f.materiales.reduce((s, m) => s + m.gramos, 0)

// Catálogo de lo que se sabe fabricar. Tocar una figura la cotiza de nuevo con los precios de hoy.
export default function FigurasPage() {
  const lista = useFiguras()
  if (!lista) return null
  return (
    <>
    <TituloPagina titulo="Figuras" subtitulo="Lo que ya sabes fabricar, con sus existencias. Toca una para cotizarla de nuevo." />
    <section className="flex flex-col gap-2 pb-10">
      <h2 className="text-lg font-semibold">Catálogo ({lista.length})</h2>
      {lista.length === 0 && <p className="text-sm text-zinc-600">Aún no hay figuras. Se agregan solas al guardar una cotización en la calculadora.</p>}
      <ul className="flex flex-col">
        {lista.map((f) => {
          const n = f.existencias ?? 0
          return (
            <li key={f.id}>
              <Link to={`/calculadora?figura=${encodeURIComponent(f.id)}`} className="fila flex items-center justify-between gap-3 rounded-2xl px-2 py-3 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{f.nombre}</span>
                  <span className="text-zinc-600">{[`${gramos(f)} g`, formatHoras(f.horas), `${formatMXN(f.precioUnitCents)} c/u`].join(' · ')}</span>
                </span>
                {n > 0 ? (
                  <span className="pill bg-green-100 !text-xs !font-medium text-green-900">{n} disponible{n === 1 ? '' : 's'}</span>
                ) : (
                  <span className="flex items-center gap-1 text-right">
                    <span className={`pill !text-xs !font-medium ${n < 0 ? 'bg-red-100 text-red-800' : 'bg-zinc-100 text-zinc-800'}`}>{n < 0 ? `${n} (revisar)` : 'Sin disponibilidad'}</span>
                    <Icono nombre="mas" className="size-4" />
                  </span>
                )}
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
    </>
  )
}
