import { collection, doc, onSnapshot, serverTimestamp, type WriteBatch } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { idCatalogo } from '../catalogo/useCatalogo'
import type { Cotizacion } from '../cotizaciones/useCotizaciones'
import { db } from '../firebase'
import type { Material } from '../lib/cotizador'
import { useNegocio } from '../negocio/context'

// Un diseño que se puede volver a fabricar. Todo es por unidad y sale de su cotización base.
export type Figura = {
  id: string
  nombre: string
  materiales: Material[] // gramos por unidad
  horas: number // impresión por unidad
  baseCotizacionId: string
  costoUnitCents: number
  precioUnitCents: number // con IVA
  existencias?: number // se suma y resta con increment(); no existe hasta la primera fabricación
  foto?: string // URL de la foto del producto; mientras no haya, se muestra su inicial
}

// El id es el nombre normalizado: la misma figura escrita con otras mayúsculas o acentos no se duplica
export const idFigura = idCatalogo

// La cotización ya es por pieza (entrada y desglose), así que la base se copia tal cual
export function armarFigura(nombre: string, cotizacionId: string, c: Pick<Cotizacion, 'entrada' | 'desglose'>) {
  return {
    nombre: nombre.trim(),
    materiales: c.entrada.materiales,
    horas: c.entrada.horasImpresion,
    baseCotizacionId: cotizacionId,
    costoUnitCents: c.desglose.subtotal,
    precioUnitCents: c.desglose.total,
  }
}

// Crea o actualiza la figura en el lote de la cotización; merge conserva sus existencias
export function guardarFiguraBase(batch: WriteBatch, negocioId: string, nombre: string, cotizacionId: string, c: Pick<Cotizacion, 'entrada' | 'desglose'>) {
  batch.set(doc(db, 'negocios', negocioId, 'figuras', idFigura(nombre)), { ...armarFigura(nombre, cotizacionId, c), actualizado: serverTimestamp() }, { merge: true })
}

export function useFiguras() {
  const { id } = useNegocio()
  const [lista, setLista] = useState<Figura[] | undefined>()
  useEffect(
    () =>
      onSnapshot(collection(db, 'negocios', id, 'figuras'), (s) =>
        setLista(
          s.docs
            .map((d) => ({ id: d.id, ...d.data() }) as Figura & { eliminado?: boolean })
            .filter((f) => !f.eliminado)
            .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
        ),
      ),
    [id],
  )
  return lista
}
