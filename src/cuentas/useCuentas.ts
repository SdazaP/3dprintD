import { useCatalogo } from '../catalogo/useCatalogo'
import { conEfectivo } from './cuentas'

// Las cuentas activas, con Efectivo primero; mientras cargan, solo Efectivo
export const useCuentas = () => conEfectivo(useCatalogo('cuentas')?.activos ?? [])
