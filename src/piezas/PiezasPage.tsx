import { useState } from 'react'
import { Link } from 'react-router'
import { formatMXN } from '../lib/money'
import { filtrarPiezas, type FiltroPiezas } from './tipos'
import TituloPagina from '../layout/TituloPagina'
import { usePiezas } from './usePiezas'

const PAGINA = 20

export default function PiezasPage() {
  const lista = usePiezas()
  const [filtro, setFiltro] = useState<FiltroPiezas>({ texto: '', estado: 'todas' })
  const [limite, setLimite] = useState(PAGINA)
  if (!lista) return null

  const filtradas = filtrarPiezas(lista, filtro)
  const visibles = filtradas.slice(0, limite)
  const porVender = lista.filter((p) => p.estado === 'fabricada' && !p.enExistencias).length
  const cambiar = (f: Partial<FiltroPiezas>) => {
    setFiltro((p) => ({ ...p, ...f }))
    setLimite(PAGINA)
  }

  return (
    <>
    <TituloPagina titulo="Piezas" subtitulo="Lo que has fabricado: por vender, vendidas y herramientas del taller." />
    <section className="flex flex-col gap-3 pb-10">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">{filtradas.length !== lista.length ? `${filtradas.length} de ${lista.length} piezas` : `${lista.length} ${lista.length === 1 ? 'pieza' : 'piezas'}`}</h2>
        {porVender > 0 && <p className="text-sm text-zinc-600"><strong className="font-semibold text-[var(--ink)]">{porVender}</strong> {porVender === 1 ? 'espera' : 'esperan'} venderse</p>}
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-3">
        <input
          type="search"
          aria-label="Buscar por proyecto o cliente"
          placeholder="Buscar proyecto o cliente"
          value={filtro.texto}
          onChange={(e) => cambiar({ texto: e.target.value })}
          className="min-h-11 rounded-xl border border-zinc-300 px-3 text-base"
        />
        <select
          aria-label="Estado"
          value={filtro.estado}
          onChange={(e) => cambiar({ estado: e.target.value as FiltroPiezas['estado'] })}
          className="min-h-11 rounded-xl border border-zinc-300 px-3 text-base"
        >
          <option value="todas">Todas</option>
          <option value="fabricada">Por vender</option>
          <option value="vendida">Vendidas</option>
          <option value="interna">Uso interno</option>
        </select>
      </div>
      {lista.length === 0 && <p className="text-sm text-zinc-600">Aún no hay piezas. Se crean al fabricar una cotización.</p>}
      {lista.length > 0 && filtradas.length === 0 && <p className="text-sm text-zinc-600">Ninguna pieza coincide con la búsqueda.</p>}
      <ul className="flex flex-col">
        {visibles.map((p) => {
          const vendida = p.estado === 'vendida'
          const interna = p.estado === 'interna'
          const ganancia = vendida ? p.gananciaRealCents : interna ? undefined : p.gananciaCotizadaCents
          return (
            <li key={p.id}>
              <Link to={`/piezas/${p.id}`} className="fila flex items-center justify-between gap-3 rounded-2xl px-2 py-3 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">
                    {p.proyecto}
                    <span className={`pill ml-2 !text-xs !font-medium ${vendida ? 'bg-green-100 text-green-900' : interna ? 'bg-zinc-100 text-zinc-800' : 'bg-amber-100 text-amber-900'}`}>{vendida ? 'Vendida' : interna ? 'Uso interno' : 'Por vender'}</span>
                  </span>
                  <span className="text-zinc-600">{[p.cliente, p.creado.toLocaleDateString('es-MX'), `${p.cantidad} pza${p.cantidad === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}</span>
                </span>
                <span className="text-right">
                  <span className="block text-base font-semibold tabular-nums">{formatMXN(interna ? p.costoRealCents : p.precioCotizadoCents)}</span>
                  <span className="text-zinc-600">{interna ? 'Costo real' : ganancia === undefined ? 'Costo ' + formatMXN(p.costoRealCents) : `${vendida ? 'Ganancia real' : 'Ganancia cotizada'} ${formatMXN(ganancia)}`}</span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
      {filtradas.length > visibles.length && (
        <button type="button" onClick={() => setLimite((l) => l + PAGINA)} className="min-h-11 rounded-xl border border-zinc-300 px-4">
          Mostrar más ({filtradas.length - visibles.length})
        </button>
      )}
    </section>
    </>
  )
}
