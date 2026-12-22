import type { Material } from '../lib/cotizador'
import type { Figura } from './figuras'

export type LineaEncargo = { figuraId: string; nombre: string; cantidad: number }

// Un encargo con varias figuras se cotiza como una sola pieza: filamento por carrete y horas de cada figura × su cantidad.
// Dos figuras del mismo carrete se juntan en un material; sin carrete del inventario se juntan si cuestan y pesan igual.
export function sumarFiguras(figuras: Figura[], lineas: LineaEncargo[]) {
  const porId = new Map(figuras.map((f) => [f.id, f]))
  const materiales = new Map<string, Material>()
  let horas = 0
  for (const l of lineas) {
    const f = porId.get(l.figuraId)
    if (!f) continue
    horas += f.horas * l.cantidad
    for (const m of f.materiales) {
      const k = m.filamentoId ?? `${m.carreteCents}-${m.carreteGramos}`
      const prev = materiales.get(k)
      materiales.set(k, { ...m, gramos: (prev?.gramos ?? 0) + m.gramos * l.cantidad })
    }
  }
  return { materiales: [...materiales.values()], horas }
}
