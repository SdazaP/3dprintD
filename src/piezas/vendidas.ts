import type { Cotizacion } from '../cotizaciones/useCotizaciones'
import type { Pieza } from './tipos'
import type { Venta } from './useVentas'

type P = Pick<Pieza, 'id' | 'cotizacionId' | 'figuras' | 'apartada' | 'creado'>
type C = Pick<Cotizacion, 'id' | 'liberadas'>

// Cuántas unidades de cada pieza ya se vendieron en el punto de venta. La venta no dice de qué tanda salió cada unidad:
// se cuentan primero a la pieza más antigua. Lo apartado se vende contra las piezas de su cotización; lo liberado, como existencias.
export function vendidasPorPieza(piezas: P[], ventas: Pick<Venta, 'lineas'>[], cots: C[]) {
  const vendido = new Map<string, number>() // por figura, o por cotización y figura si estaba apartada
  for (const l of ventas.flatMap((v) => v.lineas ?? [])) {
    const k = l.cotizacionId ? `${l.cotizacionId}/${l.figuraId}` : l.figuraId
    vendido.set(k, (vendido.get(k) ?? 0) + l.cantidad)
  }
  const liberado = new Map(cots.flatMap((c) => Object.entries(c.liberadas ?? {}).map(([f, n]) => [`${c.id}/${f}`, n] as const)))
  const toma = (m: Map<string, number>, k: string, max: number) => {
    const n = Math.min(max, m.get(k) ?? 0)
    if (n) m.set(k, m.get(k)! - n)
    return n
  }
  const salida = new Map<string, number>()
  for (const p of [...piezas].sort((a, b) => a.creado.getTime() - b.creado.getTime())) {
    let n = 0
    for (const { figuraId, cantidad } of p.figuras ?? []) {
      const k = `${p.cotizacionId}/${figuraId}`
      const delCliente = p.apartada ? toma(vendido, k, cantidad) : 0
      const enExistencias = p.apartada ? toma(liberado, k, cantidad - delCliente) : cantidad
      n += delCliente + toma(vendido, figuraId, enExistencias)
    }
    if (n) salida.set(p.id, n)
  }
  return salida
}
