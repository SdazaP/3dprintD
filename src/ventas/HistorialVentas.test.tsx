import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { expect, test } from 'vitest'
import HistorialVentas from './HistorialVentas'

const v = (id: string, proyecto: string, fecha: string, cobradoCents: number, extra = {}) => ({ id, proyecto, fecha, cobradoCents, netoCents: cobradoCents, gananciaRealCents: cobradoCents / 2, creado: new Date(fecha), ...extra })
const ventas = [v('a', 'Dragón', '2026-11-20', 10000, { cliente: 'Juan' }), v('b', 'Nutria ×2', '2026-12-21', 20000), v('c', 'Lote', '2026-12-22', 30000, { piezaId: 'p1' })]

test('ordena de la más reciente, enlaza cada venta y suma lo que se ve', async () => {
  render(<MemoryRouter><HistorialVentas ventas={ventas} /></MemoryRouter>)
  expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/piezas/p1', '/ventas/b', '/ventas/a'])
  expect(screen.getByTestId('totales')).toHaveTextContent('Ventas3Cobrado$600.00Ganancia real$300.00')
  await userEvent.selectOptions(screen.getByLabelText('Mes'), '2026-12')
  expect(screen.getByTestId('totales')).toHaveTextContent('Ventas2Cobrado$500.00')
  await userEvent.selectOptions(screen.getByLabelText('Mes'), '')
  await userEvent.type(screen.getByLabelText('Buscar venta'), 'dragon')
  expect(screen.getAllByRole('link')).toHaveLength(1)
})
