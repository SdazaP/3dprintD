import { expect, test } from 'vitest'
import { cotizar, type EntradaCotizacion } from './cotizador'

// Valores de ejemplo de aprende3d.com/calculadora (resultado de la página: 172.69)
const ejemplo: EntradaCotizacion = {
  materiales: [{ gramos: 55, carreteCents: 50000, carreteGramos: 1000 }],
  disenoCents: 0,
  tarifaHoraCents: 4000,
  minutosPostproceso: 10,
  minutosEmpaque: 5,
  minutosSoporte: 2,
  extras: [],
  horasImpresion: 2,
  tarifaKwhCents: 200,
  potenciaW: 400,
  impresoraCents: 1000000,
  vidaUtilHoras: 5000,
  gastosMensualesCents: 50000,
  piezasPorMes: 100,
  empaqueCents: 2500,
  envioCents: 10000,
  otrosCents: 0,
  margenPct: 100,
  ivaPct: 16,
}

test('réplica de la calculadora de aprende3d: total 172.69', () => {
  const d = cotizar(ejemplo)
  expect(d).toMatchObject({
    material: 2750,
    manoDeObra: 1133,
    electricidad: 160,
    depreciacion: 400,
    gastosFijos: 500,
    subtotal: 7443,
    precioBase: 14887,
    iva: 2382,
    total: 17269,
    ganancia: 7443,
  })
})

test('multicolor suma filamentos y evita dividir entre cero', () => {
  const d = cotizar({ ...ejemplo, materiales: [...ejemplo.materiales, { gramos: 10, carreteCents: 50000, carreteGramos: 0 }] })
  expect(d.material).toBe(2750)
})

test('el envío es solo referencia', () => {
  expect(cotizar({ ...ejemplo, envioCents: 99999 }).total).toBe(17269)
})
