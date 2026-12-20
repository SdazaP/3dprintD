import type { ReactNode } from 'react'
import { useAuth } from './context'
import LoginPage from './LoginPage'

export default function RequireAuth({ children }: { children: ReactNode }) {
  const user = useAuth()
  if (user === undefined) return null
  return user ? children : <LoginPage />
}
