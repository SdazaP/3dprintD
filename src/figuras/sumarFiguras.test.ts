import { expect, test } from 'vitest'
import { sumarFiguras } from './sumarFiguras'

const fig = (id: string, materiales: object[], horas: number) => ({ id, nombre: id, materiales, horas }) as never

test('suma gramos por carrete y horas de cada figura × cantidad', () => {
  const verde = { carreteCents: 52000, carreteGramos: 1000, filamentoId: 'verde' }
  const r = sumarFiguras(
    [fig('dragon', [{ ...verde, gramos: 50 }, { gramos: 10, carreteCents: 40000, carreteGramos: 1000 }], 3), fig('maceta', [{ ...verde, gramos: 100 }], 2)],
    [{ figuraId: 'dragon', nombre: 'Dragón', cantidad: 2 }, { figuraId: 'maceta', nombre: 'Maceta', cantidad: 1 }],
  )
  expect(r.horas).toBe(8)
  expect(r.materiales).toEqual([{ ...verde, gramos: 200 }, { gramos: 20, carreteCents: 40000, carreteGramos: 1000 }])
})
