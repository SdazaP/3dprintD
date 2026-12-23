import { useState } from 'react'
import { Link } from 'react-router'
import { FotoMini } from '../figuras/Ficha'
import { idFigura, useFiguras } from '../figuras/figuras'
import { formatMXN } from '../lib/money'
import Icono from '../layout/Icono'
import TituloPagina from '../layout/TituloPagina'
import { useCotizaciones, type Cotizacion } from './useCotizaciones'

type Filtro = 'todas' | 'cotizada' | 'fabricada' | 'interna'
const limpiar = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
const tipo = (c: Cotizacion): Exclude<Filtro, 'todas'> => (c.usoInterno ? 'interna' : c.estado === 'fabricada' ? 'fabricada' : 'cotizada')

export default function CotizacionesPage() {
  const lista = useCotizaciones()
  const figuras = useFiguras()
  const [filtro, setFiltro] = useState<Filtro>('todas')
  const [buscar, setBuscar] = useState('')
  if (!lista) return null
  const bases = new Set(figuras?.map((f) => f.baseCotizacionId)) // la base se lee de la figura: si cambia, la etiqueta se mueve
  const fotos = new Map(figuras?.map((f) => [f.id, f.foto]))
  const q = limpiar(buscar)
  const vistas = lista.filter((c) => (filtro === 'todas' || tipo(c) === filtro) && (!q || limpiar(`${c.proyecto} ${c.cliente}`).includes(q)))
  const chips: [Filtro, string][] = [['todas', 'Todas'], ['cotizada', 'Por fabricar'], ['fabricada', 'Fabricadas'], ['interna', 'Uso interno']]
  const cuenta = (k: Filtro) => (k === 'todas' ? lista.length : lista.filter((c) => tipo(c) === k).length)
  return (
    <>
    <TituloPagina titulo="Cotizaciones" subtitulo="Lo que has cotizado; desde aquí se fabrica cada pieza.">
      <Link to="/calculadora" className="flex min-h-12 items-center gap-2 rounded-full bg-primary px-5 text-sm"><Icono nombre="mas" className="size-4" />Nueva cotización</Link>
    </TituloPagina>
    <section aria-labelledby="historial" className="sin-tarjeta flex flex-col gap-4 pb-10">
      <h2 id="historial" className="sr-only">Historial ({lista.length})</h2>
      <div className="flex flex-wrap items-center gap-2">
        {chips.map(([k, t]) => <button key={k} type="button" className="chip" aria-pressed={filtro === k} onClick={() => setFiltro(k)}>{t} <span className="cuenta">{cuenta(k)}</span></button>)}
        <label className="min-w-[12rem] flex-1 sm:ml-auto sm:max-w-72"><span className="sr-only">Buscar proyecto o cliente</span><input type="search" value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar proyecto o cliente…" className="min-h-11 w-full rounded-full border border-zinc-300 px-4 text-base" /></label>
      </div>
      {lista.length === 0 && <p className="rounded-2xl bg-white p-5 text-sm text-zinc-600">Aún no hay cotizaciones. Guarda la primera desde la calculadora.</p>}
      {lista.length > 0 && vistas.length === 0 && <p className="rounded-2xl bg-white p-5 text-sm text-zinc-600">Ninguna cotización coincide.</p>}
      {vistas.length > 0 && (
        <ul className="flex flex-col rounded-3xl bg-white p-2">
          {vistas.map((c) => {
            const t = tipo(c)
            return (
              <li key={c.id}>
                <Link to={`/cotizaciones/${c.id}`} className="fila flex items-center gap-3 rounded-2xl px-3 py-3 text-sm">
                  <FotoMini nombre={c.proyecto} foto={fotos.get(idFigura(c.proyecto))} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="truncate text-[0.9375rem] font-bold">{c.proyecto}</span>
                      {bases.has(c.id) && <span className="pill bg-sky-100 !text-xs text-sky-900">Base</span>}
                    </span>
                    <span className="block truncate text-zinc-600">{[c.cliente, c.creado.toLocaleDateString('es-MX'), `${c.piezas} pza${c.piezas === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span className={`punto hidden w-28 sm:inline-flex ${t === 'fabricada' ? 'libre' : t === 'cotizada' ? 'apartada' : 'agotada'}`}>{t === 'fabricada' ? 'Fabricada' : t === 'cotizada' ? 'Por fabricar' : 'Uso interno'}</span>
                  <span className="shrink-0 text-right">
                    <span className="block text-base font-extrabold tabular-nums">{formatMXN((c.usoInterno ? c.desglose.subtotal : c.desglose.total) * c.piezas)}</span>
                    <span className="hidden text-zinc-600 sm:block">{c.usoInterno ? 'Costo' : `Ganancia ${formatMXN(c.desglose.ganancia * c.piezas)}`}</span>
                    <span className={`punto mt-0.5 justify-end sm:hidden ${t === 'fabricada' ? 'libre' : t === 'cotizada' ? 'apartada' : 'agotada'}`}>{t === 'fabricada' ? 'Fabricada' : t === 'cotizada' ? 'Por fabricar' : 'Uso interno'}</span>
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
    </>
  )
}
