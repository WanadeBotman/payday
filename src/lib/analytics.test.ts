import { describe, expect, it } from 'vitest'
import { change, currentIndex, cycleReport, health, notes, reports } from './analytics.ts'
import { addDays } from './dates.ts'
import { demoState } from './demo.ts'
import { emptyState } from './defaults.ts'
import { sum } from './money.ts'
import { toCsv } from './export.ts'

const today = '2026-12-29'
const state = demoState(today)
const now = currentIndex(state, today)

describe('cycle report', () => {
  const r = cycleReport(state, now, today)

  it('splits money out into debit orders, needs and wants', () => {
    expect(r.current).toBe(true)
    expect(r.fixed + r.needs + r.wants).toBe(r.spent)
    expect(sum(r.categories, (l) => l.spent)).toBe(r.spent)
    expect(r.days).toBe(12) // 18 Dec to 29 Dec
  })

  it('ranks categories, places and purchases from biggest down', () => {
    for (let i = 1; i < r.categories.length; i++) expect(r.categories[i - 1].spent).toBeGreaterThanOrEqual(r.categories[i].spent)
    for (let i = 1; i < r.places.length; i++) expect(r.places[i - 1].total).toBeGreaterThanOrEqual(r.places[i].total)
    expect(r.biggest.every((t) => !t.billId)).toBe(true)
  })

  it('compares a running cycle with the same point of the one before', () => {
    const before = cycleReport(state, now - 1, addDays(cycleReport(state, now - 1, today).cycle.start, r.days - 1))
    expect(before.current).toBe(true)
    expect(before.days).toBe(r.days)
  })

  it('covers six cycles for the trend, oldest first', () => {
    const t = reports(state, now, today)
    expect(t).toHaveLength(6)
    expect(t[5].cycle.index).toBe(now)
    expect(t[0].cycle.start < t[5].cycle.start).toBe(true)
    expect(t.every((x) => x.income > 0)).toBe(true)
  })
})

describe('health score', () => {
  it('adds up its five factors and stays within 0 to 100', () => {
    const h = health(state, cycleReport(state, now, today), today)
    expect(h.factors).toHaveLength(5)
    expect(h.score).toBe(sum(h.factors, (f) => f.points))
    expect(h.score).toBeGreaterThanOrEqual(0)
    expect(h.score).toBeLessThanOrEqual(100)
    for (const f of h.factors) expect(f.points).toBeLessThanOrEqual(f.max)
  })

  it('gives an empty budget nothing for saving and says so', () => {
    const blank = { ...emptyState(), settings: { ...emptyState().settings, income: 2_000_000, onboarded: true } }
    const h = health(blank, cycleReport(blank, currentIndex(blank, today), today), today)
    expect(h.factors.find((f) => f.key === 'savings')?.points).toBe(0)
    expect(h.factors.find((f) => f.key === 'budgets')?.detail).toBe('No budgets set yet')
  })
})

describe('worth knowing', () => {
  it('writes plain sentences with no trailing full stop', () => {
    const n = notes(state, cycleReport(state, now, today), today)
    expect(n.length).toBeGreaterThan(1)
    for (const x of n) expect(x.text.endsWith('.')).toBe(false)
  })
})

describe('export', () => {
  it('writes money out as negative and quotes notes with commas', () => {
    const csv = toCsv(state, [
      { id: 'a', kind: 'spend', amount: 12_050, date: '2026-12-20', note: 'Spar, Melville', categoryId: 'groceries' },
      { id: 'b', kind: 'income', amount: 100_000, date: '2026-12-19', note: 'Refund' },
    ])
    const rows = csv.split('\n')
    expect(rows[1]).toBe('2026-12-19,Received,Received,Refund,1000.00')
    expect(rows[2]).toBe('2026-12-20,Spent,Groceries,"Spar, Melville",-120.50')
  })

  it('reports change only when there is something to compare with', () => {
    expect(change(120, 100)).toBeCloseTo(0.2)
    expect(change(5, 0)).toBeNull()
  })
})
