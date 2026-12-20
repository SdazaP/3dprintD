export const CATEGORIAS = { impresora: 'Impresora', equipo: 'Equipo y herramientas', filamento: 'Filamento', otro: 'Otro' } as const
export type Categoria = keyof typeof CATEGORIAS

export type Inversion = {
  id: string
  concepto: string
  categoria: Categoria
  montoCents: number
  fecha: string // AAAA-MM-DD
  filamentoId?: string // las de filamento se crean solas al agregar un carrete
}

export function totalesInversion(lista: Pick<Inversion, 'categoria' | 'montoCents'>[]) {
  const porCategoria: Record<Categoria, number> = { impresora: 0, equipo: 0, filamento: 0, otro: 0 }
  for (const i of lista) porCategoria[i.categoria] += i.montoCents
  return { total: lista.reduce((s, i) => s + i.montoCents, 0), porCategoria }
}

// Id fijo: editar el costo del carrete actualiza su inversión en vez de duplicarla
export const idInversionFilamento = (filamentoId: string) => `fil-${filamentoId}`

// La impresora de Configuración cuenta como inversión; editar su costo actualiza este mismo registro
export const ID_INVERSION_IMPRESORA = 'impresora-config'
