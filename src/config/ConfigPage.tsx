import { Link } from 'react-router'
import { addDoc, collection, doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore'
import { useState } from 'react'
import { useAuth } from '../auth/context'
import { db } from '../firebase'
import { saved } from '../lib/saved'
import { ID_INVERSION_IMPRESORA } from '../inversiones/tipos'
import { formatMXN } from '../lib/money'
import { useNegocio } from '../negocio/context'
import CampoNumero from './CampoNumero'
import { TARIFA_INICIAL_CENTS, tarifaVencida, type ConfigNegocio } from './tipos'
import TituloPagina from '../layout/TituloPagina'
import { useConfig } from './useConfig'
import { usePiezas } from '../piezas/usePiezas'
import { useCotizaciones } from '../cotizaciones/useCotizaciones'
import { energiaPorMes, horasSugeridas, type HorasSugeridas } from '../piezas/energia'

export default function ConfigPage() {
  const { config, tarifa } = useConfig()
  const piezas = usePiezas()
  const cotizaciones = useCotizaciones()
  const [hoy] = useState(() => new Date())
  if (config === undefined || tarifa === undefined) return null
  const sugerencia = piezas && cotizaciones ? horasSugeridas(energiaPorMes(piezas, new Map(cotizaciones.map((c) => [c.id, c]))), config.potenciaW, hoy) : null
  return (
    <div className="pb-10">
      <TituloPagina titulo="Configuración" subtitulo="La tarifa de luz y los parámetros con los que cotizas." />
      <div className="grid items-start gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]">
      <div className="flex flex-col gap-4">
      <TarifaLuz cp={config.cp} tarifa={tarifa} />
      <Link to="/catalogos" className="fila flex min-h-14 items-center justify-between gap-3 rounded-2xl bg-white px-5 py-4">
        <span><span className="block font-semibold">Catálogos</span><span className="text-sm text-zinc-600">Marcas, materiales y clientes de las listas</span></span>
        <span aria-hidden="true" className="text-zinc-600">›</span>
      </Link>
      </div>
      <Parametros inicial={config} sugerencia={sugerencia} />
      </div>
    </div>
  )
}

function TarifaLuz({ cp, tarifa }: { cp: string; tarifa: ReturnType<typeof useConfig>['tarifa'] }) {
  const { id } = useNegocio()
  const user = useAuth()!
  const [kwh, setKwh] = useState(tarifa?.kwhCents ?? TARIFA_INICIAL_CENTS)
  const [codigo, setCodigo] = useState(tarifa?.cp ?? cp)
  const [guardando, setGuardando] = useState(false)
  const [hoy] = useState(() => new Date())
  const vencida = tarifa ? tarifaVencida(tarifa.fecha, hoy) : false

  async function guardar() {
    setGuardando(true)
    try {
      await saved(addDoc(collection(db, 'negocios', id, 'tarifasLuz'), { kwhCents: kwh, cp: codigo.trim(), uid: user.uid, fecha: serverTimestamp() }))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <section className="flex flex-col gap-3 rounded-3xl bg-white p-5">
      <h2 className="text-lg font-semibold">Tarifa de luz</h2>
      {!tarifa && <p className="text-sm text-zinc-600">Aún no hay tarifa guardada. Revisa tu recibo de CFE y confírmala.</p>}
      {tarifa && (
        <p className="text-sm text-zinc-600">
          Vigente: <strong>{formatMXN(tarifa.kwhCents)}/kWh</strong> · CP {tarifa.cp} · desde {tarifa.fecha.toLocaleDateString('es-MX')}
        </p>
      )}
      {vencida && (
        <p role="alert" className="rounded-xl bg-amber-100 p-3 text-sm text-amber-900">
          Hace más de 2 meses que no revisas la tarifa. Compárala con tu recibo y actualízala si cambió.
        </p>
      )}
      <div className="grid grid-cols-2 gap-3">
        <CampoNumero etiqueta="Tarifa" unidad="$/kWh" dinero valor={kwh} onCambio={setKwh} />
        <label className="flex flex-col gap-1 text-sm">
          Código postal
          <input value={codigo} onChange={(e) => setCodigo(e.target.value)} className="min-h-11 rounded-xl border border-zinc-300 bg-white px-3 text-base" />
        </label>
      </div>
      <button type="button" onClick={guardar} disabled={guardando || kwh <= 0} className="min-h-11 rounded-xl bg-primary px-4 text-white disabled:opacity-50">
        {tarifa ? 'Actualizar tarifa' : 'Guardar tarifa'}
      </button>
    </section>
  )
}

function Parametros({ inicial, sugerencia }: { inicial: ConfigNegocio; sugerencia: HorasSugeridas | null }) {
  const { id } = useNegocio()
  const [c, setC] = useState(inicial)
  const [estado, setEstado] = useState<'' | 'guardando' | 'ok' | 'error'>('')
  const [clave, setClave] = useState(0) // CampoNumero guarda su texto: se vuelve a montar al usar la sugerencia
  const set = <K extends keyof ConfigNegocio>(k: K) => (v: ConfigNegocio[K]) => setC((p) => ({ ...p, [k]: v }))

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    setEstado('guardando')
    try {
      const batch = writeBatch(db)
      batch.set(doc(db, 'negocios', id, 'config', 'negocio'), { ...c, actualizado: serverTimestamp() }, { merge: true })
      if (c.impresoraCents > 0) {
        // La impresora es inversión: se registra (o actualiza su monto) sin capturarla dos veces. La fecha solo se pone al crearla.
        const ref = doc(db, 'negocios', id, 'inversiones', ID_INVERSION_IMPRESORA)
        // Sin conexión y sin caché getDoc falla: se asume que existe (sin fecha; cuenta en el mes actual)
        const nueva = await getDoc(ref).then((d) => !d.exists(), () => false)
        batch.set(ref, { concepto: 'Impresora', categoria: 'impresora', montoCents: c.impresoraCents, ...(nueva ? { fecha: new Date().toLocaleDateString('en-CA'), creado: serverTimestamp() } : {}) }, { merge: true })
      }
      await saved(batch.commit())
      setEstado('ok')
    } catch {
      setEstado('error')
    }
  }

  return (
    <form onSubmit={guardar} className="flex flex-col gap-5 rounded-3xl bg-white p-5">
      <h2 className="text-lg font-semibold">Parámetros de la calculadora</h2>
      <fieldset className="border-t border-[var(--line)] pt-4">
        <legend className="float-left mb-3 w-full text-sm font-bold">Impresora</legend>
        <div className="clear-both grid grid-cols-2 items-end gap-3 sm:grid-cols-3">
          <CampoNumero etiqueta="Potencia impresora" unidad="W" valor={c.potenciaW} onCambio={set('potenciaW')} />
          <CampoNumero etiqueta="Costo impresora" unidad="$" dinero valor={c.impresoraCents} onCambio={set('impresoraCents')} />
          <CampoNumero etiqueta="Vida útil" unidad="hrs" valor={c.vidaUtilHoras} onCambio={set('vidaUtilHoras')} />
        </div>
      </fieldset>
      <fieldset className="border-t border-[var(--line)] pt-4">
        <legend className="float-left mb-3 w-full text-sm font-bold">Gastos fijos</legend>
        <div className="clear-both grid grid-cols-2 items-end gap-3 sm:grid-cols-3">
          <CampoNumero etiqueta="Gastos fijos al mes" unidad="$" dinero valor={c.gastosMensualesCents} onCambio={set('gastosMensualesCents')} />
          <CampoNumero key={clave} etiqueta="Horas de impresión al mes" unidad="h" valor={c.horasPorMes ?? 0} onCambio={set('horasPorMes')} />
        </div>
      </fieldset>
      <fieldset className="border-t border-[var(--line)] pt-4">
        <legend className="float-left mb-3 w-full text-sm font-bold">Tu trabajo y tu precio</legend>
        <div className="clear-both grid grid-cols-2 items-end gap-3 sm:grid-cols-3">
          <CampoNumero etiqueta="Tu tarifa por hora" unidad="$/hr" dinero valor={c.tarifaHoraCents} onCambio={set('tarifaHoraCents')} />
          <CampoNumero etiqueta="Caja / empaque" unidad="$" dinero valor={c.empaqueCents} onCambio={set('empaqueCents')} />
          <CampoNumero etiqueta="Margen de ganancia" unidad="%" valor={c.margenPct} onCambio={set('margenPct')} />
          <CampoNumero etiqueta="IVA" unidad="%" valor={c.ivaPct} onCambio={set('ivaPct')} />
        </div>
      </fieldset>
      {!inicial.horasPorMes && (
        <div role="status" className="flex flex-col gap-2 rounded-xl bg-amber-100 p-3 text-sm text-amber-900">
          <p>Los gastos fijos se cobran por pieza hasta que guardes tus horas de impresión al mes. Con ellas se reparten según lo que tarda cada pieza.</p>
          {sugerencia && (
            <button type="button" onClick={() => { set('horasPorMes')(sugerencia.horas); setClave((k) => k + 1) }} className="min-h-11 self-start rounded-xl border border-amber-900/30 bg-white px-4">
              Usar mi promedio: {sugerencia.horas} h {sugerencia.incompleto ? '(este mes, aún incompleto)' : `(${sugerencia.meses === 1 ? 'último mes' : `promedio de ${sugerencia.meses} meses`})`}
            </button>
          )}
        </div>
      )}
      <button className="min-h-11 rounded-xl bg-primary px-4 text-white disabled:opacity-50" disabled={estado === 'guardando'}>Guardar parámetros</button>
      {estado === 'ok' && <p role="status" className="text-sm text-green-800">Guardado.</p>}
      {estado === 'error' && <p role="alert" className="text-sm text-red-700">No se pudo guardar. Intenta de nuevo.</p>}
    </form>
  )
}
