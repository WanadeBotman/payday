import { type Cycle, cycleAt, cycleByIndex, cyclesPerYear, inCycle } from './cycle.ts'
import { addDays, type Day, daysBetween, fromDay, shortDate } from './dates.ts'
import { goalSaved, summarise } from './insights.ts'
import { type Cents, randWhole, sum } from './money.ts'
import type { Category, State, Txn } from './types.ts'

/**
 * Insights: one pay cycle taken apart. Where the money went, how it compares with the
 * cycle before at the same point, a health score that shows its working, and the few
 * things in the numbers worth knowing.
 */

export interface CategoryLine {
  category: Category
  spent: Cents
  /** The cycle before, up to the same day of the cycle, so a part cycle compares fairly. */
  before: Cents
  plan: Cents
}

export interface Place {
  name: string
  total: Cents
  count: number
}

export interface CycleReport {
  cycle: Cycle
  /** True while the cycle is still running. */
  current: boolean
  /** Days covered so far: the whole cycle once it is over. */
  days: number
  income: Cents
  /** Everything out: debit orders and everyday spending. */
  spent: Cents
  /** Debit orders paid. */
  fixed: Cents
  /** Everyday spending, split by the category's kind. */
  needs: Cents
  wants: Cents
  saved: Cents
  /** Everyday spending a day. */
  perDay: Cents
  categories: CategoryLine[]
  /** Everyday spending by weekday, Sunday first: the average on each such day. */
  weekday: Cents[]
  places: Place[]
  biggest: Txn[]
  /** Everyday spends under R100. */
  small: { count: number; total: Cents }
}

const flexible = (t: Txn) => t.kind === 'spend' && !t.billId

/** Shops and notes are grouped by name, so "woolies" and "Woolies " count as one place. */
const placeKey = (note: string) => note.trim().toLowerCase().replace(/\s+/g, ' ')

export function cycleReport(state: State, index: number, today: Day): CycleReport {
  const cycle = cycleByIndex(index, state.settings)
  const current = inCycle(today, cycle)
  const last = current ? today : cycle.end
  const days = Math.max(1, daysBetween(cycle.start, last) + 1)
  const txns = state.txns.filter((t) => t.date <= last && inCycle(t.date, cycle))
  const groupOf = new Map(state.categories.map((c) => [c.id, c.group]))
  // Money into a savings category is saved, not spent, whether by debit order or by hand.
  const toSavings = (t: Txn) => t.kind === 'spend' && groupOf.get(t.categoryId ?? '') === 'savings'
  const flex = txns.filter((t) => flexible(t) && !toSavings(t))

  // The cycle before, up to the same day count.
  const prev = cycleByIndex(index - 1, state.settings)
  const prevLast = addDays(prev.start, days - 1)
  const prevTxns = state.txns.filter((t) => t.kind === 'spend' && inCycle(t.date, prev) && (current ? t.date <= prevLast : true))

  // Savings categories count towards what was saved, so they stay out of the spending lists.
  const categories = state.categories
    .filter((c) => c.group !== 'savings')
    .map((category) => ({
      category,
      spent: sum(
        txns.filter((t) => t.kind === 'spend' && t.categoryId === category.id),
        (t) => t.amount,
      ),
      before: sum(
        prevTxns.filter((t) => t.categoryId === category.id),
        (t) => t.amount,
      ),
      plan: category.plan,
    }))
    .filter((l) => l.spent > 0 || l.before > 0)
    .sort((a, b) => b.spent - a.spent)

  const weekday = Array.from({ length: 7 }, () => 0)
  const seen = Array.from({ length: 7 }, () => 0)
  for (let d = cycle.start; d <= last; d = addDays(d, 1)) seen[fromDay(d).getDay()]++
  for (const t of flex) weekday[fromDay(t.date).getDay()] += t.amount
  for (let i = 0; i < 7; i++) weekday[i] = seen[i] ? Math.round(weekday[i] / seen[i]) : 0

  const byPlace = new Map<string, Place>()
  for (const t of flex) {
    const key = placeKey(t.note)
    if (!key) continue
    const p = byPlace.get(key) ?? { name: t.note.trim(), total: 0, count: 0 }
    p.total += t.amount
    p.count++
    byPlace.set(key, p)
  }

  const smallOnes = flex.filter((t) => t.amount < 10_000)
  const flexTotal = sum(flex, (t) => t.amount)
  return {
    cycle,
    current,
    days,
    income: sum(
      txns.filter((t) => t.kind === 'income'),
      (t) => t.amount,
    ),
    spent: sum(
      txns.filter((t) => t.kind === 'spend' && !toSavings(t)),
      (t) => t.amount,
    ),
    fixed: sum(
      txns.filter((t) => t.kind === 'spend' && t.billId && !toSavings(t)),
      (t) => t.amount,
    ),
    needs: sum(
      flex.filter((t) => groupOf.get(t.categoryId ?? '') === 'needs'),
      (t) => t.amount,
    ),
    wants: sum(
      flex.filter((t) => groupOf.get(t.categoryId ?? '') !== 'needs'),
      (t) => t.amount,
    ),
    saved: sum(
      txns.filter((t) => t.kind === 'save' || toSavings(t)),
      (t) => t.amount,
    ),
    perDay: Math.round(flexTotal / days),
    categories,
    weekday,
    places: [...byPlace.values()].sort((a, b) => b.total - a.total).slice(0, 5),
    biggest: [...flex].sort((a, b) => b.amount - a.amount).slice(0, 5),
    small: { count: smallOnes.length, total: sum(smallOnes, (t) => t.amount) },
  }
}

/** The last few cycles, oldest first, ending at `index`. */
export function reports(state: State, index: number, today: Day, count = 6): CycleReport[] {
  return Array.from({ length: count }, (_, k) => cycleReport(state, index - (count - 1 - k), today))
}

/* ---------- Health ---------- */

export interface Factor {
  key: 'savings' | 'pace' | 'budgets' | 'fixed' | 'cushion'
  label: string
  detail: string
  points: number
  max: number
}

export interface Health {
  score: number
  grade: 'Strong' | 'Steady' | 'Stretched' | 'Under strain'
  factors: Factor[]
}

const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n))
const pct = (n: number) => `${Math.round(n * 100)}%`

/**
 * A score out of 100 from five things a planner would look at. Each one says what it
 * measured and what full marks takes, so the number can be checked and acted on.
 */
export function health(state: State, r: CycleReport, today: Day): Health {
  const pay = r.income || state.settings.income
  const perYear = cyclesPerYear(state.settings)
  const factors: Factor[] = []

  // Savings rate: 20% of pay earns full marks.
  const rate = pay > 0 ? r.saved / pay : 0
  factors.push({
    key: 'savings',
    label: 'Saving',
    detail: rate > 0 ? `${pct(rate)} of pay put away. 20% earns full marks` : 'Nothing put away yet. 20% of pay earns full marks',
    points: Math.round(25 * clamp(rate / 0.2)),
    max: 25,
  })

  // Pace: everyday spending against what pay leaves for it, carried to the end of the cycle.
  const saving = new Set(state.categories.filter((c) => c.group === 'savings').map((c) => c.id))
  const room =
    pay -
    r.saved -
    sum(
      state.bills.filter((b) => !saving.has(b.categoryId)),
      (b) => b.amount,
    ) *
      (12 / perYear)
  const flex = r.needs + r.wants
  const projected = r.current ? flex + r.perDay * (r.cycle.length - r.days) : flex
  let paceDetail: string
  let pacePoints: number
  if (r.current) {
    const s = summarise(state, today)
    const short = -s.forecast
    pacePoints = s.forecast >= 0 ? 25 : Math.round(25 * clamp(1 - short / Math.max(1, s.flexBudget) / 0.4))
    paceDetail = s.forecast >= 0 ? `On course to end with ${randWhole(s.forecast)} to spare` : `On course to run ${randWhole(short)} short by payday`
  } else {
    const over = projected - room
    pacePoints = over <= 0 ? 25 : Math.round(25 * clamp(1 - over / Math.max(1, room) / 0.4))
    paceDetail = over <= 0 ? `Ended with ${randWhole(-over)} of everyday money unspent` : `Everyday spending went ${randWhole(over)} past what pay left for it`
  }
  factors.push({ key: 'pace', label: 'Spending pace', detail: paceDetail, points: pacePoints, max: 25 })

  // Budgets kept: categories with a budget that are at or under it, or under pace mid-cycle.
  const share = r.current ? r.days / r.cycle.length : 1
  const planned = state.categories.filter((c) => c.plan > 0 && c.group !== 'savings')
  const kept = planned.filter((c) => {
    const spent = r.categories.find((l) => l.category.id === c.id)?.spent ?? 0
    return spent <= c.plan * share + c.plan * 0.05
  })
  factors.push({
    key: 'budgets',
    label: 'Budgets kept',
    detail: planned.length ? `${kept.length} of ${planned.length} categories ${r.current ? 'on pace' : 'within budget'}` : 'No budgets set yet',
    points: planned.length ? Math.round((20 * kept.length) / planned.length) : 0,
    max: 20,
  })

  // Fixed costs: debit orders under half of pay earn full marks, 70% or more earns none.
  const fixedShare =
    pay > 0
      ? (sum(
          state.bills.filter((b) => !saving.has(b.categoryId)),
          (b) => b.amount,
        ) *
          (12 / perYear)) /
        pay
      : 0
  factors.push({
    key: 'fixed',
    label: 'Fixed costs',
    detail: `Debit orders take ${pct(fixedShare)} of pay. Under 50% earns full marks`,
    points: Math.round(15 * clamp((0.7 - fixedShare) / 0.2)),
    max: 15,
  })

  // Cushion: money in goals against a month of spending. Three months earns full marks.
  const put = sum(state.goals, (g) =>
    goalSaved(
      g,
      state.txns.filter((t) => t.date <= (r.current ? today : r.cycle.end)),
    ),
  )
  const monthSpend = Math.max(1, ((r.spent / r.days) * 365) / 12)
  const months = put / monthSpend
  factors.push({
    key: 'cushion',
    label: 'Savings cushion',
    detail: `${months < 0.1 ? 'Less than a tenth of a month' : `${months.toFixed(1)} months`} of spending put away. Three earns full marks`,
    points: Math.round(15 * clamp(months / 3)),
    max: 15,
  })

  const score = sum(factors, (f) => f.points)
  const grade = score >= 80 ? 'Strong' : score >= 60 ? 'Steady' : score >= 40 ? 'Stretched' : 'Under strain'
  return { score, grade, factors }
}

/* ---------- Worth knowing ---------- */

export interface Note {
  tone: 'good' | 'bad' | 'plain'
  text: string
}

/** The few things in a cycle's numbers worth a sentence, most useful first. */
export function notes(state: State, r: CycleReport, today: Day): Note[] {
  const out: Note[] = []
  const since = r.current ? 'the same point last cycle' : 'the cycle before'

  // The category that moved most against the cycle before.
  const moved = r.categories
    .filter((l) => l.before >= 20_000 && l.spent > 0 && !state.bills.some((b) => b.categoryId === l.category.id && b.amount >= l.spent * 0.8))
    .map((l) => ({ l, change: (l.spent - l.before) / l.before }))
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))[0]
  if (moved && Math.abs(moved.change) >= 0.15) {
    const up = moved.change > 0
    out.push({
      tone: up ? 'bad' : 'good',
      text: `${moved.l.category.name} is ${up ? 'up' : 'down'} ${pct(Math.abs(moved.change))} on ${since}: ${randWhole(moved.l.spent)} against ${randWhole(moved.l.before)}`,
    })
  }

  if (r.current) {
    const s = summarise(state, today)
    out.push(
      s.forecast >= 0
        ? { tone: 'good', text: `At this pace you'll reach payday with ${randWhole(s.forecast)} to spare` }
        : { tone: 'bad', text: `At this pace you'll run ${randWhole(-s.forecast)} short before payday. ${randWhole(Math.max(0, s.allowance))} a day keeps you on track` },
    )
  }

  const top = r.places[0]
  if (top && top.count >= 2) {
    out.push({ tone: 'plain', text: `${top.name} is where you spend most: ${randWhole(top.total)} over ${top.count} visits, about ${randWhole(top.total / top.count)} a time` })
  }

  const flex = r.needs + r.wants
  const weekendDays = r.weekday[0] + r.weekday[6]
  const weekTotal = sum(r.weekday, (v) => v)
  if (flex > 0 && weekTotal > 0) {
    // Share of a typical week's everyday spending that lands on Saturday and Sunday.
    const weekendShare = weekendDays / weekTotal
    if (weekendShare >= 0.36) out.push({ tone: 'plain', text: `Weekends take ${pct(weekendShare)} of a typical week's spending, over 2 days out of 7` })
  }

  if (r.small.count >= 8) {
    out.push({ tone: 'plain', text: `${r.small.count} small buys under R100 add up to ${randWhole(r.small.total)} this cycle` })
  }

  const pay = r.income || state.settings.income
  if (pay > 0) {
    const rate = r.saved / pay
    out.push(
      rate >= 0.2
        ? { tone: 'good', text: `You put away ${randWhole(r.saved)}, ${pct(rate)} of pay. That's at or above the 20% guide` }
        : r.saved > 0
          ? { tone: 'plain', text: `You put away ${randWhole(r.saved)}, ${pct(rate)} of pay. Another ${randWhole(pay * 0.2 - r.saved)} would reach 20%` }
          : { tone: 'bad', text: 'Nothing has gone into savings this cycle yet' },
    )
  }

  return out.slice(0, 5)
}

/** "18 Dec to 24 Jan" */
export const cycleRange = (c: Cycle) => `${shortDate(c.start)} to ${shortDate(c.end)}`

/** Change as a share of the earlier figure, or null when there's nothing to compare with. */
export const change = (now: number, before: number) => (before > 0 ? (now - before) / before : null)

export const currentIndex = (state: State, today: Day) => cycleAt(today, state.settings).index
