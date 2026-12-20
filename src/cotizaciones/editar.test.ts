import { expect, test, vi } from 'vitest'
vi.mock('../firebase', () => ({ db: {} }))
const { armarEdicion } = await import('./editar')

const cot = { id: 'c1', proyecto: 'Maceta', cliente: 'Ana', entrada: {}, desglose: {}, piezas: 2, estado: 'cotizada', creado: new Date('2026-12-01T00:00:00Z') } as never

test('guarda la versión anterior y quién la cambió', () => {
  const a = armarEdicion(cot, { uid: 'u1', email: 'a@b.mx' })
  expect(a).toMatchObject({ accion: 'editar', coleccion: 'cotizaciones', entidadId: 'c1', uid: 'u1', antes: { proyecto: 'Maceta', piezas: 2, creado: '2026-12-01T00:00:00.000Z' } })
  expect(a.antes).not.toHaveProperty('id')
})

test('no deja editar una cotización ya fabricada', () => {
  expect(() => armarEdicion({ ...(cot as object), estado: 'fabricada' } as never, { uid: 'u1', email: null })).toThrow(/ya se fabricó/)
})
