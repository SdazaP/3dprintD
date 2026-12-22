import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import type { Cotizacion } from '../cotizaciones/useCotizaciones'
import FabricarForm from './FabricarForm'

const filamentos = [{ id: 'f1', marca: 'Sunlu', material: 'PLA', color: 'Rojo', carreteGramos: 1000, costoCents: 50000, restanteGramos: 400 }]
const cot = {
  id: 'c1', piezas: 2,
  entrada: { materiales: [{ gramos: 50, carreteCents: 50000, carreteGramos: 1000, filamentoId: 'f1' }] },
} as unknown as Cotizacion

test('precarga carrete y gramos (por pieza × cantidad) y envía con la merma', async () => {
  const onConfirmar = vi.fn().mockResolvedValue(undefined)
  render(<FabricarForm cot={cot} filamentos={filamentos} onConfirmar={onConfirmar} onCancelar={() => {}} />)
  expect(screen.getByLabelText('Gramos usados')).toHaveValue('100')
  await userEvent.type(screen.getByLabelText('Merma (g)'), '15')
  await userEvent.click(screen.getByRole('button', { name: 'Confirmar fabricación' }))
  expect(onConfirmar).toHaveBeenCalledWith([{ filamentoId: 'f1', gramos: 100, mermaGramos: 15 }], [{ figuraId: '', nombre: undefined, cantidad: 2 }])
})

test('cambiar las unidades recalcula los gramos', async () => {
  const onConfirmar = vi.fn().mockResolvedValue(undefined)
  render(<FabricarForm cot={{ ...cot, proyecto: 'Dragón', figuras: [{ figuraId: 'dragon', nombre: 'Dragón', cantidad: 2 }] }} filamentos={filamentos} onConfirmar={onConfirmar} onCancelar={() => {}} />)
  await userEvent.clear(screen.getByLabelText('Dragón'))
  await userEvent.type(screen.getByLabelText('Dragón'), '5')
  expect(screen.getByLabelText('Gramos usados')).toHaveValue('250')
  await userEvent.click(screen.getByRole('button', { name: 'Confirmar fabricación' }))
  expect(onConfirmar).toHaveBeenCalledWith([{ filamentoId: 'f1', gramos: 250, mermaGramos: 0 }], [{ figuraId: 'dragon', nombre: 'Dragón', cantidad: 5 }])
})

test('muestra el error si no alcanza el filamento', async () => {
  const onConfirmar = vi.fn().mockRejectedValue(new Error('No alcanza Sunlu PLA Rojo'))
  render(<FabricarForm cot={cot} filamentos={filamentos} onConfirmar={onConfirmar} onCancelar={() => {}} />)
  await userEvent.click(screen.getByRole('button', { name: 'Confirmar fabricación' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('No alcanza')
})
