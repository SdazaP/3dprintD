import { expect, test } from 'vitest'
import { vendidasPorPieza } from './vendidas'

const pieza = (id: string, dia: number, cantidad: number, extra = {}) => ({ id, cotizacionId: 'c1', figuras: [{ figuraId: 'd', cantidad }], creado: new Date(2026, 11, dia), ...extra })
const linea = (cantidad: number, cotizacionId?: string) => ({ figuraId: 'd', nombre: 'D', cantidad, precioUnitCents: 1, costoUnitCents: 1, ...(cotizacionId ? { cotizacionId } : {}) })
const calc = (p: Parameters<typeof vendidasPorPieza>[0], l: ReturnType<typeof linea>[], liberadas?: Record<string, number>) =>
  Object.fromEntries(vendidasPorPieza(p, l.length ? [{ lineas: l }] : [], [{ id: 'c1', liberadas }]))

test('sin ventas (o con la venta anulada) no hay vendidas', () => expect(calc([pieza('a', 1, 4)], [])).toEqual({}))
test('parcial y completa', () => {
  expect(calc([pieza('a', 1, 4)], [linea(2)])).toEqual({ a: 2 })
  expect(calc([pieza('a', 1, 4)], [linea(2), linea(2)])).toEqual({ a: 4 })
})
test('dos tandas: primero la más antigua', () => expect(calc([pieza('nueva', 5, 3), pieza('vieja', 1, 2)], [linea(3)])).toEqual({ vieja: 2, nueva: 1 }))
test('lo apartado se cuenta en las piezas de su cotización y no en existencias', () => {
  const ps = [pieza('stock', 1, 2, { cotizacionId: 'c0' }), pieza('ap', 2, 2, { apartada: true })]
  expect(calc(ps, [linea(1, 'c1')])).toEqual({ ap: 1 })
  expect(calc(ps, [linea(2)])).toEqual({ stock: 2 })
})
test('lo liberado se vende como existencias', () => expect(calc([pieza('ap', 2, 3, { apartada: true })], [linea(1, 'c1'), linea(2)], { d: 2 })).toEqual({ ap: 3 }))
