// Un duplicado es más de un registro activo para lo mismo: varias piezas de una cotización, o varias ventas de una pieza.
// Pasa si dos socios hacen lo mismo sin conexión y al subir se juntan los dos.
export type Grupo<T> = { clave: string; registros: T[] }

export function duplicados<T extends { duplicadoRevisado?: boolean }>(lista: T[], clave: (r: T) => string | undefined): Grupo<T>[] {
  const grupos = new Map<string, T[]>()
  for (const r of lista) {
    const k = clave(r)
    if (k) grupos.set(k, [...(grupos.get(k) ?? []), r])
  }
  // Un grupo que el usuario ya revisó y decidió conservar completo no se vuelve a avisar
  return [...grupos].filter(([, rs]) => rs.length > 1 && !rs.every((r) => r.duplicadoRevisado)).map(([k, registros]) => ({ clave: k, registros }))
}
