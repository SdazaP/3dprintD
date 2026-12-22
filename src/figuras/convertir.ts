import { collection, doc, increment, serverTimestamp, writeBatch } from 'firebase/firestore'
import type { Actor } from '../auditoria/archivar'
import type { Cotizacion } from '../cotizaciones/useCotizaciones'
import { db } from '../firebase'
import { saved } from '../lib/saved'
import type { Pieza } from '../piezas/tipos'
import { armarFigura, idFigura, type Figura } from './figuras'

export type Conversion = {
  figuras: { id: string; nombre: string; base?: Cotizacion; existencias: number }[] // base solo si la figura es nueva
  cotizaciones: { id: string; figuraId: string; nombre: string; cantidad: number }[]
  piezas: { id: string; figuraId: string; cantidad: number }[]
}

// Cotizaciones de antes de T29 (sin figuras) → una figura por nombre de proyecto, con la cotización más reciente como base.
// Las piezas fabricadas sin vender pasan a existencias; las vendidas y las de uso interno no suman.
export function armarConversion(cots: Cotizacion[], piezas: Pieza[], figuras: Figura[]): Conversion {
  const existentes = new Set(figuras.map((f) => f.id))
  const nuevas = new Map<string, Conversion['figuras'][number]>()
  const pendientes = cots.filter((c) => !c.usoInterno && !c.figuras && c.proyecto.trim())
  for (const c of pendientes) {
    const id = idFigura(c.proyecto)
    if (existentes.has(id)) continue
    const f = nuevas.get(id)
    if (!f || c.creado > f.base!.creado) nuevas.set(id, { id, nombre: c.proyecto.trim(), base: c, existencias: 0 })
  }
  const lista = new Map<string, Conversion['figuras'][number]>(nuevas)
  const conFigura = (id: string, nombre: string) => {
    if (!lista.has(id) && existentes.has(id)) lista.set(id, { id, nombre, existencias: 0 })
    return lista.get(id)
  }
  const internas = new Set(cots.filter((c) => c.usoInterno).map((c) => c.id))
  const piezasOut: Conversion['piezas'] = []
  for (const p of piezas) {
    if (p.estado !== 'fabricada' || p.enExistencias || p.figuras || internas.has(p.cotizacionId)) continue
    const f = conFigura(idFigura(p.proyecto), p.proyecto.trim())
    if (!f) continue // sin cotización ni figura de dónde sacar su filamento
    f.existencias += p.cantidad
    piezasOut.push({ id: p.id, figuraId: f.id, cantidad: p.cantidad })
  }
  for (const c of pendientes) conFigura(idFigura(c.proyecto), c.proyecto.trim())
  return {
    figuras: [...lista.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
    cotizaciones: pendientes.map((c) => ({ id: c.id, figuraId: idFigura(c.proyecto), nombre: c.proyecto.trim(), cantidad: c.piezas })),
    piezas: piezasOut,
  }
}

// Un lote con su registro de auditoría. Repetirlo no duplica: las cotizaciones y piezas convertidas quedan marcadas.
// shortcut: un lote admite 500 escrituras (≈ 240 cotizaciones y piezas); partirlo si algún día hay más.
export async function convertir(negocioId: string, conv: Conversion, actor: Actor) {
  const base = ['negocios', negocioId] as const
  const batch = writeBatch(db)
  for (const f of conv.figuras) {
    const ref = doc(db, ...base, 'figuras', f.id)
    if (f.base) batch.set(ref, { ...armarFigura(f.nombre, f.base.id, f.base), existencias: f.existencias, actualizado: serverTimestamp() })
    else if (f.existencias) batch.update(ref, { existencias: increment(f.existencias) })
  }
  for (const c of conv.cotizaciones) batch.update(doc(db, ...base, 'cotizaciones', c.id), { figuras: [{ figuraId: c.figuraId, nombre: c.nombre, cantidad: c.cantidad }] })
  for (const p of conv.piezas) batch.update(doc(db, ...base, 'piezas', p.id), { enExistencias: true, figuras: [{ figuraId: p.figuraId, cantidad: p.cantidad }] })
  batch.set(doc(collection(db, ...base, 'auditoria')), {
    accion: 'convertir_figuras',
    coleccion: 'figuras',
    figuras: conv.figuras.map((f) => ({ id: f.id, nueva: !!f.base, existencias: f.existencias })),
    cotizaciones: conv.cotizaciones.map((c) => c.id),
    piezas: conv.piezas.map((p) => p.id),
    uid: actor.uid,
    email: actor.email,
    fecha: serverTimestamp(),
  })
  await saved(batch.commit())
}
