import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'

const datos = vi.hoisted(() => ({ figuras: [] as unknown[], cots: [] as unknown[], ventas: [] as unknown[] }))
vi.mock('../figuras/figuras', () => ({ useFiguras: () => datos.figuras }))
vi.mock('../cotizaciones/useCotizaciones', () => ({ useCotizaciones: () => datos.cots }))
vi.mock('../piezas/useVentas', () => ({ useVentas: () => datos.ventas }))
vi.mock('../cuentas/useCuentas', () => ({ useCuentas: () => [{ id: 'efectivo', nombre: 'Efectivo' }, { id: 'banco', nombre: 'BBVA' }] }))
vi.mock('../config/useConfig', () => ({ useConfig: () => ({ config: { ivaPct: 16 } }) }))
vi.mock('../catalogo/useClientes', () => ({ useClientes: () => [{ id: 'juan', nombre: 'Juan' }] }))
vi.mock('../negocio/context', () => ({ useNegocio: () => ({ id: 'n1' }) }))
vi.mock('../auth/context', () => ({ useAuth: () => ({ uid: 'u1', email: null }) }))
vi.mock('../firebase', () => ({ db: {} }))
const registrar = vi.hoisted(() => vi.fn().mockResolvedValue(undefined))
const editar = vi.hoisted(() => vi.fn().mockResolvedValue(undefined))
vi.mock('./armarVenta', async (orig) => ({ ...(await orig<object>()), registrarVenta: registrar, editarVentaFiguras: editar }))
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
  expect(screen.getByLabelText('Medio de pago')).toHaveValue('Efectivo')
  await userEvent.selectOptions(screen.getByLabelText('Medio de pago'), 'BBVA')
  await userEvent.click(screen.getByRole('button', { name: 'Registrar venta' }))
  expect(registrar).toHaveBeenCalledWith('n1', [expect.objectContaining({ figuraId: 'dragon', cantidad: 2 })], expect.objectContaining({ cobradoCents: 23200, incluyeIva: true, cuentaId: 'banco' }), 'u1')
  expect(await screen.findByRole('status')).toHaveTextContent('Venta registrada')
  expect(screen.getByLabelText('Medio de pago')).toHaveValue('Efectivo') // la siguiente venta empieza en Efectivo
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

test('ver el historial no vacía el ticket', async () => {
  datos.ventas = [{ id: 'v1', proyecto: 'Dragón', fecha: '2026-12-21', cobradoCents: 1, netoCents: 1, gananciaRealCents: 1, creado: new Date() }]
  render(<MemoryRouter><PuntoDeVentaPage /></MemoryRouter>)
  await userEvent.click(screen.getByRole('button', { name: 'Agregar Dragón' }))
  await userEvent.click(screen.getByRole('button', { name: 'Historial 1' }))
  expect(screen.getByRole('region', { name: 'Historial de ventas' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Vender' }))
  expect(screen.queryByRole('region', { name: 'Historial de ventas' })).not.toBeInTheDocument()
  expect(screen.getByTestId('total-ticket')).toHaveTextContent('$116.00')
})

test('editar una venta: lo disponible incluye lo vendido, muestra los cambios y guarda solo al aceptar', async () => {
  const venta = { id: 'v1', proyecto: 'Dragón ×2', cliente: 'Juan', fecha: '2026-12-21', cobradoCents: 23200, netoCents: 20000, gananciaRealCents: 10000, incluyeIva: true, ivaPct: 16, creado: new Date(), lineas: [{ figuraId: 'dragon', nombre: 'Dragón', cantidad: 2, precioUnitCents: 11600, costoUnitCents: 5000 }] }
  datos.ventas = [venta]
  render(<MemoryRouter initialEntries={['/venta?editar=v1']}><PuntoDeVentaPage /></MemoryRouter>)
  await userEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
  expect(screen.getByRole('alert')).toHaveTextContent('No has cambiado nada.')
  await userEvent.click(screen.getByRole('button', { name: 'Una Dragón más' }))
  expect(screen.getByLabelText('Cantidad (de 5)')).toHaveValue('3')
  await userEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
  expect(screen.getByRole('alertdialog')).toHaveTextContent('Cobrado$232.00$348.00')
  expect(editar).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: 'Seguir editando' }))
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
  await userEvent.click(screen.getByRole('button', { name: 'Aceptar cambios' }))
  expect(editar).toHaveBeenCalledWith('n1', venta, [expect.objectContaining({ cantidad: 3 })], expect.objectContaining({ cobradoCents: 34800, cliente: 'Juan', fecha: '2026-12-21' }), { uid: 'u1', email: null })
  datos.ventas = []
})
