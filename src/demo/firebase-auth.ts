// Modo demo: una sesión de ejemplo, sin Google
const usuario = { uid: 'demo-dueno', displayName: 'Dueño de ejemplo', email: 'demo@ejemplo.mx', photoURL: null }
export type User = typeof usuario
export const getAuth = () => ({})
export const onAuthStateChanged = (_a: unknown, cb: (u: User | null) => void) => {
  // ?sinsesion muestra la pantalla de inicio de sesión
  const t = setTimeout(() => cb(location.search.includes('sinsesion') ? null : usuario))
  return () => clearTimeout(t)
}
export const signOut = async () => {}
export class GoogleAuthProvider {}
export const signInWithPopup = async () => {}
export const signInWithRedirect = async () => {}
