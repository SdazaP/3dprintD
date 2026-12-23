import { expect, test, vi } from 'vitest'

vi.mock('../firebase', () => ({ db: {} }))
const { conEfectivo, renglones, saldos } = await import('./cuentas')

const v = (id: string, fecha: string, cobradoCents: number, extra = {}) => ({ id, proyecto: id, fecha, cobradoCents, creado: new Date(fecha), ...extra })

test('una venta sin cuenta entra a Efectivo con todo lo cobrado, lleve IVA o no', () => {
  const s = saldos(renglones([v('a', '2026-12-01', 23200, { incluyeIva: true, netoCents: 20000 }), v('b', '2026-12-02', 5000, { incluyeIva: false }), v('c', '2026-12-03', 1000, { cuentaId: 'banco' })], [], []))
  expect(Object.fromEntries(s)).toEqual({ efectivo: 28200, banco: 1000 })
})
test('los renglones van del más reciente al más antiguo y enlazan a su venta o a su pieza', () => {
  expect(renglones([v('a', '2026-12-01', 1), v('b', '2026-12-05', 1, { piezaId: 'p1', cliente: 'Ana' })], [], []).map((r) => [r.enlace, r.detalle])).toEqual([['/piezas/p1', 'Venta · Ana'], ['/ventas/a', 'Venta']])
})
test('Efectivo siempre está, primero y una sola vez', () => {
  expect(conEfectivo([]).map((c) => c.id)).toEqual(['efectivo'])
  expect(conEfectivo([{ id: 'banco', nombre: 'Banco' }, { id: 'efectivo', nombre: 'Efectivo' }]).map((c) => c.id)).toEqual(['efectivo', 'banco'])
})
