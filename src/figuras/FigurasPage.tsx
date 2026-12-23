import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/context'
import { useCotizaciones } from '../cotizaciones/useCotizaciones'
import { useNegocio } from '../negocio/context'
import { usePiezas } from '../piezas/usePiezas'
import { armarConversion, convertir } from './convertir'
import { formatHoras } from '../lib/duracion'
import Icono from '../layout/Icono'
import TituloPagina from '../layout/TituloPagina'
import Ficha from './Ficha'
import { useFiguras, type Figura } from './figuras'

const gramos = (f: Figura) => f.materiales.reduce((s, m) => s + m.gramos, 0)

type Filtro = 'todas' | 'libre' | 'apartada' | 'agotada'
const limpiar = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()

// Catálogo de lo que se sabe fabricar: foto y etiqueta. Con existencias o apartadas abre su detalle; sin nada, se cotiza de nuevo.
export default function FigurasPage() {
  const lista = useFiguras()
  const cots = useCotizaciones()
  const [filtro, setFiltro] = useState<Filtro>('todas')
  const [buscar, setBuscar] = useState('')
  if (!lista) return null
  const filas = lista.map((f) => {
    const n = f.existencias ?? 0
    const apartadas = (cots ?? []).filter((c) => (c.apartadas?.[f.id] ?? 0) > 0)
    const nApartadas = apartadas.reduce((s, c) => s + c.apartadas![f.id], 0)
    const disp: Exclude<Filtro, 'todas'> = n > 0 ? 'libre' : nApartadas > 0 ? 'apartada' : 'agotada'
    return { f, n, apartadas, nApartadas, disp }
  })
  const cuenta = (k: Filtro) => (k === 'todas' ? filas.length : filas.filter((x) => x.disp === k).length)
  const q = limpiar(buscar)
  const vistas = filas.filter((x) => (filtro === 'todas' || x.disp === filtro) && (!q || limpiar(x.f.nombre).includes(q)))
  const chips: [Filtro, string][] = [['todas', 'Todas'], ['libre', 'En existencia'], ['apartada', 'Apartadas'], ['agotada', 'Sin existencias']]
  return (
    <>
    <TituloPagina titulo="Figuras" subtitulo="Lo que ya sabes fabricar, con sus existencias. Una sin disponibilidad se cotiza de nuevo al tocarla." />
    <Convertir figuras={lista} />
    <section aria-labelledby="catalogo" className="sin-tarjeta flex flex-col gap-4 pb-10">
      <h2 id="catalogo" className="sr-only">Catálogo ({lista.length})</h2>
      <div className="flex flex-wrap items-center gap-2">
        {chips.map(([k, t]) => <button key={k} type="button" className="chip" aria-pressed={filtro === k} onClick={() => setFiltro(k)}>{t} <span className="cuenta">{cuenta(k)}</span></button>)}
        <label className="min-w-[12rem] flex-1 sm:max-w-72 sm:ml-auto"><span className="sr-only">Buscar figura</span><input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar figura…" className="min-h-11 w-full rounded-full border border-zinc-300 px-4 text-base" /></label>
      </div>
      {lista.length === 0 && <p className="rounded-2xl bg-white p-5 text-sm text-zinc-600">Aún no hay figuras. Se agregan solas al guardar una cotización en la calculadora.</p>}
      {lista.length > 0 && vistas.length === 0 && <p className="rounded-2xl bg-white p-5 text-sm text-zinc-600">Ninguna figura coincide.</p>}
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-x-3 gap-y-4">
        {vistas.map(({ f, n, apartadas, nApartadas, disp }) => (
          <li key={f.id}>
            <Link to={disp === 'agotada' ? `/calculadora?figura=${encodeURIComponent(f.id)}` : `/figuras/${encodeURIComponent(f.id)}`} className="flex flex-col transition-transform active:scale-[0.98]">
              <Ficha nombre={f.nombre} foto={f.foto} datos={[`${gramos(f)} g`, formatHoras(f.horas)].join(' · ')} precioCents={f.precioUnitCents}
                disponibilidad={n < 0 ? 'agotada' : disp}
                estado={n > 0 ? `${n} disponible${n === 1 ? '' : 's'}` : n < 0 ? `${n} (revisar)` : disp === 'apartada' ? `Apartada${nApartadas === 1 ? '' : 's'}` : 'Sin disponibilidad'}>
                {nApartadas > 0 && <span className="mt-1 block truncate text-xs text-[var(--warn-ink)]">{nApartadas} apartada{nApartadas === 1 ? '' : 's'} para {[...new Set(apartadas.map((c) => c.cliente || c.proyecto))].join(', ')}</span>}
                {disp === 'agotada' && <span className="mt-1 flex items-center gap-1 text-xs text-zinc-600"><Icono nombre="mas" className="size-3.5" />Cotizar de nuevo</span>}
              </Ficha>
            </Link>
          </li>
        ))}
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
