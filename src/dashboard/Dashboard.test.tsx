import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { NegocioContext } from '../negocio/context'
import { CONFIG_INICIAL } from '../config/tipos'

const setDoc = vi.fn().mockResolvedValue(undefined)
const datos = vi.hoisted(() => ({ piezas: [] as unknown[], filamentos: [] as unknown[], ventas: [] as unknown[], inversiones: [] as unknown[], config: {} as Record<string, unknown> }))
vi.mock('../firebase', () => ({ db: {} }))
vi.mock('firebase/firestore', () => ({ doc: vi.fn(() => 'ref'), setDoc: (...a: unknown[]) => setDoc(...a), deleteField: vi.fn(() => 'BORRAR') }))
vi.mock('../piezas/usePiezas', () => ({ usePiezas: () => datos.piezas }))
vi.mock('../cotizaciones/useCotizaciones', () => ({ useCotizaciones: () => [] }))
vi.mock('../filamentos/useFilamentos', () => ({ useFilamentos: () => datos.filamentos }))
vi.mock('../piezas/useVentas', () => ({ useVentas: () => datos.ventas }))
vi.mock('../inversiones/useInversiones', () => ({ useInversiones: () => datos.inversiones }))
vi.mock('../config/useConfig', () => ({ useConfig: () => ({ config: { ...CONFIG_INICIAL, ...datos.config }, tarifa: null }) }))
const { default: Dashboard } = await import('./Dashboard')

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-19T12:00:00'))
  datos.ventas = [
    { id: 'v1', fecha: '2026-10-15', netoCents: 10000, gananciaRealCents: 4000 },
    { id: 'v2', fecha: '2026-12-01', netoCents: 20000, gananciaRealCents: 9000 },
  ]
  datos.inversiones = [{ id: 'i1', fecha: '2026-10-01', montoCents: 50000, concepto: 'Impresora', categoria: 'impresora' }]
  datos.config = {}
  datos.piezas = []
  datos.filamentos = []
  setDoc.mockClear()
})
afterEach(() => vi.useRealTimers())

const ver = () => render(<MemoryRouter><NegocioContext value={{ id: 'n1', nombre: 'N', propietarioUid: 'u', miembroUids: ['u'] }}><Dashboard /></NegocioContext></MemoryRouter>)

test('balance en rojo con la impresora como inversión y recuperación proyectada', () => {
  ver()
  expect(screen.getByText('En rojo')).toBeInTheDocument()
  expect(screen.getByTestId('balance').textContent).toContain('200.00') // 300 vendidos - 500 invertidos = -200
  expect(screen.getByTestId('balance')).toHaveClass('text-red-700')
  // promedio de 3 meses = $100/mes -> 2 meses
  expect(screen.getByTestId('mensaje').textContent).toContain('en 2 meses')
})

test('en verde cuando lo vendido cubre lo invertido', () => {
  datos.inversiones = [{ id: 'i1', fecha: '2026-10-01', montoCents: 10000 }]
  ver()
  expect(screen.getByText('En verde')).toBeInTheDocument()
  expect(screen.getByTestId('mensaje').textContent).toBe('Ya recuperaste lo invertido.')
})

test('el ritmo de proyección se puede cambiar y guardar', async () => {
  ver()
  const campo = screen.getByLabelText(/Ritmo de ventas netas/)
  await userEvent.clear(campo)
  await userEvent.type(campo, '50')
  expect(screen.getByTestId('mensaje').textContent).toContain('en 4 meses') // 200 / 50
  await userEvent.click(screen.getByRole('button', { name: 'Guardar ritmo' }))
  expect(setDoc).toHaveBeenCalledWith('ref', { proyeccionMensualCents: 5000 }, { merge: true })
})

test('usar promedio descarta el ritmo guardado', async () => {
  datos.config = { proyeccionMensualCents: 5000 }
  ver()
  expect(screen.getByTestId('mensaje').textContent).toContain('en 4 meses')
  await userEvent.click(screen.getByRole('button', { name: /Usar promedio/ }))
  expect(setDoc).toHaveBeenCalledWith('ref', { proyeccionMensualCents: 'BORRAR' }, { merge: true })
  expect(screen.getByTestId('mensaje').textContent).toContain('en 2 meses')
})

test('sin datos invita a registrarlos', () => {
  datos.ventas = []
  datos.inversiones = []
  ver()
  expect(screen.getByText(/Aquí verás si ya recuperaste/)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Registrar mi impresora' })).toHaveAttribute('href', '/config')
})

test('"Por atender" junta piezas por vender y filamento que se acaba, con su acción', () => {
  datos.piezas = [{ id: 'p', proyecto: 'Dragón', estado: 'fabricada', costoRealCents: 5500, creado: new Date() }, { id: 'q', proyecto: 'Vaso', estado: 'vendida', costoRealCents: 100, creado: new Date() }]
  datos.filamentos = [{ id: 'f', marca: 'Sunlu', material: 'PLA', color: 'Rojo', carreteGramos: 1000, restanteGramos: 150 }]
  ver()
  expect(screen.getByText('1 pieza fabricada espera venderse')).toBeInTheDocument()
  expect(screen.getByText('Costo real: $55.00')).toBeInTheDocument()
  expect(screen.getByText('Poco Sunlu PLA Rojo')).toBeInTheDocument()
  expect(screen.getAllByRole('link', { name: 'Registrar venta' })).toHaveLength(2)
})

test('las herramientas del taller no esperan venta: se informan como material usado', () => {
  datos.piezas = [{ id: 'h', proyecto: 'Soporte de carretes', estado: 'interna', costoRealCents: 9000, costoMaterialRealCents: 2400, creado: new Date() }]
  ver()
  expect(screen.queryByText(/espera venderse/)).not.toBeInTheDocument()
  expect(screen.getByTestId('herramientas').textContent).toContain('$24.00')
  expect(screen.getByTestId('herramientas').textContent).toContain('1 pieza de uso interno')
})

test('apartado Energía: luz del mes con las herramientas del taller y meses anteriores', () => {
  datos.piezas = [
    { id: 'a', cotizacionId: 'c', proyecto: 'A', estado: 'vendida', costoRealCents: 1, kwh: 2, luzCents: 400, creado: new Date(2026, 11, 3) },
    { id: 'h', cotizacionId: 'c', proyecto: 'H', estado: 'interna', costoRealCents: 1, kwh: 1, luzCents: 200, creado: new Date(2026, 11, 9) },
    { id: 'b', cotizacionId: 'c', proyecto: 'B', estado: 'fabricada', costoRealCents: 1, kwh: 0.5, luzCents: 100, creado: new Date(2026, 10, 9) },
  ]
  ver()
  const sec = screen.getByRole('region', { name: 'Energía' })
  expect(screen.getByTestId('luz-mes').textContent).toContain('$6.00')
  expect(sec.textContent).toContain('3 kWh · $2.00 en herramientas del taller')
  expect(sec.textContent).toContain('noviembre de 2026$1.000.5 kWh$0.00')
})
