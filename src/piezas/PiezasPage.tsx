import { useState } from 'react'
import { Link } from 'react-router'
import { FotoMini } from '../figuras/Ficha'
import { idFigura, useFiguras } from '../figuras/figuras'
import { formatMXN } from '../lib/money'
import { filtrarPiezas, type FiltroPiezas } from './tipos'
import TituloPagina from '../layout/TituloPagina'
import { usePiezas } from './usePiezas'

const PAGINA = 20

export default function PiezasPage() {
  const lista = usePiezas()
  const figuras = useFiguras()
  const [filtro, setFiltro] = useState<FiltroPiezas>({ texto: '', estado: 'todas' })
  const [limite, setLimite] = useState(PAGINA)
  if (!lista) return null

  const filtradas = filtrarPiezas(lista, filtro)
  const visibles = filtradas.slice(0, limite)
  const fotos = new Map(figuras?.map((f) => [f.id, f.foto]))
  const chips: [FiltroPiezas['estado'], string][] = [['todas', 'Todas'], ['fabricada', 'Por vender'], ['vendida', 'Vendidas'], ['interna', 'Uso interno']]
  const cuenta = (k: FiltroPiezas['estado']) => (k === 'todas' ? lista.length : lista.filter((p) => p.estado === k).length)
  const porVender = lista.filter((p) => p.estado === 'fabricada' && !p.enExistencias).length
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
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
        <h2 id="cuantas" className="text-sm font-semibold text-zinc-600">{filtradas.length !== lista.length ? `${filtradas.length} de ${lista.length} piezas` : `${lista.length} ${lista.length === 1 ? 'pieza' : 'piezas'}`}</h2>
        {porVender > 0 && <p className="text-sm text-zinc-600"><strong className="font-semibold text-[var(--ink)]">{porVender}</strong> {porVender === 1 ? 'espera' : 'esperan'} venderse</p>}
      </div>
      {lista.length === 0 && <p className="rounded-2xl bg-white p-5 text-sm text-zinc-600">Aún no hay piezas. Se crean al fabricar una cotización.</p>}
      {lista.length > 0 && filtradas.length === 0 && <p className="rounded-2xl bg-white p-5 text-sm text-zinc-600">Ninguna pieza coincide con la búsqueda.</p>}
      {visibles.length > 0 && <ul className="flex flex-col rounded-3xl bg-white p-2">
        {visibles.map((p) => {
          const vendida = p.estado === 'vendida'
          const interna = p.estado === 'interna'
          const ganancia = vendida ? p.gananciaRealCents : interna ? undefined : p.gananciaCotizadaCents
          return (
            <li key={p.id}>
              <Link to={`/piezas/${p.id}`} className="fila flex items-center gap-3 rounded-2xl px-3 py-3 text-sm">
                <FotoMini nombre={p.proyecto} foto={fotos.get(idFigura(p.proyecto))} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.9375rem] font-bold">{p.proyecto}</span>
                  <span className="block truncate text-zinc-600">{[p.cliente, p.creado.toLocaleDateString('es-MX'), `${p.cantidad} pza${p.cantidad === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}</span>
                  <span className={`punto mt-0.5 sm:hidden ${vendida ? 'libre' : interna ? 'agotada' : 'apartada'}`}>{vendida ? 'Vendida' : interna ? 'Uso interno' : 'Por vender'}</span>
                </span>
                <span className={`punto hidden w-28 sm:inline-flex ${vendida ? 'libre' : interna ? 'agotada' : 'apartada'}`}>{vendida ? 'Vendida' : interna ? 'Uso interno' : 'Por vender'}</span>
                <span className="shrink-0 text-right">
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
