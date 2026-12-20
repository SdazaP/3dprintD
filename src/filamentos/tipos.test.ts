import { expect, test } from 'vitest'
import { nombreFilamento, pocoFilamento } from './tipos'

test('avisa con 20 % o menos', () => {
  expect(pocoFilamento({ carreteGramos: 1000, restanteGramos: 200 })).toBe(true)
  expect(pocoFilamento({ carreteGramos: 1000, restanteGramos: 201 })).toBe(false)
  expect(pocoFilamento({ carreteGramos: 0, restanteGramos: 0 })).toBe(false)
})
test('nombre omite vacíos', () => expect(nombreFilamento({ marca: 'Sunlu', material: 'PLA', color: '' })).toBe('Sunlu PLA'))
