import { type Cycle, cycleAt, cycleByIndex, datesIn, inCycle, periodOf, shareOf } from './cycle.ts'
import { addDays, type Day, daysBetween } from './dates.ts'
import { type Cents, sum } from './money.ts'
import type { Bill, Category, Goal, State, Txn } from './types.ts'

/**
 * Everything the app works out from the raw entries: what's left until payday, what's
 * safe to spend today, where this cycle is heading, and how each goal is going.
 *
 * "Flexible" spending is anything that isn't a debit order. Debit orders are set aside
 * as soon as the cycle starts, so paying one never eats into today's allowance.
 *
 * Money filed under a savings category is saved, not spent. Its budget is set aside like
 * a goal's, less any debit order that already covers it.
 */

export interface BillDue {
  bill: Bill
  date: Day
  paid: boolean
}

export interface CategoryStatus {
  category: Category
  spent: Cents
  /** What the plan expects to be spent by today, at an even pace. */
  expected: Cents
  left: Cents
}

export interface Summary {
  cycle: Cycle
  today: Day
  /** Days from today to the day before payday, today included. */
  daysLeft: number
  /** Days of the cycle gone, today included. */
  daysIn: number
  /** The money this cycle runs on: expected pay, or what came in if that's more. */
  income: Cents
  received: Cents
  spent: Cents
  flexSpent: Cents
  saved: Cents
  bills: BillDue[]
  /**
   * Monthly pay: debit orders still to go off before payday. Weekly or fortnightly pay:
   * this pay's share of every debit order, put away whether or not one goes off this cycle.
   */
  committed: Cents
  /** True when debit orders are covered by a share from each pay, not all at once. */
  shared: boolean
  /** Savings still to be put away this cycle, from goals and savings categories. */
  toSave: Cents
  /** Free to spend between now and payday, after bills and savings. */
  left: Cents
  /** Today's share of what's left, before anything spent today. */
  allowance: Cents
  spentToday: Cents
  /** What can still be spent today. Negative if today has gone over. */
  todayLeft: Cents
  /** The flexible budget for the whole cycle. */
  flexBudget: Cents
  /** Average flexible spend per day so far. */
  pace: Cents
  /** Money left at payday if spending carries on at this pace. */
  forecast: Cents
  categories: CategoryStatus[]
}

const txnsIn = (txns: Txn[], c: Cycle) => txns.filter((t) => inCycle(t.date, c))

/** Ids of the categories that hold savings. */
export const savingsIds = (categories: Category[]) => new Set(categories.filter((c) => c.group === 'savings').map((c) => c.id))

/** Money moved into a savings category by hand. A savings debit order stays a debit order. */
const intoSavings = (ids: Set<string>) => (t: Txn) => t.kind === 'spend' && !t.billId && ids.has(t.categoryId ?? '')

export function billsIn(bills: Bill[], txns: Txn[], c: Cycle): BillDue[] {
  return bills
    .flatMap((bill) => {
      const paid = txns.filter((t) => t.billId === bill.id && inCycle(t.date, c)).length
      return datesIn(bill.day, c).map((date, i) => ({ bill, date, paid: i < paid }))
    })
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}

export function summarise(state: State, today: Day): Summary {
  const { settings, categories, goals } = state
  const cycle = cycleAt(today, settings)
  const txns = txnsIn(state.txns, cycle)
  const saving = savingsIds(categories)
  const isSaving = intoSavings(saving)
  const all = txns.filter((t) => t.kind === 'spend')
  const spend = all.filter((t) => !isSaving(t))
  const flex = spend.filter((t) => !t.billId)

  const shared = periodOf(settings) > 0
  const received = sum(
    txns.filter((t) => t.kind === 'income'),
    (t) => t.amount,
  )
  const income = Math.max(settings.income, received)
  // With a share put away each pay, debit orders are paid from that pot, not from this pay.
  const spent = shared ? sum(flex, (t) => t.amount) : sum(spend, (t) => t.amount)
  const flexSpent = sum(flex, (t) => t.amount)
  const saved = sum(
    txns.filter((t) => t.kind === 'save' || isSaving(t)),
    (t) => t.amount,
  )

  const bills = billsIn(state.bills, state.txns, cycle)
  const committed = shared
    ? sum(state.bills, (b) => shareOf(b.amount, settings))
    : sum(
        bills.filter((b) => !b.paid),
        (b) => b.bill.amount,
      )
  const billsFor = (id: string) =>
    shared
      ? sum(
          state.bills.filter((b) => b.categoryId === id),
          (b) => shareOf(b.amount, settings),
        )
      : sum(
          bills.filter((b) => b.bill.categoryId === id),
          (b) => b.bill.amount,
        )
  const savePlan =
    sum(activeGoals(goals, state.txns), (g) => g.monthly) +
    sum(
      categories.filter((c) => saving.has(c.id)),
      (c) => Math.max(0, c.plan - billsFor(c.id)),
    )
  const toSave = Math.max(0, savePlan - saved)

  const left = income - spent - saved - committed - toSave
  const daysLeft = daysBetween(today, cycle.end) + 1
  const daysIn = cycle.length - daysLeft + 1
  const spentToday = sum(
    flex.filter((t) => t.date === today),
    (t) => t.amount,
  )
  const allowance = Math.max(0, Math.floor((left + spentToday) / daysLeft / 100) * 100)
  const todayLeft = allowance - spentToday

  const billTotal = shared ? committed : sum(bills, (b) => b.bill.amount)
  const flexBudget = income - billTotal - Math.max(savePlan, saved)
  const pace = daysIn > 0 ? Math.round(flexSpent / daysIn) : 0
  // Today is part-way through, so the days still to come after today carry the pace.
  const forecast = left - pace * (daysLeft - 1) - Math.max(0, pace - spentToday)

  const statuses = categories.map((category) => {
    const s = shared
      ? sum(
          all.filter((t) => !t.billId && t.categoryId === category.id),
          (t) => t.amount,
        ) +
        sum(
          state.bills.filter((b) => b.categoryId === category.id),
          (b) => shareOf(b.amount, settings),
        )
      : sum(
          all.filter((t) => t.categoryId === category.id),
          (t) => t.amount,
        )
    return { category, spent: s, expected: Math.round((category.plan * daysIn) / cycle.length), left: category.plan - s }
  })

  return {
    cycle,
    today,
    daysLeft,
    daysIn,
    income,
    received,
    spent,
    flexSpent,
    saved,
    bills,
    committed,
    shared,
    toSave,
    left,
    allowance,
    spentToday,
    todayLeft,
    flexBudget,
    pace,
    forecast,
    categories: statuses,
  }
}

/** Day-by-day running total of flexible spending, for the pace chart. */
export function dailySpend(state: State, cycle: Cycle, upTo: Day): Cents[] {
  const saving = savingsIds(state.categories)
  const flex = state.txns.filter((t) => t.kind === 'spend' && !t.billId && !saving.has(t.categoryId ?? '') && inCycle(t.date, cycle))
  const out: Cents[] = []
  let run = 0
  for (let day = cycle.start; day <= cycle.end && day <= upTo; day = addDays(day, 1)) {
    run += sum(
      flex.filter((t) => t.date === day),
      (t) => t.amount,
    )
    out.push(run)
  }
  return out
}

export interface CycleTotal {
  cycle: Cycle
  income: Cents
  spent: Cents
  saved: Cents
}

/** The last few cycles, oldest first, for the history chart. */
export function history(state: State, today: Day, count = 6): CycleTotal[] {
  const now = cycleAt(today, state.settings)
  const out: CycleTotal[] = []
  for (let i = count - 1; i >= 0; i--) {
    const cycle = cycleByIndex(now.index - i, state.settings)
    const txns = txnsIn(state.txns, cycle)
    const isSaving = intoSavings(savingsIds(state.categories))
    out.push({
      cycle,
      income: sum(
        txns.filter((t) => t.kind === 'income'),
        (t) => t.amount,
      ),
      spent: sum(
        txns.filter((t) => t.kind === 'spend' && !isSaving(t)),
        (t) => t.amount,
      ),
      saved: sum(
        txns.filter((t) => t.kind === 'save' || isSaving(t)),
        (t) => t.amount,
      ),
    })
  }
  return out
}

/* ---------- Goals ---------- */

export const goalSaved = (goal: Goal, txns: Txn[]) =>
  sum(
    txns.filter((t) => t.kind === 'save' && t.goalId === goal.id),
    (t) => t.amount,
  )

export const activeGoals = (goals: Goal[], txns: Txn[]) => goals.filter((g) => goalSaved(g, txns) < g.target)

export interface GoalStatus {
  goal: Goal
  saved: Cents
  remaining: Cents
  /** What it takes per payday to make the deadline. */
  needed?: Cents
  /** The payday the goal is reached at the monthly amount, if it is set. */
  eta?: Day
  /** Paydays from now until it's reached. */
  paydays?: number
  onTrack?: boolean
  done: boolean
}

export function goalStatus(goal: Goal, state: State, today: Day): GoalStatus {
  const saved = goalSaved(goal, state.txns)
  const remaining = Math.max(0, goal.target - saved)
  const out: GoalStatus = { goal, saved, remaining, done: remaining === 0 }
  if (out.done) return out
  const now = cycleAt(today, state.settings)
  // This cycle's deposit counts if it has been made; otherwise the next one is on this payday.
  const thisCycle = sum(
    state.txns.filter((t) => t.kind === 'save' && t.goalId === goal.id && inCycle(t.date, now)),
    (t) => t.amount,
  )
  const owedNow = Math.max(0, goal.monthly - thisCycle)
  if (goal.monthly > 0) {
    let left = remaining - owedNow
    let k = 0
    while (left > 0 && k < 600) {
      k++
      left -= goal.monthly
    }
    out.paydays = k
    out.eta = k === 0 ? now.end : cycleByIndex(now.index + k, state.settings).start
  }
  if (goal.deadline) {
    // Paydays still to come before the deadline; this one only if nothing has gone in yet.
    let count = 0
    for (let k = thisCycle > 0 ? 1 : 0; k < 600; k++) {
      const c = cycleByIndex(now.index + k, state.settings)
      if (c.start > goal.deadline) break
      count++
    }
    out.needed = Math.ceil(remaining / Math.max(1, count) / 100) * 100
    out.onTrack = goal.monthly >= out.needed
  }
  return out
}

/* ---------- Can I afford it? ---------- */

export interface Afford {
  price: Cents
  fits: boolean
  /** How many days of allowance it takes. */
  days: number
  /** The daily allowance after buying it, from today to payday. */
  newAllowance: Cents
  /** If it doesn't fit, how much it's short by. */
  short: Cents
  /** A goal that could cover it, and how many days later the goal would be reached. */
  fromGoal?: { goal: Goal; delayDays: number }
}

export function canAfford(price: Cents, s: Summary, state: State): Afford {
  const after = s.left - price
  const fits = after >= 0
  const days = s.allowance > 0 ? price / s.allowance : Infinity
  const newAllowance = Math.max(0, Math.floor((after + s.spentToday) / s.daysLeft / 100) * 100)
  const out: Afford = { price, fits, days, newAllowance, short: fits ? 0 : -after }
  if (!fits) {
    const options = state.goals
      .map((g) => ({ goal: g, saved: goalSaved(g, state.txns) }))
      .filter((g) => g.saved >= price && g.goal.monthly > 0)
      .sort((a, b) => b.saved - a.saved)
    const pick = options[0]
    if (pick) {
      const perDay = pick.goal.monthly / s.cycle.length
      out.fromGoal = { goal: pick.goal, delayDays: Math.ceil(price / perDay) }
    }
  }
  return out
}

export const goalById = (state: State, id?: string) => state.goals.find((g) => g.id === id)
export const categoryById = (state: State, id?: string) => state.categories.find((c) => c.id === id)
