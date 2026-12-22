import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import LiberarForm from './LiberarForm'

test('precarga todo lo apartado, pide motivo y envía lo elegido', async () => {
  const onConfirmar = vi.fn().mockResolvedValue(undefined)
  render(<LiberarForm apartadas={[{ figuraId: 'dragon', nombre: 'Dragón', n: 3 }]} onConfirmar={onConfirmar} onCancelar={() => {}} />)
  const boton = screen.getByRole('button', { name: 'Pasar a existencias' })
  expect(boton).toBeDisabled()
  await userEvent.clear(screen.getByLabelText('Dragón (de 3)'))
  await userEvent.type(screen.getByLabelText('Dragón (de 3)'), '2')
  await userEvent.type(screen.getByLabelText('Motivo'), 'No las compró')
  await userEvent.click(boton)
  expect(onConfirmar).toHaveBeenCalledWith({ dragon: 2 }, 'No las compró')
})

test('muestra el error del lote', async () => {
  const onConfirmar = vi.fn().mockRejectedValue(new Error('No se puede liberar más de lo apartado.'))
  render(<LiberarForm apartadas={[{ figuraId: 'dragon', nombre: 'Dragón', n: 3 }]} onConfirmar={onConfirmar} onCancelar={() => {}} />)
  await userEvent.type(screen.getByLabelText('Motivo'), 'x')
  await userEvent.click(screen.getByRole('button', { name: 'Pasar a existencias' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('más de lo apartado')
})
