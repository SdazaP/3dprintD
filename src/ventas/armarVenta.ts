import { collection, doc, increment, serverTimestamp, writeBatch } from 'firebase/firestore'
import type { Cotizacion } from '../cotizaciones/useCotizaciones'
import { db } from '../firebase'
import type { Figura } from '../figuras/figuras'
import { saved } from '../lib/saved'
import { unidadesCotizadas } from '../piezas/armarPieza'
import { calcularVenta } from '../piezas/tipos'

// Una línea del ticket: de existencias de la figura, o de lo apartado en una cotización (cotizacionId)
export type LineaTicket = {
  clave: string
  figuraId: string
  nombre: string
  cantidad: number
  precioUnitCents: number // con IVA, editable
  costoUnitCents: number
  cotizacionId?: string
  disponible: number
}

export const lineaDeExistencias = (f: Figura): LineaTicket => ({
  clave: f.id, figuraId: f.id, nombre: f.nombre, cantidad: 1, precioUnitCents: f.precioUnitCents, costoUnitCents: f.costoUnitCents, disponible: f.existencias ?? 0,
})

// Lo apartado se cobra al precio de su cotización: el total cotizado repartido entre sus unidades
export function lineasApartadas(c: Cotizacion): LineaTicket[] {
  const unidades = unidadesCotizadas(c).reduce((s, u) => s + u.cantidad, 0) || 1
  return (c.figuras ?? [])
    .filter((f) => (c.apartadas?.[f.figuraId] ?? 0) > 0)
    .map((f) => {
      const n = c.apartadas![f.figuraId]
      return {
        clave: `${c.id}:${f.figuraId}`, figuraId: f.figuraId, nombre: f.nombre, cantidad: n, disponible: n, cotizacionId: c.id,
        precioUnitCents: Math.round((c.desglose.total * c.piezas) / unidades),
        costoUnitCents: Math.round((c.desglose.subtotal * c.piezas) / unidades),
      }
    })
}

export const sumaTicket = (lineas: LineaTicket[]) => lineas.reduce((s, l) => s + l.precioUnitCents * l.cantidad, 0)

export type DatosTicket = { cobradoCents: number; incluyeIva: boolean; ivaPct: number; fecha: string; cliente: string }

// Valida contra lo que la app ve y calcula la ganancia sobre el costo unitario de la base
export function armarVenta(lineas: LineaTicket[], v: DatosTicket) {
  if (lineas.length === 0) throw new Error('Agrega al menos una figura al ticket.')
  for (const l of lineas) {
    if (!Number.isInteger(l.cantidad) || l.cantidad < 1) throw new Error(`Escribe cuántas ${l.nombre} se venden.`)
    if (l.cantidad > l.disponible) throw new Error(`Solo hay ${l.disponible} de ${l.nombre}.`)
  }
  if (v.cobradoCents <= 0) throw new Error('Escribe cuánto se cobró.')
  if (!v.fecha) throw new Error('Elige la fecha.')
  const costoRealCents = lineas.reduce((s, l) => s + l.costoUnitCents * l.cantidad, 0)
  return {
    proyecto: lineas.map((l) => (l.cantidad > 1 ? `${l.nombre} ×${l.cantidad}` : l.nombre)).join(', '),
    cliente: v.cliente.trim(),
    fecha: v.fecha,
    cobradoCents: v.cobradoCents,
    incluyeIva: v.incluyeIva,
    ivaPct: v.ivaPct,
    costoRealCents,
    lineas: lineas.map(({ figuraId, nombre, cantidad, precioUnitCents, costoUnitCents, cotizacionId }) => ({ figuraId, nombre, cantidad, precioUnitCents, costoUnitCents, ...(cotizacionId ? { cotizacionId } : {}) })),
    ...calcularVenta(v.cobradoCents, v.incluyeIva, v.ivaPct, costoRealCents),
  }
}

// Un lote: la venta y la baja de existencias o de lo apartado, con increment() para que sumen bien dos dispositivos.
// shortcut: sin transacción, dos socios que vendan la última unidad sin conexión dejan la existencia en -1; el catálogo la marca para revisarla.
export async function registrarVenta(negocioId: string, lineas: LineaTicket[], v: DatosTicket, uid: string) {
  const venta = armarVenta(lineas, v)
  const base = ['negocios', negocioId] as const
  const batch = writeBatch(db)
  batch.set(doc(collection(db, ...base, 'ventas')), { ...venta, uid, creado: serverTimestamp() })
  const porCot = new Map<string, Record<string, unknown>>()
  for (const l of lineas) {
    if (l.cotizacionId) porCot.set(l.cotizacionId, { ...porCot.get(l.cotizacionId), [`apartadas.${l.figuraId}`]: increment(-l.cantidad) })
    else batch.set(doc(db, ...base, 'figuras', l.figuraId), { existencias: increment(-l.cantidad) }, { merge: true })
  }
  for (const [id, cambios] of porCot) batch.update(doc(db, ...base, 'cotizaciones', id), cambios)
  await saved(batch.commit())
}
