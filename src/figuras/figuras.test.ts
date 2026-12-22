import { expect, test, vi } from 'vitest'

vi.mock('../firebase', () => ({ db: {} }))
const { armarFigura, idFigura } = await import('./figuras')

test('la figura copia por unidad la cotización base', () => {
  const f = armarFigura(' Dragón ', 'c1', {
    entrada: { materiales: [{ gramos: 55, carreteCents: 50000, carreteGramos: 1000, filamentoId: 'f1' }], horasImpresion: 3.5 } as never,
    desglose: { subtotal: 7443, total: 17269 } as never,
  })
  expect(f).toEqual({ nombre: 'Dragón', materiales: [{ gramos: 55, carreteCents: 50000, carreteGramos: 1000, filamentoId: 'f1' }], horas: 3.5, baseCotizacionId: 'c1', costoUnitCents: 7443, precioUnitCents: 17269 })
  expect(idFigura('Dragón Rojo')).toBe(idFigura('dragon rojo '))
})
