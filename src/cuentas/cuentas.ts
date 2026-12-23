import type { Opcion } from '../catalogo/useCatalogo'
import { TIPOS, type Movimiento } from './movimientos'
import type { Venta } from '../piezas/useVentas'

// La cuenta principal existe siempre, aunque no esté guardada; una venta sin cuenta (las de antes de Cuentas) entró aquí
export const EFECTIVO: Opcion = { id: 'efectivo', nombre: 'Efectivo' }

export const conEfectivo = (activas: Opcion[]) => [EFECTIVO, ...activas.filter((c) => c.id !== EFECTIVO.id)]

export const nombreCuenta = (cuentas: Opcion[], id = EFECTIVO.id) => cuentas.find((c) => c.id === id)?.nombre ?? id

type VentaCuenta = Pick<Venta, 'id' | 'proyecto' | 'cliente' | 'fecha' | 'cobradoCents' | 'cuentaId' | 'piezaId' | 'creado'>
export type Renglon = { id: string; cuentaId: string; fecha: string; creado: Date; concepto: string; detalle: string; montoCents: number; enlace?: string; movimiento?: Movimiento }

// Todo lo que entra o sale de las cuentas, de lo más reciente a lo más antiguo. De una venta entra todo lo cobrado, con IVA.
export function renglones(ventas: VentaCuenta[], movimientos: Movimiento[], cuentas: Opcion[]): Renglon[] {
  const deVentas = ventas.map((v) => ({ id: v.id, cuentaId: v.cuentaId ?? EFECTIVO.id, fecha: v.fecha, creado: v.creado, concepto: v.proyecto, detalle: ['Venta', v.cliente].filter(Boolean).join(' · '), montoCents: v.cobradoCents, enlace: v.piezaId ? `/piezas/${v.piezaId}` : `/ventas/${v.id}` }))
  // Un traspaso son dos renglones: sale de una cuenta y entra en la otra
  const deMovimientos = movimientos.flatMap((m): Renglon[] => {
    const r = { id: m.id, fecha: m.fecha, creado: m.creado, concepto: m.concepto || TIPOS[m.tipo], movimiento: m }
    if (m.tipo === 'traspaso')
      return [
        { ...r, cuentaId: m.cuentaId, detalle: `A ${nombreCuenta(cuentas, m.destinoId)}`, montoCents: -m.montoCents },
        { ...r, cuentaId: m.destinoId!, detalle: `Desde ${nombreCuenta(cuentas, m.cuentaId)}`, montoCents: m.montoCents },
      ]
    return [{ ...r, cuentaId: m.cuentaId, detalle: TIPOS[m.tipo], montoCents: m.tipo === 'entrada' ? m.montoCents : -m.montoCents }]
  })
  return [...deVentas, ...deMovimientos].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado.getTime() - a.creado.getTime())
}

// El saldo se calcula, no se guarda: editar o anular una venta, o archivar un movimiento, lo corrige solo
export function saldos(lista: Pick<Renglon, 'cuentaId' | 'montoCents'>[]) {
  const s = new Map<string, number>()
  for (const r of lista) s.set(r.cuentaId, (s.get(r.cuentaId) ?? 0) + r.montoCents)
  return s
}
