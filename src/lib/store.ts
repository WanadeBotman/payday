import { useSyncExternalStore } from 'react'
import { emptyState, SAVINGS_CATEGORY, savingsCategory } from './defaults.ts'
import type { State } from './types.ts'

/**
 * The whole app's data lives in this browser, in localStorage. Nothing is sent anywhere.
 * Every change keeps the state before it, so the last few actions can be undone.
 */

const KEY = 'payday:v1'
const listeners = new Set<() => void>()
let undoStack: State[] = []

function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return migrate(JSON.parse(raw))
  } catch {
    // A damaged save starts fresh rather than locking the app.
  }
  return emptyState()
}

/** Fills in anything a saved state from an older version is missing. */
export function migrate(raw: unknown): State {
  const base = emptyState()
  if (!raw || typeof raw !== 'object') return base
  const r = raw as Partial<State>
  let categories = Array.isArray(r.categories) && (r.categories.length || (r.version ?? 1) >= 2) ? r.categories : base.categories
  // Data saved before the Savings group existed gets an empty Savings category. From version 2
  // on, no savings category means the person cleared their budget, so it stays that way.
  if ((r.version ?? 1) < 2 && !categories.some((c) => c.group === 'savings' || c.id === SAVINGS_CATEGORY)) categories = [...categories, savingsCategory()]
  return {
    version: 2,
    settings: { ...base.settings, ...r.settings },
    categories,
    txns: Array.isArray(r.txns) ? r.txns : [],
    bills: Array.isArray(r.bills) ? r.bills : [],
    goals: Array.isArray(r.goals) ? r.goals : [],
  }
}

let state: State = typeof localStorage === 'undefined' ? emptyState() : load()

function emit() {
  for (const l of listeners) l()
}

/** Set when the browser refused the last save, so the app can say so instead of losing entries quietly. */
let saveFailed = false
const failListeners = new Set<() => void>()
export function onSaveFail(l: () => void) {
  failListeners.add(l)
  return () => {
    failListeners.delete(l)
  }
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
    saveFailed = false
  } catch {
    // Storage full or blocked: the app keeps working for this visit, and says so once.
    if (!saveFailed) for (const l of failListeners) l()
    saveFailed = true
  }
}

/**
 * Asks the browser to keep Payday's data instead of clearing it to save space. Safari
 * otherwise clears a site's storage after seven days without a visit, unless it's on the
 * Home Screen. Browsers decide for themselves; asking costs nothing.
 */
export function keepStorage() {
  if (typeof navigator !== 'undefined' && navigator.storage?.persist)
    navigator.storage
      .persisted()
      .then((yes) => yes || navigator.storage.persist())
      .catch(() => {})
}

export const getState = () => state

/** Applies a change. `undoable: false` is for things like a theme switch. */
export function update(f: (s: State) => State, undoable = true) {
  const next = f(state)
  if (next === state) return
  if (undoable) undoStack = [...undoStack.slice(-19), state]
  state = next
  persist()
  emit()
}

export function undo(): boolean {
  const prev = undoStack.pop()
  if (!prev) return false
  state = prev
  persist()
  emit()
  return true
}

export function replaceAll(next: State) {
  undoStack = [...undoStack.slice(-19), state]
  state = migrate(next)
  persist()
  emit()
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

// Another open tab saved: pick up its changes.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return
    state = load()
    emit()
  })
}

export function useStore(): State {
  return useSyncExternalStore(subscribe, getState)
}

export const newId = () => Math.random().toString(36).slice(2, 10)
