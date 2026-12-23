import { collection, doc, onSnapshot, serverTimestamp, Timestamp, writeBatch } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db } from '../firebase'
import { saved } from '../lib/saved'
import { useNegocio } from '../negocio/context'

export const TIPOS = { entrada: 'Entrada', gasto: 'Gasto', retiro: 'Retiro', traspaso: 'Traspaso' } as const
export type TipoMovimiento = keyof typeof TIPOS

export type DatosMovimiento = {
  tipo: TipoMovimiento
  cuentaId: string // de dónde sale; en una entrada, a dónde llega
  destinoId?: string // solo en un traspaso
  montoCents: number // siempre positivo; el signo lo da el tipo
  fecha: string // AAAA-MM-DD
  concepto: string
}
export type Movimiento = DatosMovimiento & { id: string; uid?: string; creado: Date }

export function armarMovimiento({ tipo, cuentaId, destinoId, montoCents, fecha, concepto }: DatosMovimiento): DatosMovimiento {
  if (!Number.isInteger(montoCents) || montoCents <= 0) throw new Error('Escribe el monto.')
  if (!fecha) throw new Error('Elige la fecha.')
  if (tipo === 'traspaso') {
    if (!destinoId || destinoId === cuentaId) throw new Error('Elige a qué cuenta pasa el dinero.')
    return { tipo, cuentaId, destinoId, montoCents, fecha, concepto: concepto.trim() }
  }
  if (!concepto.trim()) throw new Error('Escribe el concepto.')
  return { tipo, cuentaId, montoCents, fecha, concepto: concepto.trim() }
}

export async function registrarMovimiento(negocioId: string, d: DatosMovimiento, uid: string) {
  const mov = armarMovimiento(d)
  const batch = writeBatch(db)
  batch.set(doc(collection(db, 'negocios', negocioId, 'movimientos')), { ...mov, uid, creado: serverTimestamp() })
  await saved(batch.commit())
}

// Solo los vigentes: uno archivado deja de contar en el saldo
export function useMovimientos() {
  const { id } = useNegocio()
  const [lista, setLista] = useState<Movimiento[] | undefined>()
  useEffect(
    () =>
      onSnapshot(collection(db, 'negocios', id, 'movimientos'), (s) =>
        setLista(
          s.docs
            .map((d) => {
              const x = d.data({ serverTimestamps: 'estimate' })
              return { ...x, id: d.id, creado: (x.creado as Timestamp).toDate() } as Movimiento & { eliminado?: boolean }
            })
            .filter((m) => !m.eliminado),
        ),
      ),
    [id],
  )
  return lista
}
