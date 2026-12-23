import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'
import { AuthContext } from '../auth/context'
import { CONFIG_INICIAL } from '../config/tipos'
import type { Cotizacion } from '../cotizaciones/useCotizaciones'
import { cotizar } from '../lib/cotizador'
import { NegocioContext } from '../negocio/context'

const inv = vi.hoisted(() => ({ lista: [] as unknown[] }))
vi.mock('../firebase', () => ({ db: {} }))
vi.mock('../catalogo/useClientes', () => ({ useClientes: () => [{ id: 'ana', nombre: 'Ana' }, { id: 'juan', nombre: 'Juan' }] }))
const lote = vi.hoisted(() => ({ update: vi.fn(), set: vi.fn(), commit: vi.fn().mockResolvedValue(undefined) }))
vi.mock('firebase/firestore', () => ({
  collection: vi.fn(() => 'col'), serverTimestamp: vi.fn(() => 'ts'),
  doc: vi.fn((_db: unknown, ...ruta: string[]) => ruta.join('/')), writeBatch: () => lote,
}))
const cfg = vi.hoisted(() => ({ config: undefined as unknown }))
vi.mock('../config/useConfig', () => ({
  useConfig: () => ({ config: cfg.config ?? CONFIG_INICIAL, tarifa: { id: 't', kwhCents: 200, cp: '90370', fecha: new Date() } }),
}))
vi.mock('../filamentos/useFilamentos', () => ({ useFilamentos: () => inv.lista }))
const figs = vi.hoisted(() => ({ lista: [] as unknown[] }))
const cotsMock = vi.hoisted(() => ({ lista: [] as unknown[] }))
vi.mock('../cotizaciones/useCotizaciones', () => ({ useCotizaciones: () => cotsMock.lista }))
vi.mock('../figuras/figuras', async (orig) => ({ ...(await orig<object>()), useFiguras: () => figs.lista }))
const { default: Calculadora } = await import('./Calculadora')

const ver = (cot?: Cotizacion, url = '/calculadora') =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <AuthContext value={{ uid: 'u1' } as never}>
        <NegocioContext value={{ id: 'n1', nombre: 'N', propietarioUid: 'u1', miembroUids: ['u1'] }}>
          <Calculadora cot={cot} />
        </NegocioContext>
      </AuthContext>
    </MemoryRouter>,
  )

async function capturar100g500() {
  await userEvent.clear(screen.getByLabelText('Gramos'))
  await userEvent.type(screen.getByLabelText('Gramos'), '100')
  await userEvent.clear(screen.getByLabelText('$ por carrete'))
  await userEvent.type(screen.getByLabelText('$ por carrete'), '500')
}

test('100 g de un carrete de $500/1000 g, margen 100% e IVA 16%: cliente paga $116.00', async () => {
  ver()
  await capturar100g500()
  expect(screen.getByTestId('total').textContent).toContain('116.00')
})

test('la cantidad de piezas multiplica el total', async () => {
  ver()
  await capturar100g500()
  await userEvent.clear(screen.getByLabelText('Cantidad de piezas'))
  await userEvent.type(screen.getByLabelText('Cantidad de piezas'), '3')
  expect(screen.getByTestId('total').textContent).toContain('348.00')
})

test('guarda la cotización con entrada, desglose y piezas; sin nombre no se puede guardar', async () => {
  ver()
  await capturar100g500()
  const boton = screen.getAllByRole('button', { name: 'Guardar cotización' })[0]
  expect(boton).toBeDisabled()
  await userEvent.type(screen.getByLabelText('Nombre del proyecto'), 'Dragón')
  await userEvent.click(boton)
  expect(lote.set).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ proyecto: 'Dragón', piezas: 1, estado: 'cotizada', figuras: [{ figuraId: 'dragon', nombre: 'Dragón', cantidad: 1 }], desglose: expect.objectContaining({ total: 11600 }), entrada: expect.objectContaining({ tarifaKwhCents: 200 }) }),
  )
  // figura nueva: esta cotización queda como su base, en el mismo lote
  expect(lote.set).toHaveBeenCalledWith('negocios/n1/figuras/dragon', expect.objectContaining({ nombre: 'Dragón', precioUnitCents: 11600, materiales: [expect.objectContaining({ gramos: 100 })] }), { merge: true })
})

test('elegir un carrete del inventario rellena y muestra su costo y peso', async () => {
  inv.lista = [{ id: 'f1', marca: 'Sunlu', material: 'PLA', color: 'Rojo', carreteGramos: 750, costoCents: 42000, restanteGramos: 700 }]
  ver()
  await userEvent.selectOptions(screen.getByLabelText('Del inventario'), 'f1')
  expect(screen.getByLabelText('$ por carrete')).toHaveValue('420.00')
  expect(screen.getByLabelText('g por carrete')).toHaveValue('750')
  inv.lista = []
})

test('editar precarga la cotización, recalcula con la tarifa de luz de hoy y guarda la versión anterior en auditoría', async () => {
  const entrada = { ...CONFIG_INICIAL, materiales: [{ gramos: 100, carreteCents: 50000, carreteGramos: 1000 }], disenoCents: 0, minutosPostproceso: 0, minutosEmpaque: 0, minutosSoporte: 0, extras: [], horasImpresion: 0, tarifaKwhCents: 150, envioCents: 0, otrosCents: 0, margenPct: 100 }
  const cot: Cotizacion = { id: 'c1', proyecto: 'Maceta', cliente: 'Ana', entrada, desglose: cotizar(entrada), piezas: 1, estado: 'cotizada', creado: new Date() }
  lote.update.mockClear()
  ver(cot)
  expect(screen.getByRole('alertdialog')).toHaveTextContent('Luz$1.50/kWh$2.00/kWh')
  await userEvent.click(screen.getByRole('button', { name: 'Usar los de hoy' }))
  expect(screen.getByLabelText('Nombre del proyecto')).toHaveValue('Maceta')
  expect(screen.getByLabelText('Gramos')).toHaveValue('100')
  await userEvent.clear(screen.getByLabelText('Cantidad de piezas'))
  await userEvent.type(screen.getByLabelText('Cantidad de piezas'), '2')
  await userEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
  expect(screen.getByRole('alertdialog')).toHaveTextContent('Piezas12')
  expect(screen.getByRole('alertdialog')).toHaveTextContent('Precio total$116.00$232.00')
  await userEvent.click(screen.getByRole('button', { name: 'Seguir editando' }))
  expect(lote.update).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
  await userEvent.click(screen.getByRole('button', { name: 'Aceptar cambios' }))
  expect(lote.update).toHaveBeenCalledWith('negocios/n1/cotizaciones/c1', expect.objectContaining({ piezas: 2, entrada: expect.objectContaining({ tarifaKwhCents: 200 }) }))
  expect(lote.set).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ accion: 'editar', entidadId: 'c1', antes: expect.objectContaining({ piezas: 1 }) }))
})

test('"Para el taller" oculta el cliente y guarda la cotización como uso interno', async () => {
  ver()
  await userEvent.type(screen.getByLabelText('Nombre del proyecto'), 'Soporte de carretes')
  await userEvent.click(screen.getByRole('checkbox', { name: /Para el taller/ }))
  expect(screen.queryByLabelText('Cliente (opcional)')).not.toBeInTheDocument()
  await userEvent.click(screen.getAllByRole('button', { name: 'Guardar cotización' })[0])
  expect(lote.set).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ proyecto: 'Soporte de carretes', usoInterno: true, cliente: '', figuras: [] }))
  expect(lote.set).not.toHaveBeenCalledWith('negocios/n1/figuras/soporte-de-carretes', expect.anything(), expect.anything())
})

test('el cliente se elige del catálogo y es opcional', async () => {
  ver()
  expect(screen.getByLabelText('Cliente (opcional)')).toHaveValue('')
  await userEvent.type(screen.getByLabelText('Nombre del proyecto'), 'Llavero')
  await userEvent.selectOptions(screen.getByLabelText('Cliente (opcional)'), 'Juan')
  await userEvent.click(screen.getAllByRole('button', { name: 'Guardar cotización' })[0])
  expect(lote.set).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ proyecto: 'Llavero', cliente: 'Juan' }))
})

test('2 h 30 min de impresión cuestan lo mismo que 2.5 h', async () => {
  ver()
  await userEvent.clear(screen.getByLabelText('Horas'))
  await userEvent.type(screen.getByLabelText('Horas'), '2')
  await userEvent.clear(screen.getByLabelText('Minutos'))
  await userEvent.type(screen.getByLabelText('Minutos'), '30')
  const esperado = cotizar({ ...CONFIG_INICIAL, materiales: [{ gramos: 0, carreteCents: 0, carreteGramos: 1000 }], disenoCents: 0, minutosPostproceso: 0, minutosEmpaque: 0, minutosSoporte: 0, extras: [], horasImpresion: 2.5, tarifaKwhCents: 200, envioCents: 0, otrosCents: 0, empaqueCents: 0, margenPct: CONFIG_INICIAL.margenPct } as never).electricidad
  expect(esperado).toBeGreaterThan(0)
  expect(screen.getByText('Electricidad').parentElement!.textContent).toContain((esperado / 100).toFixed(2))
})

const dragon = { id: 'dragon', nombre: 'Dragón', materiales: [{ gramos: 55, carreteCents: 50000, carreteGramos: 1000 }], horas: 3.5, baseCotizacionId: 'c0', costoUnitCents: 7000, precioUnitCents: 16000, existencias: 0 }

test('cotizar de nuevo una figura del catálogo la precarga', () => {
  figs.lista = [dragon]
  ver(undefined, '/calculadora?figura=dragon')
  expect(screen.getByLabelText('Nombre del proyecto')).toHaveValue('Dragón')
  expect(screen.getByLabelText('Gramos')).toHaveValue('55')
  expect(screen.getByLabelText('Horas')).toHaveValue('3')
  expect(screen.getByLabelText('Minutos')).toHaveValue('30')
  expect(screen.getByText('Figura del catálogo: Dragón')).toBeInTheDocument()
  figs.lista = []
})

test('el encargo de un cliente no cambia la base de una figura existente, salvo que se marque', async () => {
  figs.lista = [dragon]
  lote.set.mockClear()
  ver(undefined, '/calculadora?figura=dragon')
  await userEvent.selectOptions(screen.getByLabelText('Cliente (opcional)'), 'Juan')
  const base = screen.getByRole('checkbox', { name: /cotización base/ })
  expect(base).not.toBeChecked()
  await userEvent.click(screen.getAllByRole('button', { name: 'Guardar cotización' })[0])
  expect(lote.set).not.toHaveBeenCalledWith('negocios/n1/figuras/dragon', expect.anything(), expect.anything())
  await userEvent.click(base)
  await userEvent.click(screen.getAllByRole('button', { name: 'Guardar cotización' })[0])
  expect(lote.set).toHaveBeenCalledWith('negocios/n1/figuras/dragon', expect.objectContaining({ nombre: 'Dragón' }), { merge: true })
  figs.lista = []
})

test('un encargo con dos figuras suma su filamento y se cotiza igual que capturándolo a mano', async () => {
  const mat = (gramos: number) => [{ gramos, carreteCents: 50000, carreteGramos: 1000 }]
  figs.lista = [
    { ...dragon, id: 'dragon', nombre: 'Dragón', materiales: mat(30), horas: 0 },
    { ...dragon, id: 'maceta', nombre: 'Maceta', materiales: mat(40), horas: 0 },
  ]
  lote.set.mockClear()
  ver()
  for (const id of ['dragon', 'maceta']) {
    await userEvent.selectOptions(screen.getByLabelText('Figura del catálogo'), id)
    await userEvent.click(screen.getByRole('button', { name: '+ Agregar figura' }))
  }
  await userEvent.clear(screen.getByLabelText('Maceta (pzas)'))
  await userEvent.type(screen.getByLabelText('Maceta (pzas)'), '1')
  expect(screen.getByTestId('suma-total')).toHaveTextContent('70 g')
  await userEvent.clear(screen.getByLabelText('Dragón (pzas)'))
  await userEvent.type(screen.getByLabelText('Dragón (pzas)'), '2')
  // 60 g + 40 g del mismo carrete = los 100 g de $500/1000 g del caso a mano
  expect(screen.getByTestId('suma-total')).toHaveTextContent('100 g')
  expect(screen.getByTestId('total').textContent).toContain('116.00')
  expect(screen.queryByLabelText('Cantidad de piezas')).not.toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('Nombre del proyecto'), 'Pedido feria')
  await userEvent.click(screen.getAllByRole('button', { name: 'Guardar cotización' })[0])
  expect(lote.set).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ piezas: 1, figuras: [{ figuraId: 'dragon', nombre: 'Dragón', cantidad: 2 }, { figuraId: 'maceta', nombre: 'Maceta', cantidad: 1 }] }))
  expect(lote.set).not.toHaveBeenCalledWith(expect.stringContaining('figuras/'), expect.anything(), expect.anything())
  figs.lista = []
})

test('cotizar de nuevo una cotización de uso interno la copia como cotización nueva para vender', async () => {
  const entrada = { ...CONFIG_INICIAL, materiales: [{ gramos: 30, carreteCents: 50000, carreteGramos: 1000 }], disenoCents: 0, minutosPostproceso: 10, minutosEmpaque: 0, minutosSoporte: 0, extras: [], horasImpresion: 1.5, tarifaKwhCents: 150, envioCents: 0, otrosCents: 0, margenPct: 80 }
  cotsMock.lista = [{ id: 'c9', proyecto: 'Nutria', cliente: '', entrada, desglose: cotizar(entrada), piezas: 1, usoInterno: true, estado: 'fabricada', creado: new Date() }]
  lote.set.mockClear()
  ver(undefined, '/calculadora?desde=c9')
  expect(screen.getByLabelText('Nombre del proyecto')).toHaveValue('Nutria')
  expect(screen.getByLabelText('Gramos')).toHaveValue('30')
  expect(screen.getByLabelText('Margen (%)')).toHaveValue('80')
  expect(screen.getByRole('checkbox', { name: /Para el taller/ })).not.toBeChecked()
  await userEvent.click(screen.getAllByRole('button', { name: 'Guardar cotización' })[0])
  // nueva, con la tarifa de luz de hoy (200) y no la guardada (150); crea su figura
  expect(lote.set).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ proyecto: 'Nutria', usoInterno: false, estado: 'cotizada', entrada: expect.objectContaining({ tarifaKwhCents: 200, minutosPostproceso: 10 }) }))
  expect(lote.set).toHaveBeenCalledWith('negocios/n1/figuras/nutria', expect.objectContaining({ nombre: 'Nutria' }), { merge: true })
  cotsMock.lista = []
})

test('al editar avisa cuánto cambió el precio con los parámetros de hoy', async () => {
  const entrada = { ...CONFIG_INICIAL, materiales: [{ gramos: 100, carreteCents: 50000, carreteGramos: 1000 }], disenoCents: 0, minutosPostproceso: 0, minutosEmpaque: 0, minutosSoporte: 0, extras: [], horasImpresion: 2, tarifaKwhCents: 150, envioCents: 0, otrosCents: 0, margenPct: 100 }
  const cot: Cotizacion = { id: 'c1', proyecto: 'Maceta', cliente: '', entrada, desglose: cotizar(entrada), piezas: 1, estado: 'cotizada', creado: new Date() }
  const mxn = (c: number) => (c / 100).toFixed(2)
  ver(cot)
  await userEvent.click(screen.getByRole('button', { name: 'Usar los de hoy' }))
  expect(screen.getByText(/Antes:/)).toHaveTextContent(mxn(cotizar(entrada).total))
  expect(screen.getByText(/Antes:/)).toHaveTextContent(mxn(cotizar({ ...entrada, tarifaKwhCents: 200 }).total))
})

test('al editar, el material toma el precio de hoy de su carrete; uno acabado se queda como se cotizó', async () => {
  inv.lista = [
    { id: 'f1', marca: 'Sunlu', material: 'PLA', color: 'Rojo', carreteGramos: 1000, costoCents: 60000, restanteGramos: 500 },
    { id: 'f2', marca: 'eSun', material: 'PLA', color: 'Negro', carreteGramos: 1000, costoCents: 70000, restanteGramos: 0 },
  ]
  const entrada = { ...CONFIG_INICIAL, materiales: [{ gramos: 100, carreteCents: 50000, carreteGramos: 1000, filamentoId: 'f1' }, { gramos: 10, carreteCents: 40000, carreteGramos: 1000, filamentoId: 'f2' }], disenoCents: 0, minutosPostproceso: 0, minutosEmpaque: 0, minutosSoporte: 0, extras: [], horasImpresion: 0, tarifaKwhCents: 200, envioCents: 0, otrosCents: 0, margenPct: 100 }
  ver({ id: 'c1', proyecto: 'Maceta', cliente: '', entrada, desglose: cotizar(entrada), piezas: 1, estado: 'cotizada', creado: new Date() })
  expect(screen.getByRole('alertdialog')).toHaveTextContent('Filamento 1Sunlu PLA Rojo · 100 g · carrete de 1000 g a $500.00Sunlu PLA Rojo · 100 g · carrete de 1000 g a $600.00')
  await userEvent.click(screen.getByRole('button', { name: 'Usar los de hoy' }))
  expect(screen.getAllByLabelText('$ por carrete').map((e) => (e as HTMLInputElement).value)).toEqual(['600.00', '400.00'])
  inv.lista = []
})

test('con horas al mes en la configuración, los gastos fijos van por hora y el desglose lo dice', async () => {
  cfg.config = { ...CONFIG_INICIAL, gastosMensualesCents: 50000, horasPorMes: 100 }
  lote.set.mockClear()
  ver()
  await userEvent.clear(screen.getAllByLabelText('Horas')[0])
  await userEvent.type(screen.getAllByLabelText('Horas')[0], '2')
  expect(screen.getByText('Gastos fijos (2 h × $5.00/h)')).toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('Nombre del proyecto'), 'Dino')
  await userEvent.click(screen.getAllByRole('button', { name: 'Guardar cotización' })[0])
  expect(lote.set).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ entrada: expect.objectContaining({ horasPorMes: 100 }), desglose: expect.objectContaining({ gastosFijos: 1000 }) }))
  cfg.config = undefined
})

test('sin horas al mes, los gastos fijos siguen por pieza y no se guarda horasPorMes', async () => {
  cfg.config = { ...CONFIG_INICIAL, gastosMensualesCents: 50000 }
  lote.set.mockClear()
  ver()
  expect(screen.getByText('Gastos fijos (por pieza)')).toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('Nombre del proyecto'), 'Dino')
  await userEvent.click(screen.getAllByRole('button', { name: 'Guardar cotización' })[0])
  expect(lote.set.mock.calls[0][1].entrada).not.toHaveProperty('horasPorMes')
  cfg.config = undefined
})

test('mayoreo: se captura la placa y se guarda por pieza con el total del pedido', async () => {
  lote.set.mockClear()
  ver()
  const escribir = async (campo: HTMLElement, v: string) => { await userEvent.clear(campo); await userEvent.type(campo, v) }
  await escribir(screen.getByLabelText('Gramos'), '50')
  await escribir(screen.getAllByLabelText('Horas')[0], '5')
  await escribir(screen.getByLabelText('Post-procesado (min)'), '20')
  await userEvent.click(screen.getByRole('checkbox', { name: /Mayoreo/ }))
  expect(screen.queryByLabelText('Cantidad de piezas')).not.toBeInTheDocument()
  await escribir(screen.getByLabelText('Piezas por placa'), '10')
  await escribir(screen.getByLabelText('Total de piezas'), '53')
  expect(screen.getByText('6 placas: 5 de 10 y 1 de 3')).toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('Nombre del proyecto'), 'Llavero')
  await userEvent.click(screen.getAllByRole('button', { name: 'Guardar cotización' })[0])
  const [, guardada] = lote.set.mock.calls[0]
  expect(guardada).toMatchObject({ piezas: 53, mayoreo: { porPlaca: 10 } })
  expect(guardada.entrada.materiales[0].gramos).toBe(5)
  expect(guardada.entrada.horasImpresion).toBe(0.5)
  expect(guardada.entrada.minutosPostproceso).toBeCloseTo(120 / 53)
})

test('editar una cotización de mayoreo muestra los valores de la placa', async () => {
  figs.lista = [{ ...dragon, id: 'llavero', nombre: 'Llavero', baseCotizacionId: 'c1' }]
  const entrada = { ...CONFIG_INICIAL, materiales: [{ gramos: 5, carreteCents: 50000, carreteGramos: 1000 }], disenoCents: 0, minutosPostproceso: 120 / 53, minutosEmpaque: 0, minutosSoporte: 0, extras: [], horasImpresion: 0.5, tarifaKwhCents: 200, envioCents: 0, otrosCents: 0, margenPct: 100 }
  ver({ id: 'c1', proyecto: 'Llavero', cliente: '', entrada, desglose: cotizar(entrada), piezas: 53, mayoreo: { porPlaca: 10 }, estado: 'cotizada', creado: new Date() })
  expect(screen.getByRole('checkbox', { name: /Mayoreo/ })).toBeChecked()
  expect(screen.getByLabelText('Gramos')).toHaveValue('50')
  expect(screen.getByLabelText('Post-procesado (min)')).toHaveValue('20')
  expect(screen.getByLabelText('Piezas por placa')).toHaveValue('10')
  expect(screen.getByLabelText('Total de piezas')).toHaveValue('53')
  // nada cambió: no hay ventana al entrar ni nada que guardar
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
  expect(screen.getByRole('alert')).toHaveTextContent('No has cambiado nada.')
  figs.lista = []
})

test('una cotización de mayoreo no cambia la base de una figura existente, salvo que la marques', async () => {
  figs.lista = [dragon]
  lote.set.mockClear()
  ver(undefined, '/calculadora?figura=dragon')
  await userEvent.click(screen.getByRole('checkbox', { name: /Mayoreo/ }))
  expect(screen.getByRole('checkbox', { name: /Usar como cotización base/ })).not.toBeChecked()
  await userEvent.click(screen.getAllByRole('button', { name: 'Guardar cotización' })[0])
  expect(lote.set).toHaveBeenCalledTimes(1) // solo la cotización
  figs.lista = []
})

test('cotizar de nuevo una cotización de mayoreo abre con la casilla y los valores de la placa', () => {
  const entrada = { ...CONFIG_INICIAL, materiales: [{ gramos: 5, carreteCents: 50000, carreteGramos: 1000 }], disenoCents: 0, minutosPostproceso: 2, minutosEmpaque: 0, minutosSoporte: 0, extras: [], horasImpresion: 0.5, tarifaKwhCents: 200, envioCents: 0, otrosCents: 0, margenPct: 100 }
  cotsMock.lista = [{ id: 'c9', proyecto: 'Llavero', cliente: '', entrada, desglose: cotizar(entrada), piezas: 50, mayoreo: { porPlaca: 10 }, estado: 'fabricada', creado: new Date() }]
  ver(undefined, '/calculadora?desde=c9')
  expect(screen.getByRole('checkbox', { name: /Mayoreo/ })).toBeChecked()
  expect(screen.getByLabelText('Gramos')).toHaveValue('50')
  expect(screen.getByLabelText('Total de piezas')).toHaveValue('50')
  cotsMock.lista = []
})

test('conservar los anteriores deja el mismo precio y guarda la tarifa con la que se cotizó', async () => {
  const entrada = { ...CONFIG_INICIAL, materiales: [{ gramos: 100, carreteCents: 50000, carreteGramos: 1000 }], disenoCents: 0, minutosPostproceso: 0, minutosEmpaque: 0, minutosSoporte: 0, extras: [], horasImpresion: 10, tarifaKwhCents: 150, envioCents: 0, otrosCents: 0, margenPct: 100 }
  lote.update.mockClear()
  ver({ id: 'c1', proyecto: 'Maceta', cliente: '', entrada, desglose: cotizar(entrada), piezas: 1, estado: 'cotizada', creado: new Date() })
  await userEvent.click(screen.getByRole('button', { name: 'Conservar los anteriores' }))
  expect(screen.getByTestId('total').textContent).toContain((cotizar(entrada).total / 100).toFixed(2))
  await userEvent.selectOptions(screen.getByLabelText('Cliente (opcional)'), 'Juan')
  await userEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
  await userEvent.click(screen.getByRole('button', { name: 'Aceptar cambios' }))
  expect(lote.update).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ cliente: 'Juan', desglose: cotizar(entrada), entrada: expect.objectContaining({ tarifaKwhCents: 150 }) }))
})

test('un encargo conserva su filamento anterior hasta que se cambian sus figuras', async () => {
  const mat = (gramos: number) => [{ gramos, carreteCents: 50000, carreteGramos: 1000 }]
  figs.lista = [{ ...dragon, materiales: mat(60), horas: 0 }, { ...dragon, id: 'maceta', nombre: 'Maceta', materiales: mat(40), horas: 0 }]
  const entrada = { ...CONFIG_INICIAL, materiales: mat(70), disenoCents: 0, minutosPostproceso: 0, minutosEmpaque: 0, minutosSoporte: 0, extras: [], horasImpresion: 0, tarifaKwhCents: 200, envioCents: 0, otrosCents: 0, margenPct: 100 }
  ver({ id: 'c1', proyecto: 'Feria', cliente: '', entrada, desglose: cotizar(entrada), piezas: 1, figuras: [{ figuraId: 'dragon', nombre: 'Dragón', cantidad: 1 }, { figuraId: 'maceta', nombre: 'Maceta', cantidad: 1 }], estado: 'cotizada', creado: new Date() })
  await userEvent.click(screen.getByRole('button', { name: 'Conservar los anteriores' }))
  expect(screen.getByTestId('suma-total')).toHaveTextContent('70 g')
  await userEvent.clear(screen.getByLabelText('Dragón (pzas)'))
  await userEvent.type(screen.getByLabelText('Dragón (pzas)'), '2')
  expect(screen.getByTestId('suma-total')).toHaveTextContent('160 g')
  figs.lista = []
})
