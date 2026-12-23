import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useAuth } from '../auth/context'
import SelectCatalogo from '../catalogo/SelectCatalogo'
import { useClientes } from '../catalogo/useClientes'
import CampoNumero from '../config/CampoNumero'
import { useConfig } from '../config/useConfig'
import { EFECTIVO } from '../cuentas/cuentas'
import SelectCuenta from '../cuentas/SelectCuenta'
import { useCuentas } from '../cuentas/useCuentas'
import { useCotizaciones, type Cotizacion } from '../cotizaciones/useCotizaciones'
import Ficha from '../figuras/Ficha'
import { useFiguras, type Figura } from '../figuras/figuras'
import { formatHoras } from '../lib/duracion'
import { limpiar } from '../lib/texto'
import ConfirmarCambios, { type Cambio } from '../layout/ConfirmarCambios'
import TituloPagina from '../layout/TituloPagina'
import { formatMXN, toCents } from '../lib/money'
import { useNegocio } from '../negocio/context'
import { calcularVenta } from '../piezas/tipos'
import { useVentas, type Venta } from '../piezas/useVentas'
import { armarVenta, cambiosVenta, editarVentaFiguras, lineaDeExistencias, lineasApartadas, registrarVenta, sumaTicket, ticketDeVenta, type LineaTicket } from './armarVenta'
import HistorialVentas from './HistorialVentas'


export default function PuntoDeVentaPage() {
  const figuras = useFiguras()
  const cots = useCotizaciones()
  const { config } = useConfig()
  const ventas = useVentas()
  const [params, setParams] = useSearchParams()
  if (!figuras || !cots || !config || !ventas) return null

  // ?editar=<id>: corregir una venta ya registrada con el mismo ticket
  const idEditar = params.get('editar')
  if (idEditar) {
    const venta = ventas.find((v) => v.id === idEditar && v.lineas)
    if (!venta) return <p className="text-sm">No se encontró la venta; puede que se haya anulado. <Link to="/venta?vista=historial" className="underline">Ir al historial</Link></p>
    const t = ticketDeVenta(venta, figuras, cots)
    return (
      <div className="pb-10">
        <TituloPagina titulo="Editar venta" subtitulo="Corrige lo que haga falta. Verás los cambios antes de guardarlos." />
        <Ticket key={venta.id} figuras={t.figuras} cots={t.cots} ivaPct={venta.ivaPct ?? config.ivaPct} iniciales={t.lineas} editar={venta} />
      </div>
    )
  }

  const historial = params.get('vista') === 'historial'
  // Conserva los demás parámetros para que el ticket no se reinicie
  const ver = (v: 'vender' | 'historial') => setParams((p) => { if (v === 'historial') p.set('vista', v); else p.delete('vista'); return p }, { replace: true })
  // ?cotizacion=<id>: "Vender lo apartado" llega con el ticket lleno
  const desde = cots.find((c) => c.id === params.get('cotizacion'))
  return (
    <div className="pb-10">
      <TituloPagina titulo="Punto de venta" subtitulo={historial ? 'Todas tus ventas, de la más reciente a la más antigua.' : 'Toca una figura para agregarla al ticket; tócala otra vez para sumar una más.'} />
      <div className="mb-5 flex gap-2">
        <button type="button" className="chip" aria-pressed={!historial} onClick={() => ver('vender')}>Vender</button>
        <button type="button" className="chip" aria-pressed={historial} onClick={() => ver('historial')}>Historial <span className="cuenta">{ventas.length}</span></button>
      </div>
      {historial && <HistorialVentas ventas={ventas} />}
      {/* Oculto y no desmontado: el ticket a medias sigue ahí al volver */}
      <div hidden={historial}><Ticket key={desde?.id} figuras={figuras} cots={cots} ivaPct={config.ivaPct} iniciales={desde ? lineasApartadas(desde) : []} clienteInicial={desde?.cliente} /></div>
    </div>
  )
}

function Ticket({ figuras, cots, ivaPct, iniciales, clienteInicial, editar }: { figuras: Figura[]; cots: Cotizacion[]; ivaPct: number; iniciales: LineaTicket[]; clienteInicial?: string; editar?: Venta }) {
  const { id: negocioId } = useNegocio()
  const user = useAuth()!
  const clientes = useClientes()
  const [lineas, setLineas] = useState(iniciales)
  const [cliente, setCliente] = useState(editar?.cliente ?? clienteInicial ?? '')
  const cuentas = useCuentas()
  const [cuentaId, setCuentaId] = useState(editar?.cuentaId ?? EFECTIVO.id)
  const [buscar, setBuscar] = useState('')
  const [vista, setVista] = useState<'existencia' | 'apartadas'>(iniciales.some((l) => l.cotizacionId) ? 'apartadas' : 'existencia')
  const [fecha, setFecha] = useState(() => editar?.fecha ?? new Date().toLocaleDateString('en-CA')) // AAAA-MM-DD en hora local
  const [incluyeIva, setIncluyeIva] = useState(editar?.incluyeIva ?? true)
  const [cobradoTexto, setCobradoTexto] = useState<string | null>(editar && editar.cobradoCents !== sumaTicket(iniciales) ? (editar.cobradoCents / 100).toFixed(2) : null) // null: lo cobrado sigue a la suma del ticket
  const [error, setError] = useState('')
  const [estado, setEstado] = useState<'' | 'guardando' | 'ok'>('')
  const [ultima, setUltima] = useState('')
  const [cambios, setCambios] = useState<Cambio[] | null>(null)
  const navigate = useNavigate()

  const suma = sumaTicket(lineas)
  const cobrado = cobradoTexto === null ? suma : (toCents(cobradoTexto) ?? 0)
  const costo = lineas.reduce((s, l) => s + l.costoUnitCents * l.cantidad, 0)
  const previa = calcularVenta(cobrado, incluyeIva, ivaPct, costo)
  const enTicket = new Map(lineas.map((l) => [l.clave, l]))
  const q = limpiar(buscar)
  const coincide = (nombre: string) => !q || limpiar(nombre).includes(q)
  const enExistencia = figuras.filter((f) => (f.existencias ?? 0) > 0)
  const disponibles = enExistencia.filter((f) => coincide(f.nombre))
  // Lo apartado de todos los clientes, agrupado por cliente; agregarlo fija el cliente del ticket
  const porCliente = new Map<string, LineaTicket[]>()
  for (const c of cots) for (const l of lineasApartadas(c)) porCliente.set(c.cliente, [...(porCliente.get(c.cliente) ?? []), l])
  const nApartadas = [...porCliente.values()].reduce((s, ls) => s + ls.length, 0)
  const unidades = lineas.reduce((s, l) => s + l.cantidad, 0)
  const porFigura = new Map(figuras.map((f) => [f.id, f]))
  const datos = (f?: Figura) => (f?.materiales ? `${f.materiales.reduce((s, m) => s + m.gramos, 0)} g · ${formatHoras(f.horas)}` : '')

  // Tocar de nuevo una figura suma una unidad, hasta lo disponible
  const agregar = (l: LineaTicket) => {
    const ya = enTicket.get(l.clave)
    setLineas((x) => (ya ? x.map((y) => (y.clave === l.clave ? { ...y, cantidad: Math.min(y.disponible, y.cantidad + 1) } : y)) : [...x, l]))
    setEstado('')
  }
  const setLinea = (clave: string, p: Partial<LineaTicket>) => setLineas((x) => x.map((l) => (l.clave === clave ? { ...l, ...p } : l)))

  const datosVenta = { cobradoCents: cobrado, incluyeIva, ivaPct, fecha, cliente, cuentaId }

  async function guardarEdicion() {
    if (!editar) return
    setError('')
    setEstado('guardando')
    try {
      await editarVentaFiguras(negocioId, editar, lineas, datosVenta, { uid: user.uid, email: user.email })
      navigate(`/ventas/${editar.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la venta.')
      setEstado('')
      setCambios(null)
    }
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    try {
      const venta = armarVenta(lineas, datosVenta) // valida antes de mostrar "guardando"
      if (editar) {
        const c = cambiosVenta(editar, venta, cuentas)
        if (c.length === 0) throw new Error('No has cambiado nada.')
        setCambios(c)
        return
      }
      setEstado('guardando')
      setUltima((await registrarVenta(negocioId, lineas, datosVenta, user.uid)) ?? '')
      setLineas([])
      setCobradoTexto(null)
      setCuentaId(EFECTIVO.id)
      setEstado('ok')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar la venta.')
      setEstado('')
    }
  }

  const tarjeta = 'flex flex-col text-left transition-transform active:scale-[0.98] disabled:opacity-50'
  return (
    <>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_25rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="chip" aria-pressed={vista === 'existencia'} onClick={() => setVista('existencia')}>En existencia <span className="cuenta">{enExistencia.length}</span></button>
            <button type="button" className="chip" aria-pressed={vista === 'apartadas'} onClick={() => setVista('apartadas')}>Apartadas <span className="cuenta">{nApartadas}</span></button>
            <label className="min-w-[12rem] flex-1 sm:max-w-72 sm:ml-auto"><span className="sr-only">Buscar figura</span><input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar figura…" className="min-h-11 w-full rounded-full border border-zinc-300 px-4 text-base" /></label>
          </div>

          {vista === 'existencia' && (
            <section aria-label="En existencia" className="sin-tarjeta">
              {disponibles.length === 0 && (
                <p className="rounded-2xl bg-white p-5 text-sm text-zinc-600">{q ? 'Ninguna figura con ese nombre tiene existencias.' : <>No hay figuras en existencia. <Link to="/figuras" className="underline">Ver el catálogo</Link> para fabricar más.</>}</p>
              )}
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-x-3 gap-y-4">
                {disponibles.map((f) => {
                  const l = enTicket.get(f.id)
                  const n = f.existencias ?? 0
                  return (
                    <li key={f.id}>
                      <button type="button" disabled={l?.cantidad === l?.disponible && !!l} onClick={() => agregar(lineaDeExistencias(f))} aria-label={`Agregar ${f.nombre}`} className={`${tarjeta} w-full`}>
                        <Ficha nombre={f.nombre} foto={f.foto} datos={datos(f)} precioCents={f.precioUnitCents} disponibilidad="libre" estado={`${n} disp.`}>
                          {l && <span className="mt-2 block rounded-lg bg-[var(--pos-bg)] px-2 py-1 text-xs font-bold text-[var(--green)]">{l.cantidad} en el ticket</span>}
                        </Ficha>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          {vista === 'apartadas' && (
            <section aria-label="Apartadas" className="sin-tarjeta flex flex-col gap-5">
              {porCliente.size === 0 && <p className="rounded-2xl bg-white p-5 text-sm text-zinc-600">No hay unidades apartadas. Se apartan al fabricar una cotización que tiene cliente.</p>}
              {[...porCliente].map(([cli, ls]) => (
                <div key={cli} className="flex flex-col gap-3">
                  <h2 className="text-lg font-bold">Para {cli}</h2>
                  <ul className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-x-3 gap-y-4">
                    {ls.filter((l) => coincide(l.nombre)).map((l) => {
                      const f = porFigura.get(l.figuraId)
                      const otroCliente = lineas.some((x) => x.cotizacionId) && cliente !== cli
                      return (
                        <li key={l.clave}>
                          <button type="button" disabled={enTicket.has(l.clave) || otroCliente} onClick={() => { agregar(l); setCliente(cli) }} aria-label={`Agregar ${l.nombre} apartado`} className={`${tarjeta} w-full`}>
                            <Ficha nombre={l.nombre} foto={f?.foto} datos={datos(f)} precioCents={l.precioUnitCents} disponibilidad="apartada" estado={`${l.disponible} apartada${l.disponible === 1 ? '' : 's'}`} />
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              ))}
            </section>
          )}
          {/* Celular: el ticket siempre a la vista mientras se eligen figuras */}
          {lineas.length > 0 && (
            <a href="#ticket" className="barra-celular">
              <span className="text-sm">Ticket · {unidades} figura{unidades === 1 ? '' : 's'}</span>
              <span className="flex items-center gap-3"><strong className="text-lg tabular-nums">{formatMXN(cobrado)}</strong><span className="rounded-full bg-[var(--brand)] px-3 py-1 text-sm font-bold text-[var(--on-brand)]">{editar ? 'Revisar' : 'Cobrar'}</span></span>
            </a>
          )}
        </div>

        <form id="ticket" onSubmit={enviar} aria-labelledby="titulo-ticket" className="flex scroll-mt-3 flex-col gap-4 rounded-3xl bg-white p-5 lg:sticky lg:top-4">
          <div className="flex items-baseline justify-between">
            <h2 id="titulo-ticket" className="text-xl font-extrabold">Ticket</h2>
            {lineas.length > 0 && <button type="button" onClick={() => setLineas([])} className="text-sm text-zinc-600 underline">Vaciar</button>}
          </div>
          {lineas.length === 0 && <p className="text-sm text-zinc-600">Aún no hay figuras. Tócalas en la lista para agregarlas.</p>}
          <ul className="flex flex-col">
            {lineas.map((l) => (
              <li key={l.clave} className="flex flex-col gap-2 border-b border-[var(--line)] py-3 first:pt-0">
                <div className="flex items-start justify-between gap-3">
                  <span className="font-semibold leading-snug">{l.nombre}{l.cotizacionId ? ' (apartada)' : ''}</span>
                  <strong className="tabular-nums">{formatMXN(l.precioUnitCents * l.cantidad)}</strong>
                </div>
                <div className="flex items-end gap-2">
                  <button type="button" onClick={() => setLinea(l.clave, { cantidad: Math.max(1, l.cantidad - 1) })} aria-label={`Una ${l.nombre} menos`} className="grid size-11 place-items-center rounded-xl border border-zinc-300 text-lg">−</button>
                  <input aria-label={`Cantidad (de ${l.disponible})`} inputMode="numeric" value={String(l.cantidad)} onChange={(e) => setLinea(l.clave, { cantidad: Number(e.target.value.replace(/\D/g, '')) })} className="min-h-11 w-14 rounded-xl border border-zinc-300 px-2 text-center text-base tabular-nums" />
                  <button type="button" disabled={l.cantidad >= l.disponible} onClick={() => setLinea(l.clave, { cantidad: l.cantidad + 1 })} aria-label={`Una ${l.nombre} más`} className="grid size-11 place-items-center rounded-xl border border-zinc-300 text-lg disabled:opacity-40">+</button>
                  <span className="text-xs text-zinc-600">de {l.disponible}</span>
                  <div className="ml-auto w-28"><CampoNumero etiqueta="Precio c/u" unidad="$" dinero valor={l.precioUnitCents} onCambio={(v) => setLinea(l.clave, { precioUnitCents: v })} /></div>
                </div>
                <button type="button" onClick={() => setLineas((x) => x.filter((y) => y.clave !== l.clave))} aria-label={`Quitar ${l.nombre}`} className="self-start text-sm text-zinc-600 underline">Quitar</button>
              </li>
            ))}
          </ul>
          <SelectCatalogo etiqueta="Cliente" col="clientes" opciones={clientes} valor={cliente} onCambio={setCliente} textoNuevo="+ Nuevo cliente…" sinValor="Sin cliente" />
          <SelectCuenta etiqueta="Medio de pago" valor={cuentaId} onCambio={setCuentaId} />
          <div>
            <p className="text-sm text-zinc-600">Total{cobrado !== suma ? ' cobrado' : ''}</p>
            <p className="text-5xl font-extrabold tracking-tight tabular-nums" data-testid="total-ticket">{formatMXN(cobrado)}</p>
            {lineas.length > 0 && <p className="mt-1 text-sm text-zinc-600">Ganancia <strong className="text-[var(--green)]" data-testid="ganancia-ticket">{formatMXN(previa.gananciaRealCents)}</strong> · neto {formatMXN(previa.netoCents)} − costo {formatMXN(costo)}</p>}
          </div>
          <details open={!!editar} className="rounded-2xl bg-[var(--raised)] px-4 py-3 text-sm">
            <summary className="cursor-pointer font-semibold">Ajustar cobro, fecha o IVA</summary>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                Cobrado ($)
                <input inputMode="decimal" value={cobradoTexto ?? (suma / 100).toFixed(2)} onChange={(e) => setCobradoTexto(e.target.value)} className="min-h-11 rounded-xl border border-zinc-300 px-3 text-base" />
              </label>
              <label className="flex flex-col gap-1">Fecha<input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className="min-h-11 rounded-xl border border-zinc-300 px-3 text-base" /></label>
              <label className="col-span-2 flex items-center gap-2"><input type="checkbox" className="size-5 accent-[var(--brand)]" checked={incluyeIva} onChange={(e) => setIncluyeIva(e.target.checked)} />Lo cobrado incluye IVA ({ivaPct} %)</label>
            </div>
          </details>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          {estado === 'ok' && <p role="status" className="text-sm text-green-800">Venta registrada.{ultima && <> <Link to={`/ventas/${ultima}`} className="underline">Ver la venta</Link></>}</p>}
          <button disabled={estado === 'guardando' || lineas.length === 0} className="min-h-14 rounded-xl bg-primary px-4 text-lg disabled:opacity-50">{editar ? 'Guardar cambios' : 'Registrar venta'}</button>
          {editar && <Link to={`/ventas/${editar.id}`} className="grid min-h-11 place-items-center rounded-xl border border-zinc-300 text-sm">Cancelar</Link>}
        </form>
      </div>
      {cambios && <ConfirmarCambios titulo="¿Guardar estos cambios en la venta?" texto="La versión anterior queda en el registro de auditoría." cambios={cambios} aceptar="Aceptar cambios" cancelar="Seguir editando" ocupado={estado === 'guardando'} onAceptar={guardarEdicion} onCancelar={() => setCambios(null)} />}
    </>
  )
}
