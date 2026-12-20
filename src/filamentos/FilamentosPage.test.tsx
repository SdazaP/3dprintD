import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { AuthContext } from '../auth/context'
import { NegocioContext } from '../negocio/context'

const archivar = vi.fn()
const batch = vi.hoisted(() => ({ set: vi.fn(), update: vi.fn(), commit: vi.fn().mockResolvedValue(undefined) }))
vi.mock('../firebase', () => ({ db: {} }))
vi.mock('firebase/firestore', () => ({ collection: vi.fn(() => 'col'), doc: vi.fn((...a: unknown[]) => ({ id: a.length === 1 ? 'nuevo1' : a[a.length - 1] })), serverTimestamp: vi.fn(() => 'ts'), writeBatch: vi.fn(() => batch) }))
const llenar = vi.hoisted(() => vi.fn())
vi.mock('../catalogo/useCatalogo', async (orig) => ({
  ...(await orig<typeof import('../catalogo/useCatalogo')>()),
  useCatalogo: (col: string) => ({ vacio: false, activos: col === 'marcas' ? [{ id: 'esun', nombre: 'Esun' }, { id: 'sunlu', nombre: 'Sunlu' }] : [{ id: 'pla', nombre: 'PLA' }, { id: 'petg', nombre: 'PETG' }] }),
  useLlenarCatalogo: llenar,
}))
vi.mock('../auditoria/archivar', () => ({ archivar: (...a: unknown[]) => archivar(...a) }))
vi.mock('./useFilamentos', () => ({
  useFilamentos: () => [
    { id: 'f1', marca: 'Sunlu', material: 'PLA', color: 'Rojo', carreteGramos: 1000, costoCents: 35000, restanteGramos: 150 },
    { id: 'f2', marca: 'Esun', material: 'PETG', color: 'Negro', carreteGramos: 1000, costoCents: 40000, restanteGramos: 900 },
  ],
}))
const { default: FilamentosPage } = await import('./FilamentosPage')

const ver = () =>
  render(
    <AuthContext value={{ uid: 'u1', email: 'a@b.c' } as never}>
      <NegocioContext value={{ id: 'n1', nombre: 'N', propietarioUid: 'u1', miembroUids: ['u1'] }}>
        <FilamentosPage />
      </NegocioContext>
    </AuthContext>,
  )

test('marca solo el carrete con poco filamento', () => {
  ver()
  expect(screen.getAllByText('Poco filamento')).toHaveLength(1)
})

test('archivar pide motivo y llama a archivar con el estado anterior', async () => {
  ver()
  await userEvent.click(screen.getByRole('button', { name: 'Archivar Sunlu PLA Rojo' }))
  expect(archivar).not.toHaveBeenCalled()
  await userEvent.type(screen.getByLabelText('Motivo'), 'carrete terminado')
  await userEvent.click(screen.getByRole('button', { name: 'Archivar' }))
  expect(archivar).toHaveBeenCalledWith('n1', 'filamentos', 'f1', expect.objectContaining({ color: 'Rojo' }), 'carrete terminado', { uid: 'u1', email: 'a@b.c' })
})

test('agregar un carrete crea también su inversión de filamento en el mismo lote', async () => {
  ver()
  await userEvent.selectOptions(screen.getByLabelText('Marca'), 'Sunlu')
  await userEvent.clear(screen.getByLabelText('Costo ($)'))
  await userEvent.type(screen.getByLabelText('Costo ($)'), '350')
  await userEvent.click(screen.getByRole('button', { name: 'Agregar' }))
  expect(batch.set).toHaveBeenCalledTimes(2)
  expect(batch.set).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ marca: 'Sunlu', costoCents: 35000 }))
  expect(batch.set).toHaveBeenCalledWith(
    expect.objectContaining({ id: 'fil-nuevo1' }),
    expect.objectContaining({ categoria: 'filamento', montoCents: 35000, filamentoId: 'nuevo1' }),
    { merge: true },
  )
  expect(batch.commit).toHaveBeenCalled()
})

test('marca y material se eligen del catálogo, y el catálogo se llena con los carretes existentes', () => {
  ver()
  expect(screen.getByLabelText('Marca').tagName).toBe('SELECT')
  expect(screen.getByLabelText('Material')).toHaveValue('PLA')
  expect(llenar).toHaveBeenCalledWith('marcas', expect.anything(), ['Sunlu', 'Esun'])
  expect(llenar).toHaveBeenCalledWith('materiales', expect.anything(), expect.arrayContaining(['TPU', 'PETG']))
})
