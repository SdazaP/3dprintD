import { expect, test } from 'vitest'
import { duplicados } from './detectar'

type R = { id: string; cot: string; duplicadoRevisado?: boolean }
const clave = (r: R) => r.cot

test('agrupa lo que comparte clave y solo avisa con más de uno', () => {
  const g = duplicados<R>([{ id: 'a', cot: 'c1' }, { id: 'b', cot: 'c1' }, { id: 'c', cot: 'c2' }], clave)
  expect(g).toHaveLength(1)
  expect(g[0].registros.map((r) => r.id)).toEqual(['a', 'b'])
})

test('no avisa de nuevo si el usuario ya decidió conservar todos', () => {
  expect(duplicados<R>([{ id: 'a', cot: 'c1', duplicadoRevisado: true }, { id: 'b', cot: 'c1', duplicadoRevisado: true }], clave)).toEqual([])
})

test('avisa si aparece un tercero sin revisar', () => {
  const g = duplicados<R>([{ id: 'a', cot: 'c1', duplicadoRevisado: true }, { id: 'b', cot: 'c1', duplicadoRevisado: true }, { id: 'c', cot: 'c1' }], clave)
  expect(g[0].registros).toHaveLength(3)
})

test('ignora registros sin clave', () => {
  expect(duplicados<R>([{ id: 'a', cot: '' }, { id: 'b', cot: '' }], clave)).toEqual([])
})
