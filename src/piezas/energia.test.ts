import { expect, test } from 'vitest'
import { energiaPieza, energiaPorMes, formatKwh } from './energia'

const cot = (horas: number, piezas: number, electricidad: number) => ({ entrada: { horasImpresion: horas, potenciaW: 400 } as never, desglose: { electricidad } as never, piezas })
const cots = new Map([['c1', cot(2.5, 2, 200)], ['c2', cot(1, 1, 80)]])

test('usa lo guardado en la pieza y, si no hay, su cotización', () => {
  expect(energiaPieza({ cotizacionId: 'c1', kwh: 3, luzCents: 600 }, cots)).toEqual({ kwh: 3, cents: 600 })
  expect(energiaPieza({ cotizacionId: 'c1' }, cots)).toEqual({ kwh: 2, cents: 400 })
  expect(energiaPieza({ cotizacionId: 'archivada' }, cots)).toBeNull()
})

test('suma por mes de fabricación, separa las del taller y cuenta las que no se pudieron calcular', () => {
  const meses = energiaPorMes([
    { cotizacionId: 'c1', creado: new Date(2026, 11, 3), estado: 'vendida' },
    { cotizacionId: 'c2', creado: new Date(2026, 11, 31, 23, 50), estado: 'interna' },
    { cotizacionId: 'x', creado: new Date(2026, 11, 5), estado: 'fabricada' },
    { cotizacionId: 'x', kwh: 1.5, luzCents: 300, creado: new Date(2026, 10, 20), estado: 'fabricada' },
  ], cots)
  expect(meses).toEqual([
    { mes: '2026-12', kwh: 2.4, cents: 480, internaCents: 80, sinDatos: 1 },
    { mes: '2026-11', kwh: 1.5, cents: 300, internaCents: 0, sinDatos: 0 },
  ])
  expect(formatKwh(2.45)).toBe('2.5 kWh')
})
