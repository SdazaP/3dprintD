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
