import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore'
import { db } from '../firebase'
import { saved } from '../lib/saved'
import { calcularVenta, type Pieza } from './tipos'

export type DatosVenta = { cobradoCents: number; incluyeIva: boolean; ivaPct: number; fecha: string; cliente: string }

// Un solo lote: crea la venta y marca la pieza como vendida. Funciona sin conexión.
// shortcut: sin transacción, dos socios que vendan la misma pieza a la vez y sin conexión la duplicarían.
export async function vender(negocioId: string, pieza: Pieza, v: DatosVenta, uid: string) {
  if (pieza.estado !== 'fabricada') throw new Error('Esta pieza ya se vendió o cambió.')
  const base = ['negocios', negocioId] as const
  const ventaRef = doc(collection(db, ...base, 'ventas'))
  const calculo = calcularVenta(v.cobradoCents, v.incluyeIva, v.ivaPct, pieza.costoRealCents)
  const batch = writeBatch(db)
  batch.set(ventaRef, {
    piezaId: pieza.id,
    proyecto: pieza.proyecto,
    cliente: v.cliente,
    fecha: v.fecha,
    cobradoCents: v.cobradoCents,
    incluyeIva: v.incluyeIva,
    ivaPct: v.ivaPct,
    costoRealCents: pieza.costoRealCents,
    ...calculo,
    uid,
    creado: serverTimestamp(),
  })
  // Copia de la ganancia real en la pieza para listarla sin leer las ventas
  batch.update(doc(db, ...base, 'piezas', pieza.id), { estado: 'vendida', ventaId: ventaRef.id, ...calculo })
  await saved(batch.commit())
}
