import { collection, onSnapshot, Timestamp } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db } from '../firebase'
import type { Desglose, EntradaCotizacion } from '../lib/cotizador'
import { useNegocio } from '../negocio/context'

export type Cotizacion = {
  id: string
  proyecto: string
  cliente: string
  entrada: EntradaCotizacion
  desglose: Desglose
  piezas: number
  estado: string
  figuras?: { figuraId: string; nombre: string; cantidad: number }[] // desde T29; las de uso interno no llevan
  mayoreo?: { porPlaca: number } | null // varias piezas por placa; entrada se guarda por pieza (null al quitarlo)
  usoInterno?: boolean // herramienta para el taller: se fabrica pero no se vende
  piezaId?: string // la última pieza fabricada a partir de esta cotización (desde T31 puede haber varias)
  apartadas?: Record<string, number> // unidades fabricadas para el cliente, por figuraId, aún sin vender
  liberadas?: Record<string, number> // apartadas que pasaron a existencias porque el cliente no las compró
  creado: Date
}

// Solo las activas; las archivadas quedan en la base y en la auditoría
export function useCotizaciones() {
  const { id } = useNegocio()
  const [lista, setLista] = useState<Cotizacion[] | undefined>()
  useEffect(
    () =>
      onSnapshot(collection(db, 'negocios', id, 'cotizaciones'), (s) =>
        setLista(
          s.docs
            .map((d) => {
              const x = d.data({ serverTimestamps: 'estimate' })
              return { ...x, id: d.id, creado: (x.creado as Timestamp).toDate() } as Cotizacion & { eliminado?: boolean }
            })
            .filter((c) => !c.eliminado)
            .sort((a, b) => b.creado.getTime() - a.creado.getTime()),
        ),
      ),
    [id],
  )
  return lista
}
