import type { Cotizacion } from '../cotizaciones/useCotizaciones'
import { nombreFilamento } from '../filamentos/tipos'
import type { Filamento } from '../filamentos/tipos'
import { calcularEnergia } from './energia'

export type Uso = { filamentoId: string; gramos: number; mermaGramos: number }
export type DatosFilamento = Pick<Filamento, 'marca' | 'material' | 'color' | 'carreteGramos' | 'costoCents' | 'restanteGramos'>

// Calcula la pieza fabricada y cuántos gramos se descuentan de cada carrete. No toca la base.
// El costo real cambia solo el material (gramos reales + merma); lo demás se toma de la cotización.
export function armarPieza(c: Pick<Cotizacion, 'id' | 'proyecto' | 'cliente' | 'desglose' | 'piezas' | 'usoInterno' | 'entrada'>, usos: Uso[], filamentos: Map<string, DatosFilamento>) {
  const descuentos = new Map<string, number>()
  let materialReal = 0
  let merma = 0
  for (const u of usos) {
    const f = filamentos.get(u.filamentoId)
    if (!f) throw new Error('Elige un carrete del inventario para cada filamento.')
    const total = u.gramos + u.mermaGramos
    descuentos.set(u.filamentoId, (descuentos.get(u.filamentoId) ?? 0) + total)
    materialReal += f.carreteGramos > 0 ? (total / f.carreteGramos) * f.costoCents : 0
    merma += u.mermaGramos
  }
  for (const [id, g] of descuentos) {
    const f = filamentos.get(id)!
    if (g > f.restanteGramos) throw new Error(`No alcanza ${nombreFilamento(f)}: quedan ${f.restanteGramos} g y se usan ${g} g. Corrige el restante en Filamentos si es incorrecto.`)
  }
  const d = c.desglose
  const costoCotizadoCents = d.subtotal * c.piezas
  const costoMaterialRealCents = Math.round(materialReal)
  const energia = calcularEnergia(c)
  return {
    pieza: {
      cotizacionId: c.id,
      proyecto: c.proyecto,
      cliente: c.cliente,
      cantidad: c.piezas,
      usos,
      mermaGramos: merma,
      precioCotizadoCents: d.total * c.piezas,
      precioBaseCotizadoCents: d.precioBase * c.piezas, // sin IVA
      gananciaCotizadaCents: d.ganancia * c.piezas,
      costoCotizadoCents,
      costoMaterialRealCents,
      costoRealCents: (d.subtotal - d.material) * c.piezas + costoMaterialRealCents,
      kwh: energia.kwh,
      luzCents: energia.cents,
      estado: c.usoInterno ? ('interna' as const) : ('fabricada' as const),
    },
    descuentos,
  }
}
