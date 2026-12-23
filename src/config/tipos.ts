// Parámetros del negocio que precargan la calculadora. Dinero en centavos.
export type ConfigNegocio = {
  cp: string
  tarifaHoraCents: number
  potenciaW: number
  impresoraCents: number
  vidaUtilHoras: number
  gastosMensualesCents: number
  piezasPorMes: number // ya no se captura; respaldo mientras no haya horasPorMes
  horasPorMes?: number // horas de impresión al mes; sin valor los gastos fijos van por pieza
  empaqueCents: number
  margenPct: number
  ivaPct: number
  proyeccionMensualCents?: number // ritmo de ventas netas al mes que fijó el usuario; sin valor se usa el promedio de 3 meses
}

export const CONFIG_INICIAL: ConfigNegocio = {
  cp: '90370',
  tarifaHoraCents: 4000,
  potenciaW: 400,
  impresoraCents: 0,
  vidaUtilHoras: 5000,
  gastosMensualesCents: 0,
  piezasPorMes: 100,
  empaqueCents: 0,
  margenPct: 100,
  ivaPct: 16,
}

// Historial de tarifa de luz (solo se agrega): la vigente es la más reciente
export type TarifaLuz = { id: string; kwhCents: number; cp: string; fecha: Date }

export const TARIFA_INICIAL_CENTS = 200 // $2/kWh
export const DIAS_REVISION = 60 // se recuerda revisar cada 2 meses

export function tarifaVencida(fecha: Date, hoy: Date, dias = DIAS_REVISION) {
  return hoy.getTime() - fecha.getTime() > dias * 86_400_000
}
