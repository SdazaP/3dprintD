import { afterEach, expect, test, vi } from 'vitest'
import type { Cotizacion } from '../cotizaciones/useCotizaciones'
import type { Pieza } from './tipos'

const batch = vi.hoisted(() => ({ set: vi.fn(), update: vi.fn(), commit: vi.fn() }))
vi.mock('../firebase', () => ({ db: {} }))
vi.mock('firebase/firestore', () => ({
  collection: vi.fn(() => 'col'),
  doc: vi.fn((...a: unknown[]) => ({ id: a.length === 1 ? 'nuevo1' : a[a.length - 1], ruta: a.slice(1).join('/') })),
  increment: vi.fn((n: number) => ({ incremento: n })),
  serverTimestamp: vi.fn(() => 'ts'),
  writeBatch: vi.fn(() => batch),
}))
const { fabricar } = await import('./fabricar')
const { editarVentaLote, vender } = await import('./vender')

afterEach(() => {
  vi.restoreAllMocks()
  Object.values(batch).forEach((f) => f.mockReset())
})

const rojo = { id: 'f1', marca: 'Sunlu', material: 'PLA', color: 'Rojo', carreteGramos: 1000, costoCents: 50000, restanteGramos: 400 }
const cot = { id: 'c1', proyecto: 'Dragón', cliente: '', piezas: 1, estado: 'cotizada', desglose: { subtotal: 7443, material: 2750, total: 17269, precioBase: 14887, ganancia: 7444, electricidad: 210 }, entrada: { horasImpresion: 2.5, potenciaW: 400 } } as unknown as Cotizacion
const usos = [{ filamentoId: 'f1', gramos: 100, mermaGramos: 20 }]

test('fabricar: un lote con el descuento por incremento, la pieza y la cotización marcada', async () => {
  batch.commit.mockResolvedValue(undefined)
  await fabricar('n1', cot, usos, 'u1', [rojo])
  expect(batch.update).toHaveBeenCalledWith(expect.objectContaining({ id: 'f1' }), { restanteGramos: { incremento: -120 } })
  expect(batch.set).toHaveBeenCalledWith(expect.objectContaining({ id: 'nuevo1' }), expect.objectContaining({ cotizacionId: 'c1', uid: 'u1', mermaGramos: 20 }))
  expect(batch.update).toHaveBeenCalledWith(expect.objectContaining({ id: 'c1' }), { estado: 'fabricada', piezaId: 'nuevo1' })
  expect(batch.commit).toHaveBeenCalledTimes(1)
})

test('fabricar: no guarda nada si no alcanza el filamento o no salió ninguna unidad', async () => {
  await expect(fabricar('n1', cot, [{ filamentoId: 'f1', gramos: 500, mermaGramos: 0 }], 'u1', [rojo])).rejects.toThrow(/No alcanza/)
  await expect(fabricar('n1', cot, usos, 'u1', [rojo], [{ figuraId: '', nombre: 'Dragón', cantidad: 0 }])).rejects.toThrow(/al menos una/)
  expect(batch.commit).not.toHaveBeenCalled()
})

const conFigura = { ...cot, piezas: 2, figuras: [{ figuraId: 'dragon', nombre: 'Dragón', cantidad: 2 }] } as Cotizacion

test('fabricar sin cliente suma a existencias de la figura, y se puede repetir', async () => {
  batch.commit.mockResolvedValue(undefined)
  await fabricar('n1', { ...conFigura, estado: 'fabricada' }, usos, 'u1', [rojo], [{ figuraId: 'dragon', nombre: 'Dragón', cantidad: 3 }])
  expect(batch.set).toHaveBeenCalledWith(expect.objectContaining({ ruta: 'negocios/n1/figuras/dragon' }), { existencias: { incremento: 3 } }, { merge: true })
  // 3 unidades de una cotización de 2: costo y precio por 3 piezas
  expect(batch.set).toHaveBeenCalledWith(expect.objectContaining({ id: 'nuevo1' }), expect.objectContaining({ cantidad: 3, costoCotizadoCents: 7443 * 3, precioCotizadoCents: 17269 * 3, figuras: [{ figuraId: 'dragon', cantidad: 3 }], enExistencias: true }))
  expect(batch.update).toHaveBeenCalledWith(expect.objectContaining({ id: 'c1' }), { estado: 'fabricada', piezaId: 'nuevo1' })
})

test('fabricar para un cliente aparta las unidades en la cotización', async () => {
  batch.commit.mockResolvedValue(undefined)
  await fabricar('n1', { ...conFigura, cliente: 'Juan' } as Cotizacion, usos, 'u1', [rojo])
  expect(batch.update).toHaveBeenCalledWith(expect.objectContaining({ id: 'c1' }), { estado: 'fabricada', piezaId: 'nuevo1', 'apartadas.dragon': { incremento: 2 } })
  expect(batch.set).toHaveBeenCalledWith(expect.objectContaining({ id: 'nuevo1' }), expect.objectContaining({ apartada: true, enExistencias: true }))
  expect(batch.set).not.toHaveBeenCalledWith(expect.objectContaining({ ruta: 'negocios/n1/figuras/dragon' }), expect.anything(), expect.anything())
})

test('fabricar sin conexión termina aunque el servidor no confirme', async () => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  batch.commit.mockReturnValue(new Promise(() => {}))
  await expect(fabricar('n1', cot, usos, 'u1', [rojo])).resolves.toBeUndefined()
})

const pieza = { id: 'p1', proyecto: 'Dragón', cliente: '', costoRealCents: 7443, estado: 'fabricada' } as Pieza
const venta = { cobradoCents: 17269, incluyeIva: true, ivaPct: 16, fecha: '2026-12-19', cliente: 'Juan', cuentaId: 'banco' }

test('vender: un lote con la venta y la pieza marcada como vendida con su ganancia real', async () => {
  batch.commit.mockResolvedValue(undefined)
  await vender('n1', pieza, venta, 'u1')
  expect(batch.set).toHaveBeenCalledWith(expect.objectContaining({ id: 'nuevo1' }), expect.objectContaining({ piezaId: 'p1', cuentaId: 'banco', cobradoCents: 17269, netoCents: 14887, gananciaRealCents: 7444 }))
  expect(batch.update).toHaveBeenCalledWith(expect.objectContaining({ id: 'p1' }), expect.objectContaining({ estado: 'vendida', ventaId: 'nuevo1', gananciaRealCents: 7444 }))
})

test('vender: rechaza una pieza ya vendida y funciona sin conexión', async () => {
  await expect(vender('n1', { ...pieza, estado: 'vendida' }, venta, 'u1')).rejects.toThrow(/ya se vendió/)
  expect(batch.commit).not.toHaveBeenCalled()
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  batch.commit.mockReturnValue(new Promise(() => {}))
  await expect(vender('n1', pieza, venta, 'u1')).resolves.toBeUndefined()
})

test('editar una venta por lote corrige la venta y la pieza, y guarda la versión anterior', async () => {
  batch.commit.mockResolvedValue(undefined)
  const pieza = { id: 'p1', costoRealCents: 7443 } as Pieza
  const venta = { id: 'v1', proyecto: 'Dragón', fecha: '2026-12-21', cobradoCents: 17269, netoCents: 14887, gananciaRealCents: 7444, costoRealCents: 7443, creado: new Date() }
  await editarVentaLote('n1', pieza, venta, { cobradoCents: 11600, incluyeIva: true, ivaPct: 16, fecha: '2026-12-20', cliente: '', cuentaId: 'efectivo' }, { uid: 'u1', email: null })
  expect(batch.update).toHaveBeenCalledWith(expect.objectContaining({ id: 'v1' }), expect.objectContaining({ cobradoCents: 11600, netoCents: 10000, gananciaRealCents: 2557, fecha: '2026-12-20' }))
  expect(batch.update).toHaveBeenCalledWith(expect.objectContaining({ id: 'p1' }), { netoCents: 10000, gananciaRealCents: 2557 })
  expect(batch.set).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ accion: 'editar', antes: expect.objectContaining({ cobradoCents: 17269 }) }))
})
