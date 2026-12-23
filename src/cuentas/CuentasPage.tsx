import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useAuth } from '../auth/context'
import { archivar } from '../auditoria/archivar'
import ConfirmarArchivado from '../auditoria/ConfirmarArchivado'
import { agregarACatalogo, buscarOpcion, idCatalogo, renombrarEnCatalogo, useCatalogo, type Opcion } from '../catalogo/useCatalogo'
import TituloPagina from '../layout/TituloPagina'
import { formatMXN } from '../lib/money'
import { useNegocio } from '../negocio/context'
import { useVentas } from '../piezas/useVentas'
import { conEfectivo, EFECTIVO, renglones, saldos, type Renglon } from './cuentas'
import MovimientoForm from './MovimientoForm'
import { useMovimientos, type Movimiento } from './movimientos'

const PAGINA = 20
const campo = 'min-h-11 min-w-0 flex-1 rounded-xl border border-zinc-300 bg-white px-3 text-base'

export default function CuentasPage() {
  const cat = useCatalogo('cuentas')
  const ventas = useVentas()
  const movimientos = useMovimientos()
  const [params, setParams] = useSearchParams()
  if (!cat || !ventas || !movimientos) return null

  const activas = conEfectivo(cat.activos)
  const todos = renglones(ventas, movimientos, activas)
  const saldo = saldos(todos)
  // Una cuenta archivada vuelve a verse si su saldo deja de ser cero (por ejemplo, al anular una venta que entró ahí)
  const archivadas = [...saldo].filter(([id, n]) => n !== 0 && !activas.some((c) => c.id === id)).map(([id]) => ({ id, nombre: `${id} (archivada)` }))
  const cuentas = [...activas, ...archivadas]
  const total = todos.reduce((s, r) => s + r.montoCents, 0)
  const ganancia = ventas.reduce((s, v) => s + v.gananciaRealCents, 0)
  const actual = cuentas.find((c) => c.id === params.get('cuenta')) ?? EFECTIVO

  return (
    <div className="pb-10">
      <TituloPagina titulo="Cuentas" subtitulo="El dinero que tienes y en dónde está." />
      <div className="grid items-start gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <section aria-label="Dinero total" className="tarjeta-oscura flex flex-col gap-3 rounded-2xl p-6">
            <p className="text-base font-semibold">Dinero total</p>
            <p className="numeral text-[2.5rem]" data-testid="dinero-total">{formatMXN(total)}</p>
            <p className="mudo text-sm">Lo cobrado, con IVA, más tus entradas y menos gastos y retiros. Tus ventas han dejado <strong className="tabular-nums" data-testid="ganancia">{formatMXN(ganancia)}</strong> de ganancia real.</p>
          </section>
          <section aria-label="Tus cuentas" className="flex flex-col gap-3 rounded-3xl bg-white p-3">
            <ul className="flex flex-col gap-1">
              {cuentas.map((c) => (
                <li key={c.id}>
                  <button type="button" aria-pressed={c.id === actual.id} onClick={() => setParams({ cuenta: c.id }, { replace: true })} className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl px-3 text-left ${c.id === actual.id ? 'bg-[var(--pos-bg)]' : 'hover:bg-[var(--raised)]'}`}>
                    <span className="min-w-0 truncate font-semibold">{c.nombre}</span>{' '}
                    <span className="text-lg font-extrabold tabular-nums">{formatMXN(saldo.get(c.id) ?? 0)}</span>
                  </button>
                </li>
              ))}
            </ul>
            <NuevaCuenta cuentas={activas} />
          </section>
        </div>
        <Movimientos key={actual.id} cuenta={actual} cuentas={activas} saldoCents={saldo.get(actual.id) ?? 0} lista={todos.filter((r) => r.cuentaId === actual.id)} />
      </div>
    </div>
  )
}

// El id sale del nombre original: no se puede repetir un nombre, ni uno que otra cuenta tuvo antes de renombrarse, porque se juntarían sus saldos
function nombreOcupado(nombre: string, cuentas: Opcion[], propia?: Opcion) {
  const igual = buscarOpcion(cuentas, nombre) ?? cuentas.find((c) => c.id === idCatalogo(nombre))
  return igual && igual.id !== propia?.id ? `Ya existe la cuenta "${igual.nombre}"${idCatalogo(igual.nombre) === idCatalogo(nombre) ? '' : ', que antes se llamaba así'}.` : ''
}

function NuevaCuenta({ cuentas }: { cuentas: Opcion[] }) {
  const { id } = useNegocio()
  const [nombre, setNombre] = useState('')
  const [error, setError] = useState('')
  async function agregar(e: React.FormEvent) {
    e.preventDefault()
    const ocupado = nombreOcupado(nombre, cuentas)
    setError(ocupado)
    if (ocupado) return
    try {
      await agregarACatalogo(id, 'cuentas', [nombre])
      setNombre('')
    } catch {
      setError('No se pudo guardar. Intenta de nuevo.')
    }
  }
  return (
    <form onSubmit={agregar} className="flex flex-col gap-2 border-t border-[var(--line)] pt-3">
      <div className="flex gap-2">
        <input aria-label="Nueva cuenta" placeholder="Nueva cuenta: Banco…" value={nombre} onChange={(e) => setNombre(e.target.value)} className={campo} />
        <button disabled={!idCatalogo(nombre)} className="min-h-11 rounded-xl bg-primary px-4 disabled:opacity-50">Agregar</button>
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </form>
  )
}

function Movimientos({ cuenta, cuentas, saldoCents, lista }: { cuenta: Opcion; cuentas: Opcion[]; saldoCents: number; lista: Renglon[] }) {
  const { id } = useNegocio()
  const user = useAuth()!
  const [limite, setLimite] = useState(PAGINA)
  const [nombre, setNombre] = useState<string | null>(null) // null: no se está renombrando
  const [error, setError] = useState('')
  const [registrando, setRegistrando] = useState(false)
  const [aArchivar, setAArchivar] = useState<Movimiento | 'cuenta' | null>(null)
  const editable = cuenta.id !== EFECTIVO.id && cuentas.some((c) => c.id === cuenta.id)

  async function confirmarArchivado(motivo: string) {
    const x = aArchivar!
    setAArchivar(null)
    setError('')
    const actor = { uid: user.uid, email: user.email }
    try {
      if (x === 'cuenta') await archivar(id, 'cuentas', cuenta.id, { nombre: cuenta.nombre }, motivo, actor)
      else {
        const { id: movId, creado, ...antes } = x
        await archivar(id, 'movimientos', movId, { ...antes, creado: creado.toISOString() }, motivo, actor)
      }
    } catch {
      setError('No se pudo archivar. Intenta de nuevo.')
    }
  }

  async function renombrar(e: React.FormEvent) {
    e.preventDefault()
    const ocupado = nombreOcupado(nombre!, cuentas, cuenta)
    setError(ocupado)
    if (ocupado) return
    try {
      if (nombre!.trim() !== cuenta.nombre) await renombrarEnCatalogo(id, 'cuentas', cuenta, nombre!, { uid: user.uid, email: user.email })
      setNombre(null)
    } catch {
      setError('No se pudo guardar. Intenta de nuevo.')
    }
  }

  return (
    <section aria-labelledby="movimientos" className="flex min-w-0 flex-col gap-3 rounded-3xl bg-white p-5">
      {nombre === null ? (
        <div className="flex min-h-11 items-center justify-between gap-3">
          <h2 id="movimientos" className="min-w-0 truncate text-xl font-extrabold">{cuenta.nombre}</h2>
          {editable && (
            <div className="flex shrink-0 text-sm text-zinc-600">
              <button type="button" onClick={() => setNombre(cuenta.nombre)} className="min-h-11 px-2 underline">Renombrar</button>
              <button type="button" onClick={() => (saldoCents === 0 ? setAArchivar('cuenta') : setError(`Para archivarla, primero deja su saldo en cero: tiene ${formatMXN(saldoCents)}.`))} className="min-h-11 px-2 underline">Archivar cuenta</button>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={renombrar} className="flex flex-wrap gap-2">
          <h2 id="movimientos" className="sr-only">{cuenta.nombre}</h2>
          <input aria-label={`Nuevo nombre de ${cuenta.nombre}`} autoFocus value={nombre} onChange={(e) => setNombre(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setNombre(null)} className={campo} />
          <button disabled={!idCatalogo(nombre)} className="min-h-11 rounded-xl bg-primary px-4 disabled:opacity-50">Guardar</button>
          <button type="button" onClick={() => { setNombre(null); setError('') }} className="min-h-11 rounded-xl border border-zinc-300 px-4">Cancelar</button>
        </form>
      )}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {registrando ? (
        <MovimientoForm cuenta={cuenta} otras={cuentas.filter((c) => c.id !== cuenta.id)} saldoCents={saldoCents} onCerrar={() => setRegistrando(false)} />
      ) : (
        <button type="button" onClick={() => { setRegistrando(true); setError('') }} className="min-h-12 rounded-xl bg-primary px-5 text-sm sm:self-start">Registrar movimiento</button>
      )}
      {lista.length === 0 && <p className="text-sm text-zinc-600">Aún no hay movimientos en esta cuenta.</p>}
      <ul className="-mx-2 flex flex-col">
        {lista.slice(0, limite).map((r) => {
          const datos = (
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.9375rem] font-bold">{r.concepto}</span>
                <span className="block truncate text-zinc-600">{r.fecha.split('-').reverse().join('/')} · {r.detalle}</span>
              </span>
              <span className={`shrink-0 text-base font-extrabold tabular-nums ${r.montoCents > 0 ? 'text-[var(--green)]' : ''}`}>{r.montoCents > 0 ? '+' : ''}{formatMXN(r.montoCents)}</span>
            </>
          )
          const fila = 'fila flex items-center gap-3 rounded-2xl px-2 py-3 text-sm'
          return (
            <li key={r.id}>
              {r.movimiento ? (
                <div className={fila}>
                  {datos}
                  <button type="button" onClick={() => setAArchivar(r.movimiento!)} aria-label={`Archivar ${r.concepto}`} className="-my-2 min-h-11 text-zinc-600 underline">Archivar</button>
                </div>
              ) : <Link to={r.enlace!} className={fila}>{datos}</Link>}
            </li>
          )
        })}
      </ul>
      {lista.length > limite && <button type="button" onClick={() => setLimite((l) => l + PAGINA)} className="min-h-11 self-center rounded-xl border border-zinc-300 px-6">Mostrar más ({lista.length - limite})</button>}
      {aArchivar && <ConfirmarArchivado titulo={aArchivar === 'cuenta' ? `¿Archivar la cuenta "${cuenta.nombre}"?` : `¿Archivar "${aArchivar.concepto || 'Traspaso'}" de ${formatMXN(aArchivar.montoCents)}? Dejará de contar en ${aArchivar.tipo === 'traspaso' ? 'las dos cuentas' : 'el saldo'}.`} onConfirmar={confirmarArchivado} onCancelar={() => setAArchivar(null)} />}
    </section>
  )
}
