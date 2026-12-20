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
import TituloPagina from '../layout/TituloPagina'
import { useInversiones } from './useInversiones'

const hoy = () => new Date().toLocaleDateString('en-CA') // AAAA-MM-DD en hora local

export default function InversionesPage() {
  const lista = useInversiones()
  const { id } = useNegocio()
  const user = useAuth()!
  const [aArchivar, setAArchivar] = useState<Inversion | null>(null)
  const [error, setError] = useState('')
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

  return (
    <div className="flex flex-col gap-4 pb-10">
      <TituloPagina titulo="Inversiones" subtitulo="Todo lo que pusiste en el negocio: impresora, equipo y filamento." />
      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-medium text-zinc-600">Total invertido</h2>
        <p className="numeral text-[2.25rem]" data-testid="total-invertido">{formatMXN(total)}</p>
        <ul className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 text-sm text-zinc-600 sm:grid-cols-4">
          {(Object.keys(CATEGORIAS) as Categoria[]).map((c) => (
            <li key={c} className="flex flex-col"><span>{CATEGORIAS[c]}</span><span className="text-base font-semibold tabular-nums text-[var(--ink)]">{formatMXN(porCategoria[c])}</span></li>
          ))}
        </ul>
        {lista.length === 0 && <p className="text-sm text-zinc-600">Aún no hay inversiones. Agrega tu impresora para empezar.</p>}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <ul className="mt-3 flex flex-col">
          {lista.map((i) => (
            <li key={i.id} className="flex items-center justify-between gap-3 border-t border-zinc-200 py-2 text-sm first:border-t-0">
              <div>
                <p className="font-medium">{i.concepto}</p>
                <p className="text-zinc-600">{CATEGORIAS[i.categoria]} · {i.fecha || 'sin fecha'}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-semibold tabular-nums">{formatMXN(i.montoCents)}</span>
                <button type="button" onClick={() => setAArchivar(i)} className="min-h-11 rounded-full px-3 text-zinc-600 underline hover:text-red-700" aria-label={`Archivar ${i.concepto}`}>Archivar</button>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <Formulario />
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
    <form onSubmit={guardar} className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">Agregar inversión</h2>
      <div className="grid grid-cols-2 gap-3">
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
