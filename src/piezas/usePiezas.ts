import { collection, onSnapshot, Timestamp } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db } from '../firebase'
import { useNegocio } from '../negocio/context'
import type { Pieza } from './tipos'

// Solo las activas; las archivadas siguen en la base y en la auditoría
export function usePiezas() {
  const { id } = useNegocio()
  const [lista, setLista] = useState<Pieza[] | undefined>()
  useEffect(
    () =>
      onSnapshot(collection(db, 'negocios', id, 'piezas'), (s) =>
        setLista(
          s.docs
            .map((d) => {
              const x = d.data({ serverTimestamps: 'estimate' })
              return { ...x, id: d.id, creado: (x.creado as Timestamp).toDate() } as Pieza & { eliminado?: boolean }
            })
            .filter((p) => !p.eliminado)
            .sort((a, b) => b.creado.getTime() - a.creado.getTime()),
        ),
      ),
    [id],
  )
  return lista
}
