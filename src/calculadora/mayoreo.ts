import type { EntradaCotizacion } from '../lib/cotizador'

// Mayoreo: varias piezas se imprimen juntas en una placa. Se captura la placa completa (como la da el slicer)
// y se guarda por pieza: gramos e impresión ÷ piezas por placa; los minutos de trabajo cuentan completos en cada placa,
// también en la última aunque lleve menos piezas, y se reparten entre el total.
type Captura = Pick<EntradaCotizacion, 'materiales' | 'horasImpresion' | 'minutosPostproceso' | 'minutosEmpaque' | 'minutosSoporte' | 'extras'>

const entero = (n: number) => Math.max(1, Math.round(n))
export const contarPlacas = (porPlaca: number, total: number) => Math.ceil(entero(total) / entero(porPlaca))

function escalar<T extends Captura>(e: T, material: number, minutos: number): T {
  return {
    ...e,
    materiales: e.materiales.map((m) => ({ ...m, gramos: m.gramos * material })),
    horasImpresion: e.horasImpresion * material,
    minutosPostproceso: e.minutosPostproceso * minutos,
    minutosEmpaque: e.minutosEmpaque * minutos,
    minutosSoporte: e.minutosSoporte * minutos,
    extras: e.extras.map((x) => ({ ...x, minutos: x.minutos * minutos })),
  }
}

// De la placa a una pieza (lo que se cotiza y se guarda)
export const aPieza = <T extends Captura>(e: T, porPlaca: number, total: number) =>
  escalar(e, 1 / entero(porPlaca), contarPlacas(porPlaca, total) / entero(total))

// De una pieza guardada a la placa (para volver a editarla)
export const aPlaca = <T extends Captura>(e: T, porPlaca: number, total: number) =>
  escalar(e, entero(porPlaca), entero(total) / contarPlacas(porPlaca, total))

// "6 placas: 5 de 10 y 1 de 3"
export function describirPlacas(porPlaca: number, total: number) {
  const p = entero(porPlaca), t = entero(total)
  const llenas = Math.floor(t / p), resto = t % p
  const de = (n: number, piezas: number) => `${n} ${n === 1 ? 'placa' : 'placas'} de ${piezas}`
  if (!resto) return de(llenas, p)
  if (!llenas) return de(1, resto)
  return `${llenas + 1} placas: ${llenas} de ${p} y 1 de ${resto}`
}
