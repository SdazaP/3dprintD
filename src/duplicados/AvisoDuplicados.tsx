import { Link } from 'react-router'
import { useDuplicados } from './useDuplicados'

// Aviso global: aparece en cuanto la sincronización junta dos registros de lo mismo
export default function AvisoDuplicados() {
  const d = useDuplicados()
  const n = d ? d.piezas.length + d.ventas.length : 0
  if (!n) return null
  return (
    <p role="alert" className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-100 px-3 py-2 text-sm text-amber-900">
      <span>{n === 1 ? 'Hay un registro duplicado' : `Hay ${n} registros duplicados`} tras sincronizar. Elige cuál conservar.</span>
      <Link to="/duplicados" className="font-semibold underline">Revisar</Link>
    </p>
  )
}
