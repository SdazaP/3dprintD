import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'

const figs = vi.hoisted(() => ({ lista: [] as unknown[] }))
vi.mock('./figuras', async (orig) => ({ ...(await orig<object>()), useFiguras: () => figs.lista }))
vi.mock('../firebase', () => ({ db: {} }))
const datos = vi.hoisted(() => ({ cots: [] as unknown[], piezas: [] as unknown[] }))
vi.mock('../cotizaciones/useCotizaciones', () => ({ useCotizaciones: () => datos.cots }))
vi.mock('../piezas/usePiezas', () => ({ usePiezas: () => datos.piezas }))
vi.mock('../negocio/context', () => ({ useNegocio: () => ({ id: 'n1' }) }))
vi.mock('../auth/context', () => ({ useAuth: () => ({ uid: 'u1', email: 'a@b.mx' }) }))
const convertir = vi.hoisted(() => vi.fn().mockResolvedValue(undefined))
vi.mock('./convertir', async (orig) => ({ ...(await orig<object>()), convertir }))
const { default: FigurasPage } = await import('./FigurasPage')

const base = { materiales: [{ gramos: 40, carreteCents: 0, carreteGramos: 1000 }, { gramos: 15, carreteCents: 0, carreteGramos: 1000 }], horas: 3.5, baseCotizacionId: 'c1', costoUnitCents: 7000, precioUnitCents: 16000 }

test('con existencias abre su detalle; sin disponibilidad lleva a cotizarla de nuevo', () => {
  figs.lista = [{ id: 'dragon', nombre: 'Dragón', existencias: 3, ...base }, { id: 'maceta', nombre: 'Maceta', ...base }]
  render(<MemoryRouter><FigurasPage /></MemoryRouter>)
  const dragon = screen.getByRole('link', { name: /Dragón/ })
  expect(dragon).toHaveTextContent('55 g · 3 h 30 min')
  expect(dragon).toHaveTextContent('3 disponibles')
  expect(dragon).toHaveAttribute('href', '/figuras/dragon')
  const maceta = screen.getByRole('link', { name: /Maceta/ })
  expect(maceta).toHaveTextContent('Sin disponibilidad')
  expect(maceta).toHaveAttribute('href', '/calculadora?figura=maceta')
})

test('las cotizaciones de antes se revisan y se convierten en figuras', async () => {
  figs.lista = []
  datos.cots = [{ id: 'c1', proyecto: 'Dragón', cliente: '', piezas: 2, estado: 'fabricada', creado: new Date(), entrada: { materiales: [], horasImpresion: 1 }, desglose: { subtotal: 1, total: 2 } }]
  datos.piezas = [{ id: 'p1', proyecto: 'Dragón', cotizacionId: 'c1', estado: 'fabricada', cantidad: 2 }]
  render(<MemoryRouter><FigurasPage /></MemoryRouter>)
  expect(screen.getByRole('heading', { name: 'Crear 1 figura desde tus cotizaciones' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Revisar' }))
  expect(screen.getByText('+2 en existencia')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Crear figuras' }))
  expect(convertir).toHaveBeenCalledWith('n1', expect.objectContaining({ piezas: [{ id: 'p1', figuraId: 'dragon', cantidad: 2 }] }), { uid: 'u1', email: 'a@b.mx' })
})

test('sin existencias pero apartada: dice para quién y abre su detalle', () => {
  figs.lista = [{ id: 'funda', nombre: 'Funda', ...base }]
  datos.cots = [{ id: 'c9', proyecto: 'Funda', cliente: 'Ernesto Daza', apartadas: { funda: 1 } }]
  render(<MemoryRouter><FigurasPage /></MemoryRouter>)
  const funda = screen.getByRole('link', { name: /Funda/ })
  expect(funda).toHaveTextContent('1 apartada para Ernesto Daza')
  expect(funda).not.toHaveTextContent('Sin disponibilidad')
  expect(funda).toHaveAttribute('href', '/figuras/funda')
  datos.cots = []
})
