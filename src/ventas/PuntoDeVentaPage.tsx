import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useAuth } from '../auth/context'
import SelectCatalogo from '../catalogo/SelectCatalogo'
import { useClientes } from '../catalogo/useClientes'
import CampoNumero from '../config/CampoNumero'
import { useConfig } from '../config/useConfig'
import { useCotizaciones, type Cotizacion } from '../cotizaciones/useCotizaciones'
import { useFiguras, type Figura } from '../figuras/figuras'
import TituloPagina from '../layout/TituloPagina'
import { formatMXN, toCents } from '../lib/money'
import { useNegocio } from '../negocio/context'
import { calcularVenta } from '../piezas/tipos'
import { armarVenta, lineaDeExistencias, lineasApartadas, registrarVenta, sumaTicket, type LineaTicket } from './armarVenta'

const limpiar = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()

export default function PuntoDeVentaPage() {
  const figuras = useFiguras()
  const cots = useCotizaciones()
  const { config } = useConfig()
  const [params] = useSearchParams()
  if (!figuras || !cots || !config) return null
  // ?cotizacion=<id>: "Vender lo apartado" llega con el ticket lleno
  const desde = cots.find((c) => c.id === params.get('cotizacion'))
  return <Ticket key={desde?.id} figuras={figuras} cots={cots} ivaPct={config.ivaPct} desde={desde} />
}

function Ticket({ figuras, cots, ivaPct, desde }: { figuras: Figura[]; cots: Cotizacion[]; ivaPct: number; desde?: Cotizacion }) {
  const { id: negocioId } = useNegocio()
  const user = useAuth()!
  const clientes = useClientes()
  const [lineas, setLineas] = useState<LineaTicket[]>(() => (desde ? lineasApartadas(desde) : []))
  const [cliente, setCliente] = useState(desde?.cliente ?? '')
  const [buscar, setBuscar] = useState('')
  const [fecha, setFecha] = useState(() => new Date().toLocaleDateString('en-CA')) // AAAA-MM-DD en hora local
  const [incluyeIva, setIncluyeIva] = useState(true)
  const [cobradoTexto, setCobradoTexto] = useState<string | null>(null) // null: lo cobrado sigue a la suma del ticket
  const [error, setError] = useState('')
  const [estado, setEstado] = useState<'' | 'guardando' | 'ok'>('')
  const [ultima, setUltima] = useState('')

  const suma = sumaTicket(lineas)
  const cobrado = cobradoTexto === null ? suma : (toCents(cobradoTexto) ?? 0)
  const costo = lineas.reduce((s, l) => s + l.costoUnitCents * l.cantidad, 0)
  const previa = calcularVenta(cobrado, incluyeIva, ivaPct, costo)
  const enTicket = new Set(lineas.map((l) => l.clave))
  const q = limpiar(buscar)
  const disponibles = figuras.filter((f) => (f.existencias ?? 0) > 0 && (!q || limpiar(f.nombre).includes(q)))
  const apartadas = cliente.trim() ? cots.filter((c) => c.cliente === cliente).flatMap(lineasApartadas) : []

  const agregar = (l: LineaTicket) => {
    setLineas((x) => [...x, l])
    setEstado('')
  }
  const setLinea = (clave: string, p: Partial<LineaTicket>) => setLineas((x) => x.map((l) => (l.clave === clave ? { ...l, ...p } : l)))

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    const datos = { cobradoCents: cobrado, incluyeIva, ivaPct, fecha, cliente }
    try {
      armarVenta(lineas, datos) // valida antes de mostrar "guardando"
      setEstado('guardando')
      setUltima((await registrarVenta(negocioId, lineas, datos, user.uid)) ?? '')
      setLineas([])
      setCobradoTexto(null)
      setEstado('ok')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar la venta.')
      setEstado('')
    }
  }

  return (
    <div className="pb-10">
      <TituloPagina titulo="Punto de venta" subtitulo="Vende por unidad lo que tienes en existencia o lo apartado para un cliente." />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="flex flex-col gap-4">
          {apartadas.length > 0 && (
            <section aria-labelledby="apartado" className="flex flex-col gap-2 rounded-3xl bg-white p-5">
              <h2 id="apartado" className="text-lg font-semibold">Apartado para {cliente}</h2>
              <ul className="flex flex-col text-sm">
                {apartadas.map((l) => (
                  <li key={l.clave} className="flex items-center justify-between gap-3 py-1">
                    <span>{l.nombre} <span className="text-zinc-600">· {l.disponible} apartada{l.disponible === 1 ? '' : 's'} · {formatMXN(l.precioUnitCents)} c/u</span></span>
                    <button type="button" disabled={enTicket.has(l.clave)} onClick={() => agregar(l)} aria-label={`Agregar ${l.nombre} apartado`} className="min-h-11 rounded-xl border border-zinc-300 px-4 disabled:opacity-50">Agregar</button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section aria-labelledby="existencias" className="flex flex-col gap-3 rounded-3xl bg-white p-5">
            <h2 id="existencias" className="text-lg font-semibold">En existencia</h2>
            <label className="flex flex-col gap-1 text-sm">Buscar figura<input value={buscar} onChange={(e) => setBuscar(e.target.value)} className="min-h-11 rounded-xl border border-zinc-300 bg-white px-3 text-base" /></label>
            {disponibles.length === 0 && (
              <p className="text-sm text-zinc-600">{q ? 'Ninguna figura con ese nombre tiene existencias.' : <>No hay figuras en existencia. <Link to="/figuras" className="underline">Ver el catálogo</Link> para fabricar más.</>}</p>
            )}
            <ul className="flex flex-col text-sm">
              {disponibles.map((f) => (
                <li key={f.id} className="flex items-center justify-between gap-3 py-1">
                  <span>{f.nombre} <span className="text-zinc-600">· {f.existencias} disponible{f.existencias === 1 ? '' : 's'} · {formatMXN(f.precioUnitCents)} c/u</span></span>
                  <button type="button" disabled={enTicket.has(f.id)} onClick={() => agregar(lineaDeExistencias(f))} aria-label={`Agregar ${f.nombre}`} className="min-h-11 rounded-xl border border-zinc-300 px-4 disabled:opacity-50">Agregar</button>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <form onSubmit={enviar} aria-labelledby="ticket" className="flex flex-col gap-3 rounded-3xl bg-white p-5 lg:sticky lg:top-4">
          <h2 id="ticket" className="text-lg font-semibold">Ticket</h2>
          {lineas.length === 0 && <p className="text-sm text-zinc-600">Agrega figuras de la lista.</p>}
          {lineas.map((l) => (
            <fieldset key={l.clave} className="grid grid-cols-2 gap-3 rounded-xl border border-zinc-200 p-3">
              <legend className="px-1 text-sm font-medium">{l.nombre}{l.cotizacionId ? ' (apartada)' : ''}</legend>
              <CampoNumero etiqueta={`Cantidad (de ${l.disponible})`} valor={l.cantidad} onCambio={(v) => setLinea(l.clave, { cantidad: v })} />
              <CampoNumero etiqueta="Precio c/u" unidad="$" dinero valor={l.precioUnitCents} onCambio={(v) => setLinea(l.clave, { precioUnitCents: v })} />
              <button type="button" onClick={() => setLineas((x) => x.filter((y) => y.clave !== l.clave))} aria-label={`Quitar ${l.nombre}`} className="col-span-2 justify-self-start text-sm underline">Quitar</button>
            </fieldset>
          ))}
          <SelectCatalogo etiqueta="Cliente" col="clientes" opciones={clientes} valor={cliente} onCambio={setCliente} textoNuevo="+ Nuevo cliente…" sinValor="Sin cliente" />
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-sm">
              Cobrado ($)
              <input inputMode="decimal" value={cobradoTexto ?? (suma / 100).toFixed(2)} onChange={(e) => setCobradoTexto(e.target.value)} className="min-h-11 rounded-xl border border-zinc-300 bg-white px-3 text-base" />
            </label>
            <label className="flex flex-col gap-1 text-sm">Fecha<input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className="min-h-11 rounded-xl border border-zinc-300 bg-white px-3 text-base" /></label>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-5 accent-[var(--green)]" checked={incluyeIva} onChange={(e) => setIncluyeIva(e.target.checked)} />Lo cobrado incluye IVA ({ivaPct} %)</label>
          {lineas.length > 0 && (
            <p className="rounded-2xl bg-[var(--pos-bg)] px-4 py-3 text-sm text-zinc-600">Ganancia real: <strong className="text-base text-[var(--green)]" data-testid="ganancia-ticket">{formatMXN(previa.gananciaRealCents)}</strong> (neto {formatMXN(previa.netoCents)} − costo {formatMXN(costo)})</p>
          )}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          {estado === 'ok' && <p role="status" className="text-sm text-green-800">Venta registrada.{ultima && <> <Link to={`/ventas/${ultima}`} className="underline">Ver la venta</Link></>}</p>}
          <button disabled={estado === 'guardando' || lineas.length === 0} className="min-h-12 rounded-xl bg-primary px-4 text-white disabled:opacity-50">Registrar venta</button>
        </form>
      </div>
    </div>
  )
}
