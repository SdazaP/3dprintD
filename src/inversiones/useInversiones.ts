import { collection, onSnapshot } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db } from '../firebase'
import { useNegocio } from '../negocio/context'
import type { Inversion } from './tipos'

// Solo las activas; las archivadas siguen en la base y en la auditoría
export function useInversiones() {
  const { id } = useNegocio()
  const [lista, setLista] = useState<Inversion[] | undefined>()
  useEffect(
    () =>
      onSnapshot(collection(db, 'negocios', id, 'inversiones'), (s) =>
        setLista(
          s.docs
            .map((d) => ({ id: d.id, ...d.data(), fecha: d.data().fecha ?? '' }) as Inversion & { eliminado?: boolean }) // sin fecha: carretes antiguos editados
            .filter((i) => !i.eliminado)
            .sort((a, b) => b.fecha.localeCompare(a.fecha)),
        ),
      ),
    [id],
  )
  return lista
}
