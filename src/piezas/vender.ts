import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore'
import type { Actor } from '../auditoria/archivar'
import { db } from '../firebase'
import { saved } from '../lib/saved'
import { calcularVenta, type Pieza } from './tipos'
import type { Venta } from './useVentas'

export type DatosVenta = { cobradoCents: number; incluyeIva: boolean; ivaPct: number; fecha: string; cliente: string; cuentaId: string }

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
    cuentaId: v.cuentaId,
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

// Corrige una venta por lote: venta, copia de la ganancia en la pieza y versión anterior en auditoría, en un solo lote
export async function editarVentaLote(negocioId: string, pieza: Pieza, venta: Venta, v: DatosVenta, actor: Actor) {
  const { id, creado, ...antes } = venta
  const calculo = calcularVenta(v.cobradoCents, v.incluyeIva, v.ivaPct, venta.costoRealCents ?? pieza.costoRealCents)
  const despues = { ...v, ...calculo }
  const base = ['negocios', negocioId] as const
  const batch = writeBatch(db)
  batch.update(doc(db, ...base, 'ventas', id), { ...despues, editado: serverTimestamp() })
  batch.update(doc(db, ...base, 'piezas', pieza.id), calculo)
  batch.set(doc(collection(db, ...base, 'auditoria')), { accion: 'editar', coleccion: 'ventas', entidadId: id, antes: { ...antes, creado: creado.toISOString() }, despues, uid: actor.uid, email: actor.email, fecha: serverTimestamp() })
  await saved(batch.commit())
}
