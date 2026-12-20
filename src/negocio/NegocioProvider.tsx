import { addDoc, collection, onSnapshot, query, serverTimestamp, where } from 'firebase/firestore'
import { useEffect, useState, type ReactNode } from 'react'
import { useAuth } from '../auth/context'
import { db } from '../firebase'
import PantallaAcceso from '../layout/PantallaAcceso'
import { NegocioContext, type Negocio } from './context'

// Cada usuario pertenece a un negocio. Sin negocio: crea el suyo, o pasa su uid al dueño para que lo agregue.
export default function NegocioProvider({ children }: { children: ReactNode }) {
  const user = useAuth()!
  const [negocio, setNegocio] = useState<Negocio | null | undefined>(undefined)
  const [error, setError] = useState(false)

  useEffect(() => {
    const q = query(collection(db, 'negocios'), where('miembroUids', 'array-contains', user.uid))
    return onSnapshot(
      q,
      (snap) => {
        const d = snap.docs[0]
        setNegocio(d ? ({ id: d.id, ...d.data() } as Negocio) : null)
      },
      () => setError(true),
    )
  }, [user.uid])

  if (error) return <p role="alert" className="p-6 text-red-700">No se pudo cargar tu negocio. Recarga la página.</p>
  if (negocio === undefined) return null
  if (negocio === null) return <CrearNegocio uid={user.uid} />
  return <NegocioContext value={negocio}>{children}</NegocioContext>
}

function CrearNegocio({ uid }: { uid: string }) {
  const [nombre, setNombre] = useState('')
  const [guardando, setGuardando] = useState(false)

  async function crear(e: React.FormEvent) {
    e.preventDefault()
    if (!nombre.trim()) return
    setGuardando(true)
    await addDoc(collection(db, 'negocios'), { nombre: nombre.trim(), propietarioUid: uid, miembroUids: [uid], creado: serverTimestamp() })
  }

  return (
    <PantallaAcceso>
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Crea tu negocio</h2>
        <p className="mt-2 text-zinc-600">Ponle nombre; es el que verán tú y tu socio arriba de la app.</p>
      </div>
      <form onSubmit={crear} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Nombre del negocio
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} className="min-h-12 rounded-xl border border-zinc-300 px-4 font-normal" />
        </label>
        <button disabled={guardando || !nombre.trim()} className="min-h-12 rounded-full bg-primary px-7 disabled:opacity-50">
          Crear negocio
        </button>
      </form>
      <div className="rounded-xl bg-[var(--raised)] p-4 text-sm text-zinc-600">
        <p className="font-semibold text-[var(--ink)]">¿Tu socio ya lo creó?</p>
        <p className="mt-1">Pásale este código para que te agregue:</p>
        <code className="mt-2 block break-all rounded-lg bg-[var(--track)] px-2 py-1.5 font-mono text-xs text-[var(--ink)] select-all">{uid}</code>
      </div>
    </PantallaAcceso>
  )
}
