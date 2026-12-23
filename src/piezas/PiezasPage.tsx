import { useState } from 'react'
import { Link } from 'react-router'
import { FotoMini } from '../figuras/Ficha'
import { idFigura, useFiguras } from '../figuras/figuras'
import { formatMXN } from '../lib/money'
import { avanceVenta, filtrarPiezas, type FiltroPiezas } from './tipos'
import TituloPagina from '../layout/TituloPagina'
import { useCotizaciones } from '../cotizaciones/useCotizaciones'
import { usePiezas } from './usePiezas'
import { useVentas } from './useVentas'
import { vendidasPorPieza } from './vendidas'

const PAGINA = 20

export default function PiezasPage() {
  const lista = usePiezas()
  const figuras = useFiguras()
  const ventas = useVentas()
  const cots = useCotizaciones()
  const [filtro, setFiltro] = useState<FiltroPiezas>({ texto: '', estado: 'todas' })
  const [limite, setLimite] = useState(PAGINA)
  if (!lista || !ventas || !cots) return null

  const vendidas = vendidasPorPieza(lista, ventas, cots)
  const filtradas = filtrarPiezas(lista, filtro, vendidas)
  const visibles = filtradas.slice(0, limite)
  const fotos = new Map(figuras?.map((f) => [f.id, f.foto]))
  const chips: [FiltroPiezas['estado'], string][] = [['todas', 'Todas'], ['fabricada', 'Por vender'], ['vendida', 'Vendidas'], ['interna', 'Uso interno']]
  const cuenta = (k: FiltroPiezas['estado']) => filtrarPiezas(lista, { texto: '', estado: k }, vendidas).length
  const cambiar = (f: Partial<FiltroPiezas>) => {
    setFiltro((p) => ({ ...p, ...f }))
    setLimite(PAGINA)
  }

  return (
    <>
    <TituloPagina titulo="Piezas" subtitulo="Lo que has fabricado: por vender, vendidas y herramientas del taller." />
    <section aria-labelledby="cuantas" className="sin-tarjeta flex flex-col gap-4 pb-10">
      <div className="flex flex-wrap items-center gap-2">
        {chips.map(([k, t]) => <button key={k} type="button" className="chip" aria-pressed={filtro.estado === k} onClick={() => cambiar({ estado: k })}>{t} <span className="cuenta">{cuenta(k)}</span></button>)}
        <input type="search" aria-label="Buscar por proyecto o cliente" placeholder="Buscar proyecto o cliente…" value={filtro.texto} onChange={(e) => cambiar({ texto: e.target.value })} className="min-h-11 min-w-[12rem] flex-1 rounded-full border border-zinc-300 px-4 text-base sm:ml-auto sm:max-w-72" />
      </div>
      <h2 id="cuantas" className="px-1 text-sm font-semibold text-zinc-600">{filtradas.length !== lista.length ? `${filtradas.length} de ${lista.length} piezas` : `${lista.length} ${lista.length === 1 ? 'pieza' : 'piezas'}`}</h2>
      {lista.length === 0 && <p className="rounded-2xl bg-white p-5 text-sm text-zinc-600">Aún no hay piezas. Se crean al fabricar una cotización.</p>}
      {lista.length > 0 && filtradas.length === 0 && <p className="rounded-2xl bg-white p-5 text-sm text-zinc-600">Ninguna pieza coincide con la búsqueda.</p>}
      {visibles.length > 0 && <ul className="flex flex-col rounded-3xl bg-white p-2">
        {visibles.map((p) => {
          const vendida = p.estado === 'vendida'
          const avance = avanceVenta(p, vendidas.get(p.id))
          const interna = p.estado === 'interna'
          const ganancia = vendida ? p.gananciaRealCents : interna ? undefined : p.gananciaCotizadaCents
          return (
            <li key={p.id}>
              <Link to={`/piezas/${p.id}`} className="fila flex items-center gap-3 rounded-2xl px-3 py-3 text-sm">
                <FotoMini nombre={p.proyecto} foto={fotos.get(idFigura(p.proyecto))} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.9375rem] font-bold">{p.proyecto}</span>
                  <span className="block truncate text-zinc-600">{[p.cliente, p.creado.toLocaleDateString('es-MX'), `${p.cantidad} pza${p.cantidad === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}</span>
                  <span className={`punto mt-0.5 sm:hidden ${avance.tono}`}>{avance.texto}</span>
                </span>
                <span className={`punto hidden w-32 sm:inline-flex ${avance.tono}`}>{avance.texto}</span>
                <span className="shrink-0 text-right sm:w-52">
                  <span className="block text-base font-extrabold tabular-nums">{formatMXN(interna ? p.costoRealCents : p.precioCotizadoCents)}</span>
                  <span className="hidden text-zinc-600 sm:block">{interna ? 'Costo real' : ganancia === undefined ? 'Costo ' + formatMXN(p.costoRealCents) : `${vendida ? 'Ganancia real' : 'Ganancia cotizada'} ${formatMXN(ganancia)}`}</span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>}
      {filtradas.length > visibles.length && (
        <button type="button" onClick={() => setLimite((l) => l + PAGINA)} className="min-h-11 self-center rounded-xl border border-zinc-300 px-6">
          Mostrar más ({filtradas.length - visibles.length})
        </button>
      )}
    </section>
    </>
  )
}
