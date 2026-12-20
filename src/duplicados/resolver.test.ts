import { afterEach, expect, test, vi } from 'vitest'
import type { Pieza } from '../piezas/tipos'
import type { Venta } from '../piezas/useVentas'

const batch = vi.hoisted(() => ({ set: vi.fn(), update: vi.fn(), commit: vi.fn() }))
vi.mock('../firebase', () => ({ db: {} }))
vi.mock('firebase/firestore', () => ({
  collection: vi.fn((...a: unknown[]) => ({ col: a.slice(1).join('/') })),
  doc: vi.fn((...a: unknown[]) => ({ ruta: a.slice(1).join('/') })),
  increment: vi.fn((n: number) => ({ incremento: n })),
  serverTimestamp: vi.fn(() => 'ts'),
  writeBatch: vi.fn(() => batch),
}))
const { conservarPieza, conservarVenta, conservarTodas } = await import('./resolver')
const actor = { uid: 'u1', email: 'a@b.c' }

afterEach(() => Object.values(batch).forEach((f) => f.mockReset()))
const pieza = (id: string, extra: Partial<Pieza> = {}) => ({ id, cotizacionId: 'c1', proyecto: 'Dragón', usos: [{ filamentoId: 'f1', gramos: 100, mermaGramos: 10 }], estado: 'fabricada', creado: new Date(), ...extra }) as Pieza
const venta = (id: string, piezaId: string) => ({ id, piezaId, proyecto: 'Dragón', netoCents: 1000, gananciaRealCents: 400, creado: new Date() }) as Venta

test('conservar una pieza: archiva la otra, devuelve su filamento, archiva su venta y reapunta la cotización', async () => {
  batch.commit.mockResolvedValue(undefined)
  await conservarPieza('n1', pieza('p1'), [pieza('p2')], [venta('v2', 'p2'), venta('v1', 'p1')], 'duplicado', actor)
  expect(batch.update).toHaveBeenCalledWith({ ruta: 'negocios/n1/filamentos/f1' }, { restanteGramos: { incremento: 110 } })
  expect(batch.update).toHaveBeenCalledWith({ ruta: 'negocios/n1/piezas/p2' }, expect.objectContaining({ eliminado: true, eliminadoMotivo: 'duplicado' }))
  expect(batch.update).toHaveBeenCalledWith({ ruta: 'negocios/n1/ventas/v2' }, expect.objectContaining({ eliminado: true }))
  expect(batch.update).not.toHaveBeenCalledWith({ ruta: 'negocios/n1/ventas/v1' }, expect.anything())
  expect(batch.update).toHaveBeenCalledWith({ ruta: 'negocios/n1/cotizaciones/c1' }, { piezaId: 'p1' })
  expect(batch.set).toHaveBeenCalledTimes(2) // pieza y venta archivadas, ambas con auditoría
  expect(batch.set).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ accion: 'resolver_duplicado', conservadaId: 'p1' }))
  expect(batch.commit).toHaveBeenCalledTimes(1)
})

test('conservar una venta: archiva las otras y la pieza apunta a la que queda', async () => {
  batch.commit.mockResolvedValue(undefined)
  await conservarVenta('n1', pieza('p1'), venta('v1', 'p1'), [venta('v2', 'p1')], 'duplicado', actor)
  expect(batch.update).toHaveBeenCalledWith({ ruta: 'negocios/n1/ventas/v2' }, expect.objectContaining({ eliminado: true }))
  expect(batch.update).toHaveBeenCalledWith({ ruta: 'negocios/n1/piezas/p1' }, { estado: 'vendida', ventaId: 'v1', netoCents: 1000, gananciaRealCents: 400 })
})

test('el motivo es obligatorio', async () => {
  await expect(conservarVenta('n1', undefined, venta('v1', 'p1'), [venta('v2', 'p1')], '  ', actor)).rejects.toThrow(/motivo/)
  expect(batch.commit).not.toHaveBeenCalled()
})

test('conservar todas marca cada registro como revisado', async () => {
  batch.commit.mockResolvedValue(undefined)
  await conservarTodas('n1', 'piezas', ['p1', 'p2'])
  expect(batch.update).toHaveBeenCalledWith({ ruta: 'negocios/n1/piezas/p1' }, { duplicadoRevisado: true })
  expect(batch.update).toHaveBeenCalledWith({ ruta: 'negocios/n1/piezas/p2' }, { duplicadoRevisado: true })
})
