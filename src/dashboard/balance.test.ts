import { expect, test } from 'vitest'
import { mesesParaRecuperar, porMes, proyectar, resumen, ritmoMensual, sumaMeses } from './balance'

const ventas = [
  { fecha: '2026-10-15', netoCents: 10000, gananciaRealCents: 4000 },
  { fecha: '2026-12-01', netoCents: 20000, gananciaRealCents: 9000 },
]
const inversiones = [{ fecha: '2026-10-01', montoCents: 50000 }]
const hoy = '2026-12'

test('resumen: balance de caja en rojo y ROI negativo', () => {
  expect(resumen(ventas, inversiones)).toEqual({ ventasNetas: 30000, ganancia: 13000, invertido: 50000, balance: -20000, enRojo: true, roi: -0.4 })
})

test('sin inversión no hay ROI y sin datos no hay rojo', () => {
  expect(resumen([], []).roi).toBeNull()
  expect(resumen([], []).enRojo).toBe(false)
})

test('por mes rellena meses sin movimiento y acumula', () => {
  const f = porMes(ventas, inversiones, hoy)
  expect(f.map((x) => [x.mes, x.flujoCents, x.acumuladoCents])).toEqual([
    ['2026-10', -40000, -40000],
    ['2026-11', 0, -40000],
    ['2026-12', 20000, -20000],
  ])
})

test('por mes incluye el mes actual aunque no tenga movimiento y la inversión sin fecha cuenta ahora', () => {
  expect(porMes([], [{ fecha: '', montoCents: 100 }], hoy)).toHaveLength(1)
  expect(porMes([{ fecha: '2026-10-01', netoCents: 1, gananciaRealCents: 1 }], [], hoy).at(-1)?.mes).toBe('2026-12')
  expect(porMes([], [], hoy)).toEqual([])
})

test('ritmo: promedio de los últimos 3 meses; con menos historia, los meses que haya', () => {
  expect(ritmoMensual(ventas, hoy)).toBe(10000) // oct-dic: 30000 / 3
  expect(ritmoMensual([{ fecha: '2026-12-02', netoCents: 9000, gananciaRealCents: 0 }], hoy)).toBe(9000) // un solo mes
  expect(ritmoMensual([{ fecha: '2026-06-02', netoCents: 9000, gananciaRealCents: 0 }], hoy)).toBe(0) // fuera de la ventana
  expect(ritmoMensual([], hoy)).toBe(0)
})

test('proyección y meses para recuperar', () => {
  expect(proyectar(-20000, 10000, hoy, 3)).toEqual([
    { mes: '2027-01', balanceCents: -10000 },
    { mes: '2027-02', balanceCents: 0 },
    { mes: '2027-03', balanceCents: 10000 },
  ])
  expect(mesesParaRecuperar(-20000, 10000)).toBe(2)
  expect(mesesParaRecuperar(-20001, 10000)).toBe(3)
  expect(mesesParaRecuperar(-20000, 0)).toBeNull()
  expect(mesesParaRecuperar(500, 0)).toBe(0)
})

test('sumaMeses cruza de año', () => {
  expect(sumaMeses('2026-11', 3)).toBe('2027-02')
  expect(sumaMeses('2026-01', -1)).toBe('2025-12')
})
