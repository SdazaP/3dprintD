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

  return (
    <div className="flex flex-col gap-4 pb-10">
      <TituloPagina titulo="Filamentos" subtitulo="Tus carretes y cuánto queda de cada uno." />
      <section className="flex flex-col gap-2">
        <h2 className="text-base font-semibold">Inventario ({lista.length})</h2>
        {lista.length === 0 && <p className="text-sm text-zinc-600">Aún no hay carretes. Agrega el primero abajo; cada carrete también se registra como inversión.</p>}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <ul className="flex flex-col">
          {lista.map((f) => (
            <li key={f.id} className="flex flex-col gap-2 border-t border-zinc-200 py-3 first:border-t-0">
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-medium">{nombreFilamento(f)}</p>
                <p className="text-sm tabular-nums text-zinc-600">
                  <strong className={`text-base font-semibold text-[var(--ink)]`}>{f.restanteGramos} g</strong> de {f.carreteGramos} g
                </p>
              </div>
              <div role="img" aria-label={`Quedan ${f.restanteGramos} de ${f.carreteGramos} gramos`} className="h-2 overflow-hidden rounded-full bg-zinc-200">
                <div className="h-full rounded-full" style={{ width: `${f.carreteGramos > 0 ? Math.min(100, (f.restanteGramos / f.carreteGramos) * 100) : 0}%`, background: pocoFilamento(f) ? 'var(--neg)' : 'var(--green)' }} />
              </div>
              <div className="flex items-center justify-between gap-3 text-sm text-zinc-600">
                <span>
                  {formatMXN(f.costoCents)}
                  {pocoFilamento(f) && <span className="pill ml-2 bg-amber-100 !text-xs text-amber-900">Poco filamento</span>}
                </span>
                <span className="flex gap-1">
                  <button type="button" onClick={() => setEditando(f)} className="min-h-11 rounded-full px-3 underline" aria-label={`Editar ${nombreFilamento(f)}`}>Editar</button>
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
      {aArchivar && (
        <ConfirmarArchivado titulo={`¿Archivar ${nombreFilamento(aArchivar)}?`} onConfirmar={confirmar} onCancelar={() => setAArchivar(null)} />
      )}
    </div>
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
    <form onSubmit={guardar} className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{nuevo ? 'Agregar carrete' : 'Editar carrete'}</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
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
