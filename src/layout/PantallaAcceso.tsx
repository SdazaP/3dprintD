import type { ReactNode } from 'react'
import Icono, { Marca, type NombreIcono } from './Icono'

const puntos: [NombreIcono, string, string][] = [
  ['calculadora', 'Cotiza con números reales', 'Material, horas, luz a tu tarifa, desgaste y margen.'],
  ['filamentos', 'Sabe cuánto filamento queda', 'Cada pieza fabricada descuenta su carrete.'],
  ['inversiones', 'Ve cuándo recuperas lo invertido', 'Balance, ganancia real y proyección por mes.'],
]

// Marco de las pantallas sin sesión o sin negocio: la foto del taller a un lado, la marca y la acción al otro
export default function PantallaAcceso({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-[var(--chrome)] p-3 sm:p-6">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-2xl border border-[var(--edge)] bg-[var(--frame)] lg:grid-cols-[1fr_1.05fr]">
        <figure className="relative h-44 sm:h-60 lg:h-auto lg:min-h-[38rem]">
          <img src="/img/taller.webp" alt="Una impresora 3D imprimiendo una maceta verde, con carretes de filamento en la repisa de atrás" className="absolute inset-0 size-full object-cover" />
        </figure>
        <section className="sin-tarjeta flex flex-col gap-8 p-6 sm:p-10">
          <div className="flex items-center gap-2.5">
            <Marca className="size-9" />
            <span className="text-lg font-extrabold tracking-tight">Impresión 3D</span>
          </div>
          <div>
            <h1 className="max-w-md text-[2rem] font-extrabold leading-[1.1] tracking-tight sm:text-[2.75rem]">Cotiza, fabrica y vende sabiendo cuánto ganas.</h1>
            <ul className="mt-6 hidden flex-col gap-4 sm:flex">
              {puntos.map(([icono, titulo, texto]) => (
                <li key={titulo} className="flex gap-3">
                  <Icono nombre={icono} className="mt-0.5 size-5 shrink-0 text-[var(--brand)]" />
                  <span>
                    <span className="block font-semibold">{titulo}</span>
                    <span className="text-sm text-zinc-600">{texto}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-auto flex flex-col gap-5">{children}</div>
        </section>
      </div>
    </main>
  )
}
