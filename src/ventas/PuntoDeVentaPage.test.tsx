import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'

const datos = vi.hoisted(() => ({ figuras: [] as unknown[], cots: [] as unknown[] }))
vi.mock('../figuras/figuras', () => ({ useFiguras: () => datos.figuras }))
vi.mock('../cotizaciones/useCotizaciones', () => ({ useCotizaciones: () => datos.cots }))
vi.mock('../config/useConfig', () => ({ useConfig: () => ({ config: { ivaPct: 16 } }) }))
vi.mock('../catalogo/useClientes', () => ({ useClientes: () => [{ id: 'juan', nombre: 'Juan' }] }))
vi.mock('../negocio/context', () => ({ useNegocio: () => ({ id: 'n1' }) }))
vi.mock('../auth/context', () => ({ useAuth: () => ({ uid: 'u1' }) }))
vi.mock('../firebase', () => ({ db: {} }))
const registrar = vi.hoisted(() => vi.fn().mockResolvedValue(undefined))
vi.mock('./armarVenta', async (orig) => ({ ...(await orig<object>()), registrarVenta: registrar }))
const { default: PuntoDeVentaPage } = await import('./PuntoDeVentaPage')

datos.figuras = [
  { id: 'dragon', nombre: 'Dragón', existencias: 3, precioUnitCents: 11600, costoUnitCents: 5000 },
  { id: 'maceta', nombre: 'Maceta', existencias: 0, precioUnitCents: 9000, costoUnitCents: 4000 },
]

test('agrega lo que hay en existencia, cobra la suma y registra el ticket', async () => {
  render(<MemoryRouter><PuntoDeVentaPage /></MemoryRouter>)
  expect(screen.queryByRole('button', { name: 'Agregar Maceta' })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Agregar Dragón' }))
  await userEvent.clear(screen.getByLabelText('Cantidad (de 3)'))
  await userEvent.type(screen.getByLabelText('Cantidad (de 3)'), '2')
  expect(screen.getByLabelText('Cobrado ($)')).toHaveValue('232.00')
  expect(screen.getByTestId('ganancia-ticket')).toHaveTextContent('$100.00')
  await userEvent.click(screen.getByRole('button', { name: 'Registrar venta' }))
  expect(registrar).toHaveBeenCalledWith('n1', [expect.objectContaining({ figuraId: 'dragon', cantidad: 2 })], expect.objectContaining({ cobradoCents: 23200, incluyeIva: true }), 'u1')
  expect(await screen.findByRole('status')).toHaveTextContent('Venta registrada')
})

test('no deja vender más de lo disponible', async () => {
  registrar.mockClear()
  render(<MemoryRouter><PuntoDeVentaPage /></MemoryRouter>)
  await userEvent.click(screen.getByRole('button', { name: 'Agregar Dragón' }))
  await userEvent.clear(screen.getByLabelText('Cantidad (de 3)'))
  await userEvent.type(screen.getByLabelText('Cantidad (de 3)'), '5')
  await userEvent.click(screen.getByRole('button', { name: 'Registrar venta' }))
  expect(screen.getByRole('alert')).toHaveTextContent('Solo hay 3 de Dragón.')
  expect(registrar).not.toHaveBeenCalled()
})

test('"Vender lo apartado" llega con el cliente y lo apartado en el ticket', () => {
  datos.cots = [{ id: 'c1', cliente: 'Juan', piezas: 2, proyecto: 'Dragón', figuras: [{ figuraId: 'dragon', nombre: 'Dragón', cantidad: 2 }], apartadas: { dragon: 2 }, desglose: { total: 12000, subtotal: 6000 } }]
  render(<MemoryRouter initialEntries={['/venta?cotizacion=c1']}><PuntoDeVentaPage /></MemoryRouter>)
  expect(screen.getByText('Dragón (apartada)')).toBeInTheDocument()
  expect(screen.getByLabelText('Cliente')).toHaveValue('Juan')
  expect(screen.getByLabelText('Cobrado ($)')).toHaveValue('240.00')
  expect(screen.getByRole('button', { name: 'Agregar Dragón apartado' })).toBeDisabled()
  datos.cots = []
})

test('tocar otra vez la figura suma una unidad, hasta lo disponible', async () => {
  render(<MemoryRouter><PuntoDeVentaPage /></MemoryRouter>)
  const dragon = screen.getByRole('button', { name: 'Agregar Dragón' })
  await userEvent.click(dragon)
  await userEvent.click(dragon)
  expect(screen.getByLabelText('Cantidad (de 3)')).toHaveValue('2')
  await userEvent.click(dragon)
  expect(dragon).toBeDisabled()
  expect(screen.getByTestId('total-ticket')).toHaveTextContent('$348.00')
})
