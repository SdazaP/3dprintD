import { expect, test } from 'vitest'
import { tarifaVencida } from './tipos'

const hoy = new Date('2026-12-19')
test('la tarifa vence después de 60 días', () => {
  expect(tarifaVencida(new Date('2026-10-20'), hoy)).toBe(false) // 60 días justos
  expect(tarifaVencida(new Date('2026-10-19'), hoy)).toBe(true)
})
