// Para buscar sin importar acentos ni mayúsculas
export const limpiar = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
