import { usePiezas } from '../piezas/usePiezas'
import { useVentas } from '../piezas/useVentas'
import { duplicados } from './detectar'

// Piezas repetidas de una misma cotización y ventas repetidas de una misma pieza, de la más vieja a la más nueva
export function useDuplicados() {
  const piezas = usePiezas()
  const ventas = useVentas()
  if (!piezas || !ventas) return undefined
  const porFecha = <T extends { creado: Date }>(g: { clave: string; registros: T[] }) => ({ ...g, registros: [...g.registros].sort((a, b) => a.creado.getTime() - b.creado.getTime()) })
  return {
    piezas: duplicados(piezas, (p) => (p.figuras ? undefined : p.cotizacionId)) /* desde T31 una cotización con figuras se fabrica varias veces */.map(porFecha),
    ventas: duplicados(ventas, (v) => v.piezaId).map(porFecha),
    todasPiezas: piezas,
    todasVentas: ventas,
  }
}
