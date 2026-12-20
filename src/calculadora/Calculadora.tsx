import { addDoc, collection, serverTimestamp } from 'firebase/firestore'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/context'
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
import TituloPagina from '../layout/TituloPagina'
import Resultado from './Resultado'

export default function Calculadora() {
  const { config, tarifa } = useConfig()
  const filamentos = useFilamentos()
  if (config === undefined || tarifa === undefined || filamentos === undefined) return null
  return <Formulario filamentos={filamentos} config={config} kwhCents={tarifa?.kwhCents ?? TARIFA_INICIAL_CENTS} sinTarifa={!tarifa} />
}

const MATERIAL_NUEVO: Material = { gramos: 0, carreteCents: 0, carreteGramos: 1000 }

function Formulario({ config, kwhCents, sinTarifa, filamentos }: { config: ConfigNegocio; kwhCents: number; sinTarifa: boolean; filamentos: Filamento[] }) {
  const [materiales, setMateriales] = useState<Material[]>([MATERIAL_NUEVO])
  const [disenoCents, setDiseno] = useState(0)
  const [post, setPost] = useState(0)
  const [empaqueMin, setEmpaqueMin] = useState(0)
  const [soporte, setSoporte] = useState(0)
  const [extras, setExtras] = useState<Trabajador[]>([])
  const [horas, setHoras] = useState(0)
  const [envioCents, setEnvio] = useState(0)
  const [otrosCents, setOtros] = useState(0)
  const [empaqueCents, setEmpaqueCents] = useState(config.empaqueCents)
  const [margenPct, setMargen] = useState(config.margenPct)
  const [piezas, setPiezas] = useState(1)
  const [proyecto, setProyecto] = useState('')
  const [cliente, setCliente] = useState('')
  const [estado, setEstado] = useState<'' | 'guardando' | 'ok' | 'error'>('')
  const { id: negocioId } = useNegocio()
  const user = useAuth()!

  const entrada = useMemo(
    () => ({
        materiales,
        disenoCents,
        tarifaHoraCents: config.tarifaHoraCents,
        minutosPostproceso: post,
        minutosEmpaque: empaqueMin,
        minutosSoporte: soporte,
        extras,
        horasImpresion: horas,
        tarifaKwhCents: kwhCents,
        potenciaW: config.potenciaW,
        impresoraCents: config.impresoraCents,
        vidaUtilHoras: config.vidaUtilHoras,
        gastosMensualesCents: config.gastosMensualesCents,
        piezasPorMes: config.piezasPorMes,
        empaqueCents,
        envioCents,
        otrosCents,
        margenPct,
        ivaPct: config.ivaPct,
      }),
    [materiales, disenoCents, post, empaqueMin, soporte, extras, horas, envioCents, otrosCents, empaqueCents, margenPct, config, kwhCents],
  )
  const d = useMemo(() => cotizar(entrada), [entrada])

  const setMat = (i: number, p: Partial<Material>) => setMateriales((m) => m.map((x, j) => (j === i ? { ...x, ...p } : x)))
  const setExtra = (i: number, p: Partial<Trabajador>) => setExtras((m) => m.map((x, j) => (j === i ? { ...x, ...p } : x)))

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    setEstado('guardando')
    try {
      // Se guarda la entrada completa (con la tarifa de luz vigente) y el desglose: cambiar parámetros después no altera cotizaciones pasadas
      await saved(addDoc(collection(db, 'negocios', negocioId, 'cotizaciones'), {
        proyecto: proyecto.trim(), cliente: cliente.trim(), entrada, desglose: d, piezas: Math.max(1, piezas), estado: 'cotizada', uid: user.uid, creado: serverTimestamp(),
      }))
      setEstado('ok')
    } catch {
      setEstado('error')
    }
  }

  return (
    <div>
    <TituloPagina titulo="Calculadora" subtitulo="Cuánto cobrar por una pieza: material, tiempo, luz, desgaste y tu margen." />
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
          <CampoNumero etiqueta="Impresión" unidad="hrs" valor={horas} onCambio={setHoras} />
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
      <Resultado d={d} margenPct={margenPct} ivaPct={config.ivaPct} piezas={piezas} />

      <form onSubmit={guardar} className="flex flex-col gap-3 rounded-3xl bg-white p-5">
        <h2 className="text-lg font-semibold">Guardar cotización</h2>
        <div className="grid grid-cols-1 gap-3">
          <label className="flex flex-col gap-1 text-sm">Nombre del proyecto<input value={proyecto} onChange={(e) => setProyecto(e.target.value)} className="min-h-11 rounded-xl border border-zinc-300 bg-white px-3 text-base" /></label>
          <label className="flex flex-col gap-1 text-sm">Cliente (opcional)<input value={cliente} onChange={(e) => setCliente(e.target.value)} className="min-h-11 rounded-xl border border-zinc-300 bg-white px-3 text-base" /></label>
        </div>
        <button disabled={!proyecto.trim() || estado === 'guardando'} className="min-h-11 rounded-xl bg-primary px-4 text-white disabled:opacity-50">Guardar cotización</button>
        {estado === 'ok' && <p role="status" className="text-sm text-green-800">Guardada. <Link to="/cotizaciones" className="underline">Ver historial</Link></p>}
        {estado === 'error' && <p role="alert" className="text-sm text-red-700">No se pudo guardar. Intenta de nuevo.</p>}
      </form>
    </div>
    </div>
    </div>
  )
}
