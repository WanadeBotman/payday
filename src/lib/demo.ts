import { cycleAt, cycleByIndex, datesIn } from './cycle.ts'
import { addDays, type Day } from './dates.ts'
import { startingCategories } from './defaults.ts'
import type { Bill, Goal, State, Txn } from './types.ts'

/**
 * Sample data for trying the app: six months of a believable Joburg budget, paid on
 * the 25th, with December pay coming early on the 18th.
 * Random but repeatable, so the demo looks the same every time it loads.
 */
export function demoState(today: Day): State {
  let seed = 7
  const rnd = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const pick = <T>(a: T[]) => a[Math.floor(rnd() * a.length)]
  const settings = { payday: 25 as const, weekendEarly: true, december: 18, income: 2_850_000, theme: 'system' as const, onboarded: true, sample: true }
  const categories = startingCategories(settings.income)
  const plan: Record<string, number> = {
    home: 850_000,
    groceries: 380_000,
    transport: 220_000,
    utilities: 120_000,
    phone: 59_900,
    health: 165_000,
    debt: 120_000,
    eating: 120_000,
    fun: 45_000,
    shopping: 90_000,
    care: 50_000,
    kids: 0,
    family: 150_000,
    other: 50_000,
    savings: 100_000,
  }
  for (const c of categories) c.plan = plan[c.id] ?? c.plan

  const bills: Bill[] = [
    { id: 'b-rent', name: 'Rent', amount: 850_000, day: 1, categoryId: 'home' },
    { id: 'b-med', name: 'Medical aid', amount: 165_000, day: 1, categoryId: 'health' },
    { id: 'b-phone', name: 'Phone contract', amount: 59_900, day: 3, categoryId: 'phone' },
    { id: 'b-card', name: 'Credit card', amount: 120_000, day: 5, categoryId: 'debt' },
    { id: 'b-net', name: 'Netflix and Spotify', amount: 26_900, day: 12, categoryId: 'fun' },
    { id: 'b-gym', name: 'Gym', amount: 49_900, day: 15, categoryId: 'care' },
    { id: 'b-tfsa', name: 'Tax-free savings', amount: 100_000, day: 26, categoryId: 'savings' },
  ]

  const goals: Goal[] = [
    { id: 'g-emergency', name: 'Emergency fund', target: 3_000_000, monthly: 150_000, createdAt: addDays(today, -95) },
    { id: 'g-cape', name: 'Cape Town in April', target: 1_200_000, monthly: 100_000, deadline: addDays(today, 110), createdAt: addDays(today, -70) },
    { id: 'g-laptop', name: 'New laptop', target: 1_800_000, monthly: 50_000, createdAt: addDays(today, -40) },
  ]

  const now = cycleAt(today, settings)
  const txns: Txn[] = []
  let n = 0
  const add = (t: Omit<Txn, 'id'>) => txns.push({ id: `d${n++}`, ...t })
  const daily: [string, string[], number, number, number][] = [
    // category, notes, min, max (rand), chance per day
    ['groceries', ['Checkers', 'Woolies', 'Pick n Pay', 'Spar'], 90, 650, 0.32],
    ['transport', ['Petrol', 'Uber', 'Bolt', 'Parking', 'Gautrain'], 40, 750, 0.3],
    ['eating', ['Coffee', 'Lunch', "Nando's", 'KFC', 'Mr D', 'Kota'], 35, 320, 0.4],
    ['utilities', ['Prepaid electricity', 'Water'], 300, 600, 0.05],
    ['shopping', ['Takealot', 'Mr Price', 'Clothes'], 150, 900, 0.06],
    ['family', ['Sent to mom', 'Church', 'Gift'], 200, 800, 0.05],
    ['care', ['Haircut', 'Toiletries'], 80, 250, 0.05],
    ['other', ['Cash', 'Car wash'], 50, 300, 0.04],
  ]

  for (let k = 5; k >= 0; k--) {
    const c = cycleByIndex(now.index - k, settings)
    const last = k === 0 ? today : c.end
    add({ kind: 'income', amount: settings.income, date: c.start, note: 'Salary' })
    const side = addDays(c.start, 9)
    if (rnd() > 0.5 && side <= last) add({ kind: 'income', amount: 180_000 + Math.round(rnd() * 20) * 10_000, date: side, note: 'Freelance design job' })
    for (const g of goals) if (g.createdAt <= c.start || k < 2) add({ kind: 'save', amount: g.monthly, date: c.start, note: '', goalId: g.id })
    for (const b of bills) {
      for (const due of datesIn(b.day, c)) if (due <= last) add({ kind: 'spend', amount: b.amount, date: due, note: b.name, categoryId: b.categoryId, billId: b.id })
    }
    for (let day = c.start; day <= last; day = addDays(day, 1)) {
      for (const [categoryId, notes, min, max, chance] of daily) {
        if (rnd() < chance) add({ kind: 'spend', amount: Math.round((min + rnd() * (max - min)) * 10) * 10, date: day, note: pick(notes), categoryId })
      }
    }
  }
  return { version: 2, settings, categories, txns, bills, goals }
}
