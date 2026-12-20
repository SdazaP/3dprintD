import { useState } from 'react'
import { toCents } from '../lib/money'

type Props = { etiqueta: string; valor: number; onCambio: (v: number) => void; unidad?: string; dinero?: boolean }

// Campo de texto: el dinero se captura en pesos y se guarda en centavos
export default function CampoNumero({ etiqueta, valor, onCambio, unidad, dinero }: Props) {
  const mostrar = dinero ? (valor / 100).toFixed(2) : String(valor)
  const [texto, setTexto] = useState(mostrar)
  return (
    <label className="flex flex-col gap-1 text-sm">
      {etiqueta}{unidad ? ` (${unidad})` : ''}
      <input
        inputMode="decimal"
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value)
          const n = dinero ? toCents(e.target.value) : Number(e.target.value)
          if (n !== null && Number.isFinite(n) && n >= 0) onCambio(n)
        }}
        className="min-h-11 rounded-xl border border-zinc-300 bg-white px-3 text-base"
      />
    </label>
  )
}
