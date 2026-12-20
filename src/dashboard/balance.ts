// Balance de caja: ventas netas (sin IVA) menos todo lo invertido. Está en rojo hasta que lo vendido cubre lo gastado.
// No resta luz, empaque ni gastos fijos: no se registran como gasto. Todo en centavos; los meses son 'AAAA-MM'.

export type VentaDato = { fecha: string; netoCents: number; gananciaRealCents: number }
export type InversionDato = { fecha: string; montoCents: number }
export type FilaMes = { mes: string; ventasCents: number; gananciaCents: number; invertidoCents: number; flujoCents: number; acumuladoCents: number }

export const mesActual = (d = new Date()) => d.toLocaleDateString('en-CA').slice(0, 7)

export function sumaMeses(mes: string, n: number) {
  const [y, m] = mes.split('-').map(Number)
  const t = y * 12 + (m - 1) + n
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`
}

const indice = (mes: string) => {
  const [y, m] = mes.split('-').map(Number)
  return y * 12 + (m - 1)
}
// Una inversión sin fecha (carretes antiguos editados) cuenta en el mes actual
const mesDe = (fecha: string, hoy: string) => (fecha ? fecha.slice(0, 7) : hoy)

export function resumen(ventas: VentaDato[], inversiones: InversionDato[]) {
  const ventasNetas = ventas.reduce((s, v) => s + v.netoCents, 0)
  const ganancia = ventas.reduce((s, v) => s + v.gananciaRealCents, 0)
  const invertido = inversiones.reduce((s, i) => s + i.montoCents, 0)
  const balance = ventasNetas - invertido
  return { ventasNetas, ganancia, invertido, balance, enRojo: balance < 0, roi: invertido > 0 ? balance / invertido : null }
}

export function porMes(ventas: VentaDato[], inversiones: InversionDato[], hoy: string): FilaMes[] {
  if (!ventas.length && !inversiones.length) return []
  const filas = new Map<string, FilaMes>()
  const fila = (mes: string) => filas.get(mes) ?? { mes, ventasCents: 0, gananciaCents: 0, invertidoCents: 0, flujoCents: 0, acumuladoCents: 0 }
  for (const v of ventas) {
    const f = fila(mesDe(v.fecha, hoy))
    f.ventasCents += v.netoCents
    f.gananciaCents += v.gananciaRealCents
    filas.set(f.mes, f)
  }
  for (const i of inversiones) {
    const f = fila(mesDe(i.fecha, hoy))
    f.invertidoCents += i.montoCents
    filas.set(f.mes, f)
  }
  const meses = [...filas.keys(), hoy].sort()
  const salida: FilaMes[] = []
  let acumulado = 0
  // Sin huecos: los meses sin movimiento también aparecen
  for (let m = meses[0]; indice(m) <= indice(meses[meses.length - 1]); m = sumaMeses(m, 1)) {
    const f = fila(m)
    f.flujoCents = f.ventasCents - f.invertidoCents
    acumulado += f.flujoCents
    f.acumuladoCents = acumulado
    salida.push(f)
  }
  return salida
}

// Promedio mensual de ventas netas de los últimos `n` meses (con menos historia, los meses que haya)
export function ritmoMensual(ventas: VentaDato[], hoy: string, n = 3) {
  if (!ventas.length) return 0
  const primero = ventas.map((v) => mesDe(v.fecha, hoy)).sort()[0]
  const ventana = Math.min(n, indice(hoy) - indice(primero) + 1)
  const desde = indice(hoy) - ventana + 1
  const suma = ventas.filter((v) => indice(mesDe(v.fecha, hoy)) >= desde).reduce((s, v) => s + v.netoCents, 0)
  return Math.round(suma / Math.max(1, ventana))
}

// Supone que no habrá nuevas inversiones: solo suma el ritmo de ventas cada mes
export function proyectar(balanceCents: number, ritmoCents: number, hoy: string, meses = 6) {
  return Array.from({ length: meses }, (_, i) => ({ mes: sumaMeses(hoy, i + 1), balanceCents: balanceCents + ritmoCents * (i + 1) }))
}

export function mesesParaRecuperar(balanceCents: number, ritmoCents: number) {
  if (balanceCents >= 0) return 0
  return ritmoCents > 0 ? Math.ceil(-balanceCents / ritmoCents) : null
}
