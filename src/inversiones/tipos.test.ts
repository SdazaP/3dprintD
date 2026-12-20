import { expect, test } from 'vitest'
import { totalesInversion } from './tipos'

test('suma el total y por categoría', () => {
  const r = totalesInversion([
    { categoria: 'impresora', montoCents: 1000000 },
    { categoria: 'filamento', montoCents: 40000 },
    { categoria: 'filamento', montoCents: 35000 },
  ])
  expect(r.total).toBe(1075000)
  expect(r.porCategoria).toEqual({ impresora: 1000000, equipo: 0, filamento: 75000, otro: 0 })
})
test('lista vacía', () => expect(totalesInversion([]).total).toBe(0))
