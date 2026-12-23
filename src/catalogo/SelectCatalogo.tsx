import { useState } from 'react'
import { useNegocio } from '../negocio/context'
import { agregarACatalogo, buscarOpcion, idCatalogo, type ColeccionCatalogo, type Opcion } from './useCatalogo'

const NUEVO = '\u0000nuevo'

type Props = {
  etiqueta: string
  col: ColeccionCatalogo
  opciones: Opcion[]
  valor: string
  onCambio: (nombre: string) => void
  textoNuevo: string // "+ Nueva marca…"
  sinValor?: string // texto de la opción vacía cuando el campo es opcional ("Sin cliente")
}

// Guarda el nombre como texto en el registro; el catálogo solo da las opciones
export default function SelectCatalogo({ etiqueta, col, opciones, valor, onCambio, textoNuevo, sinValor }: Props) {
  const { id } = useNegocio()
  const [nuevo, setNuevo] = useState<string | null>(null)
  const [error, setError] = useState('')
  const campo = 'min-h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-base'
  const fuera = valor && !opciones.some((o) => o.nombre === valor) // archivado o renombrado: se conserva

  async function agregar() {
    const nombre = (nuevo ?? '').trim()
    if (!idCatalogo(nombre)) return
    setError('')
    // También por id: el nombre anterior de una opción renombrada es la misma opción; agregarlo le regresaría el nombre viejo
    const existente = buscarOpcion(opciones, nombre) ?? opciones.find((o) => o.id === idCatalogo(nombre))
    try {
      if (!existente) await agregarACatalogo(id, col, [nombre])
      onCambio(existente?.nombre ?? nombre)
      setNuevo(null)
    } catch {
      setError('No se pudo agregar. Intenta de nuevo.')
    }
  }

  if (nuevo !== null)
    return (
      <div className="flex flex-col gap-1 text-sm">
        <label className="flex flex-col gap-1">
          {etiqueta}
          <input
            autoFocus
            value={nuevo}
            onChange={(e) => setNuevo(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                agregar()
              }
              if (e.key === 'Escape') setNuevo(null)
            }}
            className={campo}
          />
        </label>
        <div className="flex gap-2">
          <button type="button" onClick={agregar} disabled={!idCatalogo(nuevo)} className="min-h-9 rounded-lg bg-primary px-3 text-sm text-white disabled:opacity-50">Agregar</button>
          <button type="button" onClick={() => setNuevo(null)} className="min-h-9 rounded-lg border border-zinc-300 px-3 text-sm">Cancelar</button>
        </div>
        {error && <p role="alert" className="text-red-700">{error}</p>}
      </div>
    )

  return (
    <label className="flex flex-col gap-1 text-sm">
      {etiqueta}
      <select value={valor} onChange={(e) => (e.target.value === NUEVO ? setNuevo('') : onCambio(e.target.value))} className={campo}>
        {sinValor !== undefined ? <option value="">{sinValor}</option> : !valor && <option value="" disabled>Elegir…</option>}
        {opciones.map((o) => <option key={o.id} value={o.nombre}>{o.nombre}</option>)}
        {fuera && <option value={valor}>{valor}</option>}
        <option value={NUEVO}>{textoNuevo}</option>
      </select>
    </label>
  )
}
