import { expect, test, vi } from 'vitest'

const batch = vi.hoisted(() => ({ set: vi.fn(), update: vi.fn(), commit: vi.fn().mockResolvedValue(undefined) }))
vi.mock('../firebase', () => ({ db: {} }))
vi.mock('firebase/firestore', () => ({
  collection: vi.fn(() => 'col'),
  doc: vi.fn((...a: unknown[]) => (a.length === 1 ? 'aud' : a.slice(1).join('/'))),
  increment: vi.fn((n: number) => ({ incremento: n })),
  serverTimestamp: vi.fn(() => 'ts'),
  writeBatch: vi.fn(() => batch),
}))
const { liberarApartadas } = await import('./liberarApartadas')

const cot = { id: 'c1', apartadas: { dragon: 3, maceta: 1 } }
const actor = { uid: 'u1', email: 'a@b.mx' }

test('pasa lo apartado a existencias con motivo y auditoría', async () => {
  await liberarApartadas('n1', cot, { dragon: 2, maceta: 0 }, ' El cliente ya no las compró ', actor)
  expect(batch.update).toHaveBeenCalledWith('negocios/n1/cotizaciones/c1', { 'apartadas.dragon': { incremento: -2 }, 'liberadas.dragon': { incremento: 2 } })
  expect(batch.set).toHaveBeenCalledWith('negocios/n1/figuras/dragon', { existencias: { incremento: 2 } }, { merge: true })
  expect(batch.set).toHaveBeenCalledWith('aud', expect.objectContaining({ accion: 'liberar_apartadas', entidadId: 'c1', cantidades: { dragon: 2 }, motivo: 'El cliente ya no las compró', uid: 'u1' }))
  expect(batch.commit).toHaveBeenCalledTimes(1)
})

test('no libera más de lo apartado, sin motivo ni en cero', async () => {
  batch.commit.mockClear()
  await expect(liberarApartadas('n1', cot, { dragon: 4 }, 'x', actor)).rejects.toThrow(/más de lo apartado/)
  await expect(liberarApartadas('n1', cot, { dragon: 1 }, '  ', actor)).rejects.toThrow(/motivo/)
  await expect(liberarApartadas('n1', cot, { dragon: 0 }, 'x', actor)).rejects.toThrow(/al menos una/)
  expect(batch.commit).not.toHaveBeenCalled()
})
