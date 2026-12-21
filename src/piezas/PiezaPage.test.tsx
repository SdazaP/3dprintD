import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { expect, test, vi } from 'vitest'
import { AuthContext } from '../auth/context'
import { CONFIG_INICIAL } from '../config/tipos'
import { NegocioContext } from '../negocio/context'

const vender = vi.fn().mockResolvedValue(undefined)
vi.mock('../firebase', () => ({ db: {} }))
vi.mock('../catalogo/useClientes', () => ({ useClientes: () => [{ id: 'ana', nombre: 'Ana' }, { id: 'juan', nombre: 'Juan' }] }))
vi.mock('firebase/firestore', () => ({ doc: vi.fn(), onSnapshot: vi.fn(() => () => {}) }))
vi.mock('./vender', () => ({ vender: (...a: unknown[]) => vender(...a) }))
vi.mock('../filamentos/useFilamentos', () => ({
  useFilamentos: (conArchivados: boolean) => (conArchivados ? [{ id: 'f1', marca: 'Sunlu', material: 'PLA', color: 'Rojo' }, { id: 'f2', marca: 'eSun', material: 'PETG', color: 'Negro', eliminado: true }] : []),
}))
vi.mock('../config/useConfig', () => ({ useConfig: () => ({ config: CONFIG_INICIAL, tarifa: null }) }))
vi.mock('./usePiezas', () => ({
  usePiezas: () => [{
    id: 'p2', proyecto: 'Llavero', cliente: '', cantidad: 2, mermaGramos: 8, estado: 'fabricada', creado: new Date('2026-12-19'), costoMaterialRealCents: 6040,
    usos: [{ filamentoId: 'f1', gramos: 100, mermaGramos: 8 }, { filamentoId: 'f2', gramos: 20, mermaGramos: 0 }, { filamentoId: 'fx', gramos: 5, mermaGramos: 0 }],
    precioCotizadoCents: 0, costoCotizadoCents: 0, costoRealCents: 0,
  }, {
    id: 'p1', proyecto: 'Dragón', cliente: 'Juan', cantidad: 1, usos: [], mermaGramos: 0, estado: 'fabricada', creado: new Date('2026-12-19'),
    precioCotizadoCents: 17269, precioBaseCotizadoCents: 14887, gananciaCotizadaCents: 7444, costoCotizadoCents: 7443, costoRealCents: 7443,
  }],
}))
const { default: PiezaPage } = await import('./PiezaPage')

const ver = (id = 'p1') =>
  render(
    <MemoryRouter initialEntries={[`/piezas/${id}`]}>
      <AuthContext value={{ uid: 'u1', email: 'a@b.c' } as never}>
        <NegocioContext value={{ id: 'n1', nombre: 'N', propietarioUid: 'u1', miembroUids: ['u1'] }}>
          <Routes><Route path="/piezas/:piezaId" element={<PiezaPage />} /></Routes>
        </NegocioContext>
      </AuthContext>
    </MemoryRouter>,
  )

test('precarga el precio cotizado y muestra la ganancia real sobre el neto', () => {
  ver()
  expect(screen.getByLabelText('Cobrado ($)')).toHaveValue('172.69')
  expect(screen.getByTestId('ganancia-previa').textContent).toContain('74.44')
})

test('registra la venta con lo capturado', async () => {
  ver()
  await userEvent.clear(screen.getByLabelText('Cobrado ($)'))
  await userEvent.type(screen.getByLabelText('Cobrado ($)'), '116')
  await userEvent.click(screen.getByLabelText(/incluye IVA/))
  await userEvent.click(screen.getByRole('button', { name: 'Registrar venta' }))
  expect(vender).toHaveBeenCalledWith('n1', expect.objectContaining({ id: 'p1' }), expect.objectContaining({ cobradoCents: 11600, incluyeIva: false, ivaPct: 16, cliente: 'Juan' }), 'u1')
})

test('muestra el filamento usado, con carretes archivados y eliminados', () => {
  ver('p2')
  const sec = screen.getByRole('region', { name: 'Filamento usado' })
  expect(sec.textContent).toContain('Sunlu PLA Rojo')
  expect(sec.textContent).toContain('100 g usados + 8 g de merma')
  expect(sec.textContent).toContain('eSun PETG Negro')
  expect(sec.textContent).toContain('Carrete eliminado')
  expect(screen.getByTestId('gramos-total').textContent).toBe('133 g')
  expect(sec.textContent).toContain('60.40')
})

test('pieza sin filamento registrado', () => {
  ver()
  expect(screen.getByText('No se registró el filamento de esta pieza.')).toBeInTheDocument()
})
