import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { Desglose } from '../lib/cotizador'
import Resultado from './Resultado'

const d = { material: 200, diseno: 0, manoDeObra: 300, electricidad: 0, depreciacion: 0, gastosFijos: 81, empaque: 0, otros: 0, subtotal: 581, margen: 581, precioBase: 1162, iva: 186, total: 1348, ganancia: 581, envioReferencia: 0 } satisfies Desglose

test('con varias piezas muestra el precio por pieza por las piezas y el total del pedido', () => {
  render(<Resultado d={d} margenPct={100} ivaPct={16} piezas={53} porPlaca={10} />)
  expect(screen.getByTestId('total')).toHaveTextContent('$714.44')
  expect(screen.getByText('$13.48 × 53 piezas en 6 placas')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Por pieza' })).toBeInTheDocument()
  expect(screen.getByText('Total del pedido').nextSibling).toHaveTextContent('$714.44')
  expect(screen.getByText('× 53 piezas')).toBeInTheDocument()
  expect(screen.getByText('$5.81 × 53 = $307.93')).toBeInTheDocument()
})

test('con una pieza no muestra la multiplicación', () => {
  render(<Resultado d={d} margenPct={100} ivaPct={16} piezas={1} />)
  expect(screen.getByTestId('total')).toHaveTextContent('$13.48')
  expect(screen.queryByText('Total del pedido')).not.toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Por pieza' })).not.toBeInTheDocument()
})
