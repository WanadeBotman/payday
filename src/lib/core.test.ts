import { describe, expect, it } from 'vitest'
import { cycleAt, cyclesPerYear, datesIn, dueIn, earlyBecause, paydayOf, shareOf } from './cycle.ts'
import { holidayOn } from './holidays.ts'
import { payslip, ratesOutOfDate, takeHome } from './tax.ts'
import { backupDue } from './actions.ts'
import { activityIcon } from './activityIcon.ts'
import { addDays } from './dates.ts'
import { demoState } from './demo.ts'
import { showField } from './money.ts'
import { emptyState, startingCategories } from './defaults.ts'
import { migrate } from './store.ts'
import { canAfford, goalStatus, summarise } from './insights.ts'
import { parseRand, rand } from './money.ts'
import { parseEntry } from './parse.ts'
import type { State } from './types.ts'

const month = (y: number, m: number) => y * 12 + (m - 1)

describe('money', () => {
  it('formats rand with thin-space thousands', () => {
    expect(rand(125_000)).toBe('R1\u202f250')
    expect(rand(125_050)).toBe('R1\u202f250.50')
    expect(rand(-8000)).toBe('−R80')
    expect(rand(4500, { sign: true })).toBe('+R45')
  })
  it('reads what people type', () => {
    expect(parseRand('45')).toBe(4500)
    expect(parseRand('R1 250')).toBe(125_000)
    expect(parseRand('1,250.50')).toBe(125_050)
    expect(parseRand('1250,5')).toBe(125_050)
    expect(parseRand('1.250')).toBe(125_000)
    expect(parseRand('2.5k')).toBe(250_000)
    expect(parseRand('abc')).toBeNull()
    expect(parseRand('0')).toBeNull()
  })
})

describe('pay cycles', () => {
  const s25 = { payday: 25, weekendEarly: true }
  it('moves a weekend payday to the Friday before', () => {
    // 25 Jan 2026 is a Sunday
    expect(paydayOf(month(2026, 1), s25)).toBe('2026-01-23')
    expect(paydayOf(month(2026, 1), { payday: 25, weekendEarly: false })).toBe('2026-01-25')
  })
  it('finds the last working day', () => {
    // 31 Jan 2026 is a Saturday
    expect(paydayOf(month(2026, 1), { payday: 'last', weekendEarly: false })).toBe('2026-01-30')
  })
  it('runs from payday to the day before the next', () => {
    const c = cycleAt('2026-10-29', s25)
    expect(c.start).toBe('2026-10-23')
    expect(c.end).toBe('2026-11-24')
    expect(c.next).toBe('2026-11-25')
    expect(c.length).toBe(33)
    expect(cycleAt('2026-10-22', s25).start).toBe('2026-09-25')
  })
  it('handles a payday that a weekend pulls into the month before', () => {
    const s1 = { payday: 1, weekendEarly: true }
    // 1 Feb 2026 is a Sunday, so it is paid on Friday 30 Jan
    expect(cycleAt('2026-01-31', s1).start).toBe('2026-01-30')
    // 1 Jan is New Year's Day, so January's pay came on 31 Dec
    expect(cycleAt('2026-01-29', s1).start).toBe('2025-12-31')
  })
  it('knows South African public holidays', () => {
    expect(holidayOn('2026-12-16')).toBe('Day of Reconciliation')
    expect(holidayOn('2027-03-26')).toBe('Good Friday')
    expect(holidayOn('2027-03-29')).toBe('Family Day')
    // Youth Day 2024 was a Sunday, so the Monday was off
    expect(holidayOn('2024-06-17')).toBe('Youth Day (observed)')
    // Christmas 2022 was a Sunday and the Monday was already Day of Goodwill
    expect(holidayOn('2022-12-27')).toBe('Christmas Day (observed)')
    expect(holidayOn('2026-12-29')).toBeUndefined()
  })
  it('pays early before a public holiday', () => {
    // 25 Dec 2026 is Christmas Day, a Friday: paid Thursday the 24th
    expect(paydayOf(month(2026, 12), s25)).toBe('2026-12-24')
    expect(earlyBecause(month(2026, 12), s25)).toBe('Christmas Day')
    expect(earlyBecause(month(2026, 1), s25)).toBe('a Sunday')
    expect(earlyBecause(month(2026, 2), s25)).toBeNull()
  })
  it('stretches December pay that comes early over the long January cycle', () => {
    const s = { ...s25, december: 18 }
    const c = cycleAt('2026-12-29', s)
    expect(c.start).toBe('2026-12-18')
    expect(c.next).toBe('2027-01-25')
    expect(c.length).toBe(38)
    // A debit order on the 20th goes off twice before the next payday
    expect(datesIn(20, c)).toEqual(['2026-12-20', '2027-01-20'])
    expect(datesIn(1, c)).toEqual(['2027-01-01'])
  })
  it('runs weekly pay from Friday to Thursday', () => {
    const w = { payday: 25, weekendEarly: true, frequency: 'weekly' as const, anchor: '2026-01-02' }
    const c = cycleAt('2026-12-29', w)
    expect(c.start).toBe('2026-12-24') // Christmas is a Friday: paid on Thursday the 24th
    expect(c.next).toBe('2026-12-31') // New Year's Day is a Friday: paid on the 31st
    expect(c.length).toBe(7)
    const n = cycleAt('2027-01-05', w)
    expect([n.start, n.end, n.length]).toEqual(['2026-12-31', '2027-01-07', 8])
    expect(cycleAt('2027-01-12', w)).toMatchObject({ start: '2027-01-08', end: '2027-01-14', length: 7 })
    // Good Friday 2027 is 26 March: paid on the Thursday
    expect(cycleAt('2027-03-27', w).start).toBe('2027-03-25')
    expect(cyclesPerYear(w)).toBe(52)
  })
  it('runs fortnightly pay from any payday', () => {
    const f = { payday: 25, weekendEarly: true, frequency: 'fortnightly' as const, anchor: '2026-11-20' }
    expect(cycleAt('2026-12-08', f)).toMatchObject({ start: '2026-12-04', next: '2026-12-18', length: 14 })
    // Steps back before the anchor too
    expect(cycleAt('2026-11-10', f)).toMatchObject({ start: '2026-11-06', next: '2026-11-20' })
    expect(cyclesPerYear(f)).toBe(26)
  })
  it('puts away a share of monthly debit orders from each weekly pay', () => {
    const w = { payday: 25, weekendEarly: true, frequency: 'weekly' as const, anchor: '2026-01-02' }
    expect(shareOf(520_000, w)).toBe(120_000)
    expect(shareOf(520_000, { ...w, frequency: 'fortnightly' })).toBe(240_000)
    expect(shareOf(520_000, s25)).toBe(520_000)
    // Most weeks hold no rent day at all
    expect(datesIn(1, cycleAt('2027-01-12', w))).toEqual([])
  })
  it('clamps the 31st to short months', () => {
    expect(paydayOf(month(2027, 2), { payday: 31, weekendEarly: false })).toBe('2027-02-28')
    const c = cycleAt('2027-01-10', { payday: 25, weekendEarly: false })
    expect(dueIn(31, c)).toBe('2026-12-31')
    expect(dueIn(1, c)).toBe('2027-01-01')
  })
})

describe('quick add', () => {
  const cats = startingCategories(0)
  const goals = [{ id: 'g1', name: 'Holiday', target: 1, monthly: 0, createdAt: '2026-01-01' }]
  const now = '2026-12-29' // a Tuesday
  const p = (s: string) => parseEntry(s, cats, goals, now)
  it('files spending by keyword', () => {
    expect(p('coffee 45')).toMatchObject({ kind: 'spend', amount: 4500, categoryId: 'eating', date: now, note: 'Coffee' })
    expect(p('woolies 1 249,90')).toMatchObject({ amount: 124_990, categoryId: 'groceries' })
    expect(p('R800 petrol yesterday')).toMatchObject({ amount: 80_000, categoryId: 'transport', date: '2026-12-28' })
    expect(p('pick n pay 300')).toMatchObject({ categoryId: 'groceries' })
    expect(p('something odd 20')).toMatchObject({ categoryId: 'other' })
  })
  it('reads dates', () => {
    expect(p('lunch 90 sat').date).toBe('2026-12-26')
    expect(p('lunch 90 tuesday').date).toBe(now)
    expect(p('rent 8500 on the 1st').date).toBe('2026-12-01')
    expect(p('gift 300 3 jan').date).toBe('2026-01-03')
    expect(p('money for lunch 50')).toMatchObject({ date: now, amount: 5000 })
  })
  it('spots income and savings', () => {
    expect(p('+2500 freelance')).toMatchObject({ kind: 'income', amount: 250_000, note: 'Freelance' })
    expect(p('salary 25k')).toMatchObject({ kind: 'income', amount: 2_500_000 })
    expect(p('save 500 holiday')).toMatchObject({ kind: 'save', amount: 50_000, goalId: 'g1' })
    expect(p('sassa 560')).toMatchObject({ kind: 'income', amount: 56_000 })
    expect(p('stokvel payout 6000')).toMatchObject({ kind: 'income', amount: 600_000 })
    expect(p('got 200 from sis')).toMatchObject({ kind: 'income' })
    expect(p('paid rent 8500')).toMatchObject({ kind: 'spend', categoryId: 'home' })
  })
  it('knows how South Africans spend', () => {
    expect(p('taxi fare 50 bucks')).toMatchObject({ kind: 'spend', amount: 5000, categoryId: 'transport', note: 'Taxi fare' })
    expect(p('electricity units 350')).toMatchObject({ categoryId: 'utilities' })
    expect(p('chicken licken 89,90')).toMatchObject({ amount: 8990, categoryId: 'eating' })
    expect(p('school shoes 450')).toMatchObject({ categoryId: 'kids' })
    expect(p('stokvel 500')).toMatchObject({ kind: 'spend', categoryId: 'family' })
    expect(p('funeral cover 250')).toMatchObject({ categoryId: 'health' })
    expect(p('engen 600')).toMatchObject({ categoryId: 'transport' })
  })
})

function base(): State {
  const s = emptyState()
  s.settings = { ...s.settings, payday: 25, weekendEarly: false, income: 2_000_000, onboarded: true }
  return s
}

describe('safe to spend', () => {
  it('shares what is left evenly over the days to payday', () => {
    const s = base()
    s.bills = [{ id: 'b', name: 'Rent', amount: 700_000, day: 1, categoryId: 'home' }]
    s.goals = [{ id: 'g', name: 'Fund', target: 10_000_000, monthly: 100_000, createdAt: '2026-01-01' }]
    // 25 Dec to 24 Jan: 31 days. On the 25th all 31 remain.
    const sum = summarise(s, '2026-12-25')
    expect(sum.committed).toBe(700_000)
    expect(sum.toSave).toBe(100_000)
    expect(sum.left).toBe(1_200_000)
    expect(sum.daysLeft).toBe(31)
    expect(sum.allowance).toBe(Math.floor(1_200_000 / 31 / 100) * 100)
  })
  it('lets a frugal day grow tomorrow', () => {
    const s = base()
    s.txns = [{ id: 't', kind: 'spend', amount: 10_000, date: '2026-12-25', note: '', categoryId: 'eating' }]
    const day1 = summarise(s, '2026-12-25')
    const day2 = summarise(s, '2026-12-26')
    expect(day1.todayLeft).toBe(day1.allowance - 10_000)
    expect(day2.allowance).toBeGreaterThan(day1.allowance)
  })
  it('does not charge a debit order to today', () => {
    const s = base()
    s.bills = [{ id: 'b', name: 'Rent', amount: 700_000, day: 1, categoryId: 'home' }]
    const before = summarise(s, '2027-01-01')
    s.txns = [{ id: 't', kind: 'spend', amount: 700_000, date: '2027-01-01', note: 'Rent', categoryId: 'home', billId: 'b' }]
    const after = summarise(s, '2027-01-01')
    expect(after.left).toBe(before.left)
    expect(after.todayLeft).toBe(before.todayLeft)
    expect(after.committed).toBe(0)
  })
  it('checks whether something fits', () => {
    const s = base()
    s.goals = [{ id: 'g', name: 'Fund', target: 10_000_000, monthly: 310_000, createdAt: '2026-01-01' }]
    s.txns = [{ id: 'd', kind: 'save', amount: 500_000, date: '2026-11-25', note: '', goalId: 'g' }]
    const sum = summarise(s, '2026-12-25')
    expect(canAfford(100_000, sum, s).fits).toBe(true)
    const big = canAfford(sum.left + 100_000, sum, s)
    expect(big.fits).toBe(false)
    expect(big.short).toBe(100_000)
  })
})

describe('savings category', () => {
  it('sets its budget aside and counts money into it as saved, not spent', () => {
    const s = base()
    s.categories = s.categories.map((c) => (c.id === 'savings' ? { ...c, plan: 200_000 } : c))
    s.txns = [{ id: 't', kind: 'spend', amount: 50_000, date: '2026-12-25', note: 'TFSA', categoryId: 'savings' }]
    const sum = summarise(s, '2026-12-25')
    expect(sum.spent).toBe(0)
    expect(sum.saved).toBe(50_000)
    expect(sum.toSave).toBe(150_000)
    expect(sum.left).toBe(2_000_000 - 200_000)
  })
  it('does not set aside twice what a savings debit order already covers', () => {
    const s = base()
    s.categories = s.categories.map((c) => (c.id === 'savings' ? { ...c, plan: 100_000 } : c))
    s.bills = [{ id: 'b', name: 'RA', amount: 100_000, day: 1, categoryId: 'savings' }]
    const sum = summarise(s, '2026-12-25')
    expect(sum.committed).toBe(100_000)
    expect(sum.toSave).toBe(0)
  })
  it('is added to data saved before it existed', () => {
    const old = { ...emptyState(), version: 1, categories: emptyState().categories.filter((c) => c.group !== 'savings') }
    expect(migrate(JSON.parse(JSON.stringify(old))).categories.some((c) => c.id === 'savings' && c.plan === 0)).toBe(true)
  })
  it('stays away once a budget is cleared on purpose', () => {
    const cleared = { ...emptyState(), categories: emptyState().categories.filter((c) => c.id === 'other') }
    expect(migrate(JSON.parse(JSON.stringify(cleared))).categories.map((c) => c.id)).toEqual(['other'])
  })
  it('stays empty when every category was cleared', () => {
    const cleared = { ...emptyState(), categories: [], bills: [] }
    expect(migrate(JSON.parse(JSON.stringify(cleared))).categories).toEqual([])
  })
  it('leaves new spending without a category when none are left', () => {
    expect(parseEntry('something odd 20', [], [], new Date(2026, 11, 20)).categoryId).toBeUndefined()
  })
})

describe('goals', () => {
  it('works out when a goal is reached and what a deadline needs', () => {
    const s = base()
    const g = { id: 'g', name: 'Car', target: 1_000_000, monthly: 200_000, deadline: '2027-03-31', createdAt: '2026-01-01' }
    s.goals = [g]
    s.txns = [{ id: 'd', kind: 'save', amount: 400_000, date: '2026-12-25', note: '', goalId: 'g' }]
    const st = goalStatus(g, s, '2026-12-29')
    expect(st.remaining).toBe(600_000)
    expect(st.paydays).toBe(3)
    expect(st.eta).toBe('2027-03-25')
    expect(st.needed).toBe(200_000)
    expect(st.onTrack).toBe(true)
  })
})

describe('demo data', () => {
  it('builds a budget that adds up', () => {
    const today = '2026-12-29'
    const s = demoState(today)
    const sum = summarise(s, today)
    expect(sum.income).toBeGreaterThan(0)
    expect(s.txns.every((t) => t.date <= today)).toBe(true)
    expect(addDays(sum.cycle.end, 1)).toBe(sum.cycle.next)
  })
})

describe('weekly pay', () => {
  it('sets aside a share of rent each week, and paying it does not touch the week', () => {
    const s = base()
    s.settings = { ...s.settings, frequency: 'weekly', anchor: '2027-01-08', income: 600_000, weekendEarly: true }
    s.categories = startingCategories(0)
    s.bills = [{ id: 'b', name: 'Rent', amount: 520_000, day: 1, categoryId: 'home' }]
    // Week of Fri 8 to Thu 14 Jan, on the Friday: R6 000 less R1 200 for rent, over 7 days
    const a = summarise(s, '2027-01-08')
    expect(a).toMatchObject({ shared: true, committed: 120_000, left: 480_000, allowance: 68_500 })
    // In the week rent goes off, paying it changes nothing for today
    const rentWeek = '2027-01-29'
    s.txns.push({ id: 'r', kind: 'spend', amount: 520_000, date: '2027-02-01', note: 'Rent', categoryId: 'home', billId: 'b' })
    const before = summarise({ ...s, txns: [] }, '2027-02-01')
    const after = summarise(s, '2027-02-01')
    expect(cycleAt('2027-02-01', s.settings).start).toBe(rentWeek)
    expect(after.allowance).toBe(before.allowance)
    expect(after.bills[0]).toMatchObject({ date: '2027-02-01', paid: true })
  })
  it('works out a weekly wage after tax', () => {
    const m = takeHome({ gross: 3_000_000, age: 'under65', medical: 0, retirement: 0 })
    const w = takeHome({ gross: Math.round((3_000_000 * 12) / 52), periods: 52, age: 'under65', medical: 0, retirement: 0 })
    expect(Math.abs((w.paye * 52) / 12 - m.paye)).toBeLessThan(100)
    expect(Math.abs((w.uif * 52) / 12 - m.uif)).toBeLessThan(100)
  })
})

describe('tax calculator', () => {
  const base = { gross: 3_600_000, periods: 12, age: 'under65' as const, members: 0, medical: 0, retirement: 0, other: 0, bonus: 0 }
  it('works PAYE out on the year, less the primary rebate', () => {
    // R432 000 a year: R79 998 + 31% of (432 000 − 383 100) = R95 157, less R17 820.
    const p = payslip(base)
    expect(p.year.tax).toBe(7_733_700)
    expect(p.paye).toBe(644_475)
    expect(p.uif).toBe(17_712)
    expect(p.marginal).toBe(0.31)
    expect(p.net).toBe(3_600_000 - 644_475 - 17_712)
  })
  it('takes off medical aid and the medical credit for each person', () => {
    const p = payslip({ ...base, members: 3, medical: 450_000 })
    expect(p.medical).toBe(450_000)
    expect(p.year.medicalCredit).toBe((376 + 376 + 254) * 12 * 100)
    expect(p.paye).toBe(Math.round(((95_157 - 17_820 - (376 + 376 + 254) * 12) / 12) * 100))
  })
  it('taxes a bonus at the rate it adds to the year', () => {
    const p = payslip({ ...base, bonus: 3_600_000 })
    expect(p.bonus.tax).toBe(Math.round(36_000 * 0.31 * 100))
  })
  it('counts the bonus in the taxable income and tax for the year', () => {
    const p = payslip({ ...base, bonus: 3_600_000 })
    expect(p.year.bonus).toBe(3_600_000)
    expect(p.year.taxable).toBe((432_000 + 36_000) * 100)
    expect(p.year.tax).toBe(7_733_700 + p.bonus.tax)
    expect(p.paye).toBe(644_475)
    expect(p.bonus.uif).toBe(0)
  })
  it('takes UIF off a bonus while the period is under the ceiling', () => {
    const p = payslip({ ...base, gross: 1_000_000, bonus: 1_000_000 })
    expect(p.bonus.uif).toBe(Math.round((17_712 - 10_000) * 0.01 * 100))
    expect(p.bonus.net).toBe(1_000_000 - p.bonus.tax - p.bonus.uif)
  })
  it('gives the medical credit only when a premium is paid', () => {
    expect(payslip({ ...base, members: 2 }).year.medicalCredit).toBe(0)
    expect(payslip({ ...base, members: 2, medical: 300_000 }).year.medicalCredit).toBe(752 * 12 * 100)
  })
  it('limits retirement to 27.5% of pay and R430 000 a year', () => {
    expect(payslip({ ...base, retirement: 2_000_000 }).year.retirementDeducted).toBe(Math.round(432_000 * 0.275 * 100))
    expect(payslip({ ...base, gross: 20_000_000, retirement: 5_000_000 }).year.retirementDeducted).toBe(43_000_000)
  })
  it('matches the quick estimate to the full payslip', () => {
    const q = takeHome({ gross: 3_600_000, age: '65to74', medical: 1, premium: 200_000, retirement: 300_000 })
    const f = payslip({ ...base, age: '65to74', members: 1, medical: 200_000, retirement: 300_000 })
    expect(q.net).toBe(f.net)
  })
  it('charges no tax below the threshold', () => {
    const p = payslip({ ...base, gross: 800_000 })
    expect(p.paye).toBe(0)
    expect(p.threshold).toBe(99_000)
  })
})

describe('take-home pay', () => {
  it('estimates PAYE and UIF with the 2026/27 SARS tables', () => {
    // R30 000 a month: R360 000 a year, R73 992 tax less the R17 820 rebate
    const r = takeHome({ gross: 3_000_000, age: 'under65', medical: 0, retirement: 0 })
    expect(r.paye).toBe(468_100)
    expect(r.uif).toBe(17_712)
    expect(r.net).toBe(3_000_000 - 468_100 - 17_712)
  })
  it('pays no tax under the threshold', () => {
    expect(takeHome({ gross: 800_000, age: 'under65', medical: 0, retirement: 0 }).paye).toBe(0)
    expect(takeHome({ gross: 800_000, age: 'under65', medical: 0, retirement: 0 }).uif).toBe(8_000)
  })
  it('takes off medical credits, the age rebates and retirement contributions', () => {
    const base = takeHome({ gross: 3_000_000, age: 'under65', medical: 0, retirement: 0 }).paye
    expect(takeHome({ gross: 3_000_000, age: 'under65', medical: 3, premium: 450_000, retirement: 0 }).paye).toBe(base - 100_600)
    expect(takeHome({ gross: 3_000_000, age: 'under65', medical: 3, premium: 450_000, retirement: 0 }).net).toBe(3_000_000 - (base - 100_600) - 17_712 - 450_000)
    expect(takeHome({ gross: 3_000_000, age: 'under65', medical: 3, retirement: 0 }).paye).toBe(base)
    expect(takeHome({ gross: 3_000_000, age: '65to74', medical: 0, retirement: 0 }).paye).toBeLessThan(base)
    const ra = takeHome({ gross: 3_000_000, age: 'under65', medical: 0, retirement: 300_000 })
    expect(ra.paye).toBeLessThan(base)
    expect(ra.net).toBe(3_000_000 - ra.paye - 17_712 - 300_000)
  })
})

describe('backup reminder', () => {
  const withTxn = (date: string, settings = {}) => {
    const s = emptyState()
    return { ...s, settings: { ...s.settings, onboarded: true, ...settings }, txns: [{ id: 'a', kind: 'spend' as const, amount: 100, date }] }
  }
  it('waits three weeks after the first entry when there has never been a backup', () => {
    expect(backupDue(withTxn('2026-12-20'), '2027-01-09')).toBe(false)
    expect(backupDue(withTxn('2026-12-20'), '2027-01-10')).toBe(true)
  })
  it('asks again a month after the last backup, and not while snoozed or on sample data', () => {
    expect(backupDue(withTxn('2026-01-01', { lastBackup: '2026-12-10' }), '2027-01-08')).toBe(false)
    expect(backupDue(withTxn('2026-01-01', { lastBackup: '2026-12-10' }), '2027-01-09')).toBe(true)
    expect(backupDue(withTxn('2026-01-01', { backupSnooze: '2027-01-12' }), '2027-01-09')).toBe(false)
    expect(backupDue(withTxn('2026-01-01', { sample: true }), '2027-01-09')).toBe(false)
    expect(backupDue({ ...withTxn('2026-01-01'), txns: [] }, '2027-01-09')).toBe(false)
  })
})

describe('tax year', () => {
  it('flags the rates once the tax year has ended', () => {
    expect(ratesOutOfDate('2027-02-28')).toBe(false)
    expect(ratesOutOfDate('2027-03-01')).toBe(true)
  })
})

describe('entry icons', () => {
  const cats = startingCategories(2_000_000)
  const spend = (note: string, categoryId = 'other') => activityIcon({ id: 'x', kind: 'spend', amount: 100, date: '2026-12-01', note, categoryId }, cats)
  it('reads the shop or note first', () => {
    expect(spend('Spar')).toBe('a-cart')
    expect(spend("Food Lover's Market")).toBe('a-cart')
    expect(spend('Engen')).toBe('a-fuel')
    expect(spend('Uber')).toBe('a-car')
    expect(spend('Uber Eats')).toBe('a-food')
    expect(spend('Mr D')).toBe('a-food')
    expect(spend('Netflix and Spotify')).toBe('a-play')
    expect(spend('Woolworths café')).toBe('a-coffee')
    expect(spend('Car insurance')).toBe('a-shield')
    expect(spend('Clicks')).toBe('a-health')
    expect(spend('Taxi fare')).toBe('a-bus')
    expect(spend('Vodacom airtime')).toBe('a-phone')
    expect(spend('Prepaid electricity')).toBe('a-bolt')
  })
  it('matches whole words only', () => {
    expect(spend('Training course')).toBe('a-tag')
    expect(spend('Peppers', 'groceries')).toBe('a-cart')
  })
  it('falls back to the category, then a custom category name', () => {
    expect(spend('', 'transport')).toBe('a-car')
    expect(spend('Something', 'kids')).toBe('a-book')
    const own = [...cats, { id: 'c1', name: 'Petrol', group: 'needs' as const, budget: 0, color: 'teal' }] as typeof cats
    expect(activityIcon({ id: 'x', kind: 'spend', amount: 100, date: '2026-12-01', note: '', categoryId: 'c1' }, own)).toBe('a-fuel')
  })
  it('gives pay in and savings their own', () => {
    expect(activityIcon({ id: 'x', kind: 'income', amount: 100, date: '2026-12-01', note: 'Salary' }, cats)).toBe('a-pay')
    expect(activityIcon({ id: 'x', kind: 'save', amount: 100, date: '2026-12-01', note: 'Rent' }, cats)).toBe('a-piggy')
  })
})

describe('money boxes', () => {
  it('space an amount once you leave the box, and keep anything that is not a number', () => {
    const t = (s: string) => showField(s).replace(/\u202f/g, ' ')
    expect(t('8500')).toBe('8 500')
    expect(t('28500')).toBe('28 500')
    expect(t('1249,9')).toBe('1 249.90')
    expect(t('2.5k')).toBe('2 500')
    expect(t('599')).toBe('599')
    expect(t('')).toBe('')
    expect(t('abc')).toBe('abc')
  })
})
