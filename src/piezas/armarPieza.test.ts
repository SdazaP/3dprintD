import { expect, test } from 'vitest'
import { armarPieza, type DatosFilamento } from './armarPieza'

const rojo: DatosFilamento = { marca: 'Sunlu', material: 'PLA', color: 'Rojo', carreteGramos: 1000, costoCents: 50000, restanteGramos: 400 }
// Cotización de 2 piezas: subtotal 74.43, material 27.50 por pieza, total 172.69 por pieza
const cot = { id: 'c1', proyecto: 'Dragón', cliente: '', piezas: 2, desglose: { subtotal: 7443, material: 2750, total: 17269, electricidad: 210 } as never, entrada: { horasImpresion: 2.5, potenciaW: 400 } as never }

test('descuenta gramos usados más merma y recalcula el costo real del material', () => {
  const r = armarPieza(cot, [{ filamentoId: 'f1', gramos: 100, mermaGramos: 20 }], new Map([['f1', rojo]]))
  expect(r.descuentos.get('f1')).toBe(120)
  expect(r.pieza).toMatchObject({ mermaGramos: 20, costoMaterialRealCents: 6000, costoCotizadoCents: 14886, precioCotizadoCents: 34538 })
  // (7443 - 2750) * 2 + 6000
  expect(r.pieza.costoRealCents).toBe(15386)
})

test('suma el uso cuando dos filamentos son el mismo carrete', () => {
  const r = armarPieza(cot, [{ filamentoId: 'f1', gramos: 100, mermaGramos: 0 }, { filamentoId: 'f1', gramos: 50, mermaGramos: 0 }], new Map([['f1', rojo]]))
  expect(r.descuentos.get('f1')).toBe(150)
})

test('rechaza si no alcanza el filamento', () => {
  expect(() => armarPieza(cot, [{ filamentoId: 'f1', gramos: 390, mermaGramos: 20 }], new Map([['f1', rojo]]))).toThrow(/No alcanza Sunlu PLA Rojo/)
})

test('rechaza si falta elegir carrete', () => {
  expect(() => armarPieza(cot, [{ filamentoId: '', gramos: 10, mermaGramos: 0 }], new Map())).toThrow(/Elige un carrete/)
})

test('una cotización de uso interno da una pieza interna y descuenta el filamento igual', () => {
  const r = armarPieza({ ...cot, usoInterno: true }, [{ filamentoId: 'f1', gramos: 100, mermaGramos: 0 }], new Map([['f1', rojo]]))
  expect(r.pieza.estado).toBe('interna')
  expect(r.descuentos.get('f1')).toBe(100)
  expect(armarPieza(cot, [{ filamentoId: 'f1', gramos: 1, mermaGramos: 0 }], new Map([['f1', rojo]])).pieza.estado).toBe('fabricada')
})

test('guarda la energía de la fabricación: horas × piezas × watts y la luz cotizada', () => {
  const { pieza } = armarPieza(cot, [{ filamentoId: 'f1', gramos: 10, mermaGramos: 0 }], new Map([['f1', rojo]]))
  expect(pieza).toMatchObject({ kwh: 2, luzCents: 420 })
})
