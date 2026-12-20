import { collection, doc, increment, serverTimestamp, writeBatch } from 'firebase/firestore'
import { armarArchivado, type Actor } from '../auditoria/archivar'
import { db } from '../firebase'
import { saved } from '../lib/saved'
import type { Venta } from '../piezas/useVentas'
import type { Pieza } from '../piezas/tipos'

const base = (negocioId: string) => ['negocios', negocioId] as const

// "Son distintas": se conservan todas y no se vuelve a avisar de este grupo
export async function conservarTodas(negocioId: string, coleccion: 'piezas' | 'ventas', ids: string[]) {
  const batch = writeBatch(db)
  for (const id of ids) batch.update(doc(db, ...base(negocioId), coleccion, id), { duplicadoRevisado: true })
  await saved(batch.commit())
}

// Se queda una pieza; las otras se archivan, devuelven su filamento al inventario y archivan su venta (si tenían).
export async function conservarPieza(negocioId: string, conservar: Pieza, descartar: Pieza[], ventas: Venta[], motivo: string, actor: Actor) {
  const b = base(negocioId)
  const batch = writeBatch(db)
  const archivar = (coleccion: string, id: string, antes: Record<string, unknown>, extra: Record<string, unknown> = {}) => {
    const { patch, auditoria } = armarArchivado(coleccion, id, antes, motivo, actor)
    batch.update(doc(db, ...b, coleccion, id), { ...patch, eliminadoEn: serverTimestamp() })
    batch.set(doc(collection(db, ...b, 'auditoria')), { ...auditoria, accion: 'resolver_duplicado', ...extra, fecha: serverTimestamp() })
  }
  for (const p of descartar) {
    // Lo mismo que descontó fabricar() (gramos + merma), de vuelta al carrete
    for (const u of p.usos) batch.update(doc(db, ...b, 'filamentos', u.filamentoId), { restanteGramos: increment(u.gramos + u.mermaGramos) })
    archivar('piezas', p.id, { ...p }, { conservadaId: conservar.id })
    for (const v of ventas.filter((v) => v.piezaId === p.id)) archivar('ventas', v.id, { ...v }, { piezaId: p.id })
  }
  batch.update(doc(db, ...b, 'cotizaciones', conservar.cotizacionId), { piezaId: conservar.id })
  await saved(batch.commit())
}

// Se queda una venta; las otras se archivan y la pieza apunta a la que se conserva.
export async function conservarVenta(negocioId: string, pieza: Pieza | undefined, conservar: Venta, descartar: Venta[], motivo: string, actor: Actor) {
  const b = base(negocioId)
  const batch = writeBatch(db)
  for (const v of descartar) {
    const { patch, auditoria } = armarArchivado('ventas', v.id, { ...v }, motivo, actor)
    batch.update(doc(db, ...b, 'ventas', v.id), { ...patch, eliminadoEn: serverTimestamp() })
    batch.set(doc(collection(db, ...b, 'auditoria')), { ...auditoria, accion: 'resolver_duplicado', conservadaId: conservar.id, piezaId: conservar.piezaId, fecha: serverTimestamp() })
  }
  if (pieza) batch.update(doc(db, ...b, 'piezas', pieza.id), { estado: 'vendida', ventaId: conservar.id, netoCents: conservar.netoCents, gananciaRealCents: conservar.gananciaRealCents })
  await saved(batch.commit())
}

