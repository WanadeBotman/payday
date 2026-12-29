import { toast } from '../components/ui.tsx'
import { cyclesPerYear, type Frequency, nextWeekday } from './cycle.ts'
import { addDays, daysBetween, today } from './dates.ts'
import { download } from './export.ts'
import { FALLBACK_CATEGORY } from './defaults.ts'
import { rand } from './money.ts'
import { newId, undo, update } from './store.ts'
import type { Bill, Category, Goal, Settings, State, Txn } from './types.ts'

/** Every change the screens make, each with a short note and an undo where it helps. */

const label = (s: State, t: Omit<Txn, 'id'>) => {
  if (t.kind === 'income') return `${rand(t.amount)} received`
  if (t.kind === 'save') {
    const g = s.goals.find((x) => x.id === t.goalId)
    return t.amount < 0 ? `${rand(-t.amount)} taken from ${g?.name ?? 'savings'}` : `${rand(t.amount)} put towards ${g?.name ?? 'savings'}`
  }
  const c = s.categories.find((x) => x.id === t.categoryId)
  return `${rand(t.amount)} on ${c?.name ?? 'spending'}`
}

export function addTxn(t: Omit<Txn, 'id'>) {
  let text = ''
  update((s) => {
    text = label(s, t)
    return { ...s, txns: [...s.txns, { ...t, id: newId() }] }
  })
  toast(`Added ${text}`, undo)
}

export function saveTxn(t: Txn) {
  update((s) => ({ ...s, txns: s.txns.map((x) => (x.id === t.id ? t : x)) }))
  toast('Saved', undo)
}

export function deleteTxn(id: string) {
  update((s) => ({ ...s, txns: s.txns.filter((x) => x.id !== id) }))
  toast('Deleted', undo)
}

export function payBill(bill: Bill, date: string) {
  update((s) => ({
    ...s,
    txns: [...s.txns, { id: newId(), kind: 'spend', amount: bill.amount, date: date > today() ? today() : date, note: bill.name, categoryId: bill.categoryId, billId: bill.id }],
  }))
  toast(`${bill.name} marked as paid`, undo)
}

export function unpayBill(bill: Bill, cycleStart: string, cycleEnd: string) {
  // Take back the latest payment only: a long cycle can hold two of the same debit order.
  update((s) => {
    const paid = s.txns.filter((t) => t.billId === bill.id && t.date >= cycleStart && t.date <= cycleEnd)
    const last = paid.reduce<(typeof paid)[number] | undefined>((a, t) => (!a || t.date >= a.date ? t : a), undefined)
    return { ...s, txns: s.txns.filter((t) => t !== last) }
  })
  toast(`${bill.name} marked as not paid`, undo)
}

export function saveBill(b: Bill) {
  update((s) => ({ ...s, bills: s.bills.some((x) => x.id === b.id) ? s.bills.map((x) => (x.id === b.id ? b : x)) : [...s.bills, b] }))
  toast(`${b.name} saved`, undo)
}

export function deleteBill(id: string) {
  update((s) => ({ ...s, bills: s.bills.filter((b) => b.id !== id), txns: s.txns.map((t) => (t.billId === id ? { ...t, billId: undefined } : t)) }))
  toast('Debit order removed', undo)
}

export function setPlan(id: string, plan: number) {
  update((s) => ({ ...s, categories: s.categories.map((c) => (c.id === id ? { ...c, plan } : c)) }))
}

export function saveCategory(c: Category) {
  update((s) => ({ ...s, categories: s.categories.some((x) => x.id === c.id) ? s.categories.map((x) => (x.id === c.id ? c : x)) : [...s.categories, c] }))
  toast(`${c.name} saved`, undo)
}

/**
 * Its entries move to another savings category if it held savings and one is left, otherwise
 * to "Everything else". If neither is there they keep counting in the totals, with no category.
 */
export function deleteCategory(id: string) {
  let to = ''
  update((s) => {
    const gone = s.categories.find((c) => c.id === id)
    const rest = s.categories.filter((c) => c.id !== id)
    const home = (gone?.group === 'savings' && rest.find((c) => c.group === 'savings')) || rest.find((c) => c.id === FALLBACK_CATEGORY)
    to = home?.name ?? ''
    return {
      ...s,
      categories: rest,
      txns: s.txns.map((t) => (t.categoryId !== id ? t : home ? { ...t, categoryId: home.id } : uncategorised(t))),
      bills: s.bills.map((b) => (b.categoryId === id ? { ...b, categoryId: home?.id ?? '' } : b)),
    }
  })
  toast(to ? `Category removed. Its entries are now in ${to}` : 'Category removed. Its entries still count in your totals', undo)
}

const uncategorised = (t: Txn): Txn => {
  const rest = { ...t }
  delete rest.categoryId
  return rest
}

/** Gives money that has no job yet to a category, usually Savings. */
export function addToPlan(c: Category, amount: number) {
  update((s) => ({ ...s, categories: s.categories.map((x) => (x.id === c.id ? { ...x, plan: x.plan + amount } : x)) }))
  toast(`${rand(amount)} more a cycle for ${c.name}`, undo)
}

/**
 * Clears the budget: every category card and every debit order goes. Entries already made stay
 * in the totals with no category, and goals stay. Undo brings the whole plan back.
 */
export function clearPlans() {
  update((s) => ({ ...s, categories: [], bills: [], txns: s.txns.map((t) => (t.categoryId ? uncategorised(t) : t)) }))
  toast('Budget and debit orders cleared', undo)
}

export function saveGoal(g: Goal) {
  update((s) => ({ ...s, goals: s.goals.some((x) => x.id === g.id) ? s.goals.map((x) => (x.id === g.id ? g : x)) : [...s.goals, g] }))
  toast(`${g.name} saved`, undo)
}

/** Money already put away stays in the history, as savings no longer tied to a goal. */
export function deleteGoal(id: string) {
  update((s) => ({ ...s, goals: s.goals.filter((g) => g.id !== id), txns: s.txns.map((t) => (t.goalId === id ? { ...t, goalId: undefined } : t)) }))
  toast('Goal removed', undo)
}

/** Saves everything to a file and remembers the day, so the reminder knows when the last one was. */
export function downloadBackup(state: State) {
  const day = today()
  download(`payday-backup-${day}.json`, 'application/json', JSON.stringify({ ...state, settings: { ...state.settings, lastBackup: day } }, null, 2))
  saveSettings({ lastBackup: day, backupSnooze: undefined }, false)
  toast('Backup downloaded. Keep the file somewhere safe, like your email or cloud drive')
}

/** "Not now" on the reminder: ask again in two weeks. */
export const snoozeBackup = () => saveSettings({ backupSnooze: addDays(today(), 14) }, false)

/**
 * Remind about a backup once there's something worth keeping: three weeks after the first
 * entry when there's never been one, or a month after the last. Never for the sample data.
 */
export function backupDue(state: State, day = today()): boolean {
  const s = state.settings
  if (s.sample || !state.txns.length) return false
  if (s.backupSnooze && day < s.backupSnooze) return false
  if (s.lastBackup) return daysBetween(s.lastBackup, day) >= 30
  const first = state.txns.reduce((d, t) => (t.date < d ? t.date : d), state.txns[0].date)
  return daysBetween(first, day) >= 21
}

export function saveSettings(patch: Partial<Settings>, undoable = true) {
  update((s) => ({ ...s, settings: { ...s.settings, ...patch } }), undoable)
}

/**
 * Switch between monthly, fortnightly and weekly pay. Pay, the plan and the amounts per
 * payday for goals are all per cycle, so they're scaled to match: R26 000 a month
 * becomes R6 000 a week.
 */
export function setFrequency(frequency: Frequency) {
  update((s) => {
    const from = cyclesPerYear(s.settings)
    const settings = { ...s.settings, frequency, anchor: s.settings.anchor ?? nextWeekday(today(), 5) }
    const k = from / cyclesPerYear(settings)
    const scale = (c: number) => Math.round((c * k) / 100) * 100
    return {
      ...s,
      settings: { ...settings, income: scale(s.settings.income) },
      categories: s.categories.map((c) => ({ ...c, plan: scale(c.plan) })),
      goals: s.goals.map((g) => ({ ...g, monthly: scale(g.monthly) })),
    }
  })
  toast(`Paid ${frequency === 'monthly' ? 'monthly' : frequency === 'weekly' ? 'weekly' : 'every two weeks'}. Your pay and plan were changed to match`, undo)
}
