import { expect, test } from 'vitest'
import { CONFIG_INICIAL } from '../config/tipos'
import { cotizar } from '../lib/cotizador'
import { cambiosCotizacion } from './cambios'

const entrada = { ...CONFIG_INICIAL, materiales: [{ gramos: 5, carreteCents: 50000, carreteGramos: 1000 }], disenoCents: 0, minutosPostproceso: 120 / 53, minutosEmpaque: 0, minutosSoporte: 0, extras: [], horasImpresion: 0.5, tarifaKwhCents: 200, envioCents: 0, otrosCents: 0 }
const con = (p = {}, piezas = 53) => { const e = { ...entrada, ...p }; return { proyecto: 'Llavero', cliente: '', entrada: e, desglose: cotizar(e), piezas, mayoreo: { porPlaca: 10 } } }

test('sin cambios, o con diferencias de redondeo del mayoreo, la lista sale vacía', () => {
  expect(cambiosCotizacion(con(), con({ minutosPostproceso: 120 / 53 + 1e-12 }), [])).toEqual([])
})
test('trae lo que cambió, lo que se quitó y el precio total al final', () => {
  const r = cambiosCotizacion(con({ extras: [{ minutos: 10, tarifaHoraCents: 6000 }] }), con({ tarifaKwhCents: 300 }), [])
  expect(r.map((c) => c.campo)).toEqual(['Luz', 'Trabajador extra 1', 'Precio por pieza', 'Precio total'])
  expect(r[0]).toMatchObject({ antes: '$2.00/kWh', despues: '$3.00/kWh' })
  expect(r[1]).toMatchObject({ despues: '—' })
})
