import { useState } from 'react'

// Confirmación obligatoria para acciones críticas: describe qué pasa y pide el motivo para la auditoría.
export default function ConfirmarArchivado({
  titulo,
  boton = 'Archivar',
  onConfirmar,
  onCancelar,
}: {
  titulo: string
  boton?: string
  onConfirmar: (motivo: string) => void | Promise<void>
  onCancelar: () => void
}) {
  const [motivo, setMotivo] = useState('')
  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="archivar-titulo" className="fixed inset-0 grid place-items-center bg-black/40 p-4">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (motivo.trim()) onConfirmar(motivo.trim())
        }}
        className="flex w-full max-w-sm flex-col gap-3 rounded-2xl bg-white p-5"
      >
        <h2 id="archivar-titulo" className="text-lg font-semibold">{titulo}</h2>
        <p className="text-sm text-zinc-600">No se borra: se archiva y queda registrado quién lo hizo y por qué.</p>
        <label className="flex flex-col gap-1 text-sm">
          Motivo
          <input value={motivo} onChange={(e) => setMotivo(e.target.value)} className="min-h-11 rounded-xl border border-zinc-300 px-3" />
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancelar} className="min-h-11 rounded-xl border border-zinc-300 px-4">Cancelar</button>
          <button disabled={!motivo.trim()} className="min-h-11 rounded-xl bg-red-700 px-4 text-white disabled:opacity-50">{boton}</button>
        </div>
      </form>
    </div>
  )
}
