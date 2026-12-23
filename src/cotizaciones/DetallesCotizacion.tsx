import { nombreFilamento } from '../filamentos/tipos'
import { useFilamentos } from '../filamentos/useFilamentos'
import type { EntradaCotizacion } from '../lib/cotizador'
import { formatMXN } from '../lib/money'

const num = (n: number) => String(Math.round(n * 100) / 100)

// El resto de lo capturado al cotizar; filamento total, impresión, luz y margen ya están arriba, en el resumen
export default function DetallesCotizacion({ e, porPieza }: { e: EntradaCotizacion; porPieza: boolean }) {
  const filamentos = useFilamentos(true) // con archivados: un carrete archivado conserva su nombre
  const nombre = (id: string | undefined, i: number) => {
    const f = id && filamentos?.find((x) => x.id === id)
    return f ? nombreFilamento(f) : `Filamento ${i + 1}`
  }
  const grupos: [string, [string, string][]][] = [
    ['Filamentos', e.materiales.map((m, i) => [nombre(m.filamentoId, i), `${num(m.gramos)} g · carrete de ${num(m.carreteGramos)} g a ${formatMXN(m.carreteCents)}`])],
    ['Trabajo', [
      ['Diseño', formatMXN(e.disenoCents)],
      ['Post-procesado', `${num(e.minutosPostproceso)} min`],
      ['Empaque', `${num(e.minutosEmpaque)} min`],
      ['Soporte al cliente', `${num(e.minutosSoporte)} min`],
      ['Tu tarifa', `${formatMXN(e.tarifaHoraCents)}/h`],
      ...e.extras.map((x, i): [string, string] => [`Trabajador extra ${i + 1}`, `${num(x.minutos)} min a ${formatMXN(x.tarifaHoraCents)}/h`]),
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
  return (
    <details className="group border-t border-[var(--line)] pt-2 text-sm">
      <summary className="flex min-h-11 cursor-pointer items-center font-semibold underline"><span className="group-open:hidden">Ver más detalles</span><span className="hidden group-open:inline">Ver menos</span></summary>
      {porPieza && <p className="text-zinc-600">Gramos, minutos y costos por pieza.</p>}
      {grupos.map(([titulo, filas]) => (
        <section key={titulo} aria-label={titulo} className="mt-3">
          <h4 className="font-semibold">{titulo}</h4>
          <dl>
            {filas.map(([t, v], i) => <div key={i} className="flex justify-between gap-4 py-1"><dt className="text-zinc-600">{t}</dt><dd className="text-right font-medium tabular-nums">{v}</dd></div>)}
          </dl>
        </section>
      ))}
    </details>
  )
}
