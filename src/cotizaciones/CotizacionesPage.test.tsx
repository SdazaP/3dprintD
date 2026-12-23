import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'

const cot = (id: string) => ({ id, proyecto: 'Dragón', cliente: '', desglose: { total: 1000, subtotal: 500, ganancia: 500 }, piezas: 1, estado: 'cotizada', creado: new Date() })
vi.mock('../firebase', () => ({ db: {} }))
vi.mock('./useCotizaciones', () => ({ useCotizaciones: () => [cot('c1'), cot('c2')] }))
vi.mock('../figuras/figuras', () => ({ useFiguras: () => [{ id: 'dragon', nombre: 'Dragón', baseCotizacionId: 'c2' }] }))
const { default: CotizacionesPage } = await import('./CotizacionesPage')

test('solo la cotización base de la figura lleva la etiqueta Base', () => {
  render(<MemoryRouter><CotizacionesPage /></MemoryRouter>)
  expect(screen.getAllByText('Base')).toHaveLength(1)
  expect(screen.getByText('Base').closest('a')).toHaveAttribute('href', '/cotizaciones/c2')
})
