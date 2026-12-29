import { addDays, type Day, fromDay, MONTH_SHORT, toDay } from './dates.ts'
import { fallbackFor } from './defaults.ts'
import { type Cents, parseRand } from './money.ts'
import type { Category, Goal, Txn } from './types.ts'

/**
 * Quick add: turns what people type into an entry.
 *   "coffee 45"                 R45 spent on Eating out, today
 *   "petrol 800 yesterday"      R800 on Transport, yesterday
 *   "+2500 freelance"           R2 500 received
 *   "salary 25k"                R25 000 received
 *   "save 500 holiday"          R500 into the Holiday goal
 *   "woolies 1 249,90 sat"      R1 249.90 on Groceries, last Saturday
 *   "taxi fare 50 bucks"        R50 on Transport, today
 *   "stokvel payout 6000"       R6 000 received
 */
export interface Parsed {
  kind: Txn['kind']
  amount: Cents | null
  date: Day
  note: string
  categoryId?: string
  goalId?: string
}

const INCOME = [
  'salary',
  'payday',
  'wages',
  'freelance',
  'refund',
  'bonus',
  'income',
  'sold',
  'commission',
  'tips',
  'interest',
  'side hustle',
  'sassa',
  'grant',
  'payout',
  'sars refund',
  'uif',
  'pension',
  '13th cheque',
  'overtime',
]
/** These mean money in only when nothing in the text is a thing to spend on: "paid rent" is spending. */
const WEAK_INCOME = ['pay', 'paid', 'received', 'got']
const SAVE = ['save', 'saved', 'saving', 'put away', 'stash']
const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
const MONTHS = MONTH_SHORT.map((m) => m.toLowerCase())

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const has = (text: string, phrase: string) => new RegExp(`(^|[^a-z])${escape(phrase)}([^a-z]|$)`).test(text)

/** Pulls a date phrase out of the text. Dates are never in the future: "mon" means the last Monday. */
function takeDate(text: string, now: Day): { date: Day; rest: string } {
  const rules: [RegExp, (m: RegExpMatchArray) => Day | null][] = [
    [/\btoday\b/, () => now],
    [/\byesterday\b|\byday\b/, () => addDays(now, -1)],
    [
      /\b(?:last\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tues|tue|wed|thurs|thur|thu|fri|sat)\b/,
      (m) => {
        const want = WEEKDAYS.indexOf(m[1].slice(0, 3))
        const back = (fromDay(now).getDay() - want + 7) % 7
        return addDays(now, -back)
      },
    ],
    [
      /\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\b/,
      (m) => monthDay(Number(m[1]), MONTHS.indexOf(m[2].slice(0, 3)), now),
    ],
    [
      /\b(jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\s+(\d{1,2})(?:st|nd|rd|th)?\b/,
      (m) => monthDay(Number(m[2]), MONTHS.indexOf(m[1].slice(0, 3)), now),
    ],
    [/\b(?:on\s+)?(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)\b/, (m) => dayOfMonth(Number(m[1]), now)],
  ]
  for (const [re, f] of rules) {
    const m = text.match(re)
    if (!m) continue
    const date = f(m)
    if (!date) continue
    return { date, rest: (text.slice(0, m.index) + ' ' + text.slice(m.index! + m[0].length)).replace(/\s+/g, ' ').trim() }
  }
  return { date: now, rest: text }
}

/** "3 Jan": this year's, unless that is still ahead, then last year's. */
function monthDay(d: number, m: number, now: Day): Day | null {
  if (d < 1 || d > 31) return null
  const n = fromDay(now)
  let date = new Date(n.getFullYear(), m, d)
  if (date.getMonth() !== m) return null
  if (toDay(date) > now) date = new Date(n.getFullYear() - 1, m, d)
  return toDay(date)
}

/** "the 3rd": this month's, or last month's if the 3rd hasn't come yet. */
function dayOfMonth(d: number, now: Day): Day | null {
  if (d < 1 || d > 31) return null
  const n = fromDay(now)
  const date = new Date(n.getFullYear(), n.getMonth(), d)
  if (toDay(date) > now || date.getDate() !== d) {
    const prev = new Date(n.getFullYear(), n.getMonth() - 1, d)
    return prev.getDate() === d ? toDay(prev) : null
  }
  return toDay(date)
}

/** Finds the amount: "45", "R1 250", "1,250.50", "2.5k". */
function takeAmount(text: string): { amount: Cents | null; rest: string } {
  const re = /(^|[\s+])r?\s?(\d{1,3}(?:[ ,\u2009\u202f]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)(k)?(?=$|\s)/i
  const m = text.match(re)
  if (!m) return { amount: null, rest: text }
  const amount = parseRand(m[2] + (m[3] ?? ''))
  const at = m.index! + m[1].length
  return { amount, rest: (text.slice(0, at) + text.slice(m.index! + m[0].length)).replace(/\s+/g, ' ').trim() }
}

/** The category whose longest keyword or name appears in the text. */
export function guessCategory(text: string, categories: Category[]): string | undefined {
  let best: { id: string; len: number } | undefined
  for (const c of categories) {
    for (const k of [...c.keywords, c.name.toLowerCase()]) {
      if (k && has(text, k) && (!best || k.length > best.len)) best = { id: c.id, len: k.length }
    }
  }
  return best?.id
}

function guessGoal(text: string, goals: Goal[]): string | undefined {
  for (const g of goals) {
    const words = g.name
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 2)
    if (words.some((w) => has(text, w))) return g.id
  }
  return goals.length === 1 ? goals[0].id : undefined
}

export function parseEntry(input: string, categories: Category[], goals: Goal[], now: Day): Parsed {
  let text = input.toLowerCase().trim()
  let kind: Txn['kind'] = 'spend'
  if (text.startsWith('+')) {
    kind = 'income'
    text = text.slice(1).trim()
  } else if (SAVE.some((w) => has(text, w))) kind = 'save'
  else {
    // "pick n pay" is a shop, not pay: shop names that hold an income word don't count.
    let probe = text
    for (const c of categories) for (const k of c.keywords) if (k.includes(' ') && has(probe, k)) probe = probe.replace(k, ' ')
    if (INCOME.some((w) => has(probe, w))) kind = 'income'
    else if (WEAK_INCOME.some((w) => has(probe, w)) && !guessCategory(probe, categories)) kind = 'income'
  }

  const d = takeDate(text, now)
  const a = takeAmount(d.rest)
  // "50 bucks", "R50 rand": the currency words are only there to say it's money.
  const words = a.rest
    .replace(/(^|\s)(rand|bucks|zar|ront)(?=\s|$)/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^(on|for|at|-)\s+/, '')
    .trim()
  const note = words ? words[0].toUpperCase() + words.slice(1) : ''

  const out: Parsed = { kind, amount: a.amount, date: d.date, note }
  if (kind === 'spend') out.categoryId = guessCategory(words, categories) ?? (fallbackFor(categories) || undefined)
  if (kind === 'save') {
    out.goalId = guessGoal(words, goals)
    out.note = note.replace(/^(save|saved|saving|put away|stash)\s*(to|for|into)?\s*/i, '')
    if (out.note) out.note = out.note[0].toUpperCase() + out.note.slice(1)
  }
  return out
}
