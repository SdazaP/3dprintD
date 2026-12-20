import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { dismissUploadFailed, saved } from '../lib/saved'
import OfflineNotice from './OfflineNotice'

afterEach(() => {
  vi.restoreAllMocks()
  act(() => dismissUploadFailed())
})

test('sin conexión avisa; con conexión no muestra nada', () => {
  const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  const { rerender } = render(<OfflineNotice />)
  expect(screen.getByRole('status')).toHaveTextContent('Sin conexión')
  onLine.mockReturnValue(true)
  act(() => void window.dispatchEvent(new Event('online')))
  rerender(<OfflineNotice />)
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
})

test('un cambio hecho sin conexión que falla al subir muestra el aviso rojo y Entendido lo quita', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  render(<OfflineNotice />)
  let fail!: (e: Error) => void
  await saved(new Promise((_, rej) => (fail = rej)))
  await act(async () => fail(new Error('permission-denied')))
  expect(screen.getByRole('alert')).toHaveTextContent('No se pudo subir un cambio')
  await userEvent.click(screen.getByRole('button', { name: 'Entendido' }))
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})
