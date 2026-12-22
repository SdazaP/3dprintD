import type { Uso } from './armarPieza'

export type Pieza = {
  id: string
  cotizacionId: string
  proyecto: string
  cliente: string
  cantidad: number
  usos: Uso[]
  mermaGramos: number
  precioCotizadoCents: number // con IVA
  precioBaseCotizadoCents?: number // sin IVA; no existe en piezas anteriores a T10
  gananciaCotizadaCents?: number
  costoCotizadoCents: number
  costoRealCents: number
  costoMaterialRealCents?: number
  kwh?: number // energía estimada al fabricar (horas × piezas × watts); no existe en piezas anteriores a T27
  luzCents?: number
  estado: 'fabricada' | 'vendida' | 'interna' // interna: herramienta del taller, no se vende
  ventaId?: string
  figuras?: { figuraId: string; cantidad: number }[] // desde Fase 10: unidades de cada figura
  enExistencias?: boolean // sus unidades se venden por figura en el punto de venta, no como lote
  apartada?: boolean // sus unidades quedaron apartadas para el cliente de la cotización
  gananciaRealCents?: number // solo vendidas
  uid?: string
  duplicadoRevisado?: boolean // el usuario decidió conservarla aunque haya otra de la misma cotización
  creado: Date
}

// Lo cobrado puede incluir IVA: la ganancia real se mide sobre el neto, igual que la calculadora
export function calcularVenta(cobradoCents: number, incluyeIva: boolean, ivaPct: number, costoRealCents: number) {
  const netoCents = incluyeIva ? Math.round(cobradoCents / (1 + ivaPct / 100)) : cobradoCents
  return { netoCents, gananciaRealCents: netoCents - costoRealCents }
}

const limpiar = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export type FiltroPiezas = { texto: string; estado: 'todas' | Pieza['estado'] }

// Busca por proyecto o cliente sin importar mayúsculas ni acentos
export function filtrarPiezas(lista: Pieza[], { texto, estado }: FiltroPiezas) {
  const q = limpiar(texto.trim())
  return lista.filter((p) => (estado === 'todas' || p.estado === estado) && (!q || limpiar(`${p.proyecto} ${p.cliente}`).includes(q)))
}
