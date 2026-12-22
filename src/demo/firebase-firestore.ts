// Modo demo: Firestore en memoria con los mismos nombres que usa la app. Lecturas en vivo y escrituras básicas.
import { semilla } from './semilla'

type Datos = Record<string, unknown>
type Ref = { path: string; id: string; tipo: 'doc' | 'col' }
const oyentes = new Set<() => void>()
let siguiente = 1

export class Timestamp {
  private d: Date
  constructor(d: Date) { this.d = d }
  static fromDate(d: Date) { return new Timestamp(d) }
  toDate() { return this.d }
}
// Se llena al primer uso: semilla.ts usa Timestamp de este mismo módulo
let _docs: Map<string, Datos> | undefined
const db = () => (_docs ??= new Map(Object.entries(semilla())))
const SERVER = { __server: true }
const BORRAR = { __borrar: true }
export const serverTimestamp = () => SERVER
export const deleteField = () => BORRAR
export const increment = (n: number) => ({ __inc: n })
export const initializeFirestore = () => ({})
export const persistentLocalCache = () => ({})
export const persistentMultipleTabManager = () => ({})
export const limit = () => null
export const orderBy = () => null
export const where = () => null

const unir = (segs: string[]) => segs.filter(Boolean).join('/')
export function collection(base: unknown, ...segs: string[]): Ref {
  const p = unir([(base as Ref)?.path ?? '', ...segs])
  return { path: p, id: p.split('/').pop()!, tipo: 'col' }
}
export function doc(base: unknown, ...segs: string[]): Ref {
  const p = unir([(base as Ref)?.path ?? '', ...(segs.length ? segs : [`demo${siguiente++}`])])
  return { path: p, id: p.split('/').pop()!, tipo: 'doc' }
}
export const query = (c: Ref) => c

const hijos = (col: string) => [...db().entries()].filter(([p]) => p.startsWith(col + '/') && !p.slice(col.length + 1).includes('/'))
const snapDoc = (path: string) => {
  const d = db().get(path)
  return { id: path.split('/').pop()!, exists: () => !!d, data: () => d && { ...d } }
}
function aviso() { queueMicrotask(() => oyentes.forEach((f) => f())) }

export function onSnapshot(ref: Ref, cb: (s: unknown) => void) {
  const emitir = () => {
    if (ref.tipo === 'doc') return cb(snapDoc(ref.path))
    let lista = hijos(ref.path).map(([p]) => snapDoc(p))
    if (ref.path.endsWith('negocios')) lista = lista.slice(0, 1)
    if (ref.path.endsWith('tarifasLuz')) lista = lista.slice(-1)
    cb({ docs: lista, empty: !lista.length })
  }
  queueMicrotask(emitir)
  oyentes.add(emitir)
  return () => oyentes.delete(emitir)
}
export const getDoc = async (ref: Ref) => snapDoc(ref.path)

function escribir(path: string, datos: Datos, merge: boolean) {
  const prev = merge ? (db().get(path) ?? {}) : {}
  const sig: Datos = { ...prev }
  for (const [k, v] of Object.entries(datos)) {
    // update() con 'campo.sub': como Firestore, escribe dentro del mapa (un nivel basta para la app)
    if (k.includes('.')) {
      const [a, sub] = k.split(/\.(.+)/)
      const mapa = { ...((prev[a] as Datos) ?? {}) }
      mapa[sub] = v && typeof v === 'object' && '__inc' in v ? ((mapa[sub] as number) ?? 0) + (v as { __inc: number }).__inc : v
      sig[a] = mapa
    } else if (v === BORRAR) delete sig[k]
    else if (v === SERVER) sig[k] = new Timestamp(new Date())
    else if (v && typeof v === 'object' && '__inc' in v) sig[k] = ((prev[k] as number) ?? 0) + (v as { __inc: number }).__inc
    else sig[k] = v
  }
  db().set(path, sig)
}
export async function addDoc(c: Ref, datos: Datos) {
  const r = doc(c)
  escribir(r.path, datos, false)
  aviso()
  return r
}
export async function setDoc(r: Ref, datos: Datos, o?: { merge?: boolean }) { escribir(r.path, datos, !!o?.merge); aviso() }
export function writeBatch() {
  const ops: (() => void)[] = []
  const b = {
    set: (r: Ref, d: Datos, o?: { merge?: boolean }) => (ops.push(() => escribir(r.path, d, !!o?.merge)), b),
    update: (r: Ref, d: Datos) => (ops.push(() => escribir(r.path, d, true)), b),
    commit: async () => { ops.forEach((f) => f()); aviso() },
  }
  return b
}
