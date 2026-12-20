import { collection, deleteField, doc, serverTimestamp, writeBatch } from 'firebase/firestore'
import { armarArchivado, type Actor } from '../auditoria/archivar'
import { db } from '../firebase'
import { saved } from '../lib/saved'

// Anular = archivar la venta (queda en la base y en la auditoría) y devolver la pieza a "por vender", en un solo lote.
export async function anularVenta(negocioId: string, piezaId: string, ventaId: string, antes: Record<string, unknown>, motivo: string, actor: Actor) {
  const { patch, auditoria } = armarArchivado('ventas', ventaId, antes, motivo, actor)
  const base = ['negocios', negocioId] as const
  const batch = writeBatch(db)
  batch.update(doc(db, ...base, 'ventas', ventaId), { ...patch, eliminadoEn: serverTimestamp() })
  batch.update(doc(db, ...base, 'piezas', piezaId), { estado: 'fabricada', ventaId: deleteField(), netoCents: deleteField(), gananciaRealCents: deleteField() })
  batch.set(doc(collection(db, ...base, 'auditoria')), { ...auditoria, accion: 'anular_venta', piezaId, fecha: serverTimestamp() })
  await saved(batch.commit())
}
