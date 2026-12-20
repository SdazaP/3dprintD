import { expect, test, vi } from 'vitest'

vi.mock('../firebase', () => ({ db: {} }))
vi.mock('firebase/firestore', () => ({}))
const { armarArchivado } = await import('./archivar')

const actor = { uid: 'u1', email: 'a@b.c' }

test('arma el patch y el registro de auditoría con el estado anterior', () => {
  const r = armarArchivado('filamentos', 'f1', { color: 'rojo' }, '  duplicado ', actor)
  expect(r.patch).toEqual({ eliminado: true, eliminadoPor: 'u1', eliminadoMotivo: 'duplicado' })
  expect(r.auditoria).toMatchObject({ accion: 'archivar', coleccion: 'filamentos', entidadId: 'f1', antes: { color: 'rojo' }, uid: 'u1' })
})

test('exige motivo', () => {
  expect(() => armarArchivado('filamentos', 'f1', {}, '   ', actor)).toThrow()
})
