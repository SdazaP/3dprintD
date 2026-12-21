import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { aHorasMinutos, formatHoras } from '../lib/duracion'
import CampoDuracion from './CampoDuracion'

test('convierte horas decimales a horas y minutos y al revés', () => {
  expect(aHorasMinutos(3.42)).toEqual([3, 25])
  expect(aHorasMinutos(1.999)).toEqual([2, 0])
  expect(formatHoras(3.42)).toBe('3 h 25 min')
  expect(formatHoras(2)).toBe('2 h')
  expect(formatHoras(0.75)).toBe('45 min')
})

test('captura 3 h 25 min y entrega horas decimales', async () => {
  const onCambio = vi.fn()
  render(<CampoDuracion etiqueta="Impresión" valor={0} onCambio={onCambio} />)
  await userEvent.clear(screen.getByLabelText('Horas'))
  await userEvent.type(screen.getByLabelText('Horas'), '3')
  await userEvent.clear(screen.getByLabelText('Minutos'))
  await userEvent.type(screen.getByLabelText('Minutos'), '25')
  expect(onCambio).toHaveBeenLastCalledWith(3 + 25 / 60)
})

test('precarga una cotización vieja en decimal', () => {
  render(<CampoDuracion etiqueta="Impresión" valor={3.42} onCambio={() => {}} />)
  expect(screen.getByLabelText('Horas')).toHaveValue('3')
  expect(screen.getByLabelText('Minutos')).toHaveValue('25')
})

test('minutos fuera de rango no cambian el valor y avisan', async () => {
  const onCambio = vi.fn()
  render(<CampoDuracion etiqueta="Impresión" valor={1} onCambio={onCambio} />)
  await userEvent.clear(screen.getByLabelText('Minutos'))
  await userEvent.type(screen.getByLabelText('Minutos'), '75')
  expect(screen.getByText('Los minutos van de 0 a 59.')).toBeInTheDocument()
  expect(onCambio).not.toHaveBeenCalledWith(1 + 75 / 60)
})
