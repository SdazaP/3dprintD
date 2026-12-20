import { Link, useParams } from 'react-router'
import Calculadora from '../calculadora/Calculadora'
import { useCotizaciones } from './useCotizaciones'

export default function EditarCotizacionPage() {
  const { cotizacionId } = useParams()
  const lista = useCotizaciones()
  if (!lista) return null
  const c = lista.find((x) => x.id === cotizacionId)
  if (!c) return <p className="text-sm">No se encontró la cotización. <Link to="/cotizaciones" className="underline">Volver al historial</Link></p>
  if (c.estado !== 'cotizada') return <p className="text-sm">Esta cotización ya se fabricó; ya no se puede editar. <Link to={`/cotizaciones/${c.id}`} className="underline">Ver la cotización</Link></p>
  return <Calculadora key={c.id} cot={c} />
}
