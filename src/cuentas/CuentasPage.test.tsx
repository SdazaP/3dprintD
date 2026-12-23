import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'

const m = vi.hoisted(() => ({ agregar: vi.fn().mockResolvedValue(undefined), renombrar: vi.fn().mockResolvedValue(undefined), registrar: vi.fn().mockResolvedValue(undefined), archivar: vi.fn().mockResolvedValue(undefined), movs: [] as unknown[], activas: [{ id: 'banco', nombre: 'BBVA' }] }))
vi.mock('../firebase', () => ({ db: {} }))
vi.mock('../negocio/context', () => ({ useNegocio: () => ({ id: 'n1' }) }))
vi.mock('../auth/context', () => ({ useAuth: () => ({ uid: 'u1', email: null }) }))
// "BBVA" se creó como "Banco" y se renombró: conserva el id original
vi.mock('../catalogo/useCatalogo', async (orig) => ({ ...(await orig<object>()), useCatalogo: () => ({ vacio: false, activos: m.activas }), agregarACatalogo: m.agregar, renombrarEnCatalogo: m.renombrar }))
const venta = (id: string, cobradoCents: number, extra = {}) => ({ id, proyecto: id, fecha: '2026-12-20', cobradoCents, netoCents: 0, gananciaRealCents: 5000, creado: new Date(), ...extra })
vi.mock('./movimientos', async (orig) => ({ ...(await orig<object>()), useMovimientos: () => m.movs, registrarMovimiento: m.registrar }))
vi.mock('../auditoria/archivar', () => ({ archivar: m.archivar }))
vi.mock('../piezas/useVentas', () => ({ useVentas: () => [venta('Dragón', 11600), venta('Nutria', 20000, { cuentaId: 'banco' })] }))
const { default: CuentasPage } = await import('./CuentasPage')
const ver = () => render(<MemoryRouter><CuentasPage /></MemoryRouter>)

test('muestra el total, el saldo de cada cuenta y sus ventas', async () => {
  ver()
  expect(screen.getByTestId('dinero-total')).toHaveTextContent('$316.00')
  expect(screen.getByTestId('ganancia')).toHaveTextContent('$100.00')
  expect(screen.getByRole('button', { name: 'Efectivo $116.00' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('link', { name: /Dragón/ })).toHaveAttribute('href', '/ventas/Dragón')
  expect(screen.queryByRole('button', { name: 'Renombrar' })).not.toBeInTheDocument() // Efectivo es fija
  await userEvent.click(screen.getByRole('button', { name: 'BBVA $200.00' }))
  expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/ventas/Nutria'])
})

test('agrega una cuenta, sin repetir nombres ni juntar dos cuentas', async () => {
  ver()
  const campo = screen.getByLabelText('Nueva cuenta')
  await userEvent.type(campo, 'efectivo{Enter}')
  expect(screen.getByRole('alert')).toHaveTextContent('Ya existe la cuenta "Efectivo".')
  await userEvent.clear(campo)
  await userEvent.type(campo, 'Banco{Enter}')
  expect(screen.getByRole('alert')).toHaveTextContent('"BBVA", que antes se llamaba así')
  expect(m.agregar).not.toHaveBeenCalled()
  await userEvent.clear(campo)
  await userEvent.type(campo, 'Mercado Pago{Enter}')
  expect(m.agregar).toHaveBeenCalledWith('n1', 'cuentas', ['Mercado Pago'])
})

test('renombra una cuenta y conserva su id', async () => {
  ver()
  await userEvent.click(screen.getByRole('button', { name: /BBVA/ }))
  await userEvent.click(screen.getByRole('button', { name: 'Renombrar' }))
  await userEvent.type(screen.getByLabelText('Nuevo nombre de BBVA'), ' 2{Enter}')
  expect(m.renombrar).toHaveBeenCalledWith('n1', 'cuentas', { id: 'banco', nombre: 'BBVA' }, 'BBVA 2', { uid: 'u1', email: null })
})

test('registra un gasto y avisa si deja la cuenta en negativo, sin impedirlo', async () => {
  ver()
  await userEvent.click(screen.getByRole('button', { name: 'Registrar movimiento' }))
  await userEvent.clear(screen.getByLabelText('Monto ($)'))
  await userEvent.type(screen.getByLabelText('Monto ($)'), '150')
  expect(screen.getByRole('status')).toHaveTextContent('Efectivo quedará en -$34.00')
  await userEvent.click(screen.getByRole('button', { name: 'Guardar gasto' }))
  expect(screen.getByRole('alert')).toHaveTextContent('Escribe el concepto.')
  expect(m.registrar).not.toHaveBeenCalled()
  await userEvent.type(screen.getByLabelText('Concepto'), 'Cajas')
  await userEvent.click(screen.getByRole('button', { name: 'Guardar gasto' }))
  expect(m.registrar).toHaveBeenCalledWith('n1', expect.objectContaining({ tipo: 'gasto', cuentaId: 'efectivo', montoCents: 15000, concepto: 'Cajas' }), 'u1')
  expect(screen.queryByRole('form', { name: 'Nuevo movimiento' })).not.toBeInTheDocument()
})

test('un movimiento se archiva con motivo; una cuenta, solo con saldo cero', async () => {
  const gasto = { id: 'g1', tipo: 'retiro', cuentaId: 'banco', montoCents: 20000, fecha: '2026-12-21', concepto: 'Reparto', creado: new Date(0) }
  ver()
  await userEvent.click(screen.getByRole('button', { name: /BBVA/ }))
  await userEvent.click(screen.getByRole('button', { name: 'Archivar cuenta' }))
  expect(screen.getByRole('alert')).toHaveTextContent('primero deja su saldo en cero: tiene $200.00')
  m.movs = [gasto] // retira todo
  await userEvent.click(screen.getByRole('button', { name: /Efectivo/ }))
  await userEvent.click(screen.getByRole('button', { name: 'BBVA $0.00' }))
  await userEvent.click(screen.getByRole('button', { name: 'Archivar Reparto' }))
  await userEvent.type(screen.getByLabelText('Motivo'), 'Repetido')
  await userEvent.click(screen.getByRole('button', { name: 'Archivar' }))
  expect(m.archivar).toHaveBeenCalledWith('n1', 'movimientos', 'g1', expect.objectContaining({ montoCents: 20000 }), 'Repetido', { uid: 'u1', email: null })
  await userEvent.click(screen.getByRole('button', { name: 'Archivar cuenta' }))
  await userEvent.type(screen.getByLabelText('Motivo'), 'Ya no la uso')
  await userEvent.click(screen.getByRole('button', { name: 'Archivar' }))
  expect(m.archivar).toHaveBeenCalledWith('n1', 'cuentas', 'banco', { nombre: 'BBVA' }, 'Ya no la uso', { uid: 'u1', email: null })
  m.movs = []
})

test('una cuenta archivada con saldo distinto de cero sigue a la vista', () => {
  const antes = m.activas
  m.activas = []
  ver()
  expect(screen.getByRole('button', { name: 'banco (archivada) $200.00' })).toBeInTheDocument()
  m.activas = antes
})
