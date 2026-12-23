import { collection, doc, onSnapshot, serverTimestamp, writeBatch } from 'firebase/firestore'
import type { Actor } from '../auditoria/archivar'
import { useEffect, useState } from 'react'
import { db } from '../firebase'
import { saved } from '../lib/saved'
import { useNegocio } from '../negocio/context'

export type ColeccionCatalogo = 'marcas' | 'materiales' | 'clientes' | 'cuentas'
export type Opcion = { id: string; nombre: string }

export const MATERIALES_INICIALES = ['PLA', 'PETG', 'ABS', 'TPU', 'ASA']

// El id es el nombre sin mayúsculas, acentos ni espacios ("PLA+" y "PLA" siguen distintos): "Sunlu" y "sunlu" son el mismo registro, aunque dos socios los agreguen a la vez sin conexión
export const idCatalogo = (nombre: string) =>
  nombre.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim().replace(/[\s/]+/g, '-').replace(/^\.+$/, '')

// Solo los activos; `vacio` dice si la colección no tiene ningún registro, ni archivado
export function useCatalogo(col: ColeccionCatalogo) {
  const { id } = useNegocio()
  const [estado, setEstado] = useState<{ activos: Opcion[]; vacio: boolean } | undefined>()
  useEffect(
    () =>
      onSnapshot(collection(db, 'negocios', id, col), (s) =>
        setEstado({
          vacio: s.empty,
          activos: s.docs
            .map((d) => ({ id: d.id, ...d.data() }) as Opcion & { eliminado?: boolean })
            .filter((o) => !o.eliminado)
            .map(({ id, nombre }) => ({ id, nombre }))
            .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
        }),
      ),
    [id, col],
  )
  return estado
}

// Agregar de nuevo un nombre archivado lo vuelve a activar
export async function agregarACatalogo(negocioId: string, col: ColeccionCatalogo, nombres: string[]) {
  const batch = writeBatch(db)
  let n = 0
  for (const nombre of new Set(nombres.map((x) => x.trim()).filter(Boolean))) {
    const id = idCatalogo(nombre)
    if (!id) continue
    batch.set(doc(db, 'negocios', negocioId, col, id), { nombre, eliminado: false, creado: serverTimestamp() }, { merge: true })
    n++
  }
  if (n) await saved(batch.commit())
}

// Cambia solo el nombre de la opción; los registros guardados conservan el anterior. Queda en auditoría.
export async function renombrarEnCatalogo(negocioId: string, col: ColeccionCatalogo, o: Opcion, nombre: string, actor: Actor) {
  const limpio = nombre.trim()
  if (!idCatalogo(limpio)) throw new Error('Escribe un nombre.')
  const batch = writeBatch(db)
  batch.update(doc(db, 'negocios', negocioId, col, o.id), { nombre: limpio })
  batch.set(doc(collection(db, 'negocios', negocioId, 'auditoria')), { accion: 'renombrar', coleccion: col, entidadId: o.id, antes: { nombre: o.nombre }, despues: { nombre: limpio }, uid: actor.uid, email: actor.email, fecha: serverTimestamp() })
  await saved(batch.commit())
}

// Busca por nombre normalizado (no por id: una opción renombrada conserva el id de su nombre original)
export const buscarOpcion = (opciones: Opcion[], nombre: string) => opciones.find((o) => idCatalogo(o.nombre) === idCatalogo(nombre))

// Primer uso: un catálogo sin ningún registro se llena con lo que ya existe en la app
export function useLlenarCatalogo(col: ColeccionCatalogo, cat: { vacio: boolean } | undefined, valores: string[] | undefined) {
  const { id } = useNegocio()
  const clave = valores?.join('\n')
  useEffect(() => {
    if (cat?.vacio && clave !== undefined) agregarACatalogo(id, col, clave.split('\n')).catch((e) => console.error('No se pudo llenar el catálogo', e))
  }, [id, col, cat?.vacio, clave])
}
