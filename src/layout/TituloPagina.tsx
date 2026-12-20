import type { ReactNode } from 'react'

// Encabezado de pantalla como en la referencia: título grande, una línea de qué hace la pantalla y sus acciones a la derecha
export default function TituloPagina({ titulo, subtitulo, children }: { titulo: string; subtitulo: string; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="titulo-pantalla">{titulo}</h1>
        <p className="mt-1 text-[0.9375rem] text-zinc-600">{subtitulo}</p>
      </div>
      {children && <div className="flex gap-2">{children}</div>}
    </div>
  )
}
