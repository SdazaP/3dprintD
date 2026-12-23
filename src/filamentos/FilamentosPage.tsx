import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore'
import { useState } from 'react'
import { useAuth } from '../auth/context'
import { archivar } from '../auditoria/archivar'
import ConfirmarArchivado from '../auditoria/ConfirmarArchivado'
import CampoNumero from '../config/CampoNumero'
import { db } from '../firebase'
import { idInversionFilamento } from '../inversiones/tipos'
import { formatMXN } from '../lib/money'
import { saved } from '../lib/saved'
import { useNegocio } from '../negocio/context'
import SelectCatalogo from '../catalogo/SelectCatalogo'
import { MATERIALES_INICIALES, useCatalogo, useLlenarCatalogo } from '../catalogo/useCatalogo'
import { nombreFilamento, pocoFilamento, type Filamento } from './tipos'
import Icono from '../layout/Icono'
import { limpiar } from '../lib/texto'
import TituloPagina from '../layout/TituloPagina'
import { useFilamentos } from './useFilamentos'

const VACIO = { marca: '', material: 'PLA', color: '', carreteGramos: 1000, costoCents: 0, restanteGramos: 1000 }

export default function FilamentosPage() {
  const lista = useFilamentos()
  const { id } = useNegocio()
  const user = useAuth()!
  const [editando, setEditando] = useState<Filamento | null>(null)
  const [formKey, setFormKey] = useState(0)
  const [aArchivar, setAArchivar] = useState<Filamento | null>(null)
  const [error, setError] = useState('')
  const [filtro, setFiltro] = useState<'todos' | 'pocos'>('todos')
  const [buscar, setBuscar] = useState('')

  if (!lista) return null

  async function confirmar(motivo: string) {
    if (!aArchivar) return
    setError('')
    try {
      const { id: fid, ...antes } = aArchivar
      await archivar(id, 'filamentos', fid, antes, motivo, { uid: user.uid, email: user.email })
      setAArchivar(null)
    } catch {
      setError('No se pudo archivar. Intenta de nuevo.')
    }
  }

  const pocos = lista.filter(pocoFilamento)
  const q = limpiar(buscar)
  const vistas = (filtro === 'pocos' ? pocos : lista).filter((f) => !q || limpiar(nombreFilamento(f)).includes(q))
  const irAlFormulario = () => document.getElementById('carrete')?.scrollIntoView?.({ block: 'start' })

  return (
    <div className="pb-10">
      <TituloPagina titulo="Filamentos" subtitulo="Tus carretes y cuánto queda de cada uno.">
        <button type="button" onClick={() => { setEditando(null); irAlFormulario() }} className="flex min-h-12 items-center gap-2 rounded-full bg-primary px-5 text-sm lg:hidden"><Icono nombre="mas" className="size-4" />Nuevo carrete</button>
      </TituloPagina>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="inventario" className="sin-tarjeta flex min-w-0 flex-col gap-4">
          <h2 id="inventario" className="sr-only">Inventario ({lista.length})</h2>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="chip" aria-pressed={filtro === 'todos'} onClick={() => setFiltro('todos')}>Todos <span className="cuenta">{lista.length}</span></button>
            <button type="button" className="chip" aria-pressed={filtro === 'pocos'} onClick={() => setFiltro('pocos')}>Por acabarse <span className="cuenta">{pocos.length}</span></button>
            <input type="search" aria-label="Buscar carrete" placeholder="Buscar marca, material o color…" value={buscar} onChange={(e) => setBuscar(e.target.value)} className="min-h-11 min-w-[12rem] flex-1 rounded-full border border-zinc-300 px-4 text-base sm:ml-auto sm:max-w-72" />
          </div>
          {lista.length === 0 && <p className="rounded-2xl bg-white p-5 text-sm text-zinc-600">Aún no hay carretes. Agrega el primero en el formulario; cada carrete también se registra como inversión.</p>}
          {lista.length > 0 && vistas.length === 0 && <p className="rounded-2xl bg-white p-5 text-sm text-zinc-600">Ningún carrete coincide.</p>}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(17rem,1fr))] gap-3">
            {vistas.map((f) => (
              <li key={f.id} className="flex flex-col gap-3 rounded-2xl bg-white p-4 pb-2">
                <div className="flex items-center gap-4">
                  <Carrete f={f} />
                  <div className="min-w-0">
                    <p className="font-bold leading-snug">{nombreFilamento(f)}</p>
                    <p className="mt-1 text-sm tabular-nums text-zinc-600"><strong className="text-2xl font-extrabold tracking-tight text-[var(--ink)]">{f.restanteGramos} g</strong> de {f.carreteGramos} g</p>
                    {pocoFilamento(f) && <span className="punto apartada mt-1">Poco filamento</span>}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-[var(--line)] pt-2 text-sm text-zinc-600">
                  <span className="tabular-nums">{formatMXN(f.costoCents)}</span>
                  <span className="flex gap-1">
                    <button type="button" onClick={() => { setEditando(f); irAlFormulario() }} className="min-h-11 rounded-full px-3 underline" aria-label={`Editar ${nombreFilamento(f)}`}>Editar</button>
                    <button type="button" onClick={() => setAArchivar(f)} className="min-h-11 rounded-full px-3 text-zinc-600 underline hover:text-red-700" aria-label={`Archivar ${nombreFilamento(f)}`}>Archivar</button>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
        <FormularioFilamento
          key={formKey + (editando?.id ?? '')}
          inicial={editando ?? { id: '', ...VACIO }}
          onListo={() => {
            setEditando(null)
            setFormKey((k) => k + 1)
          }}
        />
      </div>
      {aArchivar && (
        <ConfirmarArchivado titulo={`¿Archivar ${nombreFilamento(aArchivar)}?`} onConfirmar={confirmar} onCancelar={() => setAArchivar(null)} />
      )}
    </div>
  )
}

// El carrete visto de frente: el anillo es lo que queda
function Carrete({ f }: { f: Filamento }) {
  const c = 2 * Math.PI * 30
  const queda = f.carreteGramos > 0 ? Math.max(0, Math.min(1, f.restanteGramos / f.carreteGramos)) : 0
  return (
    <svg viewBox="0 0 80 80" role="img" aria-label={`Quedan ${f.restanteGramos} de ${f.carreteGramos} gramos`} className="size-20 shrink-0">
      <circle cx="40" cy="40" r="30" fill="none" stroke="var(--track)" strokeWidth="14" />
      {queda > 0 && <circle cx="40" cy="40" r="30" fill="none" stroke={pocoFilamento(f) ? '#d99a00' : 'var(--brand)'} strokeWidth="14" strokeDasharray={`${queda * c} ${c}`} transform="rotate(-90 40 40)" />}
      <text x="40" y="44.5" textAnchor="middle" fontSize="13" fontWeight="800" fill="var(--ink)">{Math.round(queda * 100)}%</text>
    </svg>
  )
}

function FormularioFilamento({ inicial, onListo }: { inicial: Filamento; onListo: () => void }) {
  const { id } = useNegocio()
  const lista = useFilamentos()
  const marcas = useCatalogo('marcas')
  const materiales = useCatalogo('materiales')
  useLlenarCatalogo('marcas', marcas, lista?.map((x) => x.marca))
  useLlenarCatalogo('materiales', materiales, lista && [...MATERIALES_INICIALES, ...lista.map((x) => x.material)])
  const [f, setF] = useState(inicial)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const nuevo = !inicial.id
  const texto = (k: 'color') => (e: React.ChangeEvent<HTMLInputElement>) => setF((p) => ({ ...p, [k]: e.target.value }))
  const valido = f.carreteGramos > 0 && f.restanteGramos >= 0 && f.restanteGramos <= f.carreteGramos && (f.marca.trim() || f.color.trim())

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    if (!valido) return
    setGuardando(true)
    setError('')
    const { id: fid, ...datos } = f
    try {
      // Filamento e inversión en un solo lote: el total invertido siempre cuadra con el inventario
      const batch = writeBatch(db)
      const ref = nuevo ? doc(collection(db, 'negocios', id, 'filamentos')) : doc(db, 'negocios', id, 'filamentos', fid)
      if (nuevo) batch.set(ref, { ...datos, creado: serverTimestamp() })
      else batch.update(ref, datos)
      if (datos.costoCents > 0) {
        batch.set(
          doc(db, 'negocios', id, 'inversiones', idInversionFilamento(ref.id)),
          { concepto: nombreFilamento(datos), categoria: 'filamento', montoCents: datos.costoCents, filamentoId: ref.id, ...(nuevo ? { fecha: new Date().toLocaleDateString('en-CA'), creado: serverTimestamp() } : {}) },
          { merge: true },
        )
      }
      await saved(batch.commit())
      onListo()
    } catch {
      setError('No se pudo guardar. Intenta de nuevo.')
    } finally {
      setGuardando(false)
    }
  }

  const campo = 'min-h-11 rounded-xl border border-zinc-300 bg-white px-3 text-base'
  return (
    <form id="carrete" onSubmit={guardar} className="flex scroll-mt-3 flex-col gap-3 rounded-3xl bg-white p-5 lg:sticky lg:top-4">
      <h2 className="text-lg font-semibold">{nuevo ? 'Agregar carrete' : 'Editar carrete'}</h2>
      <div className="grid grid-cols-2 items-end gap-3">
        <SelectCatalogo etiqueta="Marca" col="marcas" opciones={marcas?.activos ?? []} valor={f.marca} onCambio={(marca) => setF((p) => ({ ...p, marca }))} textoNuevo="+ Nueva marca…" />
        <SelectCatalogo etiqueta="Material" col="materiales" opciones={materiales?.activos ?? []} valor={f.material} onCambio={(material) => setF((p) => ({ ...p, material }))} textoNuevo="+ Nuevo material…" />
        <label className="flex flex-col gap-1 text-sm">Color<input value={f.color} onChange={texto('color')} className={campo} /></label>
        <CampoNumero etiqueta="Peso del carrete" unidad="g" valor={f.carreteGramos} onCambio={(v) => setF((p) => ({ ...p, carreteGramos: v, restanteGramos: nuevo ? v : p.restanteGramos }))} />
        <CampoNumero etiqueta="Costo" unidad="$" dinero valor={f.costoCents} onCambio={(v) => setF((p) => ({ ...p, costoCents: v }))} />
        <CampoNumero key={nuevo ? f.carreteGramos : 'r'} etiqueta="Restante" unidad="g" valor={f.restanteGramos} onCambio={(v) => setF((p) => ({ ...p, restanteGramos: v }))} />
      </div>
      {f.restanteGramos > f.carreteGramos && <p role="alert" className="text-sm text-red-700">El restante no puede superar el peso del carrete.</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button disabled={!valido || guardando} className="min-h-11 rounded-xl bg-primary px-4 text-white disabled:opacity-50">{nuevo ? 'Agregar' : 'Guardar cambios'}</button>
        {!nuevo && <button type="button" onClick={onListo} className="min-h-11 rounded-xl border border-zinc-300 px-4">Cancelar</button>}
      </div>
    </form>
  )
}
