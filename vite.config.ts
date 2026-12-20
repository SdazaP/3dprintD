/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const demo = (f: string) => fileURLToPath(new URL(`./src/demo/${f}.ts`, import.meta.url))

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  // npm run demo: la app con datos de ejemplo en memoria, sin Firebase (para revisar el diseño sin sesión)
  resolve: mode === 'demo' ? { alias: { 'firebase/app': demo('firebase-app'), 'firebase/auth': demo('firebase-auth'), 'firebase/firestore': demo('firebase-firestore') } } : {},
  test: {
    projects: [
      {
        extends: true,
        test: { name: 'unit', include: ['src/**/*.test.{ts,tsx}'], environment: 'jsdom', setupFiles: ['src/test-setup.ts'] },
      },
      // Necesita el emulador de Firestore: npm run test:rules
      { test: { name: 'rules', include: ['tests/rules/**/*.test.ts'], environment: 'node' } },
    ],
  },
}))
