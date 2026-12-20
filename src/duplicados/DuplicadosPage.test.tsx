import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { AuthContext } from '../auth/context'
import { NegocioContext } from '../negocio/context'

const datos = vi.hoisted(() => ({ piezas: [] as unknown[], ventas: [] as unknown[] }))
const r = vi.hoisted(() => ({ conservarPieza: vi.fn().mockResolvedValue(undefined), conservarVenta: vi.fn().mockResolvedValue(undefined), conservarTodas: vi.fn().mockResolvedValue(undefined) }))
vi.mock('../piezas/usePiezas', () => ({ usePiezas: () => datos.piezas }))
vi.mock('../piezas/useVentas', () => ({ useVentas: () => datos.ventas }))
vi.mock('./resolver', () => r)
const { default: DuplicadosPage } = await import('./DuplicadosPage')
const { default: AvisoDuplicados } = await import('./AvisoDuplicados')

const pieza = (id: string, uid: string, min: number) => ({ id, cotizacionId: 'c1', proyecto: 'Dragón', usos: [{ filamentoId: 'f', gramos: 100, mermaGramos: 10 }], mermaGramos: 10, costoRealCents: 5500, estado: 'fabricada', uid, creado: new Date(2026, 11, 19, 10, min) })
beforeEach(() => {
  Object.values(r).forEach((f) => f.mockClear())
  datos.piezas = [pieza('p1', 'yo', 0), pieza('p2', 'socio', 5)]
  datos.ventas = []
})

const ver = (ui = <DuplicadosPage />) =>
  render(
    <MemoryRouter>
      <AuthContext value={{ uid: 'yo', email: 'y@x.c' } as never}>
        <NegocioContext value={{ id: 'n1', nombre: 'N', propietarioUid: 'yo', miembroUids: ['yo', 'socio'] }}>{ui}</NegocioContext>
      </AuthContext>
    </MemoryRouter>,
  )

test('muestra los dos registros con quién los hizo', () => {
  ver()
  expect(screen.getByText(/Registro 1 .* Tú/)).toBeInTheDocument()
  expect(screen.getByText(/Registro 2 .* Tu socio/)).toBeInTheDocument()
})

test('conservar uno pide motivo y archiva el otro', async () => {
  ver()
  await userEvent.click(screen.getAllByRole('button', { name: /Conservar este/ })[1])
  await userEvent.type(screen.getByLabelText('Motivo'), 'lo hizo mi socio')
  await userEvent.click(screen.getByRole('button', { name: 'Conservar y archivar' }))
  expect(r.conservarPieza).toHaveBeenCalledWith('n1', expect.objectContaining({ id: 'p2' }), [expect.objectContaining({ id: 'p1' })], [], 'lo hizo mi socio', { uid: 'yo', email: 'y@x.c' })
})

test('conservar todas no pide motivo', async () => {
  ver()
  await userEvent.click(screen.getByRole('button', { name: /conservar todas/ }))
  expect(r.conservarTodas).toHaveBeenCalledWith('n1', 'piezas', ['p1', 'p2'])
})

test('un grupo ya revisado no genera aviso ni aparece', () => {
  datos.piezas = datos.piezas.map((p) => ({ ...(p as object), duplicadoRevisado: true }))
  ver(<><AvisoDuplicados /><DuplicadosPage /></>)
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.getByText(/No hay registros duplicados/)).toBeInTheDocument()
})

test('el aviso global cuenta los grupos y enlaza a la revisión', () => {
  ver(<AvisoDuplicados />)
  expect(screen.getByRole('alert')).toHaveTextContent('Hay un registro duplicado')
  expect(screen.getByRole('link', { name: 'Revisar' })).toHaveAttribute('href', '/duplicados')
})

test('muestra las ventas repetidas', () => {
  datos.piezas = [pieza('p1', 'yo', 0)]
  datos.ventas = [1, 2].map((n) => ({ id: `v${n}`, piezaId: 'p1', proyecto: 'Dragón', fecha: '2026-12-19', cobradoCents: 11600, netoCents: 10000, gananciaRealCents: 4500, uid: 'yo', creado: new Date(2026, 11, 19, 11, n) }))
  ver()
  expect(screen.getByText(/Venta registrada 2 veces/)).toBeInTheDocument()
})
