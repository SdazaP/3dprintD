import { collection, onSnapshot } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db } from '../firebase'
import { useNegocio } from '../negocio/context'
import type { Filamento } from './tipos'

// Solo los activos: los archivados siguen en la base (y en la auditoría) pero no se listan.
// conArchivados: para mostrar el carrete de una pieza aunque ya se haya terminado y archivado.
export function useFilamentos(conArchivados = false) {
  const { id } = useNegocio()
  const [lista, setLista] = useState<Filamento[] | undefined>()
  useEffect(
    () =>
      onSnapshot(collection(db, 'negocios', id, 'filamentos'), (s) =>
        setLista(
          s.docs
            .map((d) => ({ id: d.id, ...d.data() }) as Filamento & { eliminado?: boolean })
            .filter((f) => conArchivados || !f.eliminado)
            .sort((a, b) => a.marca.localeCompare(b.marca) || a.color.localeCompare(b.color)),
        ),
      ),
    [id, conArchivados],
  )
  return lista
}
