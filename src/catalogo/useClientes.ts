import { useCotizaciones } from '../cotizaciones/useCotizaciones'
import { useVentas } from '../piezas/useVentas'
import { useCatalogo, useLlenarCatalogo } from './useCatalogo'

// Clientes activos del catálogo; la primera vez se llena con los de cotizaciones y ventas
export function useClientes() {
  const cat = useCatalogo('clientes')
  const cots = useCotizaciones()
  const ventas = useVentas()
  useLlenarCatalogo('clientes', cat, cots && ventas ? [...cots.map((c) => c.cliente), ...ventas.map((v) => v.cliente ?? '')] : undefined)
  return cat?.activos ?? []
}
