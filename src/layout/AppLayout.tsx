import { signOut } from 'firebase/auth'
import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { useAuth } from '../auth/context'
import AvisoDuplicados from '../duplicados/AvisoDuplicados'
import { auth } from '../firebase'
import { setTheme, useTheme, type Theme } from '../lib/theme'
import { useNegocio } from '../negocio/context'
import { OpcionInstalar } from '../pwa/InstalarApp'
import OfflineNotice from '../pwa/OfflineNotice'
import Icono, { Marca, type NombreIcono } from './Icono'

type Destino = [string, string, NombreIcono]
const menu: Destino[] = [
  ['/', 'Resumen', 'resumen'],
  ['/venta', 'Punto de venta', 'venta'],
  ['/calculadora', 'Calculadora', 'calculadora'],
  ['/cotizaciones', 'Cotizaciones', 'cotizaciones'],
  ['/piezas', 'Piezas', 'piezas'],
  ['/figuras', 'Figuras', 'figuras'],
  ['/filamentos', 'Filamentos', 'filamentos'],
  ['/cuentas', 'Cuentas', 'cuentas'],
  ['/inversiones', 'Inversiones', 'inversiones'],
  ['/calendario', 'Calendario', 'calendario'],
]
// En celular: las cuatro de todos los días abajo; el resto en "Más"
const barraMovil: Destino[] = [menu[0], ['/venta', 'Vender', 'venta'], menu[3], menu[4]]
const enMas: Destino[] = [menu[2], menu[5], menu[6], menu[7], menu[8], menu[9], ['/catalogos', 'Catálogos', 'catalogos'], ['/config', 'Configuración', 'config']]

const siguiente: Record<Theme, Theme> = { system: 'light', light: 'dark', dark: 'system' }
const nombreTema: Record<Theme, string> = { system: 'Tema: sistema', light: 'Tema: claro', dark: 'Tema: oscuro' }
const iconoTema: Record<Theme, NombreIcono> = { system: 'sistema', light: 'claro', dark: 'oscuro' }

// Menú verde casi negro; la sección activa toma el verde Bambu (lo único vivo del menú)
const itemLateral = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-11 items-center gap-3 rounded-xl px-3 text-[0.9375rem] ${isActive ? 'bg-[var(--brand)] font-bold text-[var(--on-brand)]' : 'text-[var(--rail-ink)] hover:bg-[var(--rail-hover)] hover:text-[var(--rail-strong)]'}`
const botonLateral = 'flex min-h-11 items-center gap-3 rounded-xl px-3 text-left text-[0.9375rem] text-[var(--rail-ink)] hover:bg-[var(--rail-hover)] hover:text-[var(--rail-strong)]'
// En la hoja "Más" del celular (fondo claro) la fila activa es igual de viva
const itemHoja = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-12 items-center gap-3 rounded-xl px-3 text-[0.9375rem] ${isActive ? 'bg-[var(--brand)] font-bold text-[var(--on-brand)]' : 'text-[var(--ink)] hover:bg-[var(--active)]'}`
const botonHoja = 'flex min-h-12 items-center gap-3 rounded-xl px-3 text-left text-[0.9375rem] text-[var(--ink)] hover:bg-[var(--active)]'

function Avatar({ nombre, foto }: { nombre: string; foto?: string | null }) {
  return foto ? (
    <img src={foto} alt="" referrerPolicy="no-referrer" className="size-8 rounded-full object-cover" />
  ) : (
    <span aria-hidden="true" className="grid size-8 place-items-center rounded-full bg-[var(--brand)] text-sm font-bold text-[var(--on-brand)]">{nombre.slice(0, 1).toUpperCase()}</span>
  )
}

export default function AppLayout() {
  const negocio = useNegocio()
  const user = useAuth()
  const tema = useTheme()
  const nombre = user?.displayName || user?.email || ''
  const { pathname } = useLocation()
  const [mas, setMas] = useState(false)
  useEffect(() => {
    if (!mas) return
    const cerrar = (e: KeyboardEvent) => e.key === 'Escape' && setMas(false)
    addEventListener('keydown', cerrar)
    return () => removeEventListener('keydown', cerrar)
  }, [mas])
  const enMasActivo = enMas.some(([to]) => pathname.startsWith(to))

  return (
    <div className="min-h-dvh bg-[var(--page)] lg:flex">
      <aside className="hidden w-60 shrink-0 flex-col bg-[var(--rail)] px-3 pt-4 pb-4 print:hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:overflow-y-auto">
        <div className="flex h-12 items-center gap-2.5 px-3 text-[var(--rail-strong)]">
          <Marca className="size-8" />
          <span className="truncate text-lg font-extrabold tracking-tight">{negocio.nombre}</span>
        </div>
        <nav aria-label="Secciones" className="mt-5 flex flex-col gap-1">
          {menu.map(([to, texto, icono]) => (
            <NavLink key={to} to={to} end={to === '/'} className={itemLateral}>
              <Icono nombre={icono} />
              {texto}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-1">
          <NavLink to="/config" className={itemLateral}><Icono nombre="config" />Configuración</NavLink>
          <button type="button" onClick={() => setTheme(siguiente[tema])} className={botonLateral}>
            <Icono nombre={iconoTema[tema]} />
            {nombreTema[tema]}
          </button>
          <button type="button" onClick={() => signOut(auth)} className={botonLateral}>
            <Icono nombre="salir" />
            Salir
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Barra superior de 48px sobre el mismo marco */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 bg-[var(--page)] px-4 print:hidden lg:static lg:h-14 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5 lg:hidden">
            <Marca className="size-8" />
            <span className="truncate text-lg font-extrabold tracking-tight">{negocio.nombre}</span>
          </div>
          <p className="hidden text-sm text-zinc-600 lg:block">Taller de impresión 3D · {negocio.miembroUids.length} {negocio.miembroUids.length === 1 ? 'miembro' : 'socios'}</p>
          <div className="flex items-center gap-2.5">
            <div className="hidden text-right leading-tight sm:block">
              <p className="text-sm font-semibold">{user?.displayName ?? 'Tu cuenta'}</p>
              <p className="text-xs text-zinc-600">{user?.email}</p>
            </div>
            <Avatar nombre={nombre} foto={user?.photoURL} />
          </div>
        </header>

        <div className="flex-1 px-4 pt-3 pb-28 lg:px-8 lg:pt-2 lg:pb-10 print:p-0">
          <div className="print:hidden"><OfflineNotice /><AvisoDuplicados /></div>
          <main className="mx-auto max-w-[78rem]"><Outlet /></main>
        </div>
      </div>

      {/* Celular: barra inferior con las secciones de todos los días */}
      <nav aria-label="Secciones (móvil)" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-[var(--line)] bg-[var(--rail)] pb-[env(safe-area-inset-bottom)] print:hidden lg:hidden">
        {barraMovil.map(([to, texto, icono]) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-semibold ${isActive ? 'text-[var(--rail-strong)] [&_svg]:text-[var(--brand)]' : 'text-[var(--rail-ink)]'}`}>
            <Icono nombre={icono} className="size-6" />
            {texto}
          </NavLink>
        ))}
        <button type="button" onClick={() => setMas(true)} aria-haspopup="dialog" aria-expanded={mas} className={`flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-semibold ${enMasActivo ? 'text-[var(--rail-strong)] [&_svg]:text-[var(--brand)]' : 'text-[var(--rail-ink)]'}`}>
          <Icono nombre="menu" className="size-6" />
          Más
        </button>
      </nav>

      {mas && (
        <div className="fixed inset-0 z-40 flex items-end bg-black/40 lg:hidden" onClick={() => setMas(false)}>
          <div role="dialog" aria-modal="true" aria-label="Más secciones" onClick={(e) => e.stopPropagation()} className="w-full max-h-[92dvh] overflow-y-auto rounded-t-2xl bg-[var(--frame)] px-3 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-[0_-12px_40px_-12px_rgba(0,0,0,0.35)]">
            <div className="flex items-center justify-between px-3 pb-2">
              <p className="font-semibold">Más</p>
              <button type="button" onClick={() => setMas(false)} aria-label="Cerrar" className="grid size-11 place-items-center rounded-full text-zinc-600" autoFocus><Icono nombre="cerrar" /></button>
            </div>
            <nav aria-label="Más secciones" className="flex flex-col gap-0.5">
              {enMas.map(([to, texto, icono]) => (
                <NavLink key={to} to={to} onClick={() => setMas(false)} className={itemHoja}><Icono nombre={icono} />{texto}</NavLink>
              ))}
              <OpcionInstalar className={botonHoja} />
              <button type="button" onClick={() => setTheme(siguiente[tema])} className={botonHoja}><Icono nombre={iconoTema[tema]} />{nombreTema[tema]}</button>
              <button type="button" onClick={() => signOut(auth)} className={botonHoja}><Icono nombre="salir" />Salir</button>
            </nav>
          </div>
        </div>
      )}
    </div>
  )
}
