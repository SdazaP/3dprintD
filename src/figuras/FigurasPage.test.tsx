import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'

const figs = vi.hoisted(() => ({ lista: [] as unknown[] }))
vi.mock('./figuras', () => ({ useFiguras: () => figs.lista }))
const { default: FigurasPage } = await import('./FigurasPage')

const base = { materiales: [{ gramos: 40, carreteCents: 0, carreteGramos: 1000 }, { gramos: 15, carreteCents: 0, carreteGramos: 1000 }], horas: 3.5, baseCotizacionId: 'c1', costoUnitCents: 7000, precioUnitCents: 16000 }

test('muestra existencias o sin disponibilidad, y lleva a cotizarla de nuevo', () => {
  figs.lista = [{ id: 'dragon', nombre: 'Dragón', existencias: 3, ...base }, { id: 'maceta', nombre: 'Maceta', ...base }]
  render(<MemoryRouter><FigurasPage /></MemoryRouter>)
  const dragon = screen.getByRole('link', { name: /Dragón/ })
  expect(dragon).toHaveTextContent('55 g · 3 h 30 min')
  expect(dragon).toHaveTextContent('3 disponibles')
  const maceta = screen.getByRole('link', { name: /Maceta/ })
  expect(maceta).toHaveTextContent('Sin disponibilidad')
  expect(maceta).toHaveAttribute('href', '/calculadora?figura=maceta')
})
