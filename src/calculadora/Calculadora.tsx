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
import { cotizar, type EntradaCotizacion, type Material, type Trabajador } from '../lib/cotizador'
import { formatMXN } from '../lib/money'
import { useNegocio } from '../negocio/context'
import { cambiosCotizacion, materialDeHoy, parametrosDeHoy } from '../cotizaciones/cambios'
import { editarCotizacion } from '../cotizaciones/editar'
import type { Cotizacion } from '../cotizaciones/useCotizaciones'
import ConfirmarCambios, { type Cambio } from '../layout/ConfirmarCambios'
import TituloPagina from '../layout/TituloPagina'
import SelectCatalogo from '../catalogo/SelectCatalogo'
import { useClientes } from '../catalogo/useClientes'
import { useCotizaciones } from '../cotizaciones/useCotizaciones'
import { guardarFiguraBase, idFigura, useFiguras, type Figura } from '../figuras/figuras'
import { sumarFiguras, type LineaEncargo } from '../figuras/sumarFiguras'
import { formatHoras } from '../lib/duracion'
import Resultado from './Resultado'
import { aPieza, aPlaca, describirPlacas } from './mayoreo'

// Con `cot` edita esa cotización: si los precios o parámetros cambiaron desde que se cotizó, se elige usar los de hoy o conservar los anteriores
export default function Calculadora({ cot }: { cot?: Cotizacion }) {
  const { config, tarifa } = useConfig()
  const filamentos = useFilamentos()
  const figuras = useFiguras()
  const cots = useCotizaciones()
  const [params] = useSearchParams()
  if (config === undefined || tarifa === undefined || filamentos === undefined || figuras === undefined || cots === undefined) return null
  if (cot) return <Edicion cot={cot} filamentos={filamentos} figuras={figuras} config={config} kwhCents={tarifa?.kwhCents ?? TARIFA_INICIAL_CENTS} sinTarifa={!tarifa} />
  // ?figura=<id>: cotizar de nuevo una figura del catálogo con los precios de hoy
  const figura = figuras.find((x) => x.id === params.get('figura'))
  // ?desde=<id>: cotizar de nuevo otra cotización (sus materiales, tiempos y costos) con los parámetros de hoy, como cotización nueva
  const plantilla = cots.find((x) => x.id === params.get('desde'))
  return <Formulario key={figura?.id ?? plantilla?.id} filamentos={filamentos} figuras={figuras} figura={figura} plantilla={plantilla} config={config} kwhCents={tarifa?.kwhCents ?? TARIFA_INICIAL_CENTS} sinTarifa={!tarifa} />
}

const esEncargo = (c: Cotizacion) => !!c.figuras && c.figuras.length > 1
const sinIndefinidos = <T extends object>(x: T) => Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined)) as T

function Edicion({ cot, ...p }: { cot: Cotizacion; config: ConfigNegocio; kwhCents: number; sinTarifa: boolean; filamentos: Filamento[]; figuras: Figura[] }) {
  // Se fija al elegir: un cambio de configuración a media edición ya no mueve los números
  const [elegida, setElegida] = useState<{ hoy: boolean; entrada: EntradaCotizacion } | null>(null)
  const suma = esEncargo(cot) ? sumarFiguras(p.figuras, cot.figuras!) : null // un encargo toma el filamento y las horas de sus figuras
  const entradaHoy: EntradaCotizacion = sinIndefinidos({
    ...cot.entrada, ...parametrosDeHoy(p.config, p.kwhCents),
    materiales: suma ? suma.materiales : cot.entrada.materiales.map((m) => materialDeHoy(m, p.filamentos)),
    horasImpresion: suma ? suma.horas : cot.entrada.horasImpresion,
  })
  const cambios = elegida ? [] : cambiosCotizacion(cot, { ...cot, entrada: entradaHoy, desglose: cotizar(entradaHoy) }, p.filamentos)
  return (
    <>
      <Formulario key={elegida?.hoy ? 'hoy' : 'antes'} {...p} cot={cot} inicial={elegida?.entrada ?? cot.entrada} />
      {cambios.length > 0 && (
        <ConfirmarCambios
          titulo="Estos valores cambiaron desde que cotizaste"
          texto="Elige con cuáles quieres editarla. Nada se guarda todavía."
          cambios={cambios}
          despues="Hoy"
          aceptar="Usar los de hoy"
          cancelar="Conservar los anteriores"
          onAceptar={() => setElegida({ hoy: true, entrada: entradaHoy })}
          onCancelar={() => setElegida({ hoy: false, entrada: cot.entrada })}
        />
      )}
    </>
  )
}

const MATERIAL_NUEVO: Material = { gramos: 0, carreteCents: 0, carreteGramos: 1000 }

function Formulario({ config, kwhCents, sinTarifa, filamentos, figuras, figura, plantilla, cot, inicial }: { config: ConfigNegocio; kwhCents: number; sinTarifa: boolean; filamentos: Filamento[]; figuras: Figura[]; figura?: Figura; plantilla?: Cotizacion; cot?: Cotizacion; inicial?: EntradaCotizacion }) {
  const f = useMemo(() => inicial ?? parametrosDeHoy(config, kwhCents), [inicial, config, kwhCents]) // parámetros del negocio: los de hoy, o los elegidos al editar
  const origen = cot ?? plantilla
  const m0 = origen?.mayoreo
  const pg = inicial ?? plantilla?.entrada // valores de captura; los parámetros del negocio (f) no se copian de la plantilla
  const p0 = pg && m0 && origen ? aPlaca(pg, m0.porPlaca, origen.piezas) : pg // mayoreo: se captura la placa completa
  // Al editar, los precios ya vienen elegidos (de hoy o anteriores); al cotizar de nuevo siempre son los de hoy
  const [materiales, setMateriales] = useState<Material[]>(() =>
    (p0?.materiales ?? figura?.materiales ?? [MATERIAL_NUEVO]).map((m) => (cot ? m : materialDeHoy(m, filamentos))),
  )
  const [disenoCents, setDiseno] = useState(p0?.disenoCents ?? 0)
  const [post, setPost] = useState(p0?.minutosPostproceso ?? 0)
  const [empaqueMin, setEmpaqueMin] = useState(p0?.minutosEmpaque ?? 0)
  const [soporte, setSoporte] = useState(p0?.minutosSoporte ?? 0)
  const [extras, setExtras] = useState<Trabajador[]>(p0?.extras ?? [])
  const [horas, setHoras] = useState(p0?.horasImpresion ?? figura?.horas ?? 0)
  const [envioCents, setEnvio] = useState(p0?.envioCents ?? 0)
  const [otrosCents, setOtros] = useState(p0?.otrosCents ?? 0)
  const [empaqueCents, setEmpaqueCents] = useState(p0?.empaqueCents ?? config.empaqueCents)
  const [margenPct, setMargen] = useState(p0?.margenPct ?? config.margenPct)
  const [piezas, setPiezas] = useState(m0?.porPlaca ?? origen?.piezas ?? 1) // con mayoreo: piezas por placa
  const [mayoreo, setMayoreo] = useState(!!m0)
  const [total, setTotal] = useState(origen?.piezas ?? 1) // con mayoreo: total del pedido
  const [proyecto, setProyecto] = useState(cot?.proyecto ?? figura?.nombre ?? plantilla?.proyecto ?? '')
  const [cliente, setCliente] = useState(cot?.cliente ?? plantilla?.cliente ?? '')
  const [usoInterno, setUsoInterno] = useState(cot?.usoInterno ?? false)
  const [marcadaBase, setMarcadaBase] = useState<boolean | null>(null) // null: lo decide la app
  // Encargo con dos o más figuras del catálogo: filamento y horas salen de sumarlas, y se cotiza como una sola pieza
  const [lineas, setLineas] = useState<LineaEncargo[]>(cot && esEncargo(cot) ? cot.figuras! : [])
  const [lineasIniciales] = useState(lineas) // no se compara con cot.figuras: llega como objeto nuevo en cada sincronización
  const [agregar, setAgregar] = useState('')
  const encargo = !usoInterno && lineas.length > 1
  const porPlaca = mayoreo && !encargo ? Math.max(1, piezas) : 0 // 0: sin mayoreo
  // Mientras no cambien las figuras del encargo editado, valen el filamento y las horas elegidos al entrar
  const suma = useMemo(() => (inicial && lineas === lineasIniciales ? { materiales: inicial.materiales, horas: inicial.horasImpresion } : sumarFiguras(figuras, lineas)), [figuras, lineas, inicial, lineasIniciales])
  const [estado, setEstado] = useState<'' | 'guardando' | 'ok' | 'error'>('')
  const [error, setError] = useState('')
  const { id: negocioId } = useNegocio()
  const user = useAuth()!
  const navigate = useNavigate()
  const [cambios, setCambios] = useState<Cambio[] | null>(null)
  const clientes = useClientes()

  const entrada = useMemo(() => {
    const e = {
        materiales: encargo ? suma.materiales : materiales,
        disenoCents,
        tarifaHoraCents: f.tarifaHoraCents,
        minutosPostproceso: post,
        minutosEmpaque: empaqueMin,
        minutosSoporte: soporte,
        extras,
        horasImpresion: encargo ? suma.horas : horas,
        tarifaKwhCents: f.tarifaKwhCents,
        potenciaW: f.potenciaW,
        impresoraCents: f.impresoraCents,
        vidaUtilHoras: f.vidaUtilHoras,
        gastosMensualesCents: f.gastosMensualesCents,
        piezasPorMes: f.piezasPorMes,
        ...(f.horasPorMes ? { horasPorMes: f.horasPorMes } : {}), // Firestore no acepta undefined
        empaqueCents,
        envioCents,
        otrosCents,
        margenPct,
        ivaPct: f.ivaPct,
      }
    return porPlaca ? aPieza(e, porPlaca, total) : e
  }, [materiales, disenoCents, post, empaqueMin, soporte, extras, horas, envioCents, otrosCents, empaqueCents, margenPct, f, encargo, suma, porPlaca, total])
  const d = useMemo(() => cotizar(entrada), [entrada])
  const existente = proyecto.trim() ? figuras.find((x) => x.id === idFigura(proyecto)) : undefined
  // Una figura nueva siempre toma esta cotización como base; una existente, si no es de cliente ni de mayoreo (su precio es de volumen) o si ya era su base
  const piezasCot = encargo ? 1 : porPlaca ? Math.max(1, total) : Math.max(1, piezas)
  // Un encargo no cambia la base de ninguna de sus figuras
  const esBase = !encargo && !usoInterno && !!proyecto.trim() && (!existente || (marcadaBase ?? (existente.baseCotizacionId === cot?.id || (!porPlaca && !cliente.trim()))))
  const figurasCot = usoInterno ? [] : encargo ? lineas : [{ figuraId: idFigura(proyecto), nombre: proyecto.trim(), cantidad: piezasCot }]

  const setMat = (i: number, p: Partial<Material>) => setMateriales((m) => m.map((x, j) => (j === i ? { ...x, ...p } : x)))
  const setExtra = (i: number, p: Partial<Trabajador>) => setExtras((m) => m.map((x, j) => (j === i ? { ...x, ...p } : x)))

  const editada = { proyecto: proyecto.trim(), cliente: usoInterno ? '' : cliente.trim(), usoInterno, entrada, desglose: d, piezas: piezasCot, figuras: figurasCot, mayoreo: porPlaca ? { porPlaca } : null }

  async function guardarEdicion() {
    if (!cot) return
    setEstado('guardando')
    try {
      await editarCotizacion(negocioId, cot, editada, { uid: user.uid, email: user.email }, esBase)
      navigate(`/cotizaciones/${cot.id}`)
    } catch (err) {
      setError(err instanceof Error && err.message.includes('fabricó') ? err.message : 'No se pudo guardar. Intenta de nuevo.')
      setEstado('error')
      setCambios(null)
    }
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (cot) {
      const c = cambiosCotizacion(cot, editada, filamentos)
      // Pasar a ser la base de una figura cambia el precio de esa figura en el punto de venta: también se avisa
      if (esBase && !figuras.some((x) => x.id === idFigura(proyecto) && x.baseCotizacionId === cot.id)) c.unshift({ campo: 'Cotización base', antes: 'No', despues: `Sí, de ${proyecto.trim()}` })
      if (c.length) setCambios(c)
      else setError('No has cambiado nada.')
      setEstado(c.length ? '' : 'error')
      return
    }
    setEstado('guardando')
    try {
      // Se guarda la entrada completa (con la tarifa de luz vigente) y el desglose: cambiar parámetros después no altera cotizaciones pasadas
      const batch = writeBatch(db)
      const ref = doc(collection(db, 'negocios', negocioId, 'cotizaciones'))
      batch.set(ref, {
        proyecto: proyecto.trim(), cliente: usoInterno ? '' : cliente.trim(), usoInterno, entrada, desglose: d, piezas: piezasCot, figuras: figurasCot, ...(porPlaca ? { mayoreo: { porPlaca } } : {}), estado: 'cotizada', uid: user.uid, creado: serverTimestamp(),
      })
      if (esBase) guardarFiguraBase(batch, negocioId, proyecto, ref.id, { entrada, desglose: d })
      await saved(batch.commit())
      setEstado('ok')
    } catch {
      setEstado('error')
    }
  }

  return (
    <div className="pb-10">
    {cot ? (
      <TituloPagina titulo="Editar cotización" subtitulo={`${cot.proyecto}: verás los cambios antes de guardarlos.`} />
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

      {figuras.length > 0 && !usoInterno && (
        <section aria-labelledby="encargo" className="rounded-3xl bg-white p-5">
          <details open={lineas.length > 0 || undefined}>
          <summary className="cursor-pointer"><h2 id="encargo" className="inline">Varias figuras</h2> <span className="text-sm text-zinc-600">(opcional)</span></summary>
          <div className="mt-3 flex flex-col gap-3">
          <p className="text-sm text-zinc-600">Para un encargo con figuras del catálogo: con dos o más, el filamento y la impresión se suman solos y se cotiza todo junto.</p>
          {lineas.map((l, i) => (
            <div key={l.figuraId} className="grid grid-cols-[1fr_auto] items-end gap-3">
              <CampoNumero etiqueta={l.nombre} unidad="pzas" valor={l.cantidad} onCambio={(v) => setLineas((x) => x.map((y, j) => (j === i ? { ...y, cantidad: Math.max(0, Math.round(v)) } : y)))} />
              <button type="button" aria-label={`Quitar ${l.nombre}`} onClick={() => setLineas((x) => x.filter((_, j) => j !== i))} className="min-h-11 px-1 text-sm underline">Quitar</button>
            </div>
          ))}
          <div className="flex gap-2">
            <label className="flex flex-1 flex-col gap-1 text-sm">
              Figura del catálogo
              <select value={agregar} onChange={(e) => setAgregar(e.target.value)} className="min-h-11 rounded-xl border border-zinc-300 bg-white px-3 text-base">
                <option value="">Elegir figura…</option>
                {figuras.filter((x) => !lineas.some((l) => l.figuraId === x.id)).map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
              </select>
            </label>
            <button
              type="button"
              disabled={!agregar}
              onClick={() => {
                const x = figuras.find((y) => y.id === agregar)!
                setLineas((l) => [...l, { figuraId: x.id, nombre: x.nombre, cantidad: 1 }])
                setAgregar('')
              }}
              className="min-h-11 self-end whitespace-nowrap rounded-xl border border-zinc-300 px-4 text-sm disabled:opacity-50"
            >
              + Agregar figura
            </button>
          </div>
          {lineas.length === 1 && <p className="text-sm text-zinc-600">Agrega otra figura para cotizarlas juntas. Para una sola figura basta con escribir su nombre al guardar.</p>}
          </div>
          </details>
        </section>
      )}

      {encargo ? (
        <section aria-labelledby="suma" className="flex flex-col gap-2 rounded-3xl bg-white p-5">
          <h2 id="suma" className="text-lg font-semibold">Material e impresión del encargo</h2>
          <ul className="text-sm">
            {suma.materiales.map((m, i) => (
              <li key={i} className="flex justify-between py-1"><span>{nombreFilamento(filamentos.find((x) => x.id === m.filamentoId) ?? { marca: 'Carrete', material: '', color: `${i + 1}` })}</span><span className="tabular-nums">{m.gramos} g</span></li>
            ))}
          </ul>
          <p className="flex justify-between border-t border-zinc-200 pt-2 text-sm font-medium"><span>Total</span><span className="tabular-nums" data-testid="suma-total">{suma.materiales.reduce((t, m) => t + m.gramos, 0)} g · {formatHoras(suma.horas)}</span></p>
        </section>
      ) : (
      <section className="flex flex-col gap-3 rounded-3xl bg-white p-5">
        <h2 className="text-lg font-semibold">Material</h2>
        {materiales.map((m, i) => (
          <fieldset key={`${i}-${m.filamentoId ?? ""}`} className="grid grid-cols-3 items-end gap-3 rounded-xl border border-zinc-200 p-3">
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
      )}

      <section className="flex flex-col gap-3 rounded-3xl bg-white p-5">
        <h2 className="text-lg font-semibold">Tiempo</h2>
        {!encargo && (
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[var(--green)]" checked={mayoreo} onChange={(e) => { setMayoreo(e.target.checked); if (e.target.checked) setTotal(piezas) }} /><span>Mayoreo: varias piezas por placa{mayoreo && <span className="block text-zinc-600">Captura gramos, tiempos y minutos de la placa completa, como los da el slicer.</span>}</span></label>
        )}
        {porPlaca > 0 && (
          <div className="grid grid-cols-2 items-end gap-3">
            <CampoNumero etiqueta="Piezas por placa" valor={piezas} onCambio={setPiezas} />
            <CampoNumero etiqueta="Total de piezas" valor={total} onCambio={setTotal} />
            <p role="status" className="col-span-2 text-sm font-medium">{describirPlacas(porPlaca, total)}</p>
          </div>
        )}
        <div className="grid grid-cols-2 items-end gap-3">
          {!encargo && <CampoDuracion etiqueta="Impresión" valor={horas} onCambio={setHoras} />}
          <CampoNumero etiqueta="Post-procesado" unidad="min" valor={post} onCambio={setPost} />
          <CampoNumero etiqueta="Empaque" unidad="min" valor={empaqueMin} onCambio={setEmpaqueMin} />
          <CampoNumero etiqueta="Soporte al cliente" unidad="min" valor={soporte} onCambio={setSoporte} />
        </div>
        {extras.map((x, i) => (
          <div key={i} className="grid grid-cols-2 items-end gap-3 rounded-xl border border-zinc-200 p-3">
            <CampoNumero etiqueta={`Trabajador extra ${i + 1}: min`} valor={x.minutos} onCambio={(v) => setExtra(i, { minutos: v })} />
            <CampoNumero etiqueta="$/hr" dinero valor={x.tarifaHoraCents} onCambio={(v) => setExtra(i, { tarifaHoraCents: v })} />
          </div>
        ))}
        <button type="button" onClick={() => setExtras((e) => [...e, { minutos: 0, tarifaHoraCents: 0 }])} className="self-start text-sm underline">+ Trabajador extra</button>
      </section>

      <section className="flex flex-col gap-3 rounded-3xl bg-white p-5">
        <h2 className="text-lg font-semibold">Otros costos y margen</h2>
        <div className="grid grid-cols-2 items-end gap-3">
          <CampoNumero etiqueta="Caja / empaque" unidad="$" dinero valor={empaqueCents} onCambio={setEmpaqueCents} />
          <CampoNumero etiqueta="Otros (tornillos, extras)" unidad="$" dinero valor={otrosCents} onCambio={setOtros} />
          <CampoNumero etiqueta="Envío (solo referencia)" unidad="$" dinero valor={envioCents} onCambio={setEnvio} />
          <CampoNumero etiqueta="Margen" unidad="%" valor={margenPct} onCambio={setMargen} />
          {!encargo && !porPlaca && <CampoNumero etiqueta="Cantidad de piezas" valor={piezas} onCambio={setPiezas} />}
        </div>
      </section>

      {/* Celular: el precio siempre a la vista mientras se capturan los datos */}
      <a href="#resultado" className="barra-celular"><span className="text-sm">Precio final</span><span className="flex items-center gap-3"><strong className="text-lg tabular-nums">{formatMXN(d.total * piezasCot)}</strong><span className="rounded-full bg-[var(--brand)] px-3 py-1 text-sm font-bold text-[var(--on-brand)]">Ver y guardar</span></span></a>
    </div>
    <div id="resultado" className="flex scroll-mt-3 flex-col gap-4 lg:sticky lg:top-4">
      <Resultado d={d} e={entrada} margenPct={margenPct} ivaPct={f.ivaPct} piezas={piezasCot} porPlaca={porPlaca} />
      {cot && cot.desglose.total !== d.total && (
        <p role="status" className="rounded-2xl bg-white px-5 py-3 text-sm">Antes: <span className="tabular-nums">{formatMXN(cot.desglose.total)}</span> por pieza; ahora: <strong className="tabular-nums">{formatMXN(d.total)}</strong>.</p>
      )}

      <form onSubmit={guardar} className="flex flex-col gap-3 rounded-3xl bg-white p-5">
        <h2 className="text-lg font-semibold">{cot ? 'Guardar cambios' : 'Guardar cotización'}</h2>
        <div className="grid grid-cols-1 gap-3">
          <div className="flex flex-col gap-1 text-sm">
          <label className="flex flex-col gap-1">
            Nombre del proyecto
            <input value={proyecto} onChange={(e) => setProyecto(e.target.value)} list="figuras-lista" aria-describedby={!usoInterno && !encargo && proyecto.trim() ? "figura-nota" : undefined} className="min-h-11 rounded-xl border border-zinc-300 bg-white px-3 text-base" />
          </label>
            <datalist id="figuras-lista">{figuras.map((x) => <option key={x.id} value={x.nombre} />)}</datalist>
            {!usoInterno && !encargo && proyecto.trim() && <span id="figura-nota" className="text-zinc-600">{existente ? `Figura del catálogo: ${existente.nombre}` : 'Figura nueva: se agrega al catálogo de figuras con esta cotización como base.'}</span>}
          </div>
          {existente && !usoInterno && !encargo && (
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
    {cambios && <ConfirmarCambios titulo="¿Guardar estos cambios?" texto={`La versión anterior queda en el registro de auditoría.${piezasCot > 1 ? ' Gramos, minutos y costos son por pieza.' : ''}`} cambios={cambios} aceptar="Aceptar cambios" cancelar="Seguir editando" ocupado={estado === 'guardando'} onAceptar={guardarEdicion} onCancelar={() => setCambios(null)} />}
    </div>
  )
}
