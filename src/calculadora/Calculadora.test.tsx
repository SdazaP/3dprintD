import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'
import { AuthContext } from '../auth/context'
import { CONFIG_INICIAL } from '../config/tipos'
import { NegocioContext } from '../negocio/context'

const addDoc = vi.fn().mockResolvedValue(undefined)
const inv = vi.hoisted(() => ({ lista: [] as unknown[] }))
vi.mock('../firebase', () => ({ db: {} }))
vi.mock('firebase/firestore', () => ({ addDoc: (...a: unknown[]) => addDoc(...a), collection: vi.fn(() => 'col'), serverTimestamp: vi.fn(() => 'ts') }))
vi.mock('../config/useConfig', () => ({
  useConfig: () => ({ config: CONFIG_INICIAL, tarifa: { id: 't', kwhCents: 200, cp: '90370', fecha: new Date() } }),
}))
vi.mock('../filamentos/useFilamentos', () => ({ useFilamentos: () => inv.lista }))
const { default: Calculadora } = await import('./Calculadora')

const ver = () =>
  render(
    <MemoryRouter>
      <AuthContext value={{ uid: 'u1' } as never}>
        <NegocioContext value={{ id: 'n1', nombre: 'N', propietarioUid: 'u1', miembroUids: ['u1'] }}>
          <Calculadora />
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
