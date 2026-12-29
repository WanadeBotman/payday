import { addDays, type Day, toDay } from './dates.ts'

/**
 * South African public holidays, from the Public Holidays Act: ten fixed dates, a
 * Sunday holiday moves to the Monday, plus Good Friday and Family Day around Easter.
 * Employers pay on the working day before a payday that lands on one of these.
 */
const FIXED: [number, number, string][] = [
  [0, 1, "New Year's Day"],
  [2, 21, 'Human Rights Day'],
  [3, 27, 'Freedom Day'],
  [4, 1, "Workers' Day"],
  [5, 16, 'Youth Day'],
  [7, 9, "National Women's Day"],
  [8, 24, 'Heritage Day'],
  [11, 16, 'Day of Reconciliation'],
  [11, 25, 'Christmas Day'],
  [11, 26, 'Day of Goodwill'],
]

/** Easter Sunday, by the anonymous Gregorian algorithm. */
function easter(y: number): Date {
  const a = y % 19
  const b = Math.floor(y / 100)
  const c = y % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(y, month - 1, day)
}

const cache = new Map<number, Map<Day, string>>()

export function holidaysOf(year: number): Map<Day, string> {
  let out = cache.get(year)
  if (out) return out
  out = new Map()
  for (const [m, d, name] of FIXED) out.set(toDay(new Date(year, m, d)), name)
  // A Sunday holiday moves to the Monday, or the next free day if the Monday is one too.
  for (const [m, d, name] of FIXED) {
    const date = new Date(year, m, d)
    if (date.getDay() !== 0) continue
    let next = addDays(toDay(date), 1)
    while (out.has(next)) next = addDays(next, 1)
    out.set(next, `${name} (observed)`)
  }
  const sunday = toDay(easter(year))
  out.set(addDays(sunday, -2), 'Good Friday')
  out.set(addDays(sunday, 1), 'Family Day')
  cache.set(year, out)
  return out
}

/** The holiday on a day, if there is one. */
export const holidayOn = (day: Day): string | undefined => holidaysOf(Number(day.slice(0, 4))).get(day)
