import { createContext, use } from 'react'

export type Negocio = { id: string; nombre: string; propietarioUid: string; miembroUids: string[] }

export const NegocioContext = createContext<Negocio | null>(null)

export function useNegocio() {
  const n = use(NegocioContext)
  if (!n) throw new Error('useNegocio fuera de NegocioProvider')
  return n
}
