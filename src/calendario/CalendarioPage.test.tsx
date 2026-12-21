import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterAll, beforeAll, expect, test, vi } from 'vitest'
import type { Evento } from './calendario'

const eventos: Evento[] = [
  { id: 'c-c1', tipo: 'cotizacion', fecha: '2026-12-19', titulo: 'Dragón', montoCents: 30000, href: '/cotizaciones/c1' },
  { id: 'v-v1', tipo: 'venta', fecha: '2026-12-19', titulo: 'Llavero', montoCents: 7000, href: '/piezas/p1' },
  { id: 'v-v2', tipo: 'venta', fecha: '2026-12-02', titulo: 'Maceta', montoCents: -1500, href: '/piezas/p3' },
  { id: 'i-i1', tipo: 'inversion', fecha: '2026-12-02', titulo: 'PLA negro', montoCents: 40000, href: '/inversiones' },
  { id: 'p-p2', tipo: 'fabricacion', fecha: '2026-11-30', titulo: 'Soporte', montoCents: 5000, href: '/piezas/p2' },
]
vi.mock('./useEventos', () => ({ useEventos: () => eventos }))
const { default: CalendarioPage } = await import('./CalendarioPage')

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 19, 12))
})
afterAll(() => vi.useRealTimers())

const ver = (url = '/calendario') => render(<MemoryRouter initialEntries={[url]}><CalendarioPage /></MemoryRouter>)

test('abre el mes actual con el día de hoy y sus registros enlazados', () => {
  ver()
  expect(screen.getByRole('heading', { name: 'Diciembre 2026' })).toBeInTheDocument()
  const dia = screen.getByRole('region', { name: /19 de diciembre/ })
  expect(within(dia).getByRole('link', { name: /Dragón/ })).toHaveAttribute('href', '/cotizaciones/c1')
  expect(within(dia).getByRole('link', { name: /Llavero/ })).toHaveAttribute('href', '/piezas/p1')
  expect(screen.getByRole('button', { name: 'Mes siguiente' })).toBeDisabled()
})

test('tocar otro día muestra sus registros', async () => {
  ver()
  await userEvent.click(screen.getByRole('gridcell', { name: /2 de diciembre,.*inversiones/ }))
  expect(within(screen.getByRole('region', { name: /2 de diciembre/ })).getByText('PLA negro')).toBeInTheDocument()
})

test('el mes anterior abre en su último día', async () => {
  ver()
  await userEvent.click(screen.getByRole('button', { name: 'Mes anterior' }))
  expect(screen.getByRole('heading', { name: 'Noviembre 2026' })).toBeInTheDocument()
  expect(within(screen.getByRole('region', { name: /30 de noviembre/ })).getByText('Soporte')).toBeInTheDocument()
})

test('mes sin registros y meses futuros en la URL', () => {
  ver('/calendario?mes=2026-10')
  expect(screen.getByText('No hay registros en octubre.')).toBeInTheDocument()
  ver('/calendario?mes=2030-01')
  expect(screen.getAllByRole('heading', { name: 'Diciembre 2026' })).toHaveLength(1)
})

test('muestra la ganancia del mes, de cada día y las pérdidas', async () => {
  ver()
  expect(screen.getByTestId('ganancia-mes').textContent).toContain('55.00')
  expect(screen.getByText('2 ventas · 0 fabricadas · 1 cotizada · invertido $400.00')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: /19 de diciembre · \$70\.00/ })).toBeInTheDocument()
  const perdida = screen.getByRole('gridcell', { name: /2 de diciembre, ganancia -\$15\.00/ })
  expect(perdida.textContent).toContain('-$15')
  await userEvent.click(perdida)
  expect(screen.getByRole('heading', { name: /2 de diciembre · -\$15\.00/ })).toBeInTheDocument()
})

test('mes con registros pero sin ventas', () => {
  ver('/calendario?mes=2026-11')
  expect(screen.getByText('Sin ventas en noviembre')).toBeInTheDocument()
})
