import { expect, test } from 'vitest'
import { energiaPieza, horasSugeridas, energiaPorMes, formatKwh } from './energia'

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

test('horas sugeridas: promedio de los 3 meses completos con fabricaciones; si no hay, el mes en curso', () => {
  const hoy = new Date(2026, 11, 22)
  const m = (mes: string, kwh: number) => ({ mes, kwh, cents: 0, internaCents: 0, sinDatos: 0 })
  // nov 8 kWh y oct 4 kWh → 6 kWh ÷ 400 W = 15 h; septiembre sin datos no cuenta, diciembre (en curso) tampoco
  expect(horasSugeridas([m('2026-12', 40), m('2026-11', 8), m('2026-10', 4), m('2026-08', 100)], 400, hoy)).toEqual({ horas: 15, meses: 2, incompleto: false })
  expect(horasSugeridas([m('2026-12', 2)], 400, hoy)).toEqual({ horas: 5, meses: 1, incompleto: true })
  expect(horasSugeridas([], 400, hoy)).toBeNull()
  expect(horasSugeridas([m('2026-11', 8)], 0, hoy)).toBeNull()
})
