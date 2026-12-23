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
vi.mock('../cuentas/useCuentas', () => ({ useCuentas: () => [{ id: 'efectivo', nombre: 'Efectivo' }, { id: 'banco', nombre: 'BBVA' }] }))
vi.mock('./useVentas', () => ({ useVentas: () => [] }))
vi.mock('./vender', () => ({ vender: (...a: unknown[]) => vender(...a) }))
vi.mock('../filamentos/useFilamentos', () => ({
  useFilamentos: (conArchivados: boolean) => (conArchivados ? [{ id: 'f1', marca: 'Sunlu', material: 'PLA', color: 'Rojo' }, { id: 'f2', marca: 'eSun', material: 'PETG', color: 'Negro', eliminado: true }] : []),
}))
vi.mock('../cotizaciones/useCotizaciones', () => ({
  useCotizaciones: () => [{
    id: 'c2', proyecto: 'Llavero', cliente: '', piezas: 2, estado: 'fabricada', creado: new Date('2026-12-18'),
    entrada: { horasImpresion: 3, tarifaKwhCents: 200, margenPct: 50, materiales: [{ gramos: 45 }, { gramos: 10 }] },
    desglose: { total: 12345 },
  }],
}))
vi.mock('../config/useConfig', () => ({ useConfig: () => ({ config: CONFIG_INICIAL, tarifa: null }) }))
vi.mock('./usePiezas', () => ({
  usePiezas: () => [{
    id: 'p2', cotizacionId: 'c2', proyecto: 'Llavero', cliente: '', cantidad: 2, mermaGramos: 8, estado: 'fabricada', creado: new Date('2026-12-19'), costoMaterialRealCents: 6040,
    usos: [{ filamentoId: 'f1', gramos: 100, mermaGramos: 8 }, { filamentoId: 'f2', gramos: 20, mermaGramos: 0 }, { filamentoId: 'fx', gramos: 5, mermaGramos: 0 }],
    precioCotizadoCents: 0, costoCotizadoCents: 0, costoRealCents: 0,
  }, {
    id: 'p1', cotizacionId: 'c-archivada', proyecto: 'Dragón', cliente: 'Juan', cantidad: 1, usos: [], mermaGramos: 0, estado: 'fabricada', creado: new Date('2026-12-19'),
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
  expect(vender).toHaveBeenCalledWith('n1', expect.objectContaining({ id: 'p1' }), expect.objectContaining({ cobradoCents: 11600, incluyeIva: false, ivaPct: 16, cliente: 'Juan', cuentaId: 'efectivo' }), 'u1')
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

test('muestra la cotización con su enlace y los gramos cotizados', () => {
  ver('p2')
  const sec = screen.getByRole('region', { name: 'Cotización' })
  expect(sec.textContent).toContain('3 h')
  expect(sec.textContent).toContain('123.45')
  expect(screen.getByRole('link', { name: 'Ver cotización' })).toHaveAttribute('href', '/cotizaciones/c2')
  const fil = screen.getByRole('region', { name: 'Filamento usado' }).textContent
  expect(fil).toContain('Cotizado 90 g · 100 g usados')
  expect(fil).toContain('Cotizado 20 g · 20 g usados')
})

test('avisa si la cotización ya no existe', () => {
  ver()
  expect(screen.getByText('La cotización ya no está disponible.')).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Ver cotización' })).toBeNull()
})
