import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { expect, test, vi } from 'vitest'

const venta = { id: 'v1', proyecto: 'Dragón ×2', cliente: 'Juan', fecha: '2026-12-21', cobradoCents: 23200, netoCents: 20000, gananciaRealCents: 10000, costoRealCents: 10000, incluyeIva: true, cuentaId: 'banco', creado: new Date(), lineas: [{ figuraId: 'dragon', nombre: 'Dragón', cantidad: 2, precioUnitCents: 11600, costoUnitCents: 5000 }, { figuraId: 'nutria', nombre: 'Nutria', cantidad: 1, precioUnitCents: 0, costoUnitCents: 0, cotizacionId: 'cli' }, { figuraId: 'gato', nombre: 'Gato', cantidad: 1, precioUnitCents: 0, costoUnitCents: 0 }] }
vi.mock('../piezas/useVentas', () => ({ useVentas: () => [venta] }))
vi.mock('../cotizaciones/useCotizaciones', () => ({ useCotizaciones: () => [{ id: 'base' }, { id: 'cli' }] }))
vi.mock('../figuras/figuras', () => ({ useFiguras: () => [{ id: 'dragon', baseCotizacionId: 'base' }, { id: 'gato', baseCotizacionId: 'archivada' }] }))
vi.mock('../cuentas/useCuentas', () => ({ useCuentas: () => [{ id: 'efectivo', nombre: 'Efectivo' }, { id: 'banco', nombre: 'BBVA' }] }))
vi.mock('../negocio/context', () => ({ useNegocio: () => ({ id: 'n1' }) }))
vi.mock('../auth/context', () => ({ useAuth: () => ({ uid: 'u1', email: null }) }))
vi.mock('../firebase', () => ({ db: {} }))
const anular = vi.hoisted(() => vi.fn().mockResolvedValue(undefined))
vi.mock('./armarVenta', () => ({ anularVentaFiguras: anular }))
const { default: VentaPage } = await import('./VentaPage')

test('muestra sus figuras y ganancia, y anula con motivo', async () => {
  render(<MemoryRouter initialEntries={['/ventas/v1']}><Routes><Route path="/ventas/:ventaId" element={<VentaPage />} /><Route path="/venta" element={<p>pv</p>} /></Routes></MemoryRouter>)
  expect(screen.getByRole('link', { name: 'Dragón' })).toHaveAttribute('href', '/figuras/dragon')
  expect(screen.getByRole('link', { name: 'Editar venta' })).toHaveAttribute('href', '/venta?editar=v1')
  expect(screen.getAllByRole('link', { name: /Ver cotización/ }).map((a) => a.getAttribute('href'))).toEqual(['/cotizaciones/base', '/cotizaciones/cli'])
  expect(screen.getByText('BBVA')).toBeInTheDocument()
  expect(screen.getByText('2 × $116.00')).toBeInTheDocument()
  expect(screen.getByRole('region', { name: 'Ganancia real' })).toHaveTextContent('$100.00')
  await userEvent.click(screen.getByRole('button', { name: 'Anular venta' }))
  await userEvent.type(screen.getByLabelText('Motivo'), 'Error de captura')
  await userEvent.click(screen.getAllByRole('button', { name: 'Anular venta' }).at(-1)!)
  expect(anular).toHaveBeenCalledWith('n1', venta, 'Error de captura', { uid: 'u1', email: null })
  expect(await screen.findByText('pv')).toBeInTheDocument()
})
