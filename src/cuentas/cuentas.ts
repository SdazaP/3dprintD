import type { Opcion } from '../catalogo/useCatalogo'
import type { Venta } from '../piezas/useVentas'

// La cuenta principal existe siempre, aunque no esté guardada; una venta sin cuenta (las de antes de Cuentas) entró aquí
export const EFECTIVO: Opcion = { id: 'efectivo', nombre: 'Efectivo' }

export const conEfectivo = (activas: Opcion[]) => [EFECTIVO, ...activas.filter((c) => c.id !== EFECTIVO.id)]

export const nombreCuenta = (cuentas: Opcion[], id = EFECTIVO.id) => cuentas.find((c) => c.id === id)?.nombre ?? id

type VentaCuenta = Pick<Venta, 'id' | 'proyecto' | 'cliente' | 'fecha' | 'cobradoCents' | 'cuentaId' | 'piezaId' | 'creado'>
export type Renglon = { id: string; cuentaId: string; fecha: string; creado: Date; concepto: string; detalle: string; montoCents: number; enlace?: string }

// Todo lo que entra o sale de las cuentas, de lo más reciente a lo más antiguo. De una venta entra todo lo cobrado, con IVA.
export const renglones = (ventas: VentaCuenta[]): Renglon[] =>
  ventas
    .map((v) => ({ id: v.id, cuentaId: v.cuentaId ?? EFECTIVO.id, fecha: v.fecha, creado: v.creado, concepto: v.proyecto, detalle: ['Venta', v.cliente].filter(Boolean).join(' · '), montoCents: v.cobradoCents, enlace: v.piezaId ? `/piezas/${v.piezaId}` : `/ventas/${v.id}` }))
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado.getTime() - a.creado.getTime())

// El saldo se calcula, no se guarda: editar o anular una venta lo corrige solo
export function saldos(lista: Pick<Renglon, 'cuentaId' | 'montoCents'>[]) {
  const s = new Map<string, number>()
  for (const r of lista) s.set(r.cuentaId, (s.get(r.cuentaId) ?? 0) + r.montoCents)
  return s
}
