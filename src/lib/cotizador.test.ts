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

test('con horas al mes, los gastos fijos se cargan por hora de impresión de la pieza', () => {
  const porHora = { ...ejemplo, gastosMensualesCents: 50000, horasPorMes: 100 } // $5.00 por hora
  expect(cotizar({ ...porHora, horasImpresion: 2 }).gastosFijos).toBe(1000)
  expect(cotizar({ ...porHora, horasImpresion: 0.5 }).gastosFijos).toBe(250)
  expect(cotizar({ ...porHora, horasImpresion: 8 }).gastosFijos).toBe(4000)
  // sin horas al mes (o en 0): por pieza, igual que aprende3d
  expect(cotizar({ ...ejemplo, horasImpresion: 8 }).gastosFijos).toBe(500)
  expect(cotizar({ ...porHora, horasPorMes: 0, horasImpresion: 8 }).gastosFijos).toBe(500)
  // y entra al subtotal: 2 h pasa de $5 a $10 de gastos fijos
  expect(cotizar({ ...porHora, horasImpresion: 2 }).subtotal - cotizar(ejemplo).subtotal).toBe(500)
})
