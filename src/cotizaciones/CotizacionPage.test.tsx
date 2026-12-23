import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { expect, test, vi } from 'vitest'
import { AuthContext } from '../auth/context'
import { CONFIG_INICIAL } from '../config/tipos'
import { cotizar } from '../lib/cotizador'
import { NegocioContext } from '../negocio/context'

const entrada = { ...CONFIG_INICIAL, materiales: [{ gramos: 5, carreteCents: 50000, carreteGramos: 1000 }], disenoCents: 0, minutosPostproceso: 120 / 53, minutosEmpaque: 0, minutosSoporte: 0, extras: [], horasImpresion: 0.5, tarifaKwhCents: 200, envioCents: 0, otrosCents: 0, margenPct: 100 }
vi.mock('../firebase', () => ({ db: {} }))
vi.mock('./useCotizaciones', () => ({ useCotizaciones: () => [{ id: 'c1', proyecto: 'Llavero', cliente: '', entrada, desglose: cotizar(entrada), piezas: 53, mayoreo: { porPlaca: 10 }, estado: 'cotizada', creado: new Date() }, {
  id: 'c2', proyecto: 'Dragón', cliente: '', piezas: 1, estado: 'fabricada', creado: new Date(), desglose: cotizar(entrada),
  entrada: { ...entrada, disenoCents: 15000, minutosEmpaque: 5, extras: [{ minutos: 30, tarifaHoraCents: 8000 }], gastosMensualesCents: 100000, horasPorMes: 200, materiales: [{ gramos: 100, carreteCents: 40000, carreteGramos: 1000, filamentoId: 'viejo' }, { gramos: 20, carreteCents: 50000, carreteGramos: 750 }] },
}] }))
vi.mock('../filamentos/useFilamentos', () => ({ useFilamentos: (conArchivados?: boolean) => (conArchivados ? [{ id: 'viejo', marca: 'Sunlu', material: 'PLA', color: 'Rojo', eliminado: true }] : []) }))
vi.mock('../piezas/usePiezas', () => ({ usePiezas: () => [] }))
vi.mock('../figuras/figuras', () => ({ useFiguras: () => [{ id: 'llavero', nombre: 'Llavero', baseCotizacionId: 'c1' }] }))
const { default: CotizacionPage } = await import('./CotizacionPage')

const ver = (id: string) =>
  render(
    <MemoryRouter initialEntries={[`/cotizaciones/${id}`]}>
      <AuthContext value={{ uid: 'u1' } as never}>
        <NegocioContext value={{ id: 'n1', nombre: 'N', propietarioUid: 'u1', miembroUids: ['u1'] }}>
          <Routes><Route path="/cotizaciones/:cotizacionId" element={<CotizacionPage />} /></Routes>
        </NegocioContext>
      </AuthContext>
    </MemoryRouter>,
  )

test('el detalle de una cotización de mayoreo muestra las placas y los valores por placa', () => {
  ver('c1')
  expect(screen.getByText('Gramos, minutos y costos por pieza.')).toBeInTheDocument()
  expect(screen.getByText('2.26 min')).toBeInTheDocument()
  expect(screen.getByText('6 placas: 5 de 10 y 1 de 3')).toBeInTheDocument()
  expect(screen.getByText('5 g por pieza · 50 g por placa')).toBeInTheDocument()
  expect(screen.getByText('30 min por pieza · 5 h por placa')).toBeInTheDocument()
  expect(screen.getByText('20 min por placa')).toBeInTheDocument()
  // es la base de su figura
  expect(screen.getByText('Base')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Llavero' })).toHaveAttribute('href', '/figuras/llavero')
})

test('una cotización ya fabricada muestra todo lo capturado, con el nombre del carrete archivado', () => {
  ver('c2')
  expect(screen.queryByRole('link', { name: 'Editar' })).not.toBeInTheDocument()
  expect(screen.getByText('Ver más detalles')).toBeInTheDocument()
  const en = (titulo: string) => screen.getByLabelText(titulo).textContent
  expect(en('Filamentos')).toContain('Sunlu PLA Rojo100 g · carrete de 1000 g a $400.00Filamento 220 g · carrete de 750 g a $500.00')
  expect(en('Trabajo')).toContain('Diseño$150.00')
  expect(en('Trabajo')).toContain('Trabajador extra 130 min a $80.00/h')
  expect(en('Impresora y gastos')).toContain('Gastos fijos$1,000.00 al mes entre 200 h')
  expect(en('Otros costos')).toContain('IVA16 %')
})
