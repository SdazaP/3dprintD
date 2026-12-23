import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { AvisoInstalar, OpcionInstalar } from './InstalarApp'

const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 8) Chrome/156.0 Mobile Safari/537.36'
const prompt = vi.fn().mockResolvedValue(undefined)
const ofrecer = () => act(() => void window.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt })))
const instalada = () => act(() => void window.dispatchEvent(new Event('appinstalled')))
const ver = () => render(<><AvisoInstalar /><OpcionInstalar className="" /></>)
const opcion = () => screen.queryByRole('button', { name: 'Instalar app' })
const aviso = () => screen.queryByRole('region', { name: 'Instalar app' })

beforeEach(() => {
  localStorage.clear()
  prompt.mockClear()
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ANDROID)
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

test('si Chrome deja instalar, el aviso y el menú abren su ventana', async () => {
  ver()
  ofrecer()
  await userEvent.click(screen.getByRole('button', { name: 'Instalar' }))
  expect(prompt).toHaveBeenCalledTimes(1)
  expect(aviso()).not.toBeInTheDocument() // la ventana de Chrome solo se puede abrir una vez
  ofrecer()
  await userEvent.click(opcion()!)
  expect(prompt).toHaveBeenCalledTimes(2)
})

test('sin la ventana de Chrome, el menú muestra los pasos y no hay aviso', async () => {
  ver()
  expect(aviso()).not.toBeInTheDocument()
  await userEvent.click(opcion()!)
  expect(screen.getByText(/Agregar a pantalla principal/)).toBeInTheDocument()
  expect(prompt).not.toHaveBeenCalled()
})

test('"Ahora no" quita el aviso y se recuerda; el menú sigue', async () => {
  const { unmount } = ver()
  ofrecer()
  await userEvent.click(screen.getByRole('button', { name: 'Ahora no' }))
  expect(aviso()).not.toBeInTheDocument()
  unmount()
  ver()
  expect(aviso()).not.toBeInTheDocument()
  await userEvent.click(opcion()!)
  expect(prompt).toHaveBeenCalledTimes(1)
})

test('fuera de Android no se muestran pasos que no sirven', () => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)')
  ver()
  expect(opcion()).not.toBeInTheDocument()
})

test('dentro de la app instalada, o recién instalada, no sale nada', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  const { unmount } = ver()
  ofrecer()
  expect(opcion()).not.toBeInTheDocument()
  expect(aviso()).not.toBeInTheDocument()
  unmount()
  vi.unstubAllGlobals()
  ver()
  expect(opcion()).toBeInTheDocument()
  instalada()
  expect(opcion()).not.toBeInTheDocument()
})
