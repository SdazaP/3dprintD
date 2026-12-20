import { collection, doc, increment, serverTimestamp, writeBatch } from 'firebase/firestore'
import type { Cotizacion } from '../cotizaciones/useCotizaciones'
import { db } from '../firebase'
import type { Filamento } from '../filamentos/tipos'
import { saved } from '../lib/saved'
import { armarPieza, type Uso } from './armarPieza'

// Un solo lote: descuenta el filamento (con incremento, para que sumen bien cambios de dos dispositivos), crea la pieza y marca la cotización.
// Funciona sin conexión: se valida contra lo que la app ya tiene y se sube al volver la señal.
// shortcut: sin transacción, dos socios que fabriquen la misma cotización a la vez y sin conexión la duplicarían; avisar si pasa en la práctica.
export async function fabricar(negocioId: string, cot: Cotizacion, usos: Uso[], uid: string, filamentos: Filamento[]) {
  if (cot.estado !== 'cotizada') throw new Error('Esta cotización ya se fabricó o cambió.')
  const { pieza, descuentos } = armarPieza(cot, usos, new Map(filamentos.map((f) => [f.id, f])))
  const base = ['negocios', negocioId] as const
  const batch = writeBatch(db)
  for (const [id, g] of descuentos) batch.update(doc(db, ...base, 'filamentos', id), { restanteGramos: increment(-g) })
  const piezaRef = doc(collection(db, ...base, 'piezas'))
  batch.set(piezaRef, { ...pieza, uid, creado: serverTimestamp() })
  batch.update(doc(db, ...base, 'cotizaciones', cot.id), { estado: 'fabricada', piezaId: piezaRef.id })
  await saved(batch.commit())
}
