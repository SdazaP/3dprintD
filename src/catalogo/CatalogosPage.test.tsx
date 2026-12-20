import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { AuthContext } from '../auth/context'
import { NegocioContext } from '../negocio/context'

const m = vi.hoisted(() => ({ archivar: vi.fn().mockResolvedValue(undefined), agregar: vi.fn().mockResolvedValue(undefined), renombrar: vi.fn().mockResolvedValue(undefined) }))
vi.mock('../firebase', () => ({ db: {} }))
vi.mock('../auditoria/archivar', () => ({ archivar: m.archivar }))
vi.mock('./useCatalogo', async (orig) => ({
  ...(await orig<typeof import('./useCatalogo')>()),
  useCatalogo: (col: string) => ({ vacio: false, activos: col === 'marcas' ? [{ id: 'esun', nombre: 'eSun' }, { id: 'sunlu', nombre: 'Sunlu' }] : [] }),
  agregarACatalogo: m.agregar,
  renombrarEnCatalogo: m.renombrar,
}))
const { default: CatalogosPage } = await import('./CatalogosPage')

const ver = () =>
  render(
    <AuthContext value={{ uid: 'u1', email: 'a@b.c' } as never}>
      <NegocioContext value={{ id: 'n1', nombre: 'N', propietarioUid: 'u1', miembroUids: ['u1'] }}>
        <CatalogosPage />
      </NegocioContext>
    </AuthContext>,
  )
const marcas = () => within(screen.getByRole('region', { name: /Marcas/ }))

test('renombrar guarda el nuevo nombre con auditoría y rechaza duplicados', async () => {
  ver()
  await userEvent.click(marcas().getByRole('button', { name: 'Renombrar eSun' }))
  const campo = marcas().getByLabelText('Nuevo nombre de eSun')
  await userEvent.clear(campo)
  await userEvent.type(campo, 'SUNLU{Enter}')
  expect(m.renombrar).not.toHaveBeenCalled()
  expect(marcas().getByRole('alert')).toHaveTextContent('Ya existe "Sunlu"')
  await userEvent.clear(campo)
  await userEvent.type(campo, 'eSun Pro{Enter}')
  expect(m.renombrar).toHaveBeenCalledWith('n1', 'marcas', { id: 'esun', nombre: 'eSun' }, 'eSun Pro', { uid: 'u1', email: 'a@b.c' })
})

test('archivar pide motivo y deja registro', async () => {
  ver()
  await userEvent.click(marcas().getByRole('button', { name: 'Archivar Sunlu' }))
  await userEvent.type(screen.getByLabelText('Motivo'), 'ya no la compramos')
  await userEvent.click(screen.getByRole('button', { name: 'Archivar' }))
  expect(m.archivar).toHaveBeenCalledWith('n1', 'marcas', 'sunlu', { nombre: 'Sunlu' }, 'ya no la compramos', { uid: 'u1', email: 'a@b.c' })
})

test('agregar una opción nueva', async () => {
  ver()
  await userEvent.type(marcas().getByLabelText('Agregar marca'), 'Elegoo{Enter}')
  expect(m.agregar).toHaveBeenCalledWith('n1', 'marcas', ['Elegoo'])
})
