import type { ReactNode } from 'react'
import { formatMXN } from '../lib/money'

export type Disponibilidad = 'libre' | 'apartada' | 'agotada'

// Foto del producto; sin foto todavía, su inicial sobre el tono del fondo
export function FotoFigura({ nombre, foto }: { nombre: string; foto?: string }) {
  return (
    <div className="foto grid place-items-center">
      {foto ? <img src={foto} alt="" loading="lazy" /> : <span aria-hidden="true" className="text-5xl font-extrabold tracking-tight text-[var(--control)]">{nombre.trim().slice(0, 1).toUpperCase()}</span>}
    </div>
  )
}

// Miniatura para las filas de una lista
export function FotoMini({ nombre, foto }: { nombre: string; foto?: string }) {
  return (
    <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-[var(--raised)] text-lg font-extrabold text-[var(--control)]">
      {foto ? <img src={foto} alt="" loading="lazy" className="size-full object-cover" /> : nombre.trim().slice(0, 1).toUpperCase()}
    </span>
  )
}

// La figura como foto con su etiqueta colgada: nombre, datos, precio y disponibilidad
export default function Ficha({ nombre, foto, datos, precioCents, disponibilidad, estado, children }: {
  nombre: string; foto?: string; datos: string; precioCents: number; disponibilidad: Disponibilidad; estado: string; children?: ReactNode
}) {
  return (
    <>
      <FotoFigura nombre={nombre} foto={foto} />
      <span className={`etiqueta block ${disponibilidad === 'libre' ? '' : disponibilidad}`}>
        <span className="block truncate text-[0.9375rem] font-bold leading-snug">{nombre}</span>
        <span className="block truncate text-xs text-zinc-600">{datos}</span>
        <span className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <strong className="text-lg font-extrabold tabular-nums">{formatMXN(precioCents)}</strong>
          <span className={`punto ${disponibilidad}`}>{estado}</span>
        </span>
        {children}
      </span>
    </>
  )
}
