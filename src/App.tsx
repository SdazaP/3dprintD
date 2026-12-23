import { Route, Routes } from 'react-router'
import CotizacionesPage from './cotizaciones/CotizacionesPage'
import CotizacionPage from './cotizaciones/CotizacionPage'
import CalendarioPage from './calendario/CalendarioPage'
import FigurasPage from './figuras/FigurasPage'
import PuntoDeVentaPage from './ventas/PuntoDeVentaPage'
import VentaPage from './ventas/VentaPage'
import FiguraPage from './figuras/FiguraPage'
import CatalogosPage from './catalogo/CatalogosPage'
import EditarCotizacionPage from './cotizaciones/EditarCotizacionPage'
import CuentasPage from './cuentas/CuentasPage'
import InversionesPage from './inversiones/InversionesPage'
import PiezaPage from './piezas/PiezaPage'
import PiezasPage from './piezas/PiezasPage'
import FilamentosPage from './filamentos/FilamentosPage'
import DuplicadosPage from './duplicados/DuplicadosPage'
import Dashboard from './dashboard/Dashboard'
import Calculadora from './calculadora/Calculadora'
import ConfigPage from './config/ConfigPage'
import AppLayout from './layout/AppLayout'

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="duplicados" element={<DuplicadosPage />} />
        <Route path="calculadora" element={<Calculadora />} />
        <Route path="cotizaciones" element={<CotizacionesPage />} />
        <Route path="cotizaciones/:cotizacionId" element={<CotizacionPage />} />
        <Route path="cotizaciones/:cotizacionId/editar" element={<EditarCotizacionPage />} />
        <Route path="piezas" element={<PiezasPage />} />
        <Route path="piezas/:piezaId" element={<PiezaPage />} />
        <Route path="cuentas" element={<CuentasPage />} />
        <Route path="inversiones" element={<InversionesPage />} />
        <Route path="filamentos" element={<FilamentosPage />} />
        <Route path="config" element={<ConfigPage />} />
        <Route path="catalogos" element={<CatalogosPage />} />
        <Route path="calendario" element={<CalendarioPage />} />
        <Route path="figuras" element={<FigurasPage />} />
        <Route path="venta" element={<PuntoDeVentaPage />} />
        <Route path="ventas/:ventaId" element={<VentaPage />} />
        <Route path="figuras/:figuraId" element={<FiguraPage />} />
      </Route>
    </Routes>
  )
}
