import { useState } from 'react'
import { aHoras, aHorasMinutos } from '../lib/duracion'

type Props = { etiqueta: string; valor: number; onCambio: (horas: number) => void }

// Horas y minutos como en el slicer; hacia fuera entrega horas decimales
export default function CampoDuracion({ etiqueta, valor, onCambio }: Props) {
  const [h0, m0] = aHorasMinutos(valor)
  const [horas, setHoras] = useState(String(h0))
  const [minutos, setMinutos] = useState(String(m0))
  const h = Number(horas || 0)
  const m = Number(minutos || 0)
  const horasOk = Number.isInteger(h) && h >= 0
  const minutosOk = Number.isInteger(m) && m >= 0 && m <= 59

  const cambiar = (hTexto: string, mTexto: string) => {
    const nh = Number(hTexto || 0)
    const nm = Number(mTexto || 0)
    if (Number.isInteger(nh) && nh >= 0 && Number.isInteger(nm) && nm >= 0 && nm <= 59) onCambio(aHoras(nh, nm))
  }

  const campo = 'min-h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-base'
  return (
    <fieldset className="col-span-2 flex flex-col gap-1 text-sm">
      <legend className="mb-1">{etiqueta}</legend>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1">
          Horas
          <input inputMode="numeric" value={horas} aria-invalid={!horasOk} onChange={(e) => { setHoras(e.target.value); cambiar(e.target.value, minutos) }} className={campo} />
        </label>
        <label className="flex flex-col gap-1">
          Minutos
          <input inputMode="numeric" value={minutos} aria-invalid={!minutosOk} aria-describedby={minutosOk ? undefined : 'minutos-error'} onChange={(e) => { setMinutos(e.target.value); cambiar(horas, e.target.value) }} className={campo} />
        </label>
      </div>
      {!horasOk && <p role="alert" className="text-red-700">Escribe las horas como número entero.</p>}
      {!minutosOk && <p id="minutos-error" role="alert" className="text-red-700">Los minutos van de 0 a 59.</p>}
    </fieldset>
  )
}
