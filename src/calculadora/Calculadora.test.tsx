import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'
import { AuthContext } from '../auth/context'
import { CONFIG_INICIAL } from '../config/tipos'
import type { Cotizacion } from '../cotizaciones/useCotizaciones'
import { cotizar } from '../lib/cotizador'
import { NegocioContext } from '../negocio/context'

const addDoc = vi.fn().mockResolvedValue(undefined)
const inv = vi.hoisted(() => ({ lista: [] as unknown[] }))
vi.mock('../firebase', () => ({ db: {} }))
vi.mock('../catalogo/useClientes', () => ({ useClientes: () => [{ id: 'ana', nombre: 'Ana' }, { id: 'juan', nombre: 'Juan' }] }))
const lote = vi.hoisted(() => ({ update: vi.fn(), set: vi.fn(), commit: vi.fn().mockResolvedValue(undefined) }))
vi.mock('firebase/firestore', () => ({
  addDoc: (...a: unknown[]) => addDoc(...a), collection: vi.fn(() => 'col'), serverTimestamp: vi.fn(() => 'ts'),
  doc: vi.fn((_db: unknown, ...ruta: string[]) => ruta.join('/')), writeBatch: () => lote,
}))
vi.mock('../config/useConfig', () => ({
  useConfig: () => ({ config: CONFIG_INICIAL, tarifa: { id: 't', kwhCents: 200, cp: '90370', fecha: new Date() } }),
}))
vi.mock('../filamentos/useFilamentos', () => ({ useFilamentos: () => inv.lista }))
const { default: Calculadora } = await import('./Calculadora')

const ver = (cot?: Cotizacion) =>
  render(
    <MemoryRouter>
      <AuthContext value={{ uid: 'u1' } as never}>
        <NegocioContext value={{ id: 'n1', nombre: 'N', propietarioUid: 'u1', miembroUids: ['u1'] }}>
          <Calculadora cot={cot} />
        </NegocioContext>
      </AuthContext>
    </MemoryRouter>,
  )

async function capturar100g500() {
  await userEvent.clear(screen.getByLabelText('Gramos'))
  await userEvent.type(screen.getByLabelText('Gramos'), '100')
  await userEvent.clear(screen.getByLabelText('$ por carrete'))
  await userEvent.type(screen.getByLabelText('$ por carrete'), '500')
}

test('100 g de un carrete de $500/1000 g, margen 100% e IVA 16%: cliente paga $116.00', async () => {
  ver()
  await capturar100g500()
  expect(screen.getByTestId('total').textContent).toContain('116.00')
})

test('la cantidad de piezas multiplica el total', async () => {
  ver()
  await capturar100g500()
  await userEvent.clear(screen.getByLabelText('Cantidad de piezas'))
  await userEvent.type(screen.getByLabelText('Cantidad de piezas'), '3')
  expect(screen.getByTestId('total').textContent).toContain('348.00')
})

test('guarda la cotización con entrada, desglose y piezas; sin nombre no se puede guardar', async () => {
  ver()
  await capturar100g500()
  const boton = screen.getAllByRole('button', { name: 'Guardar cotización' })[0]
  expect(boton).toBeDisabled()
  await userEvent.type(screen.getByLabelText('Nombre del proyecto'), 'Dragón')
  await userEvent.click(boton)
  expect(addDoc).toHaveBeenCalledWith(
    'col',
    expect.objectContaining({ proyecto: 'Dragón', piezas: 1, estado: 'cotizada', desglose: expect.objectContaining({ total: 11600 }), entrada: expect.objectContaining({ tarifaKwhCents: 200 }) }),
  )
})

test('elegir un carrete del inventario rellena y muestra su costo y peso', async () => {
  inv.lista = [{ id: 'f1', marca: 'Sunlu', material: 'PLA', color: 'Rojo', carreteGramos: 750, costoCents: 42000, restanteGramos: 700 }]
  ver()
  await userEvent.selectOptions(screen.getByLabelText('Del inventario'), 'f1')
  expect(screen.getByLabelText('$ por carrete')).toHaveValue('420.00')
  expect(screen.getByLabelText('g por carrete')).toHaveValue('750')
  inv.lista = []
})

test('editar precarga la cotización, conserva su tarifa de luz y guarda la versión anterior en auditoría', async () => {
  const entrada = { ...CONFIG_INICIAL, materiales: [{ gramos: 100, carreteCents: 50000, carreteGramos: 1000 }], disenoCents: 0, minutosPostproceso: 0, minutosEmpaque: 0, minutosSoporte: 0, extras: [], horasImpresion: 0, tarifaKwhCents: 150, envioCents: 0, otrosCents: 0, margenPct: 100 }
  const cot: Cotizacion = { id: 'c1', proyecto: 'Maceta', cliente: 'Ana', entrada, desglose: cotizar(entrada), piezas: 1, estado: 'cotizada', creado: new Date() }
  ver(cot)
  expect(screen.getByLabelText('Nombre del proyecto')).toHaveValue('Maceta')
  expect(screen.getByLabelText('Gramos')).toHaveValue('100')
  await userEvent.clear(screen.getByLabelText('Cantidad de piezas'))
  await userEvent.type(screen.getByLabelText('Cantidad de piezas'), '2')
  await userEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
  expect(addDoc).not.toHaveBeenCalledWith('col', expect.objectContaining({ proyecto: 'Maceta' }))
  expect(lote.update).toHaveBeenCalledWith('negocios/n1/cotizaciones/c1', expect.objectContaining({ piezas: 2, entrada: expect.objectContaining({ tarifaKwhCents: 150 }) }))
  expect(lote.set).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ accion: 'editar', entidadId: 'c1', antes: expect.objectContaining({ piezas: 1 }) }))
})

test('"Para el taller" oculta el cliente y guarda la cotización como uso interno', async () => {
  ver()
  await userEvent.type(screen.getByLabelText('Nombre del proyecto'), 'Soporte de carretes')
  await userEvent.click(screen.getByRole('checkbox', { name: /Para el taller/ }))
  expect(screen.queryByLabelText('Cliente (opcional)')).not.toBeInTheDocument()
  await userEvent.click(screen.getAllByRole('button', { name: 'Guardar cotización' })[0])
  expect(addDoc).toHaveBeenCalledWith('col', expect.objectContaining({ proyecto: 'Soporte de carretes', usoInterno: true, cliente: '' }))
})

test('el cliente se elige del catálogo y es opcional', async () => {
  ver()
  expect(screen.getByLabelText('Cliente (opcional)')).toHaveValue('')
  await userEvent.type(screen.getByLabelText('Nombre del proyecto'), 'Llavero')
  await userEvent.selectOptions(screen.getByLabelText('Cliente (opcional)'), 'Juan')
  await userEvent.click(screen.getAllByRole('button', { name: 'Guardar cotización' })[0])
  expect(addDoc).toHaveBeenCalledWith('col', expect.objectContaining({ proyecto: 'Llavero', cliente: 'Juan' }))
})

test('2 h 30 min de impresión cuestan lo mismo que 2.5 h', async () => {
  ver()
  await userEvent.clear(screen.getByLabelText('Horas'))
  await userEvent.type(screen.getByLabelText('Horas'), '2')
  await userEvent.clear(screen.getByLabelText('Minutos'))
  await userEvent.type(screen.getByLabelText('Minutos'), '30')
  const esperado = cotizar({ ...CONFIG_INICIAL, materiales: [{ gramos: 0, carreteCents: 0, carreteGramos: 1000 }], disenoCents: 0, minutosPostproceso: 0, minutosEmpaque: 0, minutosSoporte: 0, extras: [], horasImpresion: 2.5, tarifaKwhCents: 200, envioCents: 0, otrosCents: 0, empaqueCents: 0, margenPct: CONFIG_INICIAL.margenPct } as never).electricidad
  expect(esperado).toBeGreaterThan(0)
  expect(screen.getByText('Electricidad').parentElement!.textContent).toContain((esperado / 100).toFixed(2))
})
