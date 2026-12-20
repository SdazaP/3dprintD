import { render, screen } from '@testing-library/react'
import type { User } from 'firebase/auth'
import { expect, test, vi } from 'vitest'
import { AuthContext } from './context'
import RequireAuth from './RequireAuth'

vi.mock('../firebase', () => ({ auth: {}, db: {} }))
vi.mock('firebase/auth', () => ({ GoogleAuthProvider: class {}, signInWithPopup: vi.fn(), signInWithRedirect: vi.fn() }))

const ver = (user: User | null | undefined) =>
  render(<AuthContext value={user}><RequireAuth>secreto</RequireAuth></AuthContext>)

test('sin sesión muestra el login', () => {
  ver(null)
  expect(screen.getByRole('button', { name: /google/i })).toBeInTheDocument()
  expect(screen.queryByText('secreto')).not.toBeInTheDocument()
})

test('con sesión muestra la app', () => {
  ver({ uid: 'u1' } as User)
  expect(screen.getByText('secreto')).toBeInTheDocument()
})

test('mientras carga no muestra nada', () => {
  const { container } = ver(undefined)
  expect(container).toBeEmptyDOMElement()
})
