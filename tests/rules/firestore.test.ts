import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore'
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'

const DUENO = 'uid-dueno', SOCIO = 'uid-socio', AJENO = 'uid-ajeno'
let env: RulesTestEnvironment

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-impresion3d',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
})
afterAll(() => env.cleanup())
beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore()
    await setDoc(doc(db, 'negocios/n1'), { nombre: 'N', propietarioUid: DUENO, miembroUids: [DUENO, SOCIO] })
    await setDoc(doc(db, 'negocios/n1/filamentos/f1'), { color: 'rojo' })
    await setDoc(doc(db, 'negocios/n1/auditoria/a1'), { uid: DUENO, accion: 'archivar' })
  })
})
const como = (uid: string) => env.authenticatedContext(uid).firestore()

describe('negocio y miembros', () => {
  test('dueño y socio leen y escriben datos del negocio', async () => {
    for (const uid of [DUENO, SOCIO]) {
      await assertSucceeds(getDoc(doc(como(uid), 'negocios/n1/filamentos/f1')))
      await assertSucceeds(setDoc(doc(como(uid), `negocios/n1/filamentos/de-${uid}`), { color: 'azul' }))
    }
  })
  test('un ajeno no lee ni escribe', async () => {
    await assertFails(getDoc(doc(como(AJENO), 'negocios/n1/filamentos/f1')))
    await assertFails(setDoc(doc(como(AJENO), 'negocios/n1/filamentos/x'), { color: 'x' }))
    await assertFails(getDoc(doc(como(AJENO), 'negocios/n1')))
  })
  test('sin sesión no hay acceso', async () => {
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'negocios/n1/filamentos/f1')))
  })
  test('la consulta del usuario solo devuelve su negocio', async () => {
    const q = (uid: string) => getDocs(query(collection(como(uid), 'negocios'), where('miembroUids', 'array-contains', uid)))
    expect((await assertSucceeds(q(SOCIO))).size).toBe(1)
    expect((await assertSucceeds(q(AJENO))).size).toBe(0)
  })
  test('crear negocio propio sí; a nombre de otro no', async () => {
    await assertSucceeds(addDoc(collection(como(AJENO), 'negocios'), { nombre: 'Mío', propietarioUid: AJENO, miembroUids: [AJENO] }))
    await assertFails(addDoc(collection(como(AJENO), 'negocios'), { nombre: 'X', propietarioUid: DUENO, miembroUids: [DUENO] }))
  })
  test('solo el dueño agrega miembros', async () => {
    await assertSucceeds(updateDoc(doc(como(DUENO), 'negocios/n1'), { miembroUids: [DUENO, SOCIO, AJENO] }))
    await assertFails(updateDoc(doc(como(SOCIO), 'negocios/n1'), { miembroUids: [DUENO, SOCIO, AJENO] }))
  })
})

describe('nada se borra', () => {
  test('delete denegado para dueño y socio', async () => {
    for (const uid of [DUENO, SOCIO]) {
      await assertFails(deleteDoc(doc(como(uid), 'negocios/n1/filamentos/f1')))
      await assertFails(deleteDoc(doc(como(uid), 'negocios/n1')))
    }
  })
  test('archivar (update) sí funciona', async () => {
    await assertSucceeds(updateDoc(doc(como(SOCIO), 'negocios/n1/filamentos/f1'), { eliminado: true }))
  })
})

describe('auditoría inmutable', () => {
  test('crear con tu propio uid sí; con el de otro no', async () => {
    await assertSucceeds(addDoc(collection(como(SOCIO), 'negocios/n1/auditoria'), { uid: SOCIO, accion: 'archivar' }))
    await assertFails(addDoc(collection(como(SOCIO), 'negocios/n1/auditoria'), { uid: DUENO, accion: 'archivar' }))
  })
  test('no se edita ni se borra, ni por el dueño', async () => {
    await assertFails(updateDoc(doc(como(DUENO), 'negocios/n1/auditoria/a1'), { accion: 'otra' }))
    await assertFails(deleteDoc(doc(como(DUENO), 'negocios/n1/auditoria/a1')))
  })
  test('un ajeno no la lee', async () => {
    await assertFails(getDoc(doc(como(AJENO), 'negocios/n1/auditoria/a1')))
    expect(true).toBe(true)
  })
})
