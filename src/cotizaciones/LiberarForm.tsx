import { useState } from 'react'
import CampoNumero from '../config/CampoNumero'

type Linea = { figuraId: string; nombre: string; n: number }

// Encargo que el cliente no compró: elige cuántas de cada figura pasan a existencias y por qué
export default function LiberarForm({ apartadas, onConfirmar, onCancelar }: { apartadas: Linea[]; onConfirmar: (cantidades: Record<string, number>, motivo: string) => Promise<void>; onCancelar: () => void }) {
  const [cantidades, setCantidades] = useState<Record<string, number>>(() => Object.fromEntries(apartadas.map((a) => [a.figuraId, a.n])))
  const [motivo, setMotivo] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setEnviando(true)
    try {
      await onConfirmar(cantidades, motivo)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar. Intenta de nuevo.')
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-3">
      <p className="text-sm text-zinc-600">Las unidades dejan de estar apartadas y se suman a las existencias de cada figura. Queda registrado en auditoría.</p>
      <div className="grid grid-cols-2 gap-3">
        {apartadas.map((a) => (
          <CampoNumero key={a.figuraId} etiqueta={`${a.nombre} (de ${a.n})`} valor={cantidades[a.figuraId]} onCambio={(v) => setCantidades((c) => ({ ...c, [a.figuraId]: v }))} />
        ))}
      </div>
      <label className="flex flex-col gap-1 text-sm">
        Motivo
        <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="El cliente ya no las compró" className="min-h-11 rounded-xl border border-zinc-300 bg-white px-3 text-base" />
      </label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button disabled={enviando || !motivo.trim()} className="min-h-11 rounded-xl bg-primary px-4 text-sm text-white disabled:opacity-50">Pasar a existencias</button>
        <button type="button" onClick={onCancelar} className="min-h-11 rounded-xl border border-zinc-300 px-4 text-sm">Cancelar</button>
      </div>
    </form>
  )
}
