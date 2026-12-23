import { addDoc, collection, serverTimestamp } from 'firebase/firestore'
import { useState } from 'react'
import { useAuth } from '../auth/context'
import { archivar } from '../auditoria/archivar'
import ConfirmarArchivado from '../auditoria/ConfirmarArchivado'
import CampoNumero from '../config/CampoNumero'
import { db } from '../firebase'
import { formatMXN } from '../lib/money'
import { saved } from '../lib/saved'
import { useNegocio } from '../negocio/context'
import { CATEGORIAS, totalesInversion, type Categoria, type Inversion } from './tipos'
import Icono from '../layout/Icono'
import TituloPagina from '../layout/TituloPagina'
import { useInversiones } from './useInversiones'

const hoy = () => new Date().toLocaleDateString('en-CA') // AAAA-MM-DD en hora local

export default function InversionesPage() {
  const lista = useInversiones()
  const { id } = useNegocio()
  const user = useAuth()!
  const [aArchivar, setAArchivar] = useState<Inversion | null>(null)
  const [error, setError] = useState('')
  const [filtro, setFiltro] = useState<Categoria | 'todas'>('todas')
  if (!lista) return null
  const { total, porCategoria } = totalesInversion(lista)

  async function confirmar(motivo: string) {
    if (!aArchivar) return
    setError('')
    try {
      const { id: iid, ...antes } = aArchivar
      await archivar(id, 'inversiones', iid, antes, motivo, { uid: user.uid, email: user.email })
      setAArchivar(null)
    } catch {
      setError('No se pudo archivar. Intenta de nuevo.')
    }
  }

  const categorias = Object.keys(CATEGORIAS) as Categoria[]
  const vistas = filtro === 'todas' ? lista : lista.filter((i) => i.categoria === filtro)

  return (
    <div className="pb-10">
      <TituloPagina titulo="Inversiones" subtitulo="Todo lo que pusiste en el negocio: impresora, equipo y filamento.">
        <a href="#inversion" className="flex min-h-12 items-center gap-2 rounded-full bg-primary px-5 text-sm lg:hidden"><Icono nombre="mas" className="size-4" />Nueva inversión</a>
      </TituloPagina>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <section aria-labelledby="total" className="tarjeta-oscura flex flex-col gap-4 rounded-2xl p-6">
            <div>
              <h2 id="total" className="mudo !text-sm !font-medium">Total invertido</h2>
              <p className="numeral text-[2.75rem]" data-testid="total-invertido">{formatMXN(total)}</p>
            </div>
            <ul className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
              {categorias.map((c) => (
                <li key={c} className="flex flex-col"><span className="mudo">{CATEGORIAS[c]}</span><span className="text-lg font-bold tabular-nums">{formatMXN(porCategoria[c])}</span></li>
              ))}
            </ul>
          </section>
          <div role="group" aria-label="Categoría" className="flex flex-wrap gap-2">
            {(['todas', ...categorias] as const).map((c) => (
              <button key={c} type="button" className="chip" aria-pressed={filtro === c} onClick={() => setFiltro(c)}>{c === 'todas' ? 'Todas' : CATEGORIAS[c]} <span className="cuenta">{c === 'todas' ? lista.length : lista.filter((i) => i.categoria === c).length}</span></button>
            ))}
          </div>
          {vistas.length === 0 && <p className="rounded-2xl bg-white p-5 text-sm text-zinc-600">{lista.length === 0 ? 'Aún no hay inversiones. Agrega tu impresora para empezar.' : 'No hay inversiones en esta categoría.'}</p>}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          {vistas.length > 0 && <ul className="flex flex-col rounded-3xl bg-white px-5 py-2">
            {vistas.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-3 border-t border-zinc-200 py-2 text-sm first:border-t-0">
                <div className="min-w-0">
                  <p className="text-[0.9375rem] font-bold">{i.concepto}</p>
                  <p className="text-zinc-600">{CATEGORIAS[i.categoria]} · {i.fecha ? i.fecha.split('-').reverse().join('/') : 'sin fecha'}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end sm:flex-row sm:items-center sm:gap-3">
                  <span className="text-base font-extrabold tabular-nums">{formatMXN(i.montoCents)}</span>
                  <button type="button" onClick={() => setAArchivar(i)} className="-mr-3 min-h-11 rounded-full px-3 text-zinc-600 underline hover:text-red-700" aria-label={`Archivar ${i.concepto}`}>Archivar</button>
                </div>
              </li>
            ))}
          </ul>}
        </div>
        <Formulario />
      </div>
      {aArchivar && <ConfirmarArchivado titulo={`¿Archivar la inversión "${aArchivar.concepto}"?`} onConfirmar={confirmar} onCancelar={() => setAArchivar(null)} />}
    </div>
  )
}

function Formulario() {
  const { id } = useNegocio()
  const user = useAuth()!
  const [f, setF] = useState({ concepto: '', categoria: 'impresora' as Categoria, montoCents: 0, fecha: hoy() })
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [key, setKey] = useState(0)
  const valido = f.concepto.trim() && f.montoCents > 0 && f.fecha

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    if (!valido) return
    setGuardando(true)
    setError('')
    try {
      await saved(addDoc(collection(db, 'negocios', id, 'inversiones'), { ...f, concepto: f.concepto.trim(), uid: user.uid, creado: serverTimestamp() }))
      setF({ concepto: '', categoria: f.categoria, montoCents: 0, fecha: hoy() })
      setKey((k) => k + 1) // reinicia el campo de monto
    } catch {
      setError('No se pudo guardar. Intenta de nuevo.')
    } finally {
      setGuardando(false)
    }
  }

  const campo = 'min-h-11 rounded-xl border border-zinc-300 bg-white px-3 text-base'
  return (
    <form id="inversion" onSubmit={guardar} className="flex scroll-mt-3 flex-col gap-3 rounded-3xl bg-white p-5 lg:sticky lg:top-4">
      <h2 className="text-lg font-semibold">Agregar inversión</h2>
      <div className="grid grid-cols-2 items-end gap-3">
        <label className="col-span-2 flex flex-col gap-1 text-sm">Concepto<input value={f.concepto} onChange={(e) => setF({ ...f, concepto: e.target.value })} className={campo} /></label>
        <label className="flex flex-col gap-1 text-sm">Categoría
          <select value={f.categoria} onChange={(e) => setF({ ...f, categoria: e.target.value as Categoria })} className={campo}>
            {(Object.keys(CATEGORIAS) as Categoria[]).map((c) => <option key={c} value={c}>{CATEGORIAS[c]}</option>)}
          </select>
        </label>
        <CampoNumero key={key} etiqueta="Monto" unidad="$" dinero valor={f.montoCents} onCambio={(v) => setF((p) => ({ ...p, montoCents: v }))} />
        <label className="flex flex-col gap-1 text-sm">Fecha<input type="date" value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} className={campo} /></label>
      </div>
      <p className="text-xs text-zinc-500">La impresora de Configuración y los carretes de Filamentos se registran solos; aquí agrega lo demás (otra impresora, herramientas, etc.).</p>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button disabled={!valido || guardando} className="min-h-11 rounded-xl bg-primary px-4 text-white disabled:opacity-50">Agregar inversión</button>
    </form>
  )
}
