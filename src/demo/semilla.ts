// Datos de ejemplo del modo demo: un taller pequeño con cinco meses de trabajo. Los totales salen de las filas.
import { CONFIG_INICIAL } from '../config/tipos'
import { cotizar, type EntradaCotizacion } from '../lib/cotizador'
import { Timestamp } from './firebase-firestore'

const N = 'negocios/demo'
const dia = (iso: string) => Timestamp.fromDate(new Date(`${iso}T12:00:00`))

export function semilla(): Record<string, Record<string, unknown>> {
  const s: Record<string, Record<string, unknown>> = {}
  const config = { ...CONFIG_INICIAL, impresoraCents: 899000, gastosMensualesCents: 30000 }
  s[N] = { nombre: 'Capa a Capa', propietarioUid: 'demo-dueno', miembroUids: ['demo-dueno', 'demo-socio'] }
  s[`${N}/config/negocio`] = config
  s[`${N}/tarifasLuz/t1`] = { kwhCents: 200, cp: '90370', fecha: dia('2026-11-02') }
  if (location.search.includes('vacio')) return s // ?vacio: un negocio recién creado

  const carretes = [
    ['negro', 'eSun', 'PLA+', 'Negro', 42000, 640, '2026-08-01'],
    ['blanco', 'eSun', 'PLA+', 'Blanco', 42000, 150, '2026-08-01'],
    ['petg', 'Sunlu', 'PETG', 'Transparente', 48000, 880, '2026-10-14'],
    ['verde', 'Bambu', 'PLA Matte', 'Verde pino', 52000, 410, '2026-11-20'],
  ] as const
  for (const [id, marca, material, color, costoCents, restanteGramos, fecha] of carretes) {
    s[`${N}/filamentos/${id}`] = { marca, material, color, carreteGramos: 1000, costoCents, restanteGramos }
    s[`${N}/inversiones/fil-${id}`] = { concepto: `Carrete ${marca} ${material} ${color}`, categoria: 'filamento', montoCents: costoCents, fecha, filamentoId: id }
  }
  s[`${N}/inversiones/impresora-config`] = { concepto: 'Impresora', categoria: 'impresora', montoCents: 899000, fecha: '2026-07-28' }
  s[`${N}/inversiones/e1`] = { concepto: 'Placa PEI y espátulas', categoria: 'equipo', montoCents: 65000, fecha: '2026-07-30' }
  s[`${N}/inversiones/e2`] = { concepto: 'Secador de filamento', categoria: 'equipo', montoCents: 129000, fecha: '2026-09-03' }

  // proyecto, cliente, gramos, horas, carrete, fecha de cotización, piezas, vendida en [fecha, cobrado con IVA]
  const trabajos: [string, string, number, number, string, string, number, [string, number] | null | undefined][] = [
    ['Soporte de audífonos', 'Mariana R.', 180, 6, 'negro', '2026-08-06', 1, ['2026-08-12', 32000]],
    ['Maceta geométrica', 'Vivero Tlalpan', 220, 7, 'blanco', '2026-08-20', 2, ['2026-08-29', 58000]],
    ['Llaveros con logo', 'Café Jarocho', 60, 3, 'negro', '2026-09-08', 10, ['2026-09-15', 85000]],
    ['Organizador de cables', 'Luis P.', 140, 5, 'petg', '2026-10-17', 1, ['2026-10-22', 26000]],
    ['Figura de dragón', 'Andrea M.', 310, 12, 'verde', '2026-11-22', 1, ['2026-11-30', 69000]],
    ['Lámpara de mesa', 'Estudio Nogal', 260, 10, 'blanco', '2026-12-05', 1, ['2026-12-11', 64000]],
    ['Base para celular', 'Jorge S.', 90, 4, 'verde', '2026-12-14', 3, null],
    ['Engranes de repuesto', 'Taller Hidalgo', 70, 3, 'petg', '2026-12-17', 4, undefined],
    ['Soporte de carretes', '', 120, 5, 'negro', '2026-12-09', 1, null], // herramienta del taller
  ]
  trabajos.forEach(([proyecto, cliente, gramos, horas, fil, fecha, piezas, venta], i) => {
    const usoInterno = proyecto === 'Soporte de carretes'
    const f = carretes.find((c) => c[0] === fil)!
    const entrada: EntradaCotizacion = {
      materiales: [{ gramos, carreteCents: f[4], carreteGramos: 1000, filamentoId: fil }], disenoCents: 0, tarifaHoraCents: config.tarifaHoraCents,
      minutosPostproceso: 20, minutosEmpaque: 5, minutosSoporte: 10, extras: [], horasImpresion: horas, tarifaKwhCents: 200, potenciaW: config.potenciaW,
      impresoraCents: config.impresoraCents, vidaUtilHoras: config.vidaUtilHoras, gastosMensualesCents: config.gastosMensualesCents, piezasPorMes: config.piezasPorMes,
      empaqueCents: 1500, envioCents: 0, otrosCents: 0, margenPct: config.margenPct, ivaPct: config.ivaPct,
    }
    const d = cotizar(entrada)
    const cot = `c${i + 1}`
    const fabricada = venta !== undefined
    s[`${N}/cotizaciones/${cot}`] = { proyecto, cliente, usoInterno, entrada, desglose: d, piezas, estado: fabricada ? 'fabricada' : 'cotizada', creado: dia(fecha), ...(fabricada ? { piezaId: `p${i + 1}` } : {}) }
    if (!fabricada) return
    const costo = Math.round(d.subtotal) * piezas
    const pieza: Record<string, unknown> = {
      cotizacionId: cot, proyecto, cliente, cantidad: piezas, usos: [{ filamentoId: fil, gramos: gramos * piezas, mermaGramos: 8 }], mermaGramos: 8,
      precioCotizadoCents: Math.round(d.total) * piezas, precioBaseCotizadoCents: Math.round(d.precioBase) * piezas, gananciaCotizadaCents: Math.round(d.ganancia) * piezas,
      costoCotizadoCents: costo, costoRealCents: costo, estado: venta ? 'vendida' : usoInterno ? 'interna' : 'fabricada', costoMaterialRealCents: Math.round(d.material) * piezas, uid: 'demo-dueno', creado: dia(fecha),
      // las pares como se guardan desde T27; las impares como piezas viejas, sin energía guardada
      ...(i % 2 === 0 ? { kwh: (horas * config.potenciaW * piezas) / 1000, luzCents: d.electricidad * piezas } : {}),
    }
    if (venta) {
      const neto = Math.round(venta[1] / 1.16)
      pieza.ventaId = `v${i + 1}`
      pieza.gananciaRealCents = neto - costo
      s[`${N}/ventas/v${i + 1}`] = { piezaId: `p${i + 1}`, proyecto, cliente, fecha: venta[0], cobradoCents: venta[1], incluyeIva: true, netoCents: neto, gananciaRealCents: neto - costo, uid: 'demo-socio', creado: dia(venta[0]) }
    }
    s[`${N}/piezas/p${i + 1}`] = pieza
  })
  // Una figura del catálogo: tanda de 4, con 2 vendidas en el punto de venta
  const base = s[`${N}/cotizaciones/c7`] as { entrada: EntradaCotizacion; desglose: ReturnType<typeof cotizar> }
  const { entrada, desglose: d } = base
  const linea = { figuraId: 'nutria', nombre: 'Nutria', cantidad: 2, precioUnitCents: d.total, costoUnitCents: d.subtotal }
  const neto = Math.round((d.total * 2) / 1.16)
  s[`${N}/figuras/nutria`] = { nombre: 'Nutria', materiales: entrada.materiales, horas: entrada.horasImpresion, baseCotizacionId: 'c10', costoUnitCents: d.subtotal, precioUnitCents: d.total, existencias: 2 }
  s[`${N}/cotizaciones/c10`] = { ...base, proyecto: 'Nutria', cliente: '', piezas: 4, figuras: [{ figuraId: 'nutria', nombre: 'Nutria', cantidad: 4 }], estado: 'fabricada', piezaId: 'p10', creado: dia('2026-12-15') }
  s[`${N}/piezas/p10`] = { ...(s[`${N}/piezas/p7`] as object), cotizacionId: 'c10', proyecto: 'Nutria', cliente: '', cantidad: 4, figuras: [{ figuraId: 'nutria', cantidad: 4 }], enExistencias: true, creado: dia('2026-12-16') }
  s[`${N}/ventas/v10`] = { proyecto: 'Nutria ×2', cliente: 'Jorge S.', fecha: '2026-12-20', cobradoCents: d.total * 2, incluyeIva: true, ivaPct: 16, netoCents: neto, costoRealCents: d.subtotal * 2, gananciaRealCents: neto - d.subtotal * 2, lineas: [linea], uid: 'demo-socio', creado: dia('2026-12-20') }
  return s
}
