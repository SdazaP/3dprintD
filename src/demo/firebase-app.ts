// Modo demo (vite --mode demo): reemplaza a Firebase con datos de ejemplo en memoria. No toca la base real.
export const initializeApp = () => ({})
export class FirebaseError extends Error {
  code = ''
}
