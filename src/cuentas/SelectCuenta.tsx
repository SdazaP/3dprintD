import SelectCatalogo from '../catalogo/SelectCatalogo'
import { buscarOpcion, idCatalogo } from '../catalogo/useCatalogo'
import { nombreCuenta } from './cuentas'
import { useCuentas } from './useCuentas'

// A diferencia del cliente, la venta guarda el id de la cuenta: renombrarla no separa su saldo
export default function SelectCuenta({ etiqueta, valor, onCambio }: { etiqueta: string; valor: string; onCambio: (id: string) => void }) {
  const cuentas = useCuentas()
  return <SelectCatalogo etiqueta={etiqueta} col="cuentas" opciones={cuentas} valor={nombreCuenta(cuentas, valor)} onCambio={(nombre) => onCambio(buscarOpcion(cuentas, nombre)?.id ?? idCatalogo(nombre))} textoNuevo="+ Nueva cuenta…" />
}
