// El tiempo de impresión se guarda en horas decimales (lo que usa cotizar) y se captura y muestra en horas y minutos.

// Redondea a minutos enteros antes de partir: 59.6 min pasa a la hora siguiente en vez de mostrar "60 min"
export function aHorasMinutos(horas: number): [number, number] {
  const total = Math.round(horas * 60)
  return [Math.floor(total / 60), total % 60]
}

export const aHoras = (h: number, min: number) => h + min / 60

export function formatHoras(horas: number) {
  const [h, m] = aHorasMinutos(horas)
  if (!h) return `${m} min`
  return m ? `${h} h ${m} min` : `${h} h`
}
