import type { ReactNode } from 'react'
import { Link } from 'react-router'

// Encabezado del detalle de un registro: regreso a la lista, nombre, datos y estado, con sus acciones a la derecha
export default function EncabezadoDetalle({ volver, volverTexto, titulo, datos, estado, children }: { volver: string; volverTexto: string; titulo: string; datos: string; estado?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <Link to={volver} className="mb-2 inline-flex min-h-9 items-center gap-1 text-sm text-zinc-600 hover:text-[var(--ink)] print:hidden">
          <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
          {volverTexto}
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="titulo-pantalla">{titulo}</h1>
          {estado}
        </div>
        <p className="mt-1 text-[0.9375rem] text-zinc-600">{datos}</p>
      </div>
      {children && <div className="flex flex-wrap gap-2 print:hidden">{children}</div>}
    </header>
  )
}
