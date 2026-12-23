import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { expect, test, vi } from 'vitest'
import { AuthContext } from '../auth/context'
import { CONFIG_INICIAL } from '../config/tipos'
import { cotizar } from '../lib/cotizador'
import { NegocioContext } from '../negocio/context'

const entrada = { ...CONFIG_INICIAL, materiales: [{ gramos: 5, carreteCents: 50000, carreteGramos: 1000 }], disenoCents: 0, minutosPostproceso: 120 / 53, minutosEmpaque: 0, minutosSoporte: 0, extras: [], horasImpresion: 0.5, tarifaKwhCents: 200, envioCents: 0, otrosCents: 0, margenPct: 100 }
vi.mock('../firebase', () => ({ db: {} }))
vi.mock('./useCotizaciones', () => ({ useCotizaciones: () => [{ id: 'c1', proyecto: 'Llavero', cliente: '', entrada, desglose: cotizar(entrada), piezas: 53, mayoreo: { porPlaca: 10 }, estado: 'cotizada', creado: new Date() }] }))
vi.mock('../filamentos/useFilamentos', () => ({ useFilamentos: () => [] }))
vi.mock('../piezas/usePiezas', () => ({ usePiezas: () => [] }))
vi.mock('../figuras/figuras', () => ({ useFiguras: () => [{ id: 'llavero', nombre: 'Llavero', baseCotizacionId: 'c1' }] }))
const { default: CotizacionPage } = await import('./CotizacionPage')

test('el detalle de una cotización de mayoreo muestra las placas y los valores por placa', () => {
  render(
    <MemoryRouter initialEntries={['/cotizaciones/c1']}>
      <AuthContext value={{ uid: 'u1' } as never}>
        <NegocioContext value={{ id: 'n1', nombre: 'N', propietarioUid: 'u1', miembroUids: ['u1'] }}>
          <Routes><Route path="/cotizaciones/:cotizacionId" element={<CotizacionPage />} /></Routes>
        </NegocioContext>
      </AuthContext>
    </MemoryRouter>,
  )
  expect(screen.getByText('6 placas: 5 de 10 y 1 de 3')).toBeInTheDocument()
  expect(screen.getByText('5 g por pieza · 50 g por placa')).toBeInTheDocument()
  expect(screen.getByText('30 min por pieza · 5 h por placa')).toBeInTheDocument()
  expect(screen.getByText('20 min por placa')).toBeInTheDocument()
  // es la base de su figura
  expect(screen.getByText('Base')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Llavero' })).toHaveAttribute('href', '/figuras/llavero')
})
