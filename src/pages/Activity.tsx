import { useMemo, useState } from 'react'
import { HistoryChart } from '../components/Charts.tsx'
import { EntryMark } from '../components/EntryMark.tsx'
import { Icon, Seg } from '../components/ui.tsx'
import { cycleAt, cycleByIndex, inCycle } from '../lib/cycle.ts'
import { relativeDay, shortDate } from '../lib/dates.ts'
import { history } from '../lib/insights.ts'
import { rand, sum } from '../lib/money.ts'
import type { State, Txn } from '../lib/types.ts'
import { label } from './Today.tsx'

type Filter = 'all' | 'spend' | 'income' | 'save'

/** Every entry, one pay cycle at a time, grouped by day. Search looks across all cycles. */
export function Activity({ state, today, onEdit, onAdd }: { state: State; today: string; onEdit: (t: Txn) => void; onAdd: () => void }) {
  const now = cycleAt(today, state.settings)
  const [index, setIndex] = useState(now.index)
  const [filter, setFilter] = useState<Filter>('all')
  const [q, setQ] = useState('')
  const cycle = cycleByIndex(index, state.settings)
  const query = q.trim().toLowerCase()

  const rows = useMemo(() => {
    return state.txns
      .filter((t) => (query ? true : inCycle(t.date, cycle)))
      .filter((t) => filter === 'all' || t.kind === filter)
      .filter((t) => !query || `${t.note} ${label(state, t)} ${(t.amount / 100).toFixed(2)}`.toLowerCase().includes(query))
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id.localeCompare(a.id)))
  }, [state, cycle, filter, query])

  const days = useMemo(() => {
    const out: { day: string; items: Txn[] }[] = []
    for (const t of rows) {
      const last = out[out.length - 1]
      if (last && last.day === t.date) last.items.push(t)
      else out.push({ day: t.date, items: [t] })
    }
    return out
  }, [rows])

  const inC = state.txns.filter((t) => inCycle(t.date, cycle))
  const totals = {
    in: sum(
      inC.filter((t) => t.kind === 'income'),
      (t) => t.amount,
    ),
    out: sum(
      inC.filter((t) => t.kind === 'spend'),
      (t) => t.amount,
    ),
    saved: sum(
      inC.filter((t) => t.kind === 'save'),
      (t) => t.amount,
    ),
  }
  const hist = useMemo(() => history(state, today, 6), [state, today])

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Activity</h1>
          <p>Tap an entry to change or delete it</p>
        </div>
      </header>

      <div className="ac-layout">
        <aside className="ac-side">
          <div className="toolbar">
            <label className="search">
              <Icon name="search" />
              <input className="input" type="search" placeholder="Search all entries" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search all entries" />
            </label>
            <Seg
              label="Show"
              value={filter}
              onChange={setFilter}
              options={[
                ['all', 'All'],
                ['spend', 'Spent'],
                ['income', 'Received'],
                ['save', 'Saved'],
              ]}
            />
          </div>

          {!query && (
            <>
              <section className="ac-cycle" aria-label="This pay cycle">
                <div className="cycle-nav">
                  <button type="button" className="icon-btn" onClick={() => setIndex(index - 1)}>
                    <Icon name="left" label="Previous pay cycle" />
                  </button>
                  <b>
                    {shortDate(cycle.start)} to {shortDate(cycle.end)}
                  </b>
                  <button type="button" className="icon-btn" disabled={index >= now.index} onClick={() => setIndex(index + 1)}>
                    <Icon name="right" label="Next pay cycle" />
                  </button>
                </div>
                <div className="totals">
                  <div>
                    <span>Received</span>
                    <b className="good">{rand(totals.in, { cents: false })}</b>
                  </div>
                  <div>
                    <span>Spent</span>
                    <b>{rand(totals.out, { cents: false })}</b>
                  </div>
                  <div>
                    <span>Saved</span>
                    <b>{rand(totals.saved, { cents: false })}</b>
                  </div>
                </div>
              </section>
            </>
          )}
        </aside>

        <div className="ac-main">
          {days.length ? (
            days.map(({ day, items }) => {
              const out = sum(
                items.filter((t) => t.kind === 'spend'),
                (t) => t.amount,
              )
              return (
                <section key={day} className="day-group" aria-label={relativeDay(day, today)}>
                  <div className="day-head">
                    <span>{relativeDay(day, today)}</span>
                    {out > 0 && <span className="mono">−{rand(out, { cents: true })}</span>}
                  </div>
                  <div className="txn-list">
                    {items.map((t) => {
                      return (
                        <button key={t.id} type="button" className="txn" onClick={() => onEdit(t)}>
                          <EntryMark t={t} state={state} />
                          <span className="item-main">
                            <b>{t.note || label(state, t)}</b>
                            <span>
                              {t.kind === 'save' && !t.note ? (t.amount < 0 ? 'Taken from savings' : 'Saved') : label(state, t)}
                              {t.billId ? ' · Debit order' : ''}
                            </span>
                          </span>
                          <span className={`item-amt${t.kind === 'income' ? ' is-income' : ''}`}>
                            {t.kind === 'income' ? rand(t.amount, { sign: true, cents: true }) : t.kind === 'save' ? rand(Math.abs(t.amount), { cents: true }) : `−${rand(t.amount, { cents: true })}`}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </section>
              )
            })
          ) : (
            <section className="card ac-empty" aria-labelledby="ac-empty-h">
              {query ? (
                <>
                  <h2 id="ac-empty-h">Nothing matches "{q.trim()}"</h2>
                  <p>Search looks through every pay cycle, by shop, note and category.</p>
                  <div className="ac-empty-actions">
                    <button type="button" className="btn btn-quiet" onClick={() => setQ('')}>
                      Clear search
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <h2 id="ac-empty-h">
                    Nothing logged for {shortDate(cycle.start)} to {shortDate(cycle.end)}
                  </h2>
                  <p>
                    Add what you spend as it happens. Type <kbd>spar 120</kbd> and Payday files it under the right category.
                  </p>
                  <div className="ac-empty-actions">
                    <button type="button" className="btn" onClick={onAdd}>
                      <Icon name="plus" />
                      Add an entry
                    </button>
                    <button type="button" className="btn btn-quiet" onClick={() => setIndex(index - 1)}>
                      See the cycle before
                    </button>
                  </div>
                </>
              )}
            </section>
          )}

          {!query && hist.some((h) => h.spent > 0) && (
            <section className="card" style={{ marginTop: 32 }} aria-labelledby="hist-h">
              <div className="card-head">
                <h2 id="hist-h">The last six pay cycles</h2>
                <span className="faint">Bars: spent. Line: received</span>
              </div>
              <HistoryChart data={hist} />
            </section>
          )}
        </div>
      </div>
    </>
  )
}
