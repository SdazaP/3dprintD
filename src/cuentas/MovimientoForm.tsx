import { useState } from 'react'
import { useAuth } from '../auth/context'
import type { Opcion } from '../catalogo/useCatalogo'
import CampoNumero from '../config/CampoNumero'
import { formatMXN } from '../lib/money'
import { useNegocio } from '../negocio/context'
import { armarMovimiento, registrarMovimiento, TIPOS, type TipoMovimiento } from './movimientos'

const AYUDA: Record<TipoMovimiento, string> = {
  entrada: 'Dinero que llega y no es una venta, como lo que ya tenías al empezar.',
  gasto: 'Algo que pagaste con esta cuenta. No cambia tu ganancia ni tus inversiones.',
  retiro: 'Dinero que tú o tu socio sacan del negocio.',
  traspaso: 'Pasa dinero a otra de tus cuentas; el total no cambia.',
}
const campo = 'min-h-11 rounded-xl border border-zinc-300 bg-white px-3 text-base'

export default function MovimientoForm({ cuenta, otras, saldoCents, onCerrar }: { cuenta: Opcion; otras: Opcion[]; saldoCents: number; onCerrar: () => void }) {
  const { id: negocioId } = useNegocio()
  const user = useAuth()!
  const [tipo, setTipo] = useState<TipoMovimiento>('gasto')
  const [montoCents, setMonto] = useState(0)
  const [fecha, setFecha] = useState(() => new Date().toLocaleDateString('en-CA')) // AAAA-MM-DD en hora local
  const [concepto, setConcepto] = useState('')
  const [destinoId, setDestino] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const queda = saldoCents - montoCents

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    const datos = { tipo, cuentaId: cuenta.id, destinoId, montoCents, fecha, concepto }
    try {
      armarMovimiento(datos) // valida antes de guardar
    } catch (err) {
      setError((err as Error).message)
      return
    }
    setGuardando(true)
    try {
      await registrarMovimiento(negocioId, datos, user.uid)
      onCerrar()
    } catch {
      setError('No se pudo guardar. Intenta de nuevo.')
      setGuardando(false)
    }
  }

  return (
    <form onSubmit={guardar} aria-label="Nuevo movimiento" className="flex flex-col gap-3 rounded-2xl bg-[var(--raised)] p-4">
      <div role="group" aria-label="Tipo" className="flex flex-wrap gap-2">
        {(Object.keys(TIPOS) as TipoMovimiento[]).map((t) => <button key={t} type="button" className="chip" aria-pressed={tipo === t} onClick={() => setTipo(t)}>{TIPOS[t]}</button>)}
      </div>
      <p className="text-sm text-zinc-600">{AYUDA[tipo]}</p>
      <div className="grid grid-cols-2 items-end gap-3">
        <CampoNumero etiqueta="Monto" unidad="$" dinero valor={montoCents} onCambio={setMonto} />
        <label className="flex flex-col gap-1 text-sm">Fecha<input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className={campo} /></label>
        {tipo === 'traspaso' && (
          <label className="col-span-2 flex flex-col gap-1 text-sm">
            Pasa a
            <select value={destinoId} onChange={(e) => setDestino(e.target.value)} className={campo}>
              <option value="">{otras.length ? 'Elegir cuenta…' : 'Primero agrega otra cuenta'}</option>
              {otras.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </label>
        )}
        <label className="col-span-2 flex flex-col gap-1 text-sm">Concepto{tipo === 'traspaso' ? ' (opcional)' : ''}<input value={concepto} onChange={(e) => setConcepto(e.target.value)} className={campo} /></label>
      </div>
      {tipo !== 'entrada' && montoCents > 0 && queda < 0 && <p role="status" className="rounded-xl bg-amber-100 p-3 text-sm text-amber-900">{cuenta.nombre} quedará en {formatMXN(queda)}. Puedes guardarlo, pero revisa si falta registrar una entrada.</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button disabled={guardando} className="min-h-11 flex-1 rounded-xl bg-primary px-4 disabled:opacity-50">Guardar {TIPOS[tipo].toLowerCase()}</button>
        <button type="button" onClick={onCerrar} className="min-h-11 rounded-xl border border-zinc-300 px-4">Cancelar</button>
      </div>
    </form>
  )
}
