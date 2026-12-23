// Cálculo de cotización, réplica de aprende3d.com/calculadora. Todo el dinero entra y sale en centavos.
// Se calcula sin redondear y se redondea al mostrar cada concepto, igual que la página.

export type Material = { gramos: number; carreteCents: number; carreteGramos: number; filamentoId?: string }
export type Trabajador = { minutos: number; tarifaHoraCents: number }

export type EntradaCotizacion = {
  materiales: Material[] // uno por filamento (multicolor)
  disenoCents: number
  tarifaHoraCents: number
  minutosPostproceso: number
  minutosEmpaque: number
  minutosSoporte: number
  extras: Trabajador[]
  horasImpresion: number
  tarifaKwhCents: number // vigente al cotizar; se guarda con la cotización
  potenciaW: number
  impresoraCents: number
  vidaUtilHoras: number
  gastosMensualesCents: number
  piezasPorMes: number // respaldo: gastos fijos por pieza si no hay horasPorMes
  horasPorMes?: number // horas de impresión al mes: con él, los gastos fijos se cargan por hora de la pieza
  empaqueCents: number
  envioCents: number // solo referencia, no entra al precio
  otrosCents: number
  margenPct: number
  ivaPct: number
}

export type Desglose = {
  material: number
  diseno: number
  manoDeObra: number
  electricidad: number
  depreciacion: number
  gastosFijos: number
  empaque: number
  otros: number
  subtotal: number
  margen: number
  precioBase: number
  iva: number
  total: number // lo que paga el cliente
  ganancia: number // total que gano yo: margen
  envioReferencia: number
}

// shortcut: la comisión de plataforma de venta no está; falta confirmar cómo la calcula aprende3d (T6)
export function cotizar(e: EntradaCotizacion): Desglose {
  const material = e.materiales.reduce((s, m) => s + (m.carreteGramos > 0 ? (m.gramos / m.carreteGramos) * m.carreteCents : 0), 0)
  const minutos = [e.minutosPostproceso, e.minutosEmpaque, e.minutosSoporte]
  const manoDeObra =
    ((minutos.reduce((s, m) => s + m, 0)) / 60) * e.tarifaHoraCents + e.extras.reduce((s, x) => s + (x.minutos / 60) * x.tarifaHoraCents, 0)
  const electricidad = ((e.horasImpresion * e.potenciaW) / 1000) * e.tarifaKwhCents
  const depreciacion = e.vidaUtilHoras > 0 ? (e.impresoraCents / e.vidaUtilHoras) * e.horasImpresion : 0
  const gastosFijos = e.horasPorMes && e.horasPorMes > 0
    ? (e.gastosMensualesCents / e.horasPorMes) * e.horasImpresion
    : e.piezasPorMes > 0 ? e.gastosMensualesCents / e.piezasPorMes : 0

  const subtotal = material + e.disenoCents + manoDeObra + electricidad + depreciacion + gastosFijos + e.empaqueCents + e.otrosCents
  const base = subtotal * (1 + e.margenPct / 100)
  const precioBase = Math.round(base)
  const ganancia = Math.round(base - subtotal) // sin redondear antes: la página muestra 74.43, no 74.44
  const iva = Math.round((precioBase * e.ivaPct) / 100)

  return {
    material: Math.round(material),
    diseno: e.disenoCents,
    manoDeObra: Math.round(manoDeObra),
    electricidad: Math.round(electricidad),
    depreciacion: Math.round(depreciacion),
    gastosFijos: Math.round(gastosFijos),
    empaque: e.empaqueCents,
    otros: e.otrosCents,
    subtotal: Math.round(subtotal),
    margen: ganancia,
    precioBase,
    iva,
    total: precioBase + iva,
    ganancia,
    envioReferencia: e.envioCents,
  }
}
