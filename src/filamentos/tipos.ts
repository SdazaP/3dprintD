export type Filamento = {
  id: string
  marca: string
  material: string // PLA, PETG, ABS...
  color: string
  carreteGramos: number
  costoCents: number
  restanteGramos: number
}

export const UMBRAL_POCO = 0.2 // aviso cuando queda el 20 % del carrete o menos

export const pocoFilamento = (f: Pick<Filamento, 'carreteGramos' | 'restanteGramos'>) =>
  f.carreteGramos > 0 && f.restanteGramos <= f.carreteGramos * UMBRAL_POCO

export const nombreFilamento = (f: Pick<Filamento, 'marca' | 'material' | 'color'>) => [f.marca, f.material, f.color].filter(Boolean).join(' ')
