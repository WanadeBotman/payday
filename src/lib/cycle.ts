import { addDays, type Day, daysBetween, fromDay, toDay } from './dates.ts'
import { holidayOn } from './holidays.ts'

/**
 * Pay cycles. The budget runs from one payday to the day before the next, the way people
 * actually live: a salary on the 25th covers the 25th to the 24th, a weekly wage on a
 * Friday covers Friday to Thursday.
 */
export type Frequency = 'monthly' | 'fortnightly' | 'weekly'

export interface PaySettings {
  /** How often pay comes. Unset means monthly. */
  frequency?: Frequency
  /** For weekly and fortnightly pay: any one payday, which fixes the weekday and the rhythm. */
  anchor?: Day
  /** Day of the month, or 'last' for the last working day. */
  payday: number | 'last'
  /** If payday lands on a weekend or public holiday, pay comes on the working day before. */
  weekendEarly: boolean
  /** Many employers pay early in December. The day it comes, or unset for the usual day. */
  december?: number | null
}

export interface Cycle {
  /** Months since year 0, or pay periods since the anchor, so cycles can be counted and compared. */
  index: number
  start: Day
  end: Day
  /** The payday that ends this cycle. */
  next: Day
  /** Length in days. */
  length: number
}

const isWeekend = (d: Date) => d.getDay() === 0 || d.getDay() === 6
const isOff = (d: Date) => isWeekend(d) || !!holidayOn(toDay(d))

/** Days between paydays for weekly and fortnightly pay; 0 for monthly. */
export const periodOf = (s: PaySettings) => (s.frequency === 'weekly' ? 7 : s.frequency === 'fortnightly' ? 14 : 0)

/** The anchor payday, falling back to a Friday so a half-set setting still works. */
const anchorOf = (s: PaySettings): Day => s.anchor ?? '2026-01-02'

/** Pay cycles in a year: 12, 26 or 52. */
export const cyclesPerYear = (s: PaySettings) => (periodOf(s) ? Math.round(364 / periodOf(s)) : 12)

/** The day pay is due before any move for weekends and holidays. */
function nominal(index: number, s: PaySettings): Date {
  const period = periodOf(s)
  if (period) return fromDay(addDays(anchorOf(s), index * period))
  const y = Math.floor(index / 12)
  const m = index - y * 12
  const dim = new Date(y, m + 1, 0).getDate()
  const day = m === 11 && s.december && !periodOf(s) ? s.december : s.payday === 'last' ? dim : s.payday
  return new Date(y, m, Math.min(day, dim))
}

/** The payday for a month, as a month index (year * 12 + month). */
export function paydayOf(index: number, s: PaySettings): Day {
  const d = nominal(index, s)
  if (s.payday === 'last' || s.weekendEarly) while (isOff(d)) d.setDate(d.getDate() - 1)
  return toDay(d)
}

/** Why a payday comes earlier than its usual date: "Christmas Day", "a Sunday". */
export function earlyBecause(index: number, s: PaySettings): string | null {
  const d = nominal(index, s)
  const day = toDay(d)
  if (day === paydayOf(index, s)) return null
  return holidayOn(day) ?? (d.getDay() === 0 ? 'a Sunday' : 'a Saturday')
}

export function cycleByIndex(index: number, s: PaySettings): Cycle {
  const start = paydayOf(index, s)
  const next = paydayOf(index + 1, s)
  const end = addDays(next, -1)
  const length = Math.round((fromDay(next).getTime() - fromDay(start).getTime()) / 86_400_000)
  return { index, start, end, next, length }
}

/** The cycle a given day falls in. */
export function cycleAt(day: Day, s: PaySettings): Cycle {
  const d = fromDay(day)
  const period = periodOf(s)
  let k = period ? Math.floor(daysBetween(anchorOf(s), day) / period) : d.getFullYear() * 12 + d.getMonth()
  // A weekend or holiday shift can move a payday into the month before, so step until the day fits.
  while (day < paydayOf(k, s)) k--
  while (day >= paydayOf(k + 1, s)) k++
  return cycleByIndex(k, s)
}

export const inCycle = (day: Day, c: Cycle) => day >= c.start && day <= c.end

/**
 * The dates a monthly item (a debit order on the 1st, say) goes off within a cycle.
 * A day past the end of a short month falls on its last day. Most cycles hold one; a
 * long one, like December pay that comes early, can hold two.
 */
export function datesIn(dayOfMonth: number, c: Cycle): Day[] {
  const out: Day[] = []
  for (let day = c.start; day <= c.end; day = addDays(day, 1)) {
    const d = fromDay(day)
    const dim = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
    if (d.getDate() === Math.min(dayOfMonth, dim)) out.push(day)
  }
  return out
}

/** The first date a monthly item goes off within a cycle. */
export const dueIn = (dayOfMonth: number, c: Cycle): Day | undefined => datesIn(dayOfMonth, c)[0]

/**
 * With weekly or fortnightly pay, a monthly debit order can't come out of the one pay it
 * lands in. Each pay puts away its share instead: 12 months of it spread over the year's
 * paydays, rounded to the rand. Monthly pay sets the whole amount aside.
 */
export const shareOf = (monthly: number, s: PaySettings) => (periodOf(s) ? Math.round((monthly * 12) / cyclesPerYear(s) / 100) * 100 : monthly)

/** The next date with a weekday, today included: 5 is Friday. */
export function nextWeekday(from: Day, weekday: number): Day {
  const d = fromDay(from)
  return addDays(from, (weekday - d.getDay() + 7) % 7)
}

/** Days of the week people are paid on, for weekly pay. */
export const PAY_WEEKDAYS: [number, string][] = [
  [1, 'Monday'],
  [2, 'Tuesday'],
  [3, 'Wednesday'],
  [4, 'Thursday'],
  [5, 'Friday'],
  [6, 'Saturday'],
]
