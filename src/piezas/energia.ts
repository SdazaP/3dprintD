import { diaLocal } from '../calendario/calendario'
import type { Cotizacion } from '../cotizaciones/useCotizaciones'
import type { Pieza } from './tipos'

export type Energia = { kwh: number; cents: number }
type CotEnergia = Pick<Cotizacion, 'entrada' | 'desglose' | 'piezas'>

// La misma luz que se cotizó: horas por pieza × piezas × watts, y el costo eléctrico del desglose
export const calcularEnergia = (c: CotEnergia): Energia => ({
  kwh: (c.entrada.horasImpresion * c.entrada.potenciaW * c.piezas) / 1000,
  cents: c.desglose.electricidad * c.piezas,
})

// Las piezas fabricadas antes de guardar kwh se calculan con su cotización; sin ella no se puede (null)
export function energiaPieza(p: Pick<Pieza, 'cotizacionId' | 'kwh' | 'luzCents'>, cotizaciones: Map<string, CotEnergia>): Energia | null {
  if (p.kwh !== undefined && p.luzCents !== undefined) return { kwh: p.kwh, cents: p.luzCents }
  const c = cotizaciones.get(p.cotizacionId)
  return c ? calcularEnergia(c) : null
}

export type EnergiaMes = Energia & { mes: string; internaCents: number; sinDatos: number }

// Por mes de fabricación (AAAA-MM), del más reciente al más antiguo; incluye las herramientas del taller
export function energiaPorMes(piezas: Pick<Pieza, 'cotizacionId' | 'kwh' | 'luzCents' | 'creado' | 'estado'>[], cotizaciones: Map<string, CotEnergia>): EnergiaMes[] {
  const meses = new Map<string, EnergiaMes>()
  for (const p of piezas) {
    const mes = diaLocal(p.creado).slice(0, 7)
    const m = meses.get(mes) ?? { mes, kwh: 0, cents: 0, internaCents: 0, sinDatos: 0 }
    const e = energiaPieza(p, cotizaciones)
    if (!e) m.sinDatos++
    else {
      m.kwh += e.kwh
      m.cents += e.cents
      if (p.estado === 'interna') m.internaCents += e.cents
    }
    meses.set(mes, m)
  }
  return [...meses.values()].sort((a, b) => b.mes.localeCompare(a.mes))
}

export const formatKwh = (kwh: number) => `${kwh.toLocaleString('es-MX', { maximumFractionDigits: 1 })} kWh`

export type HorasSugeridas = { horas: number; meses: number; incompleto: boolean }

// Promedio de horas de impresión fabricadas al mes, para sugerir "Horas de impresión al mes".
// Usa los 3 meses completos anteriores que tengan fabricaciones; si no hay, el mes en curso (incompleto).
// shortcut: horas = kWh ÷ potencia de hoy; si cambiaste de impresora, el promedio se desvía. Guardar horas por pieza lo corrige.
export function horasSugeridas(meses: EnergiaMes[], potenciaW: number, hoy: Date): HorasSugeridas | null {
  if (potenciaW <= 0) return null
  const mes = (atras: number) => diaLocal(new Date(hoy.getFullYear(), hoy.getMonth() - atras, 1)).slice(0, 7)
  const kwhDe = (m: string) => meses.find((x) => x.mes === m && x.kwh > 0)?.kwh
  const completos = [mes(1), mes(2), mes(3)].map(kwhDe).filter((k) => k !== undefined)
  const kwh = completos.length ? completos.reduce((s, k) => s + k, 0) / completos.length : kwhDe(mes(0))
  if (kwh === undefined) return null
  return { horas: Math.max(1, Math.round((kwh * 1000) / potenciaW)), meses: completos.length || 1, incompleto: !completos.length }
}
