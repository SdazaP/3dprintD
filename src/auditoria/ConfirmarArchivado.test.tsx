import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import ConfirmarArchivado from './ConfirmarArchivado'

test('no confirma sin motivo y entrega el motivo al confirmar', async () => {
  const onConfirmar = vi.fn()
  render(<ConfirmarArchivado titulo="¿Archivar carrete?" onConfirmar={onConfirmar} onCancelar={() => {}} />)
  const boton = screen.getByRole('button', { name: 'Archivar' })
  expect(boton).toBeDisabled()
  await userEvent.type(screen.getByLabelText('Motivo'), 'capturado dos veces')
  await userEvent.click(boton)
  expect(onConfirmar).toHaveBeenCalledWith('capturado dos veces')
})

test('cancelar no archiva', async () => {
  const onConfirmar = vi.fn(), onCancelar = vi.fn()
  render(<ConfirmarArchivado titulo="t" onConfirmar={onConfirmar} onCancelar={onCancelar} />)
  await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
  expect(onCancelar).toHaveBeenCalled()
  expect(onConfirmar).not.toHaveBeenCalled()
})
