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

// Avance de la venta: por lote lo dice el estado; con figuras, las unidades vendidas en el punto de venta (vendidasPorPieza)
export function avanceVenta(p: Pick<Pieza, 'estado' | 'figuras' | 'cantidad'>, vendidas = 0) {
  if (p.estado === 'interna') return { enVendidas: false, porVender: false, tono: 'agotada', texto: 'Uso interno' } as const
  const total = p.figuras?.reduce((s, f) => s + f.cantidad, 0) ?? p.cantidad
  if (p.estado === 'vendida' || (vendidas > 0 && vendidas >= total)) return { enVendidas: true, porVender: false, tono: 'libre', texto: 'Vendida' } as const
  return { enVendidas: vendidas > 0, porVender: true, tono: 'apartada', texto: vendidas > 0 ? `${vendidas} de ${total} vendidas` : 'Por vender' } as const
}

// Busca por proyecto o cliente sin importar mayúsculas ni acentos; una pieza vendida en parte sale en Vendidas y en Por vender
export function filtrarPiezas(lista: Pieza[], { texto, estado }: FiltroPiezas, vendidas?: Map<string, number>) {
  const q = limpiar(texto.trim())
  const enEstado = (p: Pieza) => {
    if (estado === 'todas') return true
    if (estado === 'interna') return p.estado === 'interna'
    const a = avanceVenta(p, vendidas?.get(p.id))
    return estado === 'vendida' ? a.enVendidas : a.porVender
  }
  return lista.filter((p) => enEstado(p) && (!q || limpiar(`${p.proyecto} ${p.cliente}`).includes(q)))
}
