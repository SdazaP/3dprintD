import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, test, vi } from 'vitest'
import { NegocioContext } from '../negocio/context'

const agregar = vi.hoisted(() => vi.fn().mockResolvedValue(undefined))
vi.mock('../firebase', () => ({ db: {} }))
vi.mock('./useCatalogo', async (orig) => ({ ...(await orig<typeof import('./useCatalogo')>()), agregarACatalogo: agregar }))
const { default: SelectCatalogo } = await import('./SelectCatalogo')
const { idCatalogo } = await import('./useCatalogo')

const opciones = [{ id: 'esun', nombre: 'eSun' }, { id: 'sunlu', nombre: 'Sunlu' }]
function Prueba({ inicial = '' }: { inicial?: string }) {
  const [v, setV] = useState(inicial)
  return (
    <NegocioContext value={{ id: 'n1', nombre: 'N', propietarioUid: 'u1', miembroUids: ['u1'] }}>
      <SelectCatalogo etiqueta="Marca" col="marcas" opciones={opciones} valor={v} onCambio={setV} textoNuevo="+ Nueva marca…" />
      <output>{v}</output>
    </NegocioContext>
  )
}

test('el id ignora mayúsculas, acentos y espacios', () => {
  expect(idCatalogo('  Café Jarocho ')).toBe('cafe-jarocho')
  expect(idCatalogo('SUNLU')).toBe(idCatalogo('sunlu'))
  expect(idCatalogo('PLA+')).not.toBe(idCatalogo('PLA'))
  expect(idCatalogo('A/B')).not.toContain('/')
})

test('elige una opción del catálogo', async () => {
  render(<Prueba />)
  await userEvent.selectOptions(screen.getByLabelText('Marca'), 'Sunlu')
  expect(screen.getByRole('status')).toHaveTextContent('Sunlu')
})

test('"+ Nueva" agrega al catálogo y la deja elegida', async () => {
  render(<Prueba />)
  await userEvent.selectOptions(screen.getByLabelText('Marca'), '+ Nueva marca…')
  await userEvent.type(screen.getByLabelText('Marca'), 'Bambu{Enter}')
  expect(agregar).toHaveBeenCalledWith('n1', 'marcas', ['Bambu'])
  expect(screen.getByRole('status')).toHaveTextContent('Bambu')
  expect(screen.getByLabelText('Marca').tagName).toBe('SELECT')
})

test('un nombre repetido con otras mayúsculas elige el existente sin agregar', async () => {
  agregar.mockClear()
  render(<Prueba />)
  await userEvent.selectOptions(screen.getByLabelText('Marca'), '+ Nueva marca…')
  await userEvent.type(screen.getByLabelText('Marca'), 'SUNLU')
  await userEvent.click(screen.getByRole('button', { name: 'Agregar' }))
  expect(agregar).not.toHaveBeenCalled()
  expect(screen.getByRole('status')).toHaveTextContent('Sunlu')
})

test('un valor que ya no está en el catálogo sigue como opción', () => {
  render(<Prueba inicial="Elegoo" />)
  expect(screen.getByLabelText('Marca')).toHaveValue('Elegoo')
})

test('escribir el nombre anterior de una opción renombrada elige esa opción, sin regresarle el nombre', async () => {
  agregar.mockClear()
  opciones.push({ id: 'banco', nombre: 'BBVA' })
  render(<Prueba />)
  await userEvent.selectOptions(screen.getByLabelText('Marca'), '+ Nueva marca…')
  await userEvent.type(screen.getByLabelText('Marca'), 'Banco{Enter}')
  expect(agregar).not.toHaveBeenCalled()
  expect(screen.getByRole('status')).toHaveTextContent('BBVA')
  opciones.pop()
})
