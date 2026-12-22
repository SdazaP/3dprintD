import { expect, test } from 'vitest'
import { armarEventos, compactMXN, diaLocal, gananciaPorDia, luzMes, monthGrid, porDia, resumenMes, sumarMes, tituloMes } from './calendario'

test('monthGrid: diciembre 2026 empieza en martes y termina en semana completa', () => {
  const g = monthGrid('2026-12')
  expect(g[0].slice(0, 3)).toEqual([null, null, '2026-12-01'])
  expect(g.every((w) => w.length === 7)).toBe(true)
  expect(g.flat().filter(Boolean)).toHaveLength(31)
})

test('diaLocal no se mueve de día cerca de medianoche', () => {
  expect(diaLocal(new Date(2026, 11, 19, 23, 50))).toBe('2026-12-19')
  expect(diaLocal(new Date(2026, 11, 20, 0, 5))).toBe('2026-12-20')
})

test('sumarMes cruza el año y tituloMes', () => {
  expect(sumarMes('2026-01', -1)).toBe('2025-12')
  expect(sumarMes('2026-12', 1)).toBe('2027-01')
  expect(tituloMes('2026-11')).toBe('Noviembre 2026')
})

test('compactMXN', () => {
  expect(compactMXN(25800)).toBe('$258')
  expect(compactMXN(120000)).toBe('$1.2k')
  expect(compactMXN(-4500)).toBe('-$45')
})

test('armarEventos ubica cada registro en su día y deja fuera inversiones sin fecha', () => {
  const ev = armarEventos({
    cotizaciones: [{ id: 'c1', proyecto: 'Dragón', creado: new Date(2026, 11, 3, 22), desglose: { total: 1000, subtotal: 600 } as never, piezas: 2, entrada: {} as never }],
    piezas: [{ id: 'p1', cotizacionId: 'c1', proyecto: 'Dragón', creado: new Date(2026, 11, 4), costoRealCents: 1300, kwh: 1.2, luzCents: 240 }],
    ventas: [{ id: 'v1', piezaId: 'p1', proyecto: 'Dragón', fecha: '2026-12-05', gananciaRealCents: 700 }],
    inversiones: [{ id: 'i1', concepto: 'PLA', fecha: '2026-12-05', montoCents: 40000 }, { id: 'i2', concepto: 'Viejo', fecha: '', montoCents: 1 }],
  })
  const dias = porDia(ev)
  expect(dias['2026-12-03'][0]).toMatchObject({ tipo: 'cotizacion', montoCents: 2000, href: '/cotizaciones/c1' })
  expect(dias['2026-12-04'][0]).toMatchObject({ tipo: 'fabricacion', href: '/piezas/p1' })
  expect(dias['2026-12-05'].map((e) => e.tipo)).toEqual(['venta', 'inversion'])
  expect(dias['2026-12-05'][0].href).toBe('/piezas/p1')
  expect(ev).toHaveLength(4)
  expect(luzMes(ev)).toEqual({ kwh: 1.2, cents: 240 })
})

test('ganancia por día y resumen del mes, con pérdidas', () => {
  const ev = [
    { id: '1', tipo: 'venta' as const, fecha: '2026-12-05', titulo: 'a', montoCents: 7000, href: '' },
    { id: '2', tipo: 'venta' as const, fecha: '2026-12-05', titulo: 'b', montoCents: -2000, href: '' },
    { id: '3', tipo: 'venta' as const, fecha: '2026-12-06', titulo: 'c', montoCents: -500, href: '' },
    { id: '4', tipo: 'inversion' as const, fecha: '2026-12-06', titulo: 'd', montoCents: 40000, href: '' },
    { id: '5', tipo: 'fabricacion' as const, fecha: '2026-12-07', titulo: 'e', montoCents: 900, href: '' },
  ]
  expect(gananciaPorDia(ev)).toEqual({ '2026-12-05': 5000, '2026-12-06': -500 })
  expect(resumenMes(ev)).toEqual({ ganancia: 4500, ventas: 3, fabricadas: 1, cotizadas: 0, invertido: 40000 })
  expect(resumenMes([])).toMatchObject({ ganancia: 0, ventas: 0 })
})

test('una venta del punto de venta enlaza a su detalle', () => {
  const ev = armarEventos({ cotizaciones: [], piezas: [], inversiones: [], ventas: [{ id: 'v9', proyecto: 'Dragón ×2', fecha: '2026-12-21', gananciaRealCents: 100 }] })
  expect(ev[0].href).toBe('/ventas/v9')
})
