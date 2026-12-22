import { collection, doc, increment, serverTimestamp, writeBatch } from 'firebase/firestore'
import type { Cotizacion } from '../cotizaciones/useCotizaciones'
import { db } from '../firebase'
import type { Filamento } from '../filamentos/tipos'
import { saved } from '../lib/saved'
import { armarPieza, type Unidad, type Uso } from './armarPieza'

// Un solo lote: descuenta el filamento (con incremento, para que sumen bien cambios de dos dispositivos), crea la pieza y marca la cotización.
// Una cotización se fabrica las veces que haga falta: cada vez suma a existencias de sus figuras, o las aparta si tiene cliente.
// Funciona sin conexión: se valida contra lo que la app ya tiene y se sube al volver la señal.
export async function fabricar(negocioId: string, cot: Cotizacion, usos: Uso[], uid: string, filamentos: Filamento[], unidades?: Unidad[]) {
  const { pieza, descuentos } = armarPieza(cot, usos, new Map(filamentos.map((f) => [f.id, f])), unidades)
  const base = ['negocios', negocioId] as const
  const batch = writeBatch(db)
  for (const [id, g] of descuentos) batch.update(doc(db, ...base, 'filamentos', id), { restanteGramos: increment(-g) })
  const piezaRef = doc(collection(db, ...base, 'piezas'))
  batch.set(piezaRef, { ...pieza, uid, creado: serverTimestamp() })
  const apartadas: Record<string, unknown> = {}
  for (const f of pieza.figuras ?? []) {
    if (pieza.apartada) apartadas[`apartadas.${f.figuraId}`] = increment(f.cantidad)
    else batch.set(doc(db, ...base, 'figuras', f.figuraId), { existencias: increment(f.cantidad) }, { merge: true })
  }
  batch.update(doc(db, ...base, 'cotizaciones', cot.id), { estado: 'fabricada', piezaId: piezaRef.id, ...apartadas })
  await saved(batch.commit())
}
