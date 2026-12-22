import { expect, test, vi } from 'vitest'

vi.mock('../firebase', () => ({ db: {} }))
const { armarConversion } = await import('./convertir')

const cot = (id: string, proyecto: string, dia: number, extra = {}) =>
  ({ id, proyecto, cliente: '', piezas: 2, estado: 'fabricada', creado: new Date(2026, 10, dia), entrada: { materiales: [], horasImpresion: dia }, desglose: { subtotal: dia, total: dia * 2 }, ...extra }) as never
const pieza = (id: string, proyecto: string, cotizacionId: string, estado: string, cantidad = 3, extra = {}) => ({ id, proyecto, cotizacionId, estado, cantidad, ...extra }) as never

test('una figura por nombre, base la más reciente, solo suman las fabricadas sin vender', () => {
  const conv = armarConversion(
    [cot('c1', 'Dragón', 1), cot('c2', 'dragon ', 5), cot('c3', 'Soporte', 2, { usoInterno: true }), cot('c4', 'Maceta', 3, { figuras: [] })],
    [pieza('p1', 'Dragón', 'c1', 'fabricada'), pieza('p2', 'Dragón', 'c2', 'vendida'), pieza('p3', 'Soporte', 'c3', 'fabricada'), pieza('p4', 'Dragón', 'c2', 'fabricada', 1, { enExistencias: true })],
    [],
  )
  expect(conv.figuras).toEqual([expect.objectContaining({ id: 'dragon', nombre: 'dragon', existencias: 3, base: expect.objectContaining({ id: 'c2' }) })])
  expect(conv.cotizaciones.map((c) => c.id)).toEqual(['c1', 'c2'])
  expect(conv.piezas).toEqual([{ id: 'p1', figuraId: 'dragon', cantidad: 3 }])
})

test('si la figura ya existe no cambia su base, solo suma existencias', () => {
  const conv = armarConversion([cot('c1', 'Dragón', 1)], [pieza('p1', 'Dragón', 'c1', 'fabricada', 2)], [{ id: 'dragon', nombre: 'Dragón' } as never])
  expect(conv.figuras).toEqual([{ id: 'dragon', nombre: 'Dragón', existencias: 2 }])
})
