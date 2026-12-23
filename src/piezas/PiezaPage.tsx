import SelectCatalogo from '../catalogo/SelectCatalogo'
import { useClientes } from '../catalogo/useClientes'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useAuth } from '../auth/context'
import { archivar } from '../auditoria/archivar'
import ConfirmarArchivado from '../auditoria/ConfirmarArchivado'
import { EFECTIVO, nombreCuenta } from '../cuentas/cuentas'
import SelectCuenta from '../cuentas/SelectCuenta'
import { useCuentas } from '../cuentas/useCuentas'
import CampoNumero from '../config/CampoNumero'
import { useConfig } from '../config/useConfig'
import { nombreFilamento } from '../filamentos/tipos'
import { useFilamentos } from '../filamentos/useFilamentos'
import { type Cotizacion, useCotizaciones } from '../cotizaciones/useCotizaciones'
import { formatHoras } from '../lib/duracion'
import { formatMXN } from '../lib/money'
import ConfirmarCambios, { type Cambio } from '../layout/ConfirmarCambios'
import EncabezadoDetalle from '../layout/EncabezadoDetalle'
import { useNegocio } from '../negocio/context'
import { anularVenta } from './anularVenta'
import { avanceVenta, calcularVenta, type Pieza } from './tipos'
import { usePiezas } from './usePiezas'
import { cambiosVenta } from '../ventas/armarVenta'
import { useVentas, type Venta } from './useVentas'
import { vendidasPorPieza } from './vendidas'
import { editarVentaLote, vender } from './vender'

export default function PiezaPage() {
  const { piezaId } = useParams()
  const lista = usePiezas()
  const { config } = useConfig()
  const ventas = useVentas()
  const cots = useCotizaciones()

  const pieza = lista?.find((p) => p.id === piezaId)

  if (!lista || !config || !ventas || !cots) return null
  if (!pieza) return <p className="text-sm">No se encontró la pieza. <Link to="/piezas" className="underline">Volver</Link></p>
  return <Detalle pieza={pieza} venta={ventas.find((v) => v.id === pieza.ventaId) ?? null} ivaPct={config.ivaPct} vendidas={vendidasPorPieza(lista, ventas, cots).get(pieza.id) ?? 0} />
}

function Detalle({ pieza, venta, ivaPct, vendidas }: { pieza: Pieza; venta: Venta | null; ivaPct: number; vendidas: number }) {
  const avance = avanceVenta(pieza, vendidas)
  const cuentas = useCuentas()
  const negocio = useNegocio()
  const user = useAuth()!
  const navigate = useNavigate()
  const [confirmando, setConfirmando] = useState(false)
  const [anulando, setAnulando] = useState(false)
  const [editando, setEditando] = useState(false)
  const [error, setError] = useState('')

  async function anular(motivo: string) {
    if (!venta) return
    setError('')
    try {
      const { id, ...antes } = venta
      await anularVenta(negocio.id, pieza.id, id, antes, motivo, { uid: user.uid, email: user.email })
      setAnulando(false)
    } catch {
      setError('No se pudo anular la venta. Intenta de nuevo.')
    }
  }

  async function archivarPieza(motivo: string) {
    setError('')
    try {
      const { id, creado, ...antes } = pieza
      await archivar(negocio.id, 'piezas', id, { ...antes, creado: creado.toISOString() }, motivo, { uid: user.uid, email: user.email })
      navigate('/piezas')
    } catch {
      setError('No se pudo archivar. Intenta de nuevo.')
    }
  }

  const gananciaCot = pieza.gananciaCotizadaCents
  const cotizaciones = useCotizaciones()
  // undefined mientras carga; null si se archivó o no existe
  const cot = cotizaciones && (cotizaciones.find((c) => c.id === pieza.cotizacionId) ?? null)
  return (
    <div className="pb-10">
      <EncabezadoDetalle
        volver="/piezas"
        volverTexto="Piezas"
        titulo={pieza.proyecto}
        datos={[pieza.cliente, `Fabricada ${pieza.creado.toLocaleDateString('es-MX')}`, `${pieza.cantidad} pieza${pieza.cantidad === 1 ? '' : 's'}`, `merma ${pieza.mermaGramos} g`].filter(Boolean).join(' · ')}
        estado={<span className={`pill ${avance.tono === 'libre' ? 'bg-green-100 text-green-900' : avance.tono === 'agotada' ? 'bg-zinc-100 text-zinc-800' : 'bg-amber-100 text-amber-900'}`}>{avance.texto}</span>}
      >
        {pieza.estado === 'vendida' && venta && !editando && <button type="button" onClick={() => setEditando(true)} className="min-h-12 rounded-xl bg-primary px-5 text-sm">Editar venta</button>}
        {pieza.estado === 'vendida' && venta && <button type="button" onClick={() => setAnulando(true)} className="min-h-12 rounded-xl border border-red-700 px-5 text-sm">Anular venta</button>}
        {!avance.enVendidas && <button type="button" onClick={() => setConfirmando(true)} className="min-h-12 rounded-xl border border-red-700 px-5 text-sm">Archivar</button>}
      </EncabezadoDetalle>

      <div className="grid items-start gap-4 lg:grid-cols-2">
      <div className="flex flex-col gap-4">

      {venta && editando && <VenderForm pieza={pieza} ivaPct={venta.ivaPct ?? ivaPct} venta={venta} onCerrar={() => setEditando(false)} />}
      {venta && !editando && (
        <section aria-label="Ganancia real" className="tarjeta-oscura flex flex-col gap-3 rounded-2xl p-6">
          <p className="text-base font-semibold">Ganancia real</p>
          <p className="text-sm">Cobraste {formatMXN(venta.cobradoCents)} en {nombreCuenta(cuentas, venta.cuentaId)}</p>
          <p className={`numeral text-[2.75rem] ${venta.gananciaRealCents < 0 ? 'text-red-700' : ''}`}>{formatMXN(venta.gananciaRealCents)}</p>
          {gananciaCot !== undefined && (
            <p className="text-base font-medium">
              {venta.gananciaRealCents === gananciaCot ? 'Igual que lo cotizado' : `${formatMXN(Math.abs(venta.gananciaRealCents - gananciaCot))} ${venta.gananciaRealCents > gananciaCot ? 'más' : 'menos'} que los ${formatMXN(gananciaCot)} cotizados`}
            </p>
          )}
        </section>
      )}

      {pieza.estado === 'fabricada' && (pieza.enExistencias ? (
        <p className="rounded-2xl bg-white p-5 text-sm">{pieza.apartada ? <>Se fabricó para {pieza.cliente}: lo apartado se ve en <Link to={`/cotizaciones/${pieza.cotizacionId}`} className="underline">su cotización</Link> y se vende por unidad.</> : <>Sus unidades están en <Link to="/figuras" className="underline">existencias de figuras</Link>; se venden por unidad.</>}</p>
      ) : <VenderForm pieza={pieza} ivaPct={ivaPct} />)}
      <FilamentoUsado pieza={pieza} cot={cot} />
      </div>

      <div className="flex flex-col gap-4">
      <section className="rounded-3xl bg-white p-5">
        <h3 className="mb-3 text-lg font-semibold">Cotizado vs real</h3>
        {pieza.estado === 'interna' && <p className="mb-3 text-sm text-zinc-600">Herramienta del taller: no se vende. Su filamento ya cuenta en lo invertido, así que no cambia el balance.</p>}
        <dl className="grid grid-cols-[1fr_auto_auto] gap-x-6 gap-y-2 text-sm">
          <dt />
          <dd className="text-right text-zinc-500">Cotizado</dd>
          <dd className="text-right text-zinc-500">Real</dd>
          <dt>Costo</dt>
          <dd className="text-right">{formatMXN(pieza.costoCotizadoCents)}</dd>
          <dd className="text-right">{formatMXN(pieza.costoRealCents)}</dd>
          {pieza.estado !== 'interna' && <>
          <dt>Precio sin IVA</dt>
          <dd className="text-right">{pieza.precioBaseCotizadoCents === undefined ? '—' : formatMXN(pieza.precioBaseCotizadoCents)}</dd>
          <dd className="text-right">{venta ? formatMXN(venta.netoCents) : '—'}</dd>
          <dt className="font-medium">Ganancia</dt>
          <dd className="text-right font-medium">{gananciaCot === undefined ? '—' : formatMXN(gananciaCot)}</dd>
          <dd className="text-right font-medium" data-testid="ganancia-real">{venta ? formatMXN(venta.gananciaRealCents) : '—'}</dd>
          </>}
        </dl>
        {venta && <p className="mt-2 text-sm text-zinc-600">Vendida el {venta.fecha}: cobraste {formatMXN(venta.cobradoCents)}{venta.incluyeIva ? ' (con IVA)' : ' (sin IVA)'}.</p>}
      </section>
      <SeccionCotizacion cot={cot} />
      </div>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      {anulando && <ConfirmarArchivado titulo="¿Anular esta venta?" boton="Anular venta" onConfirmar={anular} onCancelar={() => setAnulando(false)} />}
      {confirmando && <ConfirmarArchivado titulo={`¿Archivar la pieza "${pieza.proyecto}"?`} onConfirmar={archivarPieza} onCancelar={() => setConfirmando(false)} />}
    </div>
  )
}

function SeccionCotizacion({ cot }: { cot: Cotizacion | null | undefined }) {
  if (cot === undefined) return null
  return (
    <section aria-labelledby="seccion-cotizacion" className="flex flex-col gap-3 rounded-3xl bg-white p-5">
      <h3 id="seccion-cotizacion" className="text-lg font-semibold">Cotización</h3>
      {cot === null ? (
        <p className="text-sm text-zinc-600">La cotización ya no está disponible.</p>
      ) : (
        <>
          <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-sm">
            <dt className="text-zinc-600">Fecha</dt><dd className="text-right font-medium">{cot.creado.toLocaleDateString('es-MX')}</dd>
            <dt className="text-zinc-600">Impresión</dt><dd className="text-right font-medium">{formatHoras(cot.entrada.horasImpresion)}</dd>
            <dt className="text-zinc-600">Luz</dt><dd className="text-right font-medium">{formatMXN(cot.entrada.tarifaKwhCents)}/kWh</dd>
            <dt className="text-zinc-600">Margen</dt><dd className="text-right font-medium">{cot.entrada.margenPct} %</dd>
            <dt className="text-zinc-600">Precio por pieza</dt><dd className="text-right font-medium">{formatMXN(cot.desglose.total)}</dd>
          </dl>
          <Link to={`/cotizaciones/${cot.id}`} className="grid min-h-12 place-items-center rounded-xl border border-zinc-300 px-5 text-sm">Ver cotización</Link>
        </>
      )}
    </section>
  )
}

function FilamentoUsado({ pieza, cot }: { pieza: Pieza; cot: Cotizacion | null | undefined }) {
  const filamentos = useFilamentos(true)
  const porId = new Map(filamentos?.map((f) => [f.id, f]))
  const usos = pieza.usos ?? []
  const total = usos.reduce((s, u) => s + u.gramos + u.mermaGramos, 0)
  return (
    <section aria-labelledby="filamento-usado" className="rounded-3xl bg-white p-5">
      <h3 id="filamento-usado" className="mb-3 text-lg font-semibold">Filamento usado</h3>
      {usos.length === 0 ? (
        <p className="text-sm text-zinc-600">No se registró el filamento de esta pieza.</p>
      ) : (
        <>
          <ul className="flex flex-col gap-3 text-sm">
            {usos.map((u, i) => {
              const f = porId.get(u.filamentoId)
              // FabricarForm arma un uso por cada material de la cotización, en el mismo orden
              const m = cot?.entrada.materiales[i]
              return (
                <li key={i} className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block font-medium">{f ? nombreFilamento(f) : filamentos ? 'Carrete eliminado' : '…'}</span>
                    <span className="text-zinc-600">{m ? `Cotizado ${m.gramos * cot!.piezas} g · ` : ''}{u.gramos} g usados{u.mermaGramos ? ` + ${u.mermaGramos} g de merma` : ''}</span>
                  </span>
                  <span className="shrink-0 font-medium">{u.gramos + u.mermaGramos} g</span>
                </li>
              )
            })}
          </ul>
          <dl className="mt-4 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-sm">
            <dt className="font-medium">Total descontado</dt><dd className="text-right font-medium" data-testid="gramos-total">{total} g</dd>
            {pieza.costoMaterialRealCents !== undefined && <><dt className="text-zinc-600">Costo real del material</dt><dd className="text-right">{formatMXN(pieza.costoMaterialRealCents)}</dd></>}
          </dl>
        </>
      )}
    </section>
  )
}

// Registra la venta del lote o, con `venta`, la corrige
function VenderForm({ pieza, ivaPct, venta, onCerrar }: { pieza: Pieza; ivaPct: number; venta?: Venta; onCerrar?: () => void }) {
  const clientes = useClientes()
  const negocio = useNegocio()
  const user = useAuth()!
  const [cobrado, setCobrado] = useState(venta?.cobradoCents ?? pieza.precioCotizadoCents)
  const cuentas = useCuentas()
  const [cuentaId, setCuentaId] = useState(venta?.cuentaId ?? EFECTIVO.id)
  const [incluyeIva, setIncluyeIva] = useState(venta?.incluyeIva ?? true)
  const [fecha, setFecha] = useState(() => venta?.fecha ?? new Date().toLocaleDateString('en-CA')) // AAAA-MM-DD en hora local
  const [cliente, setCliente] = useState(venta?.cliente ?? pieza.cliente)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [cambios, setCambios] = useState<Cambio[] | null>(null)
  const costo = venta?.costoRealCents ?? pieza.costoRealCents
  const previa = calcularVenta(cobrado, incluyeIva, ivaPct, costo)
  const datos = { cobradoCents: cobrado, incluyeIva, ivaPct, fecha, cliente: cliente.trim(), cuentaId }

  async function guardarEdicion() {
    setEnviando(true)
    try {
      await editarVentaLote(negocio.id, pieza, venta!, datos, { uid: user.uid, email: user.email })
      onCerrar?.()
    } catch {
      setError('No se pudo guardar la venta. Intenta de nuevo.')
      setCambios(null)
      setEnviando(false)
    }
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (cobrado <= 0) return
    setError('')
    if (venta) {
      const c = cambiosVenta(venta, { ...datos, ...previa, proyecto: venta.proyecto }, cuentas)
      if (c.length === 0) setError('No has cambiado nada.')
      else setCambios(c)
      return
    }
    setEnviando(true)
    try {
      await vender(negocio.id, pieza, datos, user.uid)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar la venta.')
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-3 rounded-3xl bg-white p-5">
      <h3 className="text-lg font-semibold">{venta ? 'Editar venta' : 'Registrar venta'}</h3>
      <div className="grid grid-cols-2 gap-3">
        <CampoNumero etiqueta="Cobrado" unidad="$" dinero valor={cobrado} onCambio={setCobrado} />
        <label className="flex flex-col gap-1 text-sm">Fecha<input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className="min-h-11 rounded-xl border border-zinc-300 bg-white px-3 text-base" /></label>
        <div className="col-span-2"><SelectCatalogo etiqueta="Cliente" col="clientes" opciones={clientes} valor={cliente} onCambio={setCliente} textoNuevo="+ Nuevo cliente…" sinValor="Sin cliente" /></div>
        <div className="col-span-2"><SelectCuenta etiqueta="Medio de pago" valor={cuentaId} onCambio={setCuentaId} /></div>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-5 accent-[var(--green)]" checked={incluyeIva} onChange={(e) => setIncluyeIva(e.target.checked)} />Lo cobrado incluye IVA ({ivaPct} %)</label>
      <p className="rounded-2xl bg-[var(--pos-bg)] px-4 py-3 text-sm text-zinc-600">Ganancia real: <strong className="text-base text-[var(--green)]" data-testid="ganancia-previa">{formatMXN(previa.gananciaRealCents)}</strong> (neto {formatMXN(previa.netoCents)} − costo {formatMXN(costo)})</p>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button disabled={enviando || cobrado <= 0 || !fecha} className="min-h-11 rounded-xl bg-primary px-4 text-white disabled:opacity-50">{venta ? 'Guardar cambios' : 'Registrar venta'}</button>
      {venta && <button type="button" onClick={onCerrar} className="min-h-11 rounded-xl border border-zinc-300 px-4 text-sm">Cancelar</button>}
      {cambios && <ConfirmarCambios titulo="¿Guardar estos cambios en la venta?" texto="La versión anterior queda en el registro de auditoría." cambios={cambios} aceptar="Aceptar cambios" cancelar="Seguir editando" ocupado={enviando} onAceptar={guardarEdicion} onCancelar={() => setCambios(null)} />}
    </form>
  )
}
