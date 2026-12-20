import { expect, test } from 'vitest'
import { formatMXN, toCents } from './money'

test('toCents evita el error de flotante', () => {
  expect(toCents('1.005')).toBe(101)
  expect(toCents('$1,250.50')).toBe(125050)
  expect(toCents('')).toBeNull()
  expect(toCents('abc')).toBeNull()
})

test('formatMXN', () => expect(formatMXN(17269)).toContain('172.69'))
