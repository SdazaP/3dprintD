import { useState } from 'react'
import Icono from '../layout/Icono'
import { promptInstall, useInstalacion } from './pwa'

const KEY = 'instalar-ahora-no'
const leerAhoraNo = () => {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false // almacenamiento bloqueado: el aviso solo se quita mientras la app está abierta
  }
}

// Resumen (celular): solo cuando Chrome deja instalar y no se dijo "Ahora no" en este celular
export function AvisoInstalar() {
  const estado = useInstalacion()
  const [ahoraNo, setAhoraNo] = useState(leerAhoraNo)
  if (estado !== 'lista' || ahoraNo) return null
  function descartar() {
    setAhoraNo(true)
    try {
      localStorage.setItem(KEY, '1')
    } catch {
      // ver leerAhoraNo
    }
  }
  return (
    <section aria-label="Instalar app" className="!mb-0 flex flex-col gap-3 rounded-2xl bg-white p-5 lg:hidden">
      <p><strong className="block">Instala la app en tu celular</strong><span className="text-sm text-zinc-600">Ábrela desde tu pantalla de inicio, también sin conexión.</span></p>
      <div className="flex gap-2">
        <button type="button" onClick={promptInstall} className="min-h-11 flex-1 rounded-xl bg-primary px-4">Instalar</button>
        <button type="button" onClick={descartar} className="min-h-11 rounded-xl border border-zinc-300 px-4">Ahora no</button>
      </div>
    </section>
  )
}

// Menú "Más": abre la ventana de Chrome; si Chrome no la ofrece, muestra cómo hacerlo a mano
export function OpcionInstalar({ className }: { className: string }) {
  const estado = useInstalacion()
  const [pasos, setPasos] = useState(false)
  if (!estado) return null
  return (
    <>
      <button type="button" onClick={estado === 'lista' ? promptInstall : () => setPasos(!pasos)} aria-expanded={estado === 'pasos' ? pasos : undefined} className={className}><Icono nombre="descargar" />Instalar app</button>
      {estado === 'pasos' && pasos && (
        <div className="mx-3 mb-2 rounded-xl bg-[var(--raised)] p-4 text-sm">
          <ol className="flex list-decimal flex-col gap-1 pl-4">
            <li>Abre esta página en Chrome.</li>
            <li>Toca el menú ⋮, arriba a la derecha.</li>
            <li>Elige "Agregar a pantalla principal" y luego "Instalar".</li>
          </ol>
          <p className="mt-2 text-zinc-600">Si ya la instalaste, ábrela desde tu pantalla de inicio.</p>
        </div>
      )}
    </>
  )
}
