import { collection, onSnapshot, Timestamp } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db } from '../firebase'
import { useNegocio } from '../negocio/context'

export type Venta = {
  id: string
  piezaId?: string // ventas por lote (antes de la Fase 10)
  lineas?: { figuraId: string; nombre: string; cantidad: number; precioUnitCents: number; costoUnitCents: number; cotizacionId?: string }[] // punto de venta
  proyecto: string
  cliente?: string
  fecha: string
  cobradoCents: number
  netoCents: number
  incluyeIva?: boolean
  ivaPct?: number
  costoRealCents?: number
  gananciaRealCents: number
  cuentaId?: string // a qué cuenta entró lo cobrado; sin valor, a Efectivo
  uid?: string
  creado: Date
  duplicadoRevisado?: boolean
}

// Solo las vigentes: una venta anulada queda archivada (eliminado) y no cuenta en el balance
export function useVentas() {
  const { id } = useNegocio()
  const [lista, setLista] = useState<Venta[] | undefined>()
  useEffect(
    () =>
      onSnapshot(collection(db, 'negocios', id, 'ventas'), (s) =>
        setLista(
          s.docs
            .map((d) => {
              const x = d.data({ serverTimestamps: 'estimate' })
              return { ...x, id: d.id, creado: (x.creado as Timestamp).toDate() } as Venta & { eliminado?: boolean }
            })
            .filter((v) => !v.eliminado)
            .sort((a, b) => a.creado.getTime() - b.creado.getTime()),
        ),
      ),
    [id],
  )
  return lista
}
