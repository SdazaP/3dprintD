import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore'
import { db } from '../firebase'
import { saved } from '../lib/saved'

export type Actor = { uid: string; email: string | null }

// Nada se borra: la entidad queda marcada y se escribe un registro de auditoría en el mismo lote.
// Las reglas de Firestore prohíben `delete` y la edición de auditoria/.
export function armarArchivado(coleccion: string, id: string, antes: Record<string, unknown>, motivo: string, actor: Actor) {
  const motivoLimpio = motivo.trim()
  if (!motivoLimpio) throw new Error('El motivo es obligatorio')
  return {
    patch: { eliminado: true, eliminadoPor: actor.uid, eliminadoMotivo: motivoLimpio },
    auditoria: { accion: 'archivar', coleccion, entidadId: id, antes, motivo: motivoLimpio, uid: actor.uid, email: actor.email },
  }
}

export async function archivar(negocioId: string, coleccion: string, id: string, antes: Record<string, unknown>, motivo: string, actor: Actor) {
  const { patch, auditoria } = armarArchivado(coleccion, id, antes, motivo, actor)
  const batch = writeBatch(db)
  batch.update(doc(db, 'negocios', negocioId, coleccion, id), { ...patch, eliminadoEn: serverTimestamp() })
  batch.set(doc(collection(db, 'negocios', negocioId, 'auditoria')), { ...auditoria, fecha: serverTimestamp() })
  await saved(batch.commit())
}
