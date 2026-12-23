import { collection, doc, increment, serverTimestamp, writeBatch, type WriteBatch } from 'firebase/firestore'
import { armarArchivado, type Actor } from '../auditoria/archivar'
import type { Cotizacion } from '../cotizaciones/useCotizaciones'
import { db } from '../firebase'
import type { Opcion } from '../catalogo/useCatalogo'
import { nombreCuenta } from '../cuentas/cuentas'
import type { Figura } from '../figuras/figuras'
import type { Cambio } from '../layout/ConfirmarCambios'
import { formatMXN } from '../lib/money'
import { saved } from '../lib/saved'
import { unidadesCotizadas } from '../piezas/armarPieza'
import { calcularVenta } from '../piezas/tipos'
import type { Venta } from '../piezas/useVentas'

type LineaVendida = NonNullable<Venta['lineas']>[number]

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

export type DatosTicket = { cobradoCents: number; incluyeIva: boolean; ivaPct: number; fecha: string; cliente: string; cuentaId: string }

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
    cuentaId: v.cuentaId,
    cobradoCents: v.cobradoCents,
    incluyeIva: v.incluyeIva,
    ivaPct: v.ivaPct,
    costoRealCents,
    lineas: lineas.map(({ figuraId, nombre, cantidad, precioUnitCents, costoUnitCents, cotizacionId }) => ({ figuraId, nombre, cantidad, precioUnitCents, costoUnitCents, ...(cotizacionId ? { cotizacionId } : {}) })),
    ...calcularVenta(v.cobradoCents, v.incluyeIva, v.ivaPct, costoRealCents),
  }
}

type Movimiento = Pick<LineaVendida, 'figuraId' | 'cotizacionId' | 'cantidad'>

// Suma o resta unidades donde corresponde: existencias de la figura, o lo apartado en su cotización. Lo que queda en cero no se escribe.
function moverInventario(batch: WriteBatch, negocioId: string, movs: Movimiento[]) {
  const base = ['negocios', negocioId] as const
  const suma = new Map<string, Movimiento>()
  for (const m of movs) {
    const k = `${m.cotizacionId ?? ''}/${m.figuraId}`
    suma.set(k, { ...m, cantidad: (suma.get(k)?.cantidad ?? 0) + m.cantidad })
  }
  const porCot = new Map<string, Record<string, unknown>>()
  for (const { figuraId, cotizacionId, cantidad } of suma.values()) {
    if (!cantidad) continue
    if (cotizacionId) porCot.set(cotizacionId, { ...porCot.get(cotizacionId), [`apartadas.${figuraId}`]: increment(cantidad) })
    else batch.set(doc(db, ...base, 'figuras', figuraId), { existencias: increment(cantidad) }, { merge: true })
  }
  for (const [id, cambios] of porCot) batch.update(doc(db, ...base, 'cotizaciones', id), cambios)
}
const salen = (lineas: Movimiento[]) => lineas.map((l) => ({ ...l, cantidad: -l.cantidad }))

// Un lote: la venta y la baja de existencias o de lo apartado, con increment() para que sumen bien dos dispositivos.
// shortcut: sin transacción, dos socios que vendan la última unidad sin conexión dejan la existencia en -1; el catálogo la marca para revisarla.
export async function registrarVenta(negocioId: string, lineas: LineaTicket[], v: DatosTicket, uid: string) {
  const venta = armarVenta(lineas, v)
  const base = ['negocios', negocioId] as const
  const batch = writeBatch(db)
  const ref = doc(collection(db, ...base, 'ventas'))
  batch.set(ref, { ...venta, uid, creado: serverTimestamp() })
  moverInventario(batch, negocioId, salen(lineas))
  await saved(batch.commit())
  return ref.id
}

// Anular = archivar la venta con motivo y auditoría, y devolver sus unidades a existencias o a lo apartado, en un solo lote
export async function anularVentaFiguras(negocioId: string, venta: { id: string; lineas?: LineaVendida[] } & Record<string, unknown>, motivo: string, actor: Actor) {
  const { id, creado, ...antes } = venta
  const { patch, auditoria } = armarArchivado('ventas', id, { ...antes, creado: creado instanceof Date ? creado.toISOString() : creado }, motivo, actor)
  const base = ['negocios', negocioId] as const
  const batch = writeBatch(db)
  batch.update(doc(db, ...base, 'ventas', id), { ...patch, eliminadoEn: serverTimestamp() })
  moverInventario(batch, negocioId, venta.lineas ?? [])
  batch.set(doc(collection(db, ...base, 'auditoria')), { ...auditoria, accion: 'anular_venta', fecha: serverTimestamp() })
  await saved(batch.commit())
}

// Para editar: las figuras y cotizaciones como estarían sin esta venta, y su ticket. Así lo disponible incluye lo que ya se había vendido en ella.
export function ticketDeVenta(venta: Venta, figuras: Figura[], cots: Cotizacion[]) {
  const vendidas = venta.lineas ?? []
  const n = (figuraId: string, cotizacionId?: string) => vendidas.filter((l) => l.figuraId === figuraId && l.cotizacionId === cotizacionId).reduce((s, l) => s + l.cantidad, 0)
  const figurasAntes = figuras.map((f) => ({ ...f, existencias: (f.existencias ?? 0) + n(f.id) }))
  const cotsAntes = cots.map((c) => ({ ...c, apartadas: Object.fromEntries([...new Set([...Object.keys(c.apartadas ?? {}), ...vendidas.filter((l) => l.cotizacionId === c.id).map((l) => l.figuraId)])].map((f) => [f, (c.apartadas?.[f] ?? 0) + n(f, c.id)])) }))
  const lineas = vendidas.map((l): LineaTicket => {
    const hay = l.cotizacionId ? cotsAntes.find((c) => c.id === l.cotizacionId)?.apartadas[l.figuraId] : figurasAntes.find((f) => f.id === l.figuraId)?.existencias
    return { ...l, clave: l.cotizacionId ? `${l.cotizacionId}:${l.figuraId}` : l.figuraId, disponible: Math.max(l.cantidad, hay ?? 0) }
  })
  return { figuras: figurasAntes, cots: cotsAntes, lineas }
}

type DatosComparables = Pick<Venta, 'proyecto' | 'cliente' | 'fecha' | 'cobradoCents' | 'incluyeIva' | 'gananciaRealCents' | 'lineas' | 'cuentaId'>

// Qué cambia entre la venta guardada y la editada, para confirmarlo antes de guardar
export function cambiosVenta(antes: DatosComparables, despues: DatosComparables, cuentas: Opcion[]): Cambio[] {
  const filas: [string, (v: DatosComparables) => string][] = [
    ['Figuras', (v) => v.lineas?.map((l) => `${l.cantidad} × ${l.nombre}${l.cotizacionId ? ' (apartada)' : ''} a ${formatMXN(l.precioUnitCents)}`).join(', ') ?? v.proyecto],
    ['Cliente', (v) => v.cliente || 'Sin cliente'],
    ['Fecha', (v) => v.fecha.split('-').reverse().join('/')],
    ['Medio de pago', (v) => nombreCuenta(cuentas, v.cuentaId)],
    ['Cobrado', (v) => formatMXN(v.cobradoCents)],
    ['Incluye IVA', (v) => (v.incluyeIva ? 'Sí' : 'No')],
    ['Ganancia real', (v) => formatMXN(v.gananciaRealCents)],
  ]
  return filas.map(([campo, f]) => ({ campo, antes: f(antes), despues: f(despues) })).filter((c) => c.antes !== c.despues)
}

// Un lote: la venta corregida, la diferencia de unidades y la versión anterior en auditoría
export async function editarVentaFiguras(negocioId: string, venta: Venta, lineas: LineaTicket[], v: DatosTicket, actor: Actor) {
  const nueva = armarVenta(lineas, v)
  const { id, creado, ...antes } = venta
  const base = ['negocios', negocioId] as const
  const batch = writeBatch(db)
  batch.update(doc(db, ...base, 'ventas', id), { ...nueva, editado: serverTimestamp() })
  moverInventario(batch, negocioId, [...(venta.lineas ?? []), ...salen(nueva.lineas)])
  batch.set(doc(collection(db, ...base, 'auditoria')), { accion: 'editar', coleccion: 'ventas', entidadId: id, antes: { ...antes, creado: creado.toISOString() }, despues: nueva, uid: actor.uid, email: actor.email, fecha: serverTimestamp() })
  await saved(batch.commit())
}
