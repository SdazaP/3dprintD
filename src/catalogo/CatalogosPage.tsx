import { useState } from 'react'
import { useAuth } from '../auth/context'
import { archivar } from '../auditoria/archivar'
import ConfirmarArchivado from '../auditoria/ConfirmarArchivado'
import TituloPagina from '../layout/TituloPagina'
import { useNegocio } from '../negocio/context'
import { agregarACatalogo, buscarOpcion, renombrarEnCatalogo, useCatalogo, type ColeccionCatalogo, type Opcion } from './useCatalogo'

const SECCIONES: [ColeccionCatalogo, string, string][] = [
  ['marcas', 'Marcas', 'marca'],
  ['materiales', 'Materiales', 'material'],
  ['clientes', 'Clientes', 'cliente'],
]

export default function CatalogosPage() {
  return (
    <div className="flex flex-col gap-4 pb-10">
      <TituloPagina titulo="Catálogos" subtitulo="Las opciones de las listas de marca, material y cliente." />
      <p className="text-sm text-zinc-600">Renombrar cambia la opción para lo que captures después. Los carretes, cotizaciones y ventas ya guardados conservan el nombre con que se registraron.</p>
      <div className="grid items-start gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {SECCIONES.map(([col, titulo, singular]) => <Seccion key={col} col={col} titulo={titulo} singular={singular} />)}
      </div>
    </div>
  )
}

const campo = 'min-h-11 min-w-0 flex-1 rounded-xl border border-zinc-300 bg-white px-3 text-base'

function Seccion({ col, titulo, singular }: { col: ColeccionCatalogo; titulo: string; singular: string }) {
  const { id } = useNegocio()
  const user = useAuth()!
  const cat = useCatalogo(col)
  const [nuevo, setNuevo] = useState('')
  const [editando, setEditando] = useState<{ o: Opcion; nombre: string } | null>(null)
  const [aArchivar, setAArchivar] = useState<Opcion | null>(null)
  const [error, setError] = useState('')
  if (!cat) return null
  const actor = { uid: user.uid, email: user.email }

  // Un nombre igual a otra opción (sin contar mayúsculas ni acentos) se rechaza para no duplicar
  const repetida = (nombre: string, propia?: Opcion) => {
    const o = buscarOpcion(cat.activos, nombre)
    return o && o.id !== propia?.id ? o : undefined
  }

  async function intentar(fn: () => Promise<void>) {
    setError('')
    try {
      await fn()
    } catch (e) {
      setError(e instanceof Error && e.message.startsWith('Ya existe') ? e.message : 'No se pudo guardar. Intenta de nuevo.')
    }
  }

  const agregar = (e: React.FormEvent) => {
    e.preventDefault()
    return intentar(async () => {
      const r = repetida(nuevo)
      if (r) throw new Error(`Ya existe "${r.nombre}".`)
      await agregarACatalogo(id, col, [nuevo])
      setNuevo('')
    })
  }

  const renombrar = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editando) return
    return intentar(async () => {
      const r = repetida(editando.nombre, editando.o)
      if (r) throw new Error(`Ya existe "${r.nombre}".`)
      if (editando.nombre.trim() !== editando.o.nombre) await renombrarEnCatalogo(id, col, editando.o, editando.nombre, actor)
      setEditando(null)
    })
  }

  return (
    <section aria-labelledby={`cat-${col}`} className="flex min-w-0 flex-col gap-3 rounded-2xl bg-white p-5">
      <h2 id={`cat-${col}`} className="text-base font-semibold">{titulo} <span className="font-medium text-zinc-600">{cat.activos.length}</span></h2>
      <form onSubmit={agregar} className="flex gap-2">
        <input aria-label={`Agregar ${singular}`} placeholder={`Agregar ${singular}`} value={nuevo} onChange={(e) => setNuevo(e.target.value)} className={campo} />
        <button disabled={!nuevo.trim()} className="min-h-11 rounded-xl bg-primary px-4 text-white disabled:opacity-50">Agregar</button>
      </form>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {cat.activos.length === 0 && <p className="text-sm text-zinc-600">Aún no hay. Se llena sola al abrir su formulario, o agrega aquí.</p>}
      <ul className="flex flex-col">
        {cat.activos.map((o) => (
          <li key={o.id} className="fila flex min-h-12 items-center gap-2 py-1.5 text-sm">
            {editando?.o.id === o.id ? (
              <form onSubmit={renombrar} className="flex flex-1 flex-wrap items-center gap-2">
                <input aria-label={`Nuevo nombre de ${o.nombre}`} autoFocus value={editando.nombre} onChange={(e) => setEditando({ o, nombre: e.target.value })} onKeyDown={(e) => e.key === 'Escape' && setEditando(null)} className={campo} />
                <button className="min-h-11 rounded-xl bg-primary px-3 text-white">Guardar</button>
                <button type="button" onClick={() => setEditando(null)} className="min-h-11 rounded-xl border border-zinc-300 px-3">Cancelar</button>
              </form>
            ) : (
              <>
                <span className="min-w-0 flex-1 truncate font-medium">{o.nombre}</span>
                <button type="button" onClick={() => setEditando({ o, nombre: o.nombre })} aria-label={`Renombrar ${o.nombre}`} className="min-h-11 rounded-full px-2 text-zinc-600 underline">Renombrar</button>
                <button type="button" onClick={() => setAArchivar(o)} aria-label={`Archivar ${o.nombre}`} className="min-h-11 rounded-full px-2 text-zinc-600 underline hover:text-red-700">Archivar</button>
              </>
            )}
          </li>
        ))}
      </ul>
      {aArchivar && (
        <ConfirmarArchivado
          titulo={`¿Archivar "${aArchivar.nombre}"?`}
          onCancelar={() => setAArchivar(null)}
          onConfirmar={async (motivo) => {
            const o = aArchivar
            setAArchivar(null)
            await intentar(() => archivar(id, col, o.id, { nombre: o.nombre }, motivo, actor))
          }}
        />
      )}
    </section>
  )
}
