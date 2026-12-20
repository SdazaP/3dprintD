import { useSyncExternalStore } from 'react'
import { dismissUploadFailed, useUploadFailed } from '../lib/saved'

const subscribe = (onChange: () => void) => {
  window.addEventListener('online', onChange)
  window.addEventListener('offline', onChange)
  return () => {
    window.removeEventListener('online', onChange)
    window.removeEventListener('offline', onChange)
  }
}

// Avisos de conexión: sin señal se ve lo último guardado y lo que registres sube solo; si un cambio hecho sin señal no se pudo subir, se avisa
export default function OfflineNotice() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine)
  const failed = useUploadFailed()
  return (
    <>
      {!online && (
        <p role="status" className="mb-3 rounded-xl bg-amber-100 px-3 py-2 text-sm text-amber-900">
          <strong>Sin conexión.</strong> Ves lo último guardado; lo que registres se subirá al volver la señal.
        </p>
      )}
      {failed && (
        <p role="alert" className="mb-3 flex items-center justify-between gap-3 rounded-xl bg-red-100 px-3 py-2 text-sm text-red-900">
          <span>No se pudo subir un cambio que hiciste sin conexión. Revisa tus registros.</span>
          <button type="button" onClick={dismissUploadFailed} className="shrink-0 underline">Entendido</button>
        </p>
      )}
    </>
  )
}
