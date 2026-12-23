import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore'
import type { Actor } from '../auditoria/archivar'
import { db } from '../firebase'
import { saved } from '../lib/saved'
import { guardarFiguraBase } from '../figuras/figuras'
import type { Cotizacion } from './useCotizaciones'

export type CambiosCotizacion = Pick<Cotizacion, 'proyecto' | 'cliente' | 'entrada' | 'desglose' | 'piezas' | 'usoInterno' | 'figuras' | 'mayoreo'>

// Solo se edita lo que no se ha fabricado: la pieza guarda costo y precio de la cotización.
// La versión anterior queda en auditoría, en el mismo lote que el cambio.
export function armarEdicion(cot: Cotizacion, actor: Actor) {
  if (cot.estado !== 'cotizada') throw new Error('Esta cotización ya se fabricó; ya no se puede editar.')
  const { id, creado, ...antes } = cot
  return { accion: 'editar', coleccion: 'cotizaciones', entidadId: id, antes: { ...antes, creado: creado.toISOString() }, uid: actor.uid, email: actor.email }
}

// shortcut: revisa el estado con lo que la app ya tiene, sin transacción (igual que fabricar); si un socio fabrica sin conexión a la vez, ganaría el último en subir.
// conBase: la cotización (ya editada) pasa a ser la base de su figura, en el mismo lote
export async function editarCotizacion(negocioId: string, cot: Cotizacion, cambios: CambiosCotizacion, actor: Actor, conBase = false) {
  const auditoria = armarEdicion(cot, actor)
  const batch = writeBatch(db)
  batch.update(doc(db, 'negocios', negocioId, 'cotizaciones', cot.id), { ...cambios, editadoPor: actor.uid, editadoEn: serverTimestamp() })
  batch.set(doc(collection(db, 'negocios', negocioId, 'auditoria')), { ...auditoria, fecha: serverTimestamp() })
  if (conBase) guardarFiguraBase(batch, negocioId, cambios.proyecto, cot.id, cambios)
  await saved(batch.commit())
}
