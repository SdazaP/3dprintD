import { collection, doc, limit, onSnapshot, orderBy, query, Timestamp } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db } from '../firebase'
import { useNegocio } from '../negocio/context'
import { CONFIG_INICIAL, type ConfigNegocio, type TarifaLuz } from './tipos'

// config === undefined: cargando. Sin documento guardado se usan los valores iniciales.
export function useConfig() {
  const { id } = useNegocio()
  const [config, setConfig] = useState<ConfigNegocio | undefined>()
  const [tarifa, setTarifa] = useState<TarifaLuz | null | undefined>()

  useEffect(() => {
    const unConfig = onSnapshot(doc(db, 'negocios', id, 'config', 'negocio'), (s) =>
      setConfig({ ...CONFIG_INICIAL, ...(s.data() as Partial<ConfigNegocio> | undefined) }),
    )
    const q = query(collection(db, 'negocios', id, 'tarifasLuz'), orderBy('fecha', 'desc'), limit(1))
    const unTarifa = onSnapshot(q, (s) => {
      const d = s.docs[0]
      if (!d) return setTarifa(null)
      const data = d.data({ serverTimestamps: 'estimate' })
      setTarifa({ id: d.id, kwhCents: data.kwhCents, cp: data.cp, fecha: (data.fecha as Timestamp).toDate() })
    })
    return () => (unConfig(), unTarifa())
  }, [id])

  return { config, tarifa }
}
