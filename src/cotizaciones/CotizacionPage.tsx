import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useAuth } from '../auth/context'
import { archivar } from '../auditoria/archivar'
import ConfirmarArchivado from '../auditoria/ConfirmarArchivado'
import Resultado from '../calculadora/Resultado'
import { useFilamentos } from '../filamentos/useFilamentos'
import FabricarForm from '../piezas/FabricarForm'
import { fabricar } from '../piezas/fabricar'
import { usePiezas } from '../piezas/usePiezas'
import EncabezadoDetalle from '../layout/EncabezadoDetalle'
import { formatHoras } from '../lib/duracion'
import { contarPlacas, describirPlacas } from '../calculadora/mayoreo'
import { formatMXN } from '../lib/money'
import { useNegocio } from '../negocio/context'
import DetallesCotizacion from './DetallesCotizacion'
import { liberarApartadas } from './liberarApartadas'
import LiberarForm from './LiberarForm'
import { useCotizaciones } from './useCotizaciones'
import { useFiguras } from '../figuras/figuras'

export default function CotizacionPage() {
  const { cotizacionId } = useParams()
  const lista = useCotizaciones()
  const negocio = useNegocio()
  const user = useAuth()!
  const navigate = useNavigate()
  const filamentos = useFilamentos()
  const piezas = usePiezas()
  const figuras = useFiguras()
  const [fabricando, setFabricando] = useState(false)
  const [confirmando, setConfirmando] = useState(false)
  const [liberando, setLiberando] = useState(false)
  const [error, setError] = useState('')
  if (!lista || !filamentos || !piezas) return null
  const c = lista.find((x) => x.id === cotizacionId)
  if (!c) return <p className="text-sm">No se encontró la cotización. <Link to="/cotizaciones" className="underline">Volver al historial</Link></p>

  async function confirmar(motivo: string) {
    if (!c) return
    setError('')
    try {
      const { id, creado, ...antes } = c
      await archivar(negocio.id, 'cotizaciones', id, { ...antes, creado: creado.toISOString() }, motivo, { uid: user.uid, email: user.email })
      navigate('/cotizaciones')
    } catch {
      setError('No se pudo archivar. Intenta de nuevo.')
    }
  }

  const base = figuras?.find((f) => f.baseCotizacionId === c.id)
  const datos = [c.cliente, c.creado.toLocaleDateString('es-MX'), `${c.piezas} pieza${c.piezas === 1 ? '' : 's'}`].filter(Boolean).join(' · ')
  const e = c.entrada
  const gramos = e.materiales.reduce((t, m) => t + m.gramos, 0)
  const porPlaca = c.mayoreo?.porPlaca ?? 0
  const g = (n: number) => `${Math.round(n * 100) / 100} g`
  const minPlaca = porPlaca ? ((e.minutosPostproceso + e.minutosEmpaque + e.minutosSoporte) * c.piezas) / contarPlacas(porPlaca, c.piezas) : 0
  const fabricaciones = piezas.filter((p) => p.cotizacionId === c.id).sort((a, b) => b.creado.getTime() - a.creado.getTime())
  const apartadas = (c.figuras ?? []).map((f) => ({ ...f, n: c.apartadas?.[f.figuraId] ?? 0 })).filter((f) => f.n > 0)
  // Con figuras se puede fabricar las veces que haga falta; las de antes del catálogo se fabrican una vez y se venden como lote
  const liberadas = Object.values(c.liberadas ?? {}).reduce((s, n) => s + n, 0)
  const otraVez = c.estado === 'cotizada' || !!c.figuras?.length
  return (
    <div className="pb-10">
      <p className="hidden text-sm text-zinc-600 print:block">{negocio.nombre}</p>
      <EncabezadoDetalle
        volver="/cotizaciones"
        volverTexto="Cotizaciones"
        titulo={c.proyecto}
        datos={datos}
        estado={<>{base && <span className="pill bg-sky-100 text-sky-900">Base</span>}{c.usoInterno && <span className="pill bg-zinc-100 text-zinc-800">Uso interno</span>}{c.estado === 'fabricada' ? <span className="pill bg-green-100 text-green-900">Fabricada</span> : <span className="pill bg-amber-100 text-amber-900">Por fabricar</span>}</>}
      >
        {c.estado === 'cotizada' && <Link to={`/cotizaciones/${c.id}/editar`} className="grid min-h-12 place-items-center rounded-xl border border-zinc-300 px-5 text-sm">Editar</Link>}
        <Link to={`/calculadora?desde=${c.id}`} className="grid min-h-12 place-items-center rounded-xl border border-zinc-300 px-5 text-sm">Cotizar de nuevo</Link>
        <button type="button" onClick={() => window.print()} className="min-h-12 rounded-xl border border-zinc-300 px-5 text-sm">Imprimir / guardar PDF</button>
      </EncabezadoDetalle>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_26rem]">
        <Resultado d={c.desglose} e={e} margenPct={e.margenPct} ivaPct={e.ivaPct} piezas={c.piezas} porPlaca={c.mayoreo?.porPlaca} />
        <div className="flex-col gap-4 max-lg:contents lg:flex print:hidden">
          {base && <p className="rounded-3xl bg-white p-5 text-sm">Cotización base de la figura <Link to={`/figuras/${base.id}`} className="font-medium underline">{base.nombre}</Link>: su costo y precio por unidad se usan en existencias y en el punto de venta.</p>}
          <div className="max-lg:-order-1">
          {fabricando ? (
            <FabricarForm
              cot={c}
              filamentos={filamentos}
              onCancelar={() => setFabricando(false)}
              onConfirmar={async (usos, unidades) => {
                await fabricar(negocio.id, c, usos, user.uid, filamentos, unidades)
                setFabricando(false)
              }}
            />
          ) : (
            <section className="flex flex-col gap-3 rounded-3xl bg-white p-5">
              <h3 className="text-lg font-semibold">Siguiente paso</h3>
              {otraVez ? (
                <>
                  <p className="text-lg font-semibold leading-snug">{c.estado === 'cotizada' ? 'Fabricar la pieza' : 'Fabricar otra vez'}</p>
                  <p className="text-sm text-zinc-600">Al fabricarla se descuenta el filamento del inventario{c.usoInterno ? ' y la pieza queda como herramienta del taller.' : !c.figuras?.length ? ' y la pieza queda lista para venderse.' : c.cliente ? ` y las unidades quedan apartadas para ${c.cliente.replace(/\.$/, "")}.` : ' y las unidades se suman a las existencias de la figura.'}</p>
                  <button type="button" onClick={() => setFabricando(true)} className="min-h-12 rounded-xl bg-primary px-5 text-sm">Registrar fabricación</button>
                </>
              ) : (
                <>
                  <p className="text-lg font-semibold leading-snug">Ya se fabricó</p>
                  <p className="text-sm text-zinc-600">{c.usoInterno ? 'Es una herramienta del taller: no se vende.' : 'Registra la venta desde la pieza para medir la ganancia real.'}</p>
                  <Link to={c.piezaId ? `/piezas/${c.piezaId}` : '/piezas'} className="grid min-h-12 place-items-center rounded-full bg-primary px-5 text-sm">Ver la pieza</Link>
                </>
              )}
            </section>
          )}
          </div>
          {apartadas.length > 0 && (
            <section aria-labelledby="apartadas" className="max-lg:-order-1 flex flex-col gap-2 rounded-3xl bg-white p-5">
              <h3 id="apartadas" className="text-lg font-semibold">Apartadas para {c.cliente}</h3>
              {liberando ? (
                <LiberarForm
                  apartadas={apartadas}
                  onCancelar={() => setLiberando(false)}
                  onConfirmar={async (cantidades, motivo) => {
                    await liberarApartadas(negocio.id, c, cantidades, motivo, { uid: user.uid, email: user.email })
                    setLiberando(false)
                  }}
                />
              ) : (
                <>
                  <ul className="text-sm">{apartadas.map((f) => <li key={f.figuraId} className="flex justify-between py-1"><span>{f.nombre}</span><span className="font-medium tabular-nums">{f.n}</span></li>)}</ul>
                  <div className="flex flex-wrap gap-2">
                    <Link to={`/venta?cotizacion=${c.id}`} className="grid min-h-11 place-items-center rounded-xl bg-primary px-4 text-sm">Vender lo apartado</Link>
                    <button type="button" onClick={() => setLiberando(true)} className="min-h-11 rounded-xl border border-zinc-300 px-4 text-sm">Liberar a existencias</button>
                  </div>
                </>
              )}
            </section>
          )}
          {apartadas.length === 0 && liberadas > 0 && (
            <p role="status" className="rounded-3xl bg-white p-5 text-sm">Encargo liberado: {liberadas} unidad{liberadas === 1 ? '' : 'es'} pasaron a existencias.</p>
          )}
          {fabricaciones.length > 0 && (
            <section aria-labelledby="fabricaciones" className="flex flex-col gap-2 rounded-3xl bg-white p-5">
              <h3 id="fabricaciones" className="text-lg font-semibold">Fabricaciones ({fabricaciones.length})</h3>
              <ul className="flex flex-col text-sm">
                {fabricaciones.map((p) => (
                  <li key={p.id}><Link to={`/piezas/${p.id}`} className="fila flex justify-between gap-3 rounded-xl px-2 py-2"><span>{p.creado.toLocaleDateString('es-MX')}</span><span className="tabular-nums">{p.cantidad} pza{p.cantidad === 1 ? '' : 's'}</span></Link></li>
                ))}
              </ul>
            </section>
          )}
          <section className="flex flex-col gap-2 rounded-3xl bg-white p-5">
            <h3 className="text-lg font-semibold">Con qué se cotizó</h3>
            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-sm">
              {porPlaca > 0 && <><dt className="text-zinc-600">Mayoreo</dt><dd className="text-right font-medium">{describirPlacas(porPlaca, c.piezas)}</dd></>}
              <dt className="text-zinc-600">Filamento</dt><dd className="text-right font-medium">{g(gramos)}{porPlaca ? ` por pieza · ${g(gramos * porPlaca)} por placa` : ''}{e.materiales.length > 1 ? ` · ${e.materiales.length} colores` : ''}</dd>
              <dt className="text-zinc-600">Impresión</dt><dd className="text-right font-medium">{formatHoras(e.horasImpresion)}{porPlaca ? ` por pieza · ${formatHoras(e.horasImpresion * porPlaca)} por placa` : ''}</dd>
              {porPlaca > 0 && minPlaca > 0 && <><dt className="text-zinc-600">Trabajo</dt><dd className="text-right font-medium">{Math.round(minPlaca)} min por placa</dd></>}
              <dt className="text-zinc-600">Luz</dt><dd className="text-right font-medium">{formatMXN(e.tarifaKwhCents)}/kWh</dd>
              <dt className="text-zinc-600">Margen</dt><dd className="text-right font-medium">{e.margenPct} %</dd>
            </dl>
            <DetallesCotizacion e={e} porPieza={c.piezas > 1} />
          </section>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <button type="button" onClick={() => setConfirmando(true)} className="min-h-11 self-start rounded-full px-2 text-sm text-red-700 underline">Archivar cotización</button>
        </div>
      </div>
      {confirmando && <ConfirmarArchivado titulo={`¿Archivar la cotización "${c.proyecto}"?`} onConfirmar={confirmar} onCancelar={() => setConfirmando(false)} />}
    </div>
  )
}
