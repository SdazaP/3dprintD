import type { Cotizacion } from '../cotizaciones/useCotizaciones'
import type { Inversion } from '../inversiones/tipos'
import { energiaPieza, type Energia } from '../piezas/energia'
import type { Pieza } from '../piezas/tipos'
import type { Venta } from '../piezas/useVentas'

export type TipoEvento = 'cotizacion' | 'fabricacion' | 'venta' | 'inversion'
export type Evento = { id: string; tipo: TipoEvento; fecha: string; titulo: string; montoCents: number; href: string; energia?: Energia | null }

export const TIPOS: Record<TipoEvento, { nombre: string; plural: string; color: string }> = {
  cotizacion: { nombre: 'Cotización', plural: 'Cotizaciones', color: 'var(--muted)' },
  fabricacion: { nombre: 'Fabricación', plural: 'Fabricaciones', color: 'var(--warn-ink)' },
  venta: { nombre: 'Venta', plural: 'Ventas', color: 'var(--green)' },
  inversion: { nombre: 'Inversión', plural: 'Inversiones', color: 'var(--neg)' },
}
export const ORDEN_TIPOS = Object.keys(TIPOS) as TipoEvento[]
// "Luz" no es un registro propio: solo muestra la energía del mes en el resumen
export type Filtro = TipoEvento | 'luz'
export const FILTROS: Filtro[] = [...ORDEN_TIPOS, 'luz']
export const NOMBRE_FILTRO: Record<Filtro, string> = { ...Object.fromEntries(ORDEN_TIPOS.map((t) => [t, TIPOS[t].plural])), luz: 'Luz' } as Record<Filtro, string>
export const COLOR_FILTRO: Record<Filtro, string> = { ...Object.fromEntries(ORDEN_TIPOS.map((t) => [t, TIPOS[t].color])), luz: 'var(--green-soft)' } as Record<Filtro, string>

const pad = (n: number) => String(n).padStart(2, '0')

// AAAA-MM-DD en hora local: toISOString usaría UTC y movería de día lo guardado de noche
export const diaLocal = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

// Mes como AAAA-MM; delta mueve meses
export function sumarMes(mes: string, delta: number) {
  const [y, m] = mes.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

// Semanas del mes de domingo a sábado; null en los huecos (igual que FinanzasD)
export function monthGrid(mes: string): (string | null)[][] {
  const [y, m] = mes.split('-').map(Number)
  const primero = new Date(y, m - 1, 1).getDay()
  const dias = new Date(y, m, 0).getDate()
  const celdas: (string | null)[] = [...Array<null>(primero).fill(null), ...Array.from({ length: dias }, (_, i) => `${y}-${pad(m)}-${pad(i + 1)}`)]
  while (celdas.length % 7) celdas.push(null)
  return Array.from({ length: celdas.length / 7 }, (_, w) => celdas.slice(w * 7, w * 7 + 7))
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
export const nombreMes = (mes: string) => MESES[Number(mes.slice(5, 7)) - 1]
export const tituloMes = (mes: string) => `${nombreMes(mes).replace(/^./, (c) => c.toUpperCase())} ${mes.slice(0, 4)}`
export function fechaLarga(dia: string) {
  const [y, m, d] = dia.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, (c) => c.toUpperCase())
}

// Monto corto que cabe en la celda: "$0.50", "$258", "$1.2k", "$12k", "$1.5M" (de FinanzasD); con signo si es negativo
export function compactMXN(cents: number): string {
  if (cents < 0) return `-${compactMXN(-cents)}`
  const pesos = cents / 100
  if (pesos < 1) return `$${pesos.toFixed(2)}`
  if (Math.round(pesos) < 1000) return `$${Math.round(pesos)}`
  const k = pesos / 1000
  if (k < 9.95) return `$${k.toFixed(1).replace(/\.0$/, '')}k`
  if (Math.round(k) < 1000) return `$${Math.round(k)}k`
  return `$${(pesos / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
}

type Fuentes = {
  cotizaciones: Pick<Cotizacion, 'id' | 'proyecto' | 'creado' | 'desglose' | 'piezas' | 'usoInterno' | 'entrada'>[]
  piezas: Pick<Pieza, 'id' | 'proyecto' | 'creado' | 'costoRealCents' | 'cotizacionId' | 'kwh' | 'luzCents'>[]
  ventas: Pick<Venta, 'id' | 'piezaId' | 'proyecto' | 'fecha' | 'gananciaRealCents'>[]
  inversiones: Pick<Inversion, 'id' | 'concepto' | 'fecha' | 'montoCents'>[]
}

// Todos los registros como eventos con su día; las inversiones sin fecha no se pueden ubicar
export function armarEventos({ cotizaciones, piezas, ventas, inversiones }: Fuentes): Evento[] {
  const cots = new Map(cotizaciones.map((c) => [c.id, c]))
  return [
    ...cotizaciones.map((c) => ({ id: `c-${c.id}`, tipo: 'cotizacion' as const, fecha: diaLocal(c.creado), titulo: c.proyecto, montoCents: (c.usoInterno ? c.desglose.subtotal : c.desglose.total) * c.piezas, href: `/cotizaciones/${c.id}` })),
    ...piezas.map((p) => ({ id: `p-${p.id}`, tipo: 'fabricacion' as const, fecha: diaLocal(p.creado), titulo: p.proyecto, montoCents: p.costoRealCents, href: `/piezas/${p.id}`, energia: energiaPieza(p, cots) })),
    ...ventas.map((v) => ({ id: `v-${v.id}`, tipo: 'venta' as const, fecha: v.fecha, titulo: v.proyecto, montoCents: v.gananciaRealCents, href: v.piezaId ? `/piezas/${v.piezaId}` : `/ventas/${v.id}` })),
    ...inversiones.filter((i) => i.fecha).map((i) => ({ id: `i-${i.id}`, tipo: 'inversion' as const, fecha: i.fecha, titulo: i.concepto, montoCents: i.montoCents, href: '/inversiones' })),
  ]
}

export function porDia(eventos: Evento[]) {
  const dias: Record<string, Evento[]> = {}
  for (const e of eventos) {
    dias[e.fecha] = dias[e.fecha] ?? []
    dias[e.fecha].push(e)
  }
  return dias
}

// Ganancia real de las ventas de cada día; solo días con ventas
export function gananciaPorDia(eventos: Evento[]) {
  const dias: Record<string, number> = {}
  for (const e of eventos) if (e.tipo === 'venta') dias[e.fecha] = (dias[e.fecha] ?? 0) + e.montoCents
  return dias
}

export function resumenMes(eventos: Evento[]) {
  const cuantos = (t: TipoEvento) => eventos.filter((e) => e.tipo === t).length
  const suma = (t: TipoEvento) => eventos.filter((e) => e.tipo === t).reduce((s, e) => s + e.montoCents, 0)
  return { ganancia: suma('venta'), ventas: cuantos('venta'), fabricadas: cuantos('fabricacion'), cotizadas: cuantos('cotizacion'), invertido: suma('inversion') }
}

// Energía de las fabricaciones del mes, también las del taller
export function luzMes(eventos: Evento[]) {
  return eventos.reduce((t, e) => (e.energia ? { kwh: t.kwh + e.energia.kwh, cents: t.cents + e.energia.cents } : t), { kwh: 0, cents: 0 })
}
