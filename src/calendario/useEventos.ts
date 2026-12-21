import { useMemo } from 'react'
import { useCotizaciones } from '../cotizaciones/useCotizaciones'
import { useInversiones } from '../inversiones/useInversiones'
import { usePiezas } from '../piezas/usePiezas'
import { useVentas } from '../piezas/useVentas'
import { armarEventos } from './calendario'

// undefined hasta que cargan las cuatro colecciones
export function useEventos() {
  const cotizaciones = useCotizaciones()
  const piezas = usePiezas()
  const ventas = useVentas()
  const inversiones = useInversiones()
  return useMemo(
    () => (cotizaciones && piezas && ventas && inversiones ? armarEventos({ cotizaciones, piezas, ventas, inversiones }) : undefined),
    [cotizaciones, piezas, ventas, inversiones],
  )
}
