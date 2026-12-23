import { expect, test, vi } from 'vitest'

const batch = vi.hoisted(() => ({ set: vi.fn(), update: vi.fn(), commit: vi.fn().mockResolvedValue(undefined) }))
vi.mock('../firebase', () => ({ db: {} }))
vi.mock('firebase/firestore', () => ({
  collection: vi.fn(() => 'col'),
  doc: vi.fn((...a: unknown[]) => (a.length === 1 ? 'nueva' : a.slice(1).join('/'))),
  increment: vi.fn((n: number) => ({ incremento: n })),
  serverTimestamp: vi.fn(() => 'ts'),
  writeBatch: vi.fn(() => batch),
}))
const { anularVentaFiguras, armarVenta, cambiosVenta, editarVentaFiguras, lineasApartadas, registrarVenta, ticketDeVenta } = await import('./armarVenta')

const dragon = { clave: 'dragon', figuraId: 'dragon', nombre: 'Dragón', cantidad: 2, precioUnitCents: 11600, costoUnitCents: 5000, disponible: 3 }
const datos = { cobradoCents: 23200, incluyeIva: true, ivaPct: 16, fecha: '2026-12-21', cliente: ' Juan ', cuentaId: 'banco' }

test('la ganancia es lo cobrado sin IVA menos el costo unitario × cantidad', () => {
  const v = armarVenta([dragon], datos)
  expect(v).toMatchObject({ proyecto: 'Dragón ×2', cliente: 'Juan', cuentaId: 'banco', costoRealCents: 10000, netoCents: 20000, gananciaRealCents: 10000 })
  expect(v.lineas).toEqual([{ figuraId: 'dragon', nombre: 'Dragón', cantidad: 2, precioUnitCents: 11600, costoUnitCents: 5000 }])
})

test('no vende más de lo disponible, ni un ticket vacío o sin cobro', () => {
  expect(() => armarVenta([{ ...dragon, cantidad: 4 }], datos)).toThrow('Solo hay 3 de Dragón.')
  expect(() => armarVenta([], datos)).toThrow(/al menos una/)
  expect(() => armarVenta([dragon], { ...datos, cobradoCents: 0 })).toThrow(/cuánto/)
})

test('lo apartado toma el precio de su cotización repartido por unidad', () => {
  const c = { id: 'c1', piezas: 1, proyecto: 'Feria', figuras: [{ figuraId: 'dragon', nombre: 'Dragón', cantidad: 2 }, { figuraId: 'maceta', nombre: 'Maceta', cantidad: 2 }], apartadas: { dragon: 1, maceta: 0 }, desglose: { total: 40000, subtotal: 20000 } } as never
  expect(lineasApartadas(c)).toEqual([{ clave: 'c1:dragon', figuraId: 'dragon', nombre: 'Dragón', cantidad: 1, disponible: 1, cotizacionId: 'c1', precioUnitCents: 10000, costoUnitCents: 5000 }])
})

test('registrar baja existencias o lo apartado en el mismo lote que la venta', async () => {
  await registrarVenta('n1', [dragon, { ...dragon, clave: 'c1:maceta', figuraId: 'maceta', nombre: 'Maceta', cantidad: 1, cotizacionId: 'c1' }], { ...datos, cobradoCents: 34800 }, 'u1')
  expect(batch.set).toHaveBeenCalledWith('nueva', expect.objectContaining({ uid: 'u1', costoRealCents: 15000, lineas: expect.arrayContaining([expect.objectContaining({ cotizacionId: 'c1' })]) }))
  expect(batch.set).toHaveBeenCalledWith('negocios/n1/figuras/dragon', { existencias: { incremento: -2 } }, { merge: true })
  expect(batch.update).toHaveBeenCalledWith('negocios/n1/cotizaciones/c1', { 'apartadas.maceta': { incremento: -1 } })
  expect(batch.commit).toHaveBeenCalledTimes(1)
})

test('anular archiva con motivo y devuelve las unidades a donde salieron', async () => {
  Object.values(batch).forEach((f) => f.mockClear())
  const venta = { id: 'v1', proyecto: 'Dragón ×2, Maceta', creado: new Date(2026, 11, 21), lineas: [{ figuraId: 'dragon', nombre: 'Dragón', cantidad: 2, precioUnitCents: 1, costoUnitCents: 1 }, { figuraId: 'maceta', nombre: 'Maceta', cantidad: 1, precioUnitCents: 1, costoUnitCents: 1, cotizacionId: 'c1' }] }
  await anularVentaFiguras('n1', venta, 'Se cobró dos veces', { uid: 'u1', email: null })
  expect(batch.update).toHaveBeenCalledWith('negocios/n1/ventas/v1', expect.objectContaining({ eliminado: true, eliminadoMotivo: 'Se cobró dos veces' }))
  expect(batch.set).toHaveBeenCalledWith('negocios/n1/figuras/dragon', { existencias: { incremento: 2 } }, { merge: true })
  expect(batch.update).toHaveBeenCalledWith('negocios/n1/cotizaciones/c1', { 'apartadas.maceta': { incremento: 1 } })
  expect(batch.set).toHaveBeenCalledWith('nueva', expect.objectContaining({ accion: 'anular_venta', entidadId: 'v1', motivo: 'Se cobró dos veces', antes: expect.objectContaining({ proyecto: 'Dragón ×2, Maceta' }) }))
  await expect(anularVentaFiguras('n1', venta, '  ', { uid: 'u1', email: null })).rejects.toThrow(/motivo/)
})

const guardada = {
  id: 'v1', proyecto: 'x', cliente: 'Juan', fecha: '2026-12-21', cobradoCents: 23200, netoCents: 20000, gananciaRealCents: 10000, incluyeIva: true, creado: new Date(2026, 11, 21),
  lineas: [{ figuraId: 'dragon', nombre: 'Dragón', cantidad: 2, precioUnitCents: 11600, costoUnitCents: 5000 }, { figuraId: 'maceta', nombre: 'Maceta', cantidad: 2, precioUnitCents: 1, costoUnitCents: 1, cotizacionId: 'c1' }],
}

test('al editar, lo disponible incluye lo que ya tenía la venta', () => {
  const t = ticketDeVenta(guardada, [{ id: 'dragon', existencias: 1 }] as never, [{ id: 'c1', apartadas: {} }] as never)
  expect(t.lineas.map((l) => [l.clave, l.disponible])).toEqual([['dragon', 3], ['c1:maceta', 2]])
  expect(t.figuras[0].existencias).toBe(3)
  // figura y cotización archivadas: al menos lo que ya se vendió
  expect(ticketDeVenta(guardada, [], []).lineas.map((l) => l.disponible)).toEqual([2, 2])
})

test('editar mueve solo la diferencia de unidades y guarda la versión anterior', async () => {
  Object.values(batch).forEach((f) => f.mockClear())
  const [d, m] = ticketDeVenta(guardada, [{ id: 'dragon', existencias: 1 }] as never, [{ id: 'c1' }] as never).lineas
  const gato = { ...d, clave: 'gato', figuraId: 'gato', nombre: 'Gato', cantidad: 1 }
  // sube dragón de 2 a 3, baja maceta apartada de 2 a 1 y agrega un gato
  await editarVentaFiguras('n1', guardada, [{ ...d, cantidad: 3 }, { ...m, cantidad: 1 }, gato], datos, { uid: 'u1', email: null })
  expect(batch.set).toHaveBeenCalledWith('negocios/n1/figuras/dragon', { existencias: { incremento: -1 } }, { merge: true })
  expect(batch.set).toHaveBeenCalledWith('negocios/n1/figuras/gato', { existencias: { incremento: -1 } }, { merge: true })
  expect(batch.update).toHaveBeenCalledWith('negocios/n1/cotizaciones/c1', { 'apartadas.maceta': { incremento: 1 } })
  expect(batch.set).toHaveBeenCalledWith('nueva', expect.objectContaining({ accion: 'editar', entidadId: 'v1', antes: expect.objectContaining({ cobradoCents: 23200 }) }))
  expect(batch.commit).toHaveBeenCalledTimes(1)

  // quitar dragón lo regresa todo; maceta sin cambio no se toca
  Object.values(batch).forEach((f) => f.mockClear())
  await editarVentaFiguras('n1', guardada, [m], datos, { uid: 'u1', email: null })
  expect(batch.set).toHaveBeenCalledWith('negocios/n1/figuras/dragon', { existencias: { incremento: 2 } }, { merge: true })
  expect(batch.update).toHaveBeenCalledTimes(1) // solo la venta
  await expect(editarVentaFiguras('n1', guardada, [{ ...d, cantidad: 4 }], datos, { uid: 'u1', email: null })).rejects.toThrow('Solo hay 3 de Dragón.')
})

test('la lista de cambios trae solo lo que cambió', () => {
  const cuentas = [{ id: 'efectivo', nombre: 'Efectivo' }, { id: 'banco', nombre: 'BBVA' }]
  expect(cambiosVenta(guardada, guardada, cuentas)).toEqual([])
  expect(cambiosVenta(guardada, { ...guardada, cliente: '', fecha: '2026-12-20', cuentaId: 'banco' }, cuentas)).toEqual([{ campo: 'Cliente', antes: 'Juan', despues: 'Sin cliente' }, { campo: 'Fecha', antes: '21/12/2026', despues: '20/12/2026' }, { campo: 'Medio de pago', antes: 'Efectivo', despues: 'BBVA' }])
})
