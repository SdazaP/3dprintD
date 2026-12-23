import { expect, test } from 'vitest'
import { aPieza, aPlaca, contarPlacas, describirPlacas } from './mayoreo'

const placa = { materiales: [{ gramos: 50, carreteCents: 40000, carreteGramos: 1000 }], horasImpresion: 5, minutosPostproceso: 12, minutosEmpaque: 6, minutosSoporte: 2, extras: [{ minutos: 10, tarifaHoraCents: 6000 }] }

test('53 piezas a 10 por placa: 6 placas, gramos e impresión por pieza, minutos de 6 placas entre 53', () => {
  expect(contarPlacas(10, 53)).toBe(6)
  const p = aPieza(placa, 10, 53)
  expect(p.materiales[0].gramos).toBe(5)
  expect(p.horasImpresion).toBe(0.5)
  expect(p.minutosPostproceso + p.minutosEmpaque + p.minutosSoporte).toBeCloseTo((20 * 6) / 53)
  expect(p.extras[0].minutos).toBeCloseTo(60 / 53)
  expect(p.materiales[0].carreteCents).toBe(40000)
})

test('total menor que una placa: una placa, todo el trabajo entre esas piezas', () => {
  const p = aPieza(placa, 10, 4)
  expect(p.materiales[0].gramos).toBe(5)
  expect(p.minutosPostproceso).toBe(3)
})

test('al editar se reconstruye la placa', () => {
  for (const [porPlaca, total] of [[10, 53], [10, 50], [10, 4], [1, 1]]) {
    const r = aPlaca(aPieza(placa, porPlaca, total), porPlaca, total)
    expect(r.materiales[0].gramos).toBeCloseTo(50)
    expect(r.horasImpresion).toBeCloseTo(5)
    expect(r.minutosPostproceso).toBeCloseTo(12)
    expect(r.extras[0].minutos).toBeCloseTo(10)
  }
})

test('describe las placas', () => {
  expect(describirPlacas(10, 53)).toBe('6 placas: 5 de 10 y 1 de 3')
  expect(describirPlacas(10, 50)).toBe('5 placas de 10')
  expect(describirPlacas(10, 10)).toBe('1 placa de 10')
  expect(describirPlacas(10, 4)).toBe('1 placa de 4')
  expect(describirPlacas(10, 13)).toBe('2 placas: 1 de 10 y 1 de 3')
})
