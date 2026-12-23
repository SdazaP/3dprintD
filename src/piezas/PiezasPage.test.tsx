import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'
import type { Pieza } from './tipos'

const piezas: Pieza[] = Array.from({ length: 25 }, (_, i) => ({
  id: `p${i}`, cotizacionId: 'c', proyecto: i === 3 ? 'Dragón' : `Pieza ${i}`, cliente: i === 3 ? 'Juan' : '', cantidad: 1, usos: [], mermaGramos: 0,
  precioCotizadoCents: 11600, costoCotizadoCents: 5000, costoRealCents: 5500, gananciaCotizadaCents: i === 3 ? undefined : 5000,
  gananciaRealCents: 4500, estado: i === 0 ? 'vendida' : 'fabricada', creado: new Date('2026-12-19'),
}))
vi.mock('./usePiezas', () => ({ usePiezas: () => piezas }))
vi.mock('./useVentas', () => ({ useVentas: () => [{ id: 'v1', lineas: [{ figuraId: 'd', nombre: 'D', cantidad: 2, precioUnitCents: 1, costoUnitCents: 1 }] }] }))
vi.mock('../cotizaciones/useCotizaciones', () => ({ useCotizaciones: () => [] }))
vi.mock('../figuras/figuras', () => ({ idFigura: (n: string) => n, useFiguras: () => [] }))
const { default: PiezasPage } = await import('./PiezasPage')
const ver = () => render(<MemoryRouter><PiezasPage /></MemoryRouter>)

test('pagina de 20 en 20', async () => {
  ver()
  expect(screen.getAllByRole('link')).toHaveLength(20)
  await userEvent.click(screen.getByRole('button', { name: /Mostrar más \(5\)/ }))
  expect(screen.getAllByRole('link')).toHaveLength(25)
})

test('busca por texto y filtra por estado', async () => {
  ver()
  await userEvent.type(screen.getByLabelText('Buscar por proyecto o cliente'), 'dragon')
  expect(screen.getAllByRole('link')).toHaveLength(1)
  expect(screen.getByText('1 de 25 piezas')).toBeInTheDocument()
  await userEvent.clear(screen.getByLabelText('Buscar por proyecto o cliente'))
  await userEvent.click(screen.getByRole('button', { name: /Vendidas/ }))
  expect(screen.getAllByRole('link')).toHaveLength(1)
  expect(screen.getByText(/Ganancia real/)).toBeInTheDocument()
})

test('sin coincidencias avisa', async () => {
  ver()
  await userEvent.type(screen.getByLabelText('Buscar por proyecto o cliente'), 'zzz')
  expect(screen.getByText('Ninguna pieza coincide con la búsqueda.')).toBeInTheDocument()
})

test('una pieza vendida en parte por el punto de venta sale en Vendidas y en Por vender', async () => {
  piezas.push({ ...piezas[1], id: 'pv', proyecto: 'Nutria', cantidad: 4, figuras: [{ figuraId: 'd', cantidad: 4 }], enExistencias: true })
  ver()
  await userEvent.click(screen.getByRole('button', { name: 'Vendidas 2' }))
  expect(screen.getAllByText('2 de 4 vendidas').length).toBeGreaterThan(0)
  await userEvent.click(screen.getByRole('button', { name: 'Por vender 25' }))
  await userEvent.type(screen.getByLabelText('Buscar por proyecto o cliente'), 'nutria')
  expect(screen.getAllByRole('link')).toHaveLength(1)
  piezas.pop()
})
