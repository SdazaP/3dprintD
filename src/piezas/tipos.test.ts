import { expect, test } from 'vitest'
import { calcularVenta } from './tipos'

test('cobrado con IVA: la ganancia se mide sobre el neto', () => {
  // cobró 172.69 con IVA 16 %; costo real 74.43 -> neto 148.87, ganancia 74.44
  expect(calcularVenta(17269, true, 16, 7443)).toEqual({ netoCents: 14887, gananciaRealCents: 7444 })
})
test('cobrado sin IVA: neto igual a lo cobrado, y puede dar pérdida', () => {
  expect(calcularVenta(5000, false, 16, 7443)).toEqual({ netoCents: 5000, gananciaRealCents: -2443 })
})

import { filtrarPiezas, type Pieza } from './tipos'

const pz = (id: string, proyecto: string, cliente: string, estado: Pieza['estado']) => ({ id, proyecto, cliente, estado }) as Pieza
const lista = [pz('1', 'Dragón rojo', 'Juan', 'vendida'), pz('2', 'Llavero', 'María', 'fabricada'), pz('3', 'Soporte', '', 'fabricada')]

test('filtra por texto sin importar acentos ni mayúsculas', () => {
  expect(filtrarPiezas(lista, { texto: 'DRAGON', estado: 'todas' }).map((p) => p.id)).toEqual(['1'])
  expect(filtrarPiezas(lista, { texto: 'maria', estado: 'todas' }).map((p) => p.id)).toEqual(['2'])
})
test('filtra por estado y combina con el texto', () => {
  expect(filtrarPiezas(lista, { texto: '', estado: 'fabricada' })).toHaveLength(2)
  expect(filtrarPiezas(lista, { texto: 'sop', estado: 'vendida' })).toHaveLength(0)
})
