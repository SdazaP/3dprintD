import { collection, doc, increment, serverTimestamp, writeBatch } from 'firebase/firestore'
import type { Actor } from '../auditoria/archivar'
import { db } from '../firebase'
import { saved } from '../lib/saved'
import type { Cotizacion } from './useCotizaciones'

// Valida cuántas unidades apartadas de cada figura pasan a existencias (no más de lo apartado) y arma el registro de auditoría
export function armarLiberacion(cot: Pick<Cotizacion, 'id' | 'apartadas'>, cantidades: Record<string, number>, motivo: string, actor: Actor) {
  const m = motivo.trim()
  if (!m) throw new Error('El motivo es obligatorio.')
  const lineas = Object.entries(cantidades).filter(([, n]) => n !== 0)
  for (const [id, n] of lineas) {
    if (!Number.isInteger(n) || n < 0) throw new Error('Las unidades van en números enteros.')
    if (n > (cot.apartadas?.[id] ?? 0)) throw new Error('No se puede liberar más de lo apartado.')
  }
  if (lineas.length === 0) throw new Error('Libera al menos una unidad.')
  return { lineas, auditoria: { accion: 'liberar_apartadas', coleccion: 'cotizaciones', entidadId: cot.id, cantidades: Object.fromEntries(lineas), motivo: m, uid: actor.uid, email: actor.email } }
}

// Un lote: baja lo apartado de la cotización, sube las existencias de cada figura y deja el registro
export async function liberarApartadas(negocioId: string, cot: Pick<Cotizacion, 'id' | 'apartadas'>, cantidades: Record<string, number>, motivo: string, actor: Actor) {
  const { lineas, auditoria } = armarLiberacion(cot, cantidades, motivo, actor)
  const base = ['negocios', negocioId] as const
  const batch = writeBatch(db)
  const cambios: Record<string, unknown> = {}
  for (const [id, n] of lineas) {
    cambios[`apartadas.${id}`] = increment(-n)
    cambios[`liberadas.${id}`] = increment(n)
    batch.set(doc(db, ...base, 'figuras', id), { existencias: increment(n) }, { merge: true })
  }
  batch.update(doc(db, ...base, 'cotizaciones', cot.id), cambios)
  batch.set(doc(collection(db, ...base, 'auditoria')), { ...auditoria, fecha: serverTimestamp() })
  await saved(batch.commit())
}
