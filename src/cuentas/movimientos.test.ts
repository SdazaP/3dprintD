import { expect, test, vi } from 'vitest'
import { renglones, saldos } from './cuentas'
import type { Movimiento } from './movimientos'

vi.mock('../firebase', () => ({ db: {} }))
vi.mock('firebase/firestore', () => ({}))
const { armarMovimiento } = await import('./movimientos')

const cuentas = [{ id: 'efectivo', nombre: 'Efectivo' }, { id: 'banco', nombre: 'BBVA' }]
const mov = (p: Partial<Movimiento>): Movimiento => ({ id: 'm', tipo: 'gasto', cuentaId: 'efectivo', montoCents: 1000, fecha: '2026-12-20', concepto: 'Caja', creado: new Date(), ...p })
const saldo = (...m: Movimiento[]) => Object.fromEntries(saldos(renglones([], m, cuentas)))

test('cada tipo mueve el saldo de su cuenta', () => {
  expect(saldo(mov({ tipo: 'entrada', montoCents: 5000 }))).toEqual({ efectivo: 5000 })
  expect(saldo(mov({ tipo: 'gasto' }), mov({ tipo: 'retiro', montoCents: 300 }))).toEqual({ efectivo: -1300 })
})
test('un traspaso baja una cuenta y sube la otra, sin cambiar el total', () => {
  const r = renglones([], [mov({ tipo: 'traspaso', destinoId: 'banco', concepto: '' })], cuentas)
  expect(Object.fromEntries(saldos(r))).toEqual({ efectivo: -1000, banco: 1000 })
  expect(r.map((x) => [x.concepto, x.detalle])).toEqual([['Traspaso', 'A BBVA'], ['Traspaso', 'Desde Efectivo']])
  expect(r.reduce((s, x) => s + x.montoCents, 0)).toBe(0)
})
test('valida monto, fecha, concepto y destino', () => {
  const d = { tipo: 'gasto' as const, cuentaId: 'efectivo', montoCents: 1000, fecha: '2026-12-20', concepto: ' Caja ' }
  expect(armarMovimiento(d).concepto).toBe('Caja')
  expect(() => armarMovimiento({ ...d, montoCents: 0 })).toThrow('monto')
  expect(() => armarMovimiento({ ...d, fecha: '' })).toThrow('fecha')
  expect(() => armarMovimiento({ ...d, concepto: ' ' })).toThrow('concepto')
  expect(() => armarMovimiento({ ...d, tipo: 'traspaso', destinoId: 'efectivo' })).toThrow('a qué cuenta')
  // Firestore no acepta undefined: destinoId solo va en traspasos
  expect(armarMovimiento({ ...d, destinoId: 'banco' })).not.toHaveProperty('destinoId')
})
