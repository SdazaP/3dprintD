import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'

const m = vi.hoisted(() => ({ agregar: vi.fn().mockResolvedValue(undefined), renombrar: vi.fn().mockResolvedValue(undefined) }))
vi.mock('../firebase', () => ({ db: {} }))
vi.mock('../negocio/context', () => ({ useNegocio: () => ({ id: 'n1' }) }))
vi.mock('../auth/context', () => ({ useAuth: () => ({ uid: 'u1', email: null }) }))
// "BBVA" se creó como "Banco" y se renombró: conserva el id original
vi.mock('../catalogo/useCatalogo', async (orig) => ({ ...(await orig<object>()), useCatalogo: () => ({ vacio: false, activos: [{ id: 'banco', nombre: 'BBVA' }] }), agregarACatalogo: m.agregar, renombrarEnCatalogo: m.renombrar }))
const venta = (id: string, cobradoCents: number, extra = {}) => ({ id, proyecto: id, fecha: '2026-12-20', cobradoCents, netoCents: 0, gananciaRealCents: 5000, creado: new Date(), ...extra })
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

test('agrega y renombra, sin repetir nombres ni juntar dos cuentas', async () => {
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
  await userEvent.click(screen.getByRole('button', { name: /BBVA/ }))
  await userEvent.click(screen.getByRole('button', { name: 'Renombrar' }))
  await userEvent.type(screen.getByLabelText('Nuevo nombre de BBVA'), ' 2{Enter}')
  expect(m.renombrar).toHaveBeenCalledWith('n1', 'cuentas', { id: 'banco', nombre: 'BBVA' }, 'BBVA 2', { uid: 'u1', email: null })
})
