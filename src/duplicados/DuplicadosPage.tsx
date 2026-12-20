import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import ConfirmarArchivado from '../auditoria/ConfirmarArchivado'
import { useAuth } from '../auth/context'
import { formatMXN } from '../lib/money'
import { useNegocio } from '../negocio/context'
import type { Pieza } from '../piezas/tipos'
import type { Venta } from '../piezas/useVentas'
import { conservarPieza, conservarTodas, conservarVenta } from './resolver'
import TituloPagina from '../layout/TituloPagina'
import { useDuplicados } from './useDuplicados'

const cuando = (d: Date) => d.toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })

type Pendiente = { titulo: string; ejecutar: (motivo: string) => Promise<void> }

export default function DuplicadosPage() {
  const d = useDuplicados()
  const user = useAuth()!
  const { id } = useNegocio()
  const [pendiente, setPendiente] = useState<Pendiente | null>(null)
  const [error, setError] = useState('')
  if (!d) return null
  const actor = { uid: user.uid, email: user.email }
  const quien = (uid?: string) => (!uid ? '' : uid === user.uid ? 'Tú' : 'Tu socio')

  async function correr(f: () => Promise<void>) {
    setError('')
    try {
      await f()
    } catch {
      setError('No se pudo guardar. Intenta de nuevo.')
    }
  }

  if (!d.piezas.length && !d.ventas.length) {
    return <p className="text-sm text-zinc-600">No hay registros duplicados. <Link to="/" className="underline">Volver al resumen</Link></p>
  }

  return (
    <div className="flex flex-col gap-4 pb-10">
      <TituloPagina titulo="Duplicados" subtitulo="Registros que se juntaron al sincronizar. Elige cuál conservar." />
      <p className="text-sm text-zinc-600">Estos registros parecen repetidos: pasa cuando dos personas hacen lo mismo sin conexión y al sincronizar se juntan. Elige cuál conservar; lo demás se archiva con auditoría y no se borra.</p>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

      {d.piezas.map((g) => (
        <Grupo key={g.clave} titulo={`Pieza fabricada ${g.registros.length} veces: ${g.registros[0].proyecto}`} nota="Si archivas una, su filamento vuelve al inventario.">
          {g.registros.map((p: Pieza, i) => (
            <Tarjeta
              key={p.id}
              etiqueta={`Registro ${i + 1} · ${cuando(p.creado)}${quien(p.uid) ? ' · ' + quien(p.uid) : ''}`}
              lineas={[
                `Estado: ${p.estado === 'vendida' ? 'vendida' : p.estado === 'interna' ? 'uso interno' : 'por vender'}`,
                `Filamento: ${p.usos.reduce((s, u) => s + u.gramos + u.mermaGramos, 0)} g (merma ${p.mermaGramos} g)`,
                `Costo real: ${formatMXN(p.costoRealCents)}`,
              ]}
              boton="Conservar este y archivar los demás"
              onClick={() =>
                setPendiente({
                  titulo: `¿Conservar el registro ${i + 1} de "${p.proyecto}" y archivar ${g.registros.length - 1} más?`,
                  ejecutar: (motivo) => conservarPieza(id, p, g.registros.filter((o) => o.id !== p.id), d.todasVentas, motivo, actor),
                })
              }
            />
          ))}
          <button type="button" onClick={() => correr(() => conservarTodas(id, 'piezas', g.registros.map((p) => p.id)))} className="min-h-11 self-start rounded-xl border border-zinc-300 px-4 text-sm">
            Son piezas distintas: conservar todas
          </button>
        </Grupo>
      ))}

      {d.ventas.map((g) => {
        const pieza = d.todasPiezas.find((p) => p.id === g.clave)
        return (
          <Grupo key={g.clave} titulo={`Venta registrada ${g.registros.length} veces: ${g.registros[0].proyecto}`} nota="Si dejas las dos, el balance cuenta las dos ventas.">
            {g.registros.map((v: Venta, i) => (
              <Tarjeta
                key={v.id}
                etiqueta={`Registro ${i + 1} · ${cuando(v.creado)}${quien(v.uid) ? ' · ' + quien(v.uid) : ''}`}
                lineas={[`Fecha de venta: ${v.fecha}`, `Cobrado: ${formatMXN(v.cobradoCents)}`, `Ganancia real: ${formatMXN(v.gananciaRealCents)}`]}
                boton="Conservar esta y archivar las demás"
                onClick={() =>
                  setPendiente({
                    titulo: `¿Conservar la venta ${i + 1} de "${v.proyecto}" y archivar ${g.registros.length - 1} más?`,
                    ejecutar: (motivo) => conservarVenta(id, pieza, v, g.registros.filter((o) => o.id !== v.id), motivo, actor),
                  })
                }
              />
            ))}
            <button type="button" onClick={() => correr(() => conservarTodas(id, 'ventas', g.registros.map((v) => v.id)))} className="min-h-11 self-start rounded-xl border border-zinc-300 px-4 text-sm">
              Son ventas distintas: conservar todas
            </button>
          </Grupo>
        )
      })}

      {pendiente && (
        <ConfirmarArchivado
          titulo={pendiente.titulo}
          boton="Conservar y archivar"
          onCancelar={() => setPendiente(null)}
          onConfirmar={async (motivo) => {
            const p = pendiente
            setPendiente(null)
            await correr(() => p.ejecutar(motivo))
          }}
        />
      )}
    </div>
  )
}

function Grupo({ titulo, nota, children }: { titulo: string; nota: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4">
      <h2 className="font-semibold">{titulo}</h2>
      <p className="text-xs text-zinc-600">{nota}</p>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </section>
  )
}

function Tarjeta({ etiqueta, lineas, boton, onClick }: { etiqueta: string; lineas: string[]; boton: string; onClick: () => void }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl bg-white p-3 text-sm shadow">
      <p className="font-medium">{etiqueta}</p>
      {lineas.map((l) => <p key={l}>{l}</p>)}
      <button type="button" onClick={onClick} className="mt-2 min-h-11 rounded-xl bg-primary px-3 text-white">{boton}</button>
    </div>
  )
}
