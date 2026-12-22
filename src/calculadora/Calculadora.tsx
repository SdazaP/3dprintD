import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useAuth } from '../auth/context'
import CampoDuracion from '../config/CampoDuracion'
import CampoNumero from '../config/CampoNumero'
import { TARIFA_INICIAL_CENTS, type ConfigNegocio } from '../config/tipos'
import { useConfig } from '../config/useConfig'
import type { Filamento } from '../filamentos/tipos'
import { nombreFilamento } from '../filamentos/tipos'
import { useFilamentos } from '../filamentos/useFilamentos'
import { db } from '../firebase'
import { saved } from '../lib/saved'
import { cotizar, type Material, type Trabajador } from '../lib/cotizador'
import { formatMXN } from '../lib/money'
import { useNegocio } from '../negocio/context'
import { editarCotizacion } from '../cotizaciones/editar'
import type { Cotizacion } from '../cotizaciones/useCotizaciones'
import TituloPagina from '../layout/TituloPagina'
import SelectCatalogo from '../catalogo/SelectCatalogo'
import { useClientes } from '../catalogo/useClientes'
import { guardarFiguraBase, idFigura, useFiguras, type Figura } from '../figuras/figuras'
import Resultado from './Resultado'

// Con `cot` edita esa cotización: se precarga y conserva los parámetros con que se cotizó (tarifa de luz incluida)
export default function Calculadora({ cot }: { cot?: Cotizacion }) {
  const { config, tarifa } = useConfig()
  const filamentos = useFilamentos()
  const figuras = useFiguras()
  const [params] = useSearchParams()
  if (config === undefined || tarifa === undefined || filamentos === undefined || figuras === undefined) return null
  // ?figura=<id>: cotizar de nuevo una figura del catálogo con los precios de hoy
  const figura = cot ? undefined : figuras.find((x) => x.id === params.get('figura'))
  return <Formulario key={figura?.id} filamentos={filamentos} figuras={figuras} figura={figura} config={config} kwhCents={tarifa?.kwhCents ?? TARIFA_INICIAL_CENTS} sinTarifa={!tarifa && !cot} cot={cot} />
}

const MATERIAL_NUEVO: Material = { gramos: 0, carreteCents: 0, carreteGramos: 1000 }

function Formulario({ config, kwhCents, sinTarifa, filamentos, figuras, figura, cot }: { config: ConfigNegocio; kwhCents: number; sinTarifa: boolean; filamentos: Filamento[]; figuras: Figura[]; figura?: Figura; cot?: Cotizacion }) {
  const e0 = cot?.entrada
  const f = useMemo(() => e0 ?? { ...config, tarifaKwhCents: kwhCents }, [e0, config, kwhCents]) // parámetros del negocio: los guardados al editar, los vigentes al cotizar
  const [materiales, setMateriales] = useState<Material[]>(e0?.materiales ?? figura?.materiales ?? [MATERIAL_NUEVO])
  const [disenoCents, setDiseno] = useState(e0?.disenoCents ?? 0)
  const [post, setPost] = useState(e0?.minutosPostproceso ?? 0)
  const [empaqueMin, setEmpaqueMin] = useState(e0?.minutosEmpaque ?? 0)
  const [soporte, setSoporte] = useState(e0?.minutosSoporte ?? 0)
  const [extras, setExtras] = useState<Trabajador[]>(e0?.extras ?? [])
  const [horas, setHoras] = useState(e0?.horasImpresion ?? figura?.horas ?? 0)
  const [envioCents, setEnvio] = useState(e0?.envioCents ?? 0)
  const [otrosCents, setOtros] = useState(e0?.otrosCents ?? 0)
  const [empaqueCents, setEmpaqueCents] = useState(e0?.empaqueCents ?? config.empaqueCents)
  const [margenPct, setMargen] = useState(e0?.margenPct ?? config.margenPct)
  const [piezas, setPiezas] = useState(cot?.piezas ?? 1)
  const [proyecto, setProyecto] = useState(cot?.proyecto ?? figura?.nombre ?? '')
  const [cliente, setCliente] = useState(cot?.cliente ?? '')
  const [usoInterno, setUsoInterno] = useState(cot?.usoInterno ?? false)
  const [marcadaBase, setMarcadaBase] = useState<boolean | null>(null) // null: lo decide la app
  const [estado, setEstado] = useState<'' | 'guardando' | 'ok' | 'error'>('')
  const [error, setError] = useState('')
  const { id: negocioId } = useNegocio()
  const user = useAuth()!
  const navigate = useNavigate()
  const clientes = useClientes()

  const entrada = useMemo(
    () => ({
        materiales,
        disenoCents,
        tarifaHoraCents: f.tarifaHoraCents,
        minutosPostproceso: post,
        minutosEmpaque: empaqueMin,
        minutosSoporte: soporte,
        extras,
        horasImpresion: horas,
        tarifaKwhCents: f.tarifaKwhCents,
        potenciaW: f.potenciaW,
        impresoraCents: f.impresoraCents,
        vidaUtilHoras: f.vidaUtilHoras,
        gastosMensualesCents: f.gastosMensualesCents,
        piezasPorMes: f.piezasPorMes,
        empaqueCents,
        envioCents,
        otrosCents,
        margenPct,
        ivaPct: f.ivaPct,
      }),
    [materiales, disenoCents, post, empaqueMin, soporte, extras, horas, envioCents, otrosCents, empaqueCents, margenPct, f],
  )
  const d = useMemo(() => cotizar(entrada), [entrada])
  const existente = proyecto.trim() ? figuras.find((x) => x.id === idFigura(proyecto)) : undefined
  // Una figura nueva siempre toma esta cotización como base; una existente, si no es encargo de cliente o si ya era su base
  const esBase = !usoInterno && !!proyecto.trim() && (!existente || (marcadaBase ?? (existente.baseCotizacionId === cot?.id || !cliente.trim())))
  const figurasCot = usoInterno ? [] : [{ figuraId: idFigura(proyecto), nombre: proyecto.trim(), cantidad: Math.max(1, piezas) }]

  const setMat = (i: number, p: Partial<Material>) => setMateriales((m) => m.map((x, j) => (j === i ? { ...x, ...p } : x)))
  const setExtra = (i: number, p: Partial<Trabajador>) => setExtras((m) => m.map((x, j) => (j === i ? { ...x, ...p } : x)))

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    setEstado('guardando')
    setError('')
    if (cot) {
      try {
        await editarCotizacion(negocioId, cot, { proyecto: proyecto.trim(), cliente: usoInterno ? '' : cliente.trim(), usoInterno, entrada, desglose: d, piezas: Math.max(1, piezas), figuras: figurasCot }, { uid: user.uid, email: user.email }, esBase)
        navigate(`/cotizaciones/${cot.id}`)
      } catch (err) {
        setError(err instanceof Error && err.message.includes('fabricó') ? err.message : 'No se pudo guardar. Intenta de nuevo.')
        setEstado('error')
      }
      return
    }
    try {
      // Se guarda la entrada completa (con la tarifa de luz vigente) y el desglose: cambiar parámetros después no altera cotizaciones pasadas
      const batch = writeBatch(db)
      const ref = doc(collection(db, 'negocios', negocioId, 'cotizaciones'))
      batch.set(ref, {
        proyecto: proyecto.trim(), cliente: usoInterno ? '' : cliente.trim(), usoInterno, entrada, desglose: d, piezas: Math.max(1, piezas), figuras: figurasCot, estado: 'cotizada', uid: user.uid, creado: serverTimestamp(),
      })
      if (esBase) guardarFiguraBase(batch, negocioId, proyecto, ref.id, { entrada, desglose: d })
      await saved(batch.commit())
      setEstado('ok')
    } catch {
      setEstado('error')
    }
  }

  return (
    <div>
    {cot ? (
      <TituloPagina titulo="Editar cotización" subtitulo={`${cot.proyecto}: se recalcula con la tarifa de luz y los costos con que se cotizó.`} />
    ) : (
      <TituloPagina titulo="Calculadora" subtitulo="Cuánto cobrar por una pieza: material, tiempo, luz, desgaste y tu margen." />
    )}
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_26rem]">
    <div className="flex flex-col gap-4">
      {sinTarifa && (
        <p className="rounded-xl bg-amber-100 p-3 text-sm text-amber-900">
          Usando {formatMXN(kwhCents)}/kWh por defecto. <Link to="/config" className="underline">Confirma tu tarifa de luz</Link>.
        </p>
      )}

      <section className="flex flex-col gap-3 rounded-3xl bg-white p-5">
        <h2 className="text-lg font-semibold">Material</h2>
        {materiales.map((m, i) => (
          <fieldset key={`${i}-${m.filamentoId ?? ""}`} className="grid grid-cols-3 gap-3 rounded-xl border border-zinc-200 p-3">
            <legend className="px-1 text-sm text-zinc-600">Filamento {i + 1}</legend>
            {filamentos.length > 0 && (
              <label className="col-span-3 flex flex-col gap-1 text-sm">
                Del inventario
                <select
                  value={m.filamentoId ?? ""}
                  onChange={(e) => {
                    const f = filamentos.find((x) => x.id === e.target.value)
                    if (f) setMat(i, { carreteCents: f.costoCents, carreteGramos: f.carreteGramos, filamentoId: f.id })
                  }}
                  className="min-h-11 rounded-xl border border-zinc-300 bg-white px-3 text-base"
                >
                  <option value="">Elegir carrete…</option>
                  {filamentos.map((f) => (
                    <option key={f.id} value={f.id}>{nombreFilamento(f)}</option>
                  ))}
                </select>
              </label>
            )}
            <CampoNumero etiqueta="Gramos" valor={m.gramos} onCambio={(v) => setMat(i, { gramos: v })} />
            <CampoNumero etiqueta="$ por carrete" dinero valor={m.carreteCents} onCambio={(v) => setMat(i, { carreteCents: v })} />
            <CampoNumero etiqueta="g por carrete" valor={m.carreteGramos} onCambio={(v) => setMat(i, { carreteGramos: v })} />
            {materiales.length > 1 && (
              <button type="button" onClick={() => setMateriales((x) => x.filter((_, j) => j !== i))} className="col-span-3 text-sm text-zinc-600 underline">
                Quitar filamento {i + 1}
              </button>
            )}
          </fieldset>
        ))}
        <button type="button" onClick={() => setMateriales((m) => [...m, MATERIAL_NUEVO])} className="self-start text-sm underline">+ Multicolor: agregar filamento</button>
        <CampoNumero etiqueta="Diseño" unidad="$" dinero valor={disenoCents} onCambio={setDiseno} />
      </section>

      <section className="flex flex-col gap-3 rounded-3xl bg-white p-5">
        <h2 className="text-lg font-semibold">Tiempo</h2>
        <div className="grid grid-cols-2 gap-3">
          <CampoDuracion etiqueta="Impresión" valor={horas} onCambio={setHoras} />
          <CampoNumero etiqueta="Post-procesado" unidad="min" valor={post} onCambio={setPost} />
          <CampoNumero etiqueta="Empaque" unidad="min" valor={empaqueMin} onCambio={setEmpaqueMin} />
          <CampoNumero etiqueta="Soporte al cliente" unidad="min" valor={soporte} onCambio={setSoporte} />
        </div>
        {extras.map((x, i) => (
          <div key={i} className="grid grid-cols-2 gap-3 rounded-xl border border-zinc-200 p-3">
            <CampoNumero etiqueta={`Trabajador extra ${i + 1}: min`} valor={x.minutos} onCambio={(v) => setExtra(i, { minutos: v })} />
            <CampoNumero etiqueta="$/hr" dinero valor={x.tarifaHoraCents} onCambio={(v) => setExtra(i, { tarifaHoraCents: v })} />
          </div>
        ))}
        <button type="button" onClick={() => setExtras((e) => [...e, { minutos: 0, tarifaHoraCents: 0 }])} className="self-start text-sm underline">+ Trabajador extra</button>
      </section>

      <section className="flex flex-col gap-3 rounded-3xl bg-white p-5">
        <h2 className="text-lg font-semibold">Otros costos y margen</h2>
        <div className="grid grid-cols-2 gap-3">
          <CampoNumero etiqueta="Caja / empaque" unidad="$" dinero valor={empaqueCents} onCambio={setEmpaqueCents} />
          <CampoNumero etiqueta="Otros (tornillos, extras)" unidad="$" dinero valor={otrosCents} onCambio={setOtros} />
          <CampoNumero etiqueta="Envío (solo referencia)" unidad="$" dinero valor={envioCents} onCambio={setEnvio} />
          <CampoNumero etiqueta="Margen" unidad="%" valor={margenPct} onCambio={setMargen} />
          <CampoNumero etiqueta="Cantidad de piezas" valor={piezas} onCambio={setPiezas} />
        </div>
      </section>

    </div>
    <div className="flex flex-col gap-4 lg:sticky lg:top-4">
      <Resultado d={d} margenPct={margenPct} ivaPct={f.ivaPct} piezas={piezas} />

      <form onSubmit={guardar} className="flex flex-col gap-3 rounded-3xl bg-white p-5">
        <h2 className="text-lg font-semibold">{cot ? 'Guardar cambios' : 'Guardar cotización'}</h2>
        <div className="grid grid-cols-1 gap-3">
          <div className="flex flex-col gap-1 text-sm">
          <label className="flex flex-col gap-1">
            Nombre del proyecto
            <input value={proyecto} onChange={(e) => setProyecto(e.target.value)} list="figuras-lista" aria-describedby={!usoInterno && proyecto.trim() ? "figura-nota" : undefined} className="min-h-11 rounded-xl border border-zinc-300 bg-white px-3 text-base" />
          </label>
            <datalist id="figuras-lista">{figuras.map((x) => <option key={x.id} value={x.nombre} />)}</datalist>
            {!usoInterno && proyecto.trim() && <span id="figura-nota" className="text-zinc-600">{existente ? `Figura del catálogo: ${existente.nombre}` : 'Figura nueva: se agrega al catálogo de figuras con esta cotización como base.'}</span>}
          </div>
          {existente && !usoInterno && (
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[var(--green)]" checked={esBase} onChange={(e) => setMarcadaBase(e.target.checked)} /><span>Usar como cotización base de la figura<span className="block text-zinc-600">Su costo y precio por unidad se usan al producir para existencias y en el punto de venta.</span></span></label>
          )}
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[var(--green)]" checked={usoInterno} onChange={(e) => setUsoInterno(e.target.checked)} /><span>Para el taller (uso interno)<span className="block text-zinc-600">Herramienta propia: descuenta filamento al fabricarla, pero no se vende.</span></span></label>
          {!usoInterno && <SelectCatalogo etiqueta="Cliente (opcional)" col="clientes" opciones={clientes} valor={cliente} onCambio={setCliente} textoNuevo="+ Nuevo cliente…" sinValor="Sin cliente" />}
        </div>
        <button disabled={!proyecto.trim() || estado === 'guardando'} className="min-h-11 rounded-xl bg-primary px-4 text-white disabled:opacity-50">{cot ? 'Guardar cambios' : 'Guardar cotización'}</button>
        {cot && <Link to={`/cotizaciones/${cot.id}`} className="grid min-h-11 place-items-center rounded-xl border border-zinc-300 px-4 text-sm">Cancelar</Link>}
        {estado === 'ok' && <p role="status" className="text-sm text-green-800">Guardada. <Link to="/cotizaciones" className="underline">Ver historial</Link></p>}
        {estado === 'error' && <p role="alert" className="text-sm text-red-700">{error || 'No se pudo guardar. Intenta de nuevo.'}</p>}
      </form>
    </div>
    </div>
    </div>
  )
}
