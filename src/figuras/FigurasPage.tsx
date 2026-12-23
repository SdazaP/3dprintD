import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/context'
import { useCotizaciones } from '../cotizaciones/useCotizaciones'
import { useNegocio } from '../negocio/context'
import { usePiezas } from '../piezas/usePiezas'
import { armarConversion, convertir } from './convertir'
import { formatHoras } from '../lib/duracion'
import { formatMXN } from '../lib/money'
import Icono from '../layout/Icono'
import TituloPagina from '../layout/TituloPagina'
import { useFiguras, type Figura } from './figuras'

const gramos = (f: Figura) => f.materiales.reduce((s, m) => s + m.gramos, 0)

// Catálogo de lo que se sabe fabricar. Tocar una figura la cotiza de nuevo con los precios de hoy.
export default function FigurasPage() {
  const lista = useFiguras()
  const cots = useCotizaciones()
  if (!lista) return null
  return (
    <>
    <TituloPagina titulo="Figuras" subtitulo="Lo que ya sabes fabricar, con sus existencias. Una sin disponibilidad se cotiza de nuevo al tocarla." />
    <Convertir figuras={lista} />
    <section className="flex flex-col gap-2 pb-10">
      <h2 className="text-lg font-semibold">Catálogo ({lista.length})</h2>
      {lista.length === 0 && <p className="text-sm text-zinc-600">Aún no hay figuras. Se agregan solas al guardar una cotización en la calculadora.</p>}
      <ul className="flex flex-col">
        {lista.map((f) => {
          const n = f.existencias ?? 0
          const apartadas = (cots ?? []).filter((c) => (c.apartadas?.[f.id] ?? 0) > 0)
          const nApartadas = apartadas.reduce((s, c) => s + c.apartadas![f.id], 0)
          return (
            <li key={f.id}>
              <Link to={n > 0 || nApartadas > 0 ? `/figuras/${encodeURIComponent(f.id)}` : `/calculadora?figura=${encodeURIComponent(f.id)}`} className="fila flex items-center justify-between gap-3 rounded-2xl px-2 py-3 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{f.nombre}</span>
                  <span className="text-zinc-600">{[`${gramos(f)} g`, formatHoras(f.horas), `${formatMXN(f.precioUnitCents)} c/u`].join(' · ')}</span>
                  {nApartadas > 0 && <span className="block text-zinc-600">{nApartadas} apartada{nApartadas === 1 ? '' : 's'} para {[...new Set(apartadas.map((c) => c.cliente || c.proyecto))].join(', ')}</span>}
                </span>
                {n > 0 ? (
                  <span className="pill bg-green-100 !text-xs !font-medium text-green-900">{n} disponible{n === 1 ? '' : 's'}</span>
                ) : nApartadas > 0 ? (
                  <span className="pill bg-amber-100 !text-xs !font-medium text-amber-900">Apartada{nApartadas === 1 ? '' : 's'}</span>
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

// Cotizaciones de antes del catálogo: se revisan antes de crear sus figuras
function Convertir({ figuras }: { figuras: Figura[] }) {
  const cots = useCotizaciones()
  const piezas = usePiezas()
  const { id: negocioId } = useNegocio()
  const user = useAuth()!
  const [abierto, setAbierto] = useState(false)
  const [estado, setEstado] = useState<'' | 'guardando' | 'error'>('')
  const conv = useMemo(() => (cots && piezas ? armarConversion(cots, piezas, figuras) : undefined), [cots, piezas, figuras])
  if (!conv || conv.figuras.length === 0) return null
  const nuevas = conv.figuras.filter((f) => f.base).length

  async function confirmar() {
    setEstado('guardando')
    try {
      await convertir(negocioId, conv!, { uid: user.uid, email: user.email })
      setEstado('')
      setAbierto(false)
    } catch {
      setEstado('error')
    }
  }

  return (
    <section aria-labelledby="convertir" className="mb-4 flex flex-col gap-3 rounded-3xl bg-white p-5">
      <h2 id="convertir" className="text-lg font-semibold">Crear {nuevas} figura{nuevas === 1 ? '' : 's'} desde tus cotizaciones</h2>
      <p className="text-sm text-zinc-600">Se agrupan por nombre de proyecto y toman la cotización más reciente como base. Las piezas fabricadas sin vender pasan a existencias y se venderán por unidad.</p>
      {!abierto ? (
        <button type="button" onClick={() => setAbierto(true)} className="min-h-11 self-start rounded-xl bg-primary px-4 text-sm text-white">Revisar</button>
      ) : (
        <>
          <ul className="flex flex-col text-sm">
            {conv.figuras.map((f) => (
              <li key={f.id} className="flex justify-between gap-3 py-2">
                <span>{f.nombre}{!f.base && <span className="text-zinc-600"> · ya está en el catálogo</span>}</span>
                <span className="tabular-nums">{f.existencias ? `+${f.existencias} en existencia` : 'Sin existencias'}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={estado === 'guardando'} onClick={confirmar} className="min-h-11 rounded-xl bg-primary px-4 text-sm text-white disabled:opacity-50">Crear figuras</button>
            <button type="button" onClick={() => setAbierto(false)} className="min-h-11 rounded-xl border border-zinc-300 px-4 text-sm">Cancelar</button>
          </div>
          {estado === 'error' && <p role="alert" className="text-sm text-red-700">No se pudo guardar. Intenta de nuevo.</p>}
        </>
      )}
    </section>
  )
}
