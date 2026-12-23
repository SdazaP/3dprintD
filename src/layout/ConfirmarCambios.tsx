export type Cambio = { campo: string; antes: string; despues: string }

// Lista "antes → después" para aceptar o no antes de aplicar una edición
export default function ConfirmarCambios({ titulo, texto, cambios, despues = 'Después', aceptar, cancelar, ocupado, error, onAceptar, onCancelar }: {
  titulo: string
  texto?: string
  cambios: Cambio[]
  despues?: string // encabezado de la columna nueva
  aceptar: string
  cancelar: string
  ocupado?: boolean
  error?: string
  onAceptar: () => void
  onCancelar: () => void
}) {
  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="cambios-titulo" className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
      <div className="flex max-h-full w-full max-w-lg flex-col gap-3 rounded-2xl bg-white p-5">
        <h2 id="cambios-titulo" className="text-lg font-semibold">{titulo}</h2>
        {texto && <p className="text-sm text-zinc-600">{texto}</p>}
        <div className="min-h-0 overflow-y-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-zinc-600"><tr><th className="py-1 pr-3 font-normal">Dato</th><th className="py-1 pr-3 font-normal">Antes</th><th className="py-1 font-normal">{despues}</th></tr></thead>
            <tbody>
              {cambios.map((c) => (
                <tr key={c.campo} className="border-t border-[var(--line)] align-top">
                  <th scope="row" className="py-2 pr-3 font-medium">{c.campo}</th>
                  <td className="py-2 pr-3 text-zinc-600 tabular-nums">{c.antes}</td>
                  <td className="py-2 font-semibold tabular-nums">{c.despues}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onCancelar} disabled={ocupado} className="min-h-11 rounded-xl border border-zinc-300 px-4">{cancelar}</button>
          <button type="button" autoFocus onClick={onAceptar} disabled={ocupado} className="min-h-11 rounded-xl bg-primary px-4 disabled:opacity-50">{aceptar}</button>
        </div>
      </div>
    </div>
  )
}
