import type { State, Txn } from './types.ts'

/** Saves text as a file the browser downloads. */
export function download(name: string, type: string, body: string) {
  const url = URL.createObjectURL(new Blob([body], { type }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const cell = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)

const where = (state: State, t: Txn) => {
  if (t.kind === 'income') return 'Received'
  if (t.kind === 'save') return state.goals.find((g) => g.id === t.goalId)?.name ?? 'Savings'
  return state.categories.find((c) => c.id === t.categoryId)?.name ?? 'Spending'
}

/** Entries as a CSV file for Excel or Google Sheets, oldest first. Money out is negative. */
export function toCsv(state: State, txns: Txn[]): string {
  const rows = [['Date', 'Type', 'Category or goal', 'Note', 'Amount']]
  for (const t of [...txns].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))) {
    const amt = t.kind === 'income' ? t.amount : -t.amount
    rows.push([t.date, t.kind === 'spend' ? 'Spent' : t.kind === 'income' ? 'Received' : 'Saved', where(state, t), t.note, (amt / 100).toFixed(2)])
  }
  return rows.map((r) => r.map(cell).join(',')).join('\n')
}
