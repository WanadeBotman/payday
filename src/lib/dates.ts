/** Dates are stored as local calendar days, 'YYYY-MM-DD', so a purchase never moves a day with time zones. */

export type Day = string

const pad = (n: number) => String(n).padStart(2, '0')

export const toDay = (d: Date): Day => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export function fromDay(day: Day): Date {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const today = (): Day => toDay(new Date())

export function addDays(day: Day, n: number): Day {
  const d = fromDay(day)
  d.setDate(d.getDate() + n)
  return toDay(d)
}

/** Whole days from a to b: 0 for the same day, 1 for the next. */
export function daysBetween(a: Day, b: Day): number {
  return Math.round((fromDay(b).getTime() - fromDay(a).getTime()) / 86_400_000)
}

export const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const DAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "25 Dec" */
export function shortDate(day: Day): string {
  const d = fromDay(day)
  return `${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`
}

/** "Thu 25 Dec" */
export function dayDate(day: Day): string {
  return `${DAY_SHORT[fromDay(day).getDay()]} ${shortDate(day)}`
}

/** "Today", "Yesterday", or "Thursday 25 December" style for list headings. */
export function relativeDay(day: Day, now: Day = today()): string {
  const diff = daysBetween(day, now)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Yesterday'
  if (diff === -1) return 'Tomorrow'
  const d = fromDay(day)
  const sameYear = d.getFullYear() === fromDay(now).getFullYear()
  return `${DAY_LONG[d.getDay()]} ${shortDate(day)}${sameYear ? '' : ` ${d.getFullYear()}`}`
}
