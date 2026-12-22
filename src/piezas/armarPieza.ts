import type { Cotizacion } from '../cotizaciones/useCotizaciones'
import { nombreFilamento } from '../filamentos/tipos'
import type { Filamento } from '../filamentos/tipos'
import { calcularEnergia } from './energia'

export type Uso = { filamentoId: string; gramos: number; mermaGramos: number }
export type Unidad = { figuraId: string; nombre: string; cantidad: number }
type CotUnidades = Pick<Cotizacion, 'proyecto' | 'piezas' | 'figuras'>

// Qué figuras y cuántas de cada una pide la cotización; las de antes del catálogo (o de uso interno) son una sola línea sin figura
export const unidadesCotizadas = (c: CotUnidades): Unidad[] => (c.figuras?.length ? c.figuras : [{ figuraId: '', nombre: c.proyecto, cantidad: c.piezas }])

// Cuántas piezas de la cotización equivalen a lo fabricado: escala material, costos y luz cotizados
export function escalaFabricada(c: CotUnidades, unidades: Unidad[]) {
  const cotizadas = unidadesCotizadas(c).reduce((s, u) => s + u.cantidad, 0)
  const hechas = unidades.reduce((s, u) => s + u.cantidad, 0)
  return cotizadas > 0 ? (c.piezas * hechas) / cotizadas : 0
}
export type DatosFilamento = Pick<Filamento, 'marca' | 'material' | 'color' | 'carreteGramos' | 'costoCents' | 'restanteGramos'>

// Calcula la pieza fabricada y cuántos gramos se descuentan de cada carrete. No toca la base.
// El costo real cambia solo el material (gramos reales + merma); lo demás se toma de la cotización.
export function armarPieza(c: Pick<Cotizacion, 'id' | 'proyecto' | 'cliente' | 'desglose' | 'piezas' | 'usoInterno' | 'entrada' | 'figuras'>, usos: Uso[], filamentos: Map<string, DatosFilamento>, unidades = unidadesCotizadas(c)) {
  if (unidades.some((u) => !Number.isInteger(u.cantidad) || u.cantidad < 0)) throw new Error('Las unidades van en números enteros.')
  const cantidad = unidades.reduce((s, u) => s + u.cantidad, 0)
  if (cantidad < 1) throw new Error('Registra al menos una unidad fabricada.')
  const n = escalaFabricada(c, unidades)
  const figuras = c.usoInterno ? [] : unidades.filter((u) => u.figuraId && u.cantidad > 0).map((u) => ({ figuraId: u.figuraId, cantidad: u.cantidad }))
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
  const costoCotizadoCents = Math.round(d.subtotal * n)
  const costoMaterialRealCents = Math.round(materialReal)
  const energia = calcularEnergia({ ...c, piezas: n })
  return {
    pieza: {
      cotizacionId: c.id,
      proyecto: c.proyecto,
      cliente: c.cliente,
      cantidad,
      usos,
      mermaGramos: merma,
      precioCotizadoCents: Math.round(d.total * n),
      precioBaseCotizadoCents: Math.round(d.precioBase * n), // sin IVA
      gananciaCotizadaCents: Math.round(d.ganancia * n),
      costoCotizadoCents,
      costoMaterialRealCents,
      costoRealCents: Math.round((d.subtotal - d.material) * n) + costoMaterialRealCents,
      kwh: energia.kwh,
      luzCents: energia.cents,
      estado: c.usoInterno ? ('interna' as const) : ('fabricada' as const),
      // Con figuras, las unidades van a existencias (sin cliente) o se apartan para el cliente; no se vende el lote
      ...(figuras.length ? { figuras, enExistencias: true, ...(c.cliente ? { apartada: true } : {}) } : {}),
    },
    descuentos,
  }
}
