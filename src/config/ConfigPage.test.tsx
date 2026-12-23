import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'
import { AuthContext } from '../auth/context'
import { NegocioContext } from '../negocio/context'
import { CONFIG_INICIAL } from './tipos'

const batch = vi.hoisted(() => ({ set: vi.fn(), commit: vi.fn().mockResolvedValue(undefined) }))
const existe = vi.hoisted(() => ({ valor: false }))
vi.mock('../firebase', () => ({ db: {} }))
vi.mock('firebase/firestore', () => ({
  addDoc: vi.fn(), collection: vi.fn(), serverTimestamp: vi.fn(() => 'ts'),
  doc: vi.fn((...a: unknown[]) => ({ id: a[a.length - 1] })),
  getDoc: vi.fn(async () => ({ exists: () => existe.valor })),
  writeBatch: vi.fn(() => batch),
}))
vi.mock('./useConfig', () => ({ useConfig: () => ({ config: CONFIG_INICIAL, tarifa: { id: 't', kwhCents: 200, cp: '90370', fecha: new Date() } }) }))
const pzs = vi.hoisted(() => ({ lista: [] as unknown[] }))
vi.mock('../piezas/usePiezas', () => ({ usePiezas: () => pzs.lista }))
vi.mock('../cotizaciones/useCotizaciones', () => ({ useCotizaciones: () => [] }))
const { default: ConfigPage } = await import('./ConfigPage')

const ver = () =>
  render(
    <MemoryRouter>
      <AuthContext value={{ uid: 'u1' } as never}>
        <NegocioContext value={{ id: 'n1', nombre: 'N', propietarioUid: 'u1', miembroUids: ['u1'] }}><ConfigPage /></NegocioContext>
      </AuthContext>
    </MemoryRouter>,
  )

async function guardarConImpresora(monto: string) {
  ver()
  await userEvent.clear(screen.getByLabelText('Costo impresora ($)'))
  await userEvent.type(screen.getByLabelText('Costo impresora ($)'), monto)
  await userEvent.click(screen.getByRole('button', { name: 'Guardar parámetros' }))
}

test('el costo de la impresora se registra como inversión con fecha al crearla', async () => {
  await guardarConImpresora('8500')
  expect(batch.set).toHaveBeenCalledWith(
    expect.objectContaining({ id: 'impresora-config' }),
    expect.objectContaining({ categoria: 'impresora', montoCents: 850000, fecha: expect.any(String) }),
    { merge: true },
  )
  expect(batch.commit).toHaveBeenCalled()
})

test('si ya existe, solo actualiza el monto y conserva la fecha', async () => {
  batch.set.mockClear()
  existe.valor = true
  await guardarConImpresora('9000')
  const inversion = batch.set.mock.calls.find((c) => c[0].id === 'impresora-config')![1]
  expect(inversion).toMatchObject({ montoCents: 900000 })
  expect(inversion).not.toHaveProperty('fecha')
})

test('sin horas al mes avisa que se cobra por pieza y sugiere tu promedio para guardarlo', async () => {
  const h = new Date()
  pzs.lista = [{ cotizacionId: 'c1', kwh: 8, luzCents: 1600, estado: 'interna', creado: new Date(h.getFullYear(), h.getMonth() - 1, 10) }] // 8 kWh ÷ 400 W = 20 h
  batch.set.mockClear()
  ver()
  expect(screen.getByText(/se cobran por pieza hasta que guardes/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Usar mi promedio: 20 h (último mes)' }))
  expect(screen.getByLabelText('Horas de impresión al mes (h)')).toHaveValue('20')
  await userEvent.click(screen.getByRole('button', { name: 'Guardar parámetros' }))
  expect(batch.set).toHaveBeenCalledWith(expect.objectContaining({ id: 'negocio' }), expect.objectContaining({ horasPorMes: 20 }), { merge: true })
  pzs.lista = []
})

test('sin fabricaciones no hay sugerencia', () => {
  ver()
  expect(screen.queryByRole('button', { name: /Usar mi promedio/ })).not.toBeInTheDocument()
})
