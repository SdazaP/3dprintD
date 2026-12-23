import { describirPlacas } from '../calculadora/mayoreo'
import type { ConfigNegocio } from '../config/tipos'
import { nombreFilamento, type Filamento } from '../filamentos/tipos'
import type { Cambio } from '../layout/ConfirmarCambios'
import type { EntradaCotizacion, Material } from '../lib/cotizador'
import { formatHoras } from '../lib/duracion'
import { formatMXN } from '../lib/money'
import type { CambiosCotizacion } from './editar'

const num = (n: number) => String(Math.round(n * 100) / 100)
type Fila = [string, string]

// Un material elegido del inventario toma el precio y peso de hoy de ese carrete; si se acabó o se archivó, se queda como estaba
export const materialDeHoy = (m: Material, filamentos: Filamento[]): Material => {
  const c = filamentos.find((x) => x.id === m.filamentoId && x.restanteGramos > 0)
  return c ? { ...m, carreteCents: c.costoCents, carreteGramos: c.carreteGramos } : m
}

// Parámetros del negocio que no se capturan en la calculadora
export const parametrosDeHoy = (config: ConfigNegocio, kwhCents: number) => ({
  tarifaHoraCents: config.tarifaHoraCents, tarifaKwhCents: kwhCents, potenciaW: config.potenciaW, impresoraCents: config.impresoraCents, vidaUtilHoras: config.vidaUtilHoras,
  gastosMensualesCents: config.gastosMensualesCents, piezasPorMes: config.piezasPorMes, horasPorMes: config.horasPorMes, ivaPct: config.ivaPct,
})

export const textoMaterial = (m: Material) => `${num(m.gramos)} g · carrete de ${num(m.carreteGramos)} g a ${formatMXN(m.carreteCents)}`

// Lo capturado al cotizar, ya con formato; lo usan el detalle y la lista de cambios
export const gruposEntrada = (e: EntradaCotizacion): [string, Fila[]][] => [
  ['Trabajo', [
    ['Diseño', formatMXN(e.disenoCents)],
    ['Post-procesado', `${num(e.minutosPostproceso)} min`],
    ['Empaque', `${num(e.minutosEmpaque)} min`],
    ['Soporte al cliente', `${num(e.minutosSoporte)} min`],
    ['Tu tarifa', `${formatMXN(e.tarifaHoraCents)}/h`],
    ...e.extras.map((x, i): Fila => [`Trabajador extra ${i + 1}`, `${num(x.minutos)} min a ${formatMXN(x.tarifaHoraCents)}/h`]),
  ]],
  ['Impresora y gastos', [
    ['Potencia', `${num(e.potenciaW)} W`],
    ['Impresora', formatMXN(e.impresoraCents)],
    ['Vida útil', `${num(e.vidaUtilHoras)} h`],
    ['Gastos fijos', `${formatMXN(e.gastosMensualesCents)} al mes${e.horasPorMes ? ` entre ${num(e.horasPorMes)} h` : e.piezasPorMes ? ` entre ${num(e.piezasPorMes)} piezas` : ''}`],
  ]],
  ['Otros costos', [
    ['Caja / empaque', formatMXN(e.empaqueCents)],
    ['Otros', formatMXN(e.otrosCents)],
    ['Envío (solo referencia)', formatMXN(e.envioCents)],
    ['IVA', `${num(e.ivaPct)} %`],
  ]],
]

type Datos = Pick<CambiosCotizacion, 'proyecto' | 'cliente' | 'entrada' | 'desglose' | 'piezas' | 'usoInterno' | 'figuras' | 'mayoreo'>

function filas({ proyecto, cliente, entrada: e, desglose, piezas, usoInterno, figuras, mayoreo }: Datos, filamentos: Filamento[]) {
  const material = (m: Material) => {
    const f = m.filamentoId && filamentos.find((x) => x.id === m.filamentoId)
    return `${f ? `${nombreFilamento(f)} · ` : ''}${textoMaterial(m)}`
  }
  return new Map<string, string>([
    ['Proyecto', proyecto],
    ['Cliente', cliente || 'Sin cliente'],
    ['Uso interno', usoInterno ? 'Sí' : 'No'],
    ...(figuras && figuras.length > 1 ? [['Figuras', figuras.map((f) => `${f.cantidad} × ${f.nombre}`).join(', ')] as Fila] : []),
    ['Piezas', num(piezas)],
    ...(mayoreo ? [['Mayoreo', describirPlacas(mayoreo.porPlaca, piezas)] as Fila] : []),
    ...e.materiales.map((m, i): Fila => [`Filamento ${i + 1}`, material(m)]),
    ['Impresión', formatHoras(e.horasImpresion)],
    ['Luz', `${formatMXN(e.tarifaKwhCents)}/kWh`],
    ...gruposEntrada(e).flatMap(([, x]) => x),
    ['Margen', `${num(e.margenPct)} %`],
    ['Precio por pieza', formatMXN(desglose.total)],
  ])
}

// Qué cambia entre dos versiones de una cotización, comparado como se muestra (los decimales de mayoreo no cuentan como cambio).
// Si algo cambió, cierra siempre con el precio total de antes y después.
export function cambiosCotizacion(antes: Datos, despues: Datos, filamentos: Filamento[]): Cambio[] {
  const a = filas(antes, filamentos), b = filas(despues, filamentos)
  const cambios = [...new Set([...a.keys(), ...b.keys()])]
    .map((campo) => ({ campo, antes: a.get(campo) ?? '—', despues: b.get(campo) ?? '—' }))
    .filter((c) => c.antes !== c.despues)
    .filter((c) => c.campo !== 'Precio por pieza' || antes.piezas > 1 || despues.piezas > 1)
  return cambios.length ? [...cambios, { campo: 'Precio total', antes: formatMXN(antes.desglose.total * antes.piezas), despues: formatMXN(despues.desglose.total * despues.piezas) }] : []
}
