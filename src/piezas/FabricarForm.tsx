import { useState } from 'react'
import CampoNumero from '../config/CampoNumero'
import type { Cotizacion } from '../cotizaciones/useCotizaciones'
import { nombreFilamento, type Filamento } from '../filamentos/tipos'
import type { Uso } from './armarPieza'

// Registra la fabricación: por cada filamento de la cotización, qué carrete se usó y cuántos gramos (más merma)
export default function FabricarForm({
  cot,
  filamentos,
  onConfirmar,
  onCancelar,
}: {
  cot: Cotizacion
  filamentos: Filamento[]
  onConfirmar: (usos: Uso[]) => Promise<void>
  onCancelar: () => void
}) {
  const [usos, setUsos] = useState<Uso[]>(() =>
    cot.entrada.materiales.map((m) => ({
      filamentoId: filamentos.some((f) => f.id === m.filamentoId) ? m.filamentoId! : '',
      gramos: m.gramos * cot.piezas,
      mermaGramos: 0,
    })),
  )
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const set = (i: number, p: Partial<Uso>) => setUsos((u) => u.map((x, j) => (j === i ? { ...x, ...p } : x)))

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setEnviando(true)
    try {
      await onConfirmar(usos)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar. Intenta de nuevo.')
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-3 rounded-3xl bg-white p-5 print:hidden">
      <h3 className="text-lg font-semibold">Registrar fabricación</h3>
      <p className="text-sm text-zinc-600">Se descontará el filamento del inventario. La merma es lo que se desperdició (purga, fallas).</p>
      {usos.map((u, i) => (
        <fieldset key={i} className="grid grid-cols-2 gap-3 rounded-xl border border-zinc-200 p-3">
          <legend className="px-1 text-sm text-zinc-600">Filamento {i + 1}</legend>
          <label className="col-span-2 flex flex-col gap-1 text-sm">
            Carrete usado
            <select value={u.filamentoId} onChange={(e) => set(i, { filamentoId: e.target.value })} className="min-h-11 rounded-xl border border-zinc-300 bg-white px-3 text-base">
              <option value="">Elegir carrete…</option>
              {filamentos.map((f) => (
                <option key={f.id} value={f.id}>{nombreFilamento(f)} ({f.restanteGramos} g)</option>
              ))}
            </select>
          </label>
          <CampoNumero etiqueta="Gramos usados" valor={u.gramos} onCambio={(v) => set(i, { gramos: v })} />
          <CampoNumero etiqueta="Merma" unidad="g" valor={u.mermaGramos} onCambio={(v) => set(i, { mermaGramos: v })} />
        </fieldset>
      ))}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button disabled={enviando} className="min-h-11 rounded-xl bg-primary px-4 text-white disabled:opacity-50">Confirmar fabricación</button>
        <button type="button" onClick={onCancelar} className="min-h-11 rounded-xl border border-zinc-300 px-4">Cancelar</button>
      </div>
    </form>
  )
}
