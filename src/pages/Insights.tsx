import { type CSSProperties, useEffect, useMemo, useState } from 'react'
import { TrendChart, WeekdayBars } from '../components/Charts.tsx'
import { Icon, type IconName, Link, Money, Odometer } from '../components/ui.tsx'
import { change, currentIndex, cycleRange, cycleReport, type CycleReport, type Health, health, notes, reports } from '../lib/analytics.ts'
import { colorVar } from '../lib/colors.ts'
import { inCycle } from '../lib/cycle.ts'
import { addDays, relativeDay } from '../lib/dates.ts'
import { download, toCsv } from '../lib/export.ts'
import { type Cents, randWhole } from '../lib/money.ts'
import { savingsIds, type Summary } from '../lib/insights.ts'
import type { State } from '../lib/types.ts'

const v = (n: number) => ({ '--v': Math.max(0, Math.min(1, n)) }) as CSSProperties

/**
 * Insights: one pay cycle taken apart, with the five before it for context. A health score
 * that shows its working, where each pay went, and the few things worth knowing.
 */
export function Insights({ state, sum, today, onAdd }: { state: State; sum: Summary; today: string; onAdd: () => void }) {
  const now = currentIndex(state, today)
  // Kept as cycles back from now, so a change of pay frequency never strands the view.
  const [back, setBack] = useState(0)
  const index = now - back
  const setIndex = (i: number) => setBack(Math.max(0, Math.min(5, now - i)))

  const r = useMemo(() => cycleReport(state, index, today), [state, index, today])
  const { current, days } = r
  // A cycle still running compares with the one before at the same point.
  const prev = useMemo(() => {
    const before = cycleReport(state, index - 1, today)
    return current ? cycleReport(state, index - 1, addDays(before.cycle.start, days - 1)) : before
  }, [state, index, today, current, days])
  const trend = useMemo(() => reports(state, now, today, 6), [state, now, today])
  const h = useMemo(() => health(state, r, today), [state, r, today])
  const worth = useMemo(() => notes(state, r, today), [state, r, today])
  const oldest = now - 5
  const pay = r.income || state.settings.income
  const toSave = savingsIds(state.categories)
  const paid = state.txns.filter((t) => t.billId && t.kind === 'spend' && !toSave.has(t.categoryId ?? '') && inCycle(t.date, r.cycle) && t.date <= today).length
  const since = r.current ? SINCE_NOW : 'vs the cycle before'

  const exportCycle = () => {
    const txns = state.txns.filter((t) => inCycle(t.date, r.cycle))
    download(`payday-${r.cycle.start}-to-${r.cycle.end}.csv`, 'text/csv', toCsv(state, txns))
  }

  if (!state.txns.length) return <FirstReport sum={sum} onAdd={onAdd} />

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Insights</h1>
          <p>
            {cycleRange(r.cycle)} · {r.current ? `day ${r.days} of ${r.cycle.length}` : 'closed cycle'}
          </p>
        </div>
        <div className="in-tools">
          <div className="stepper" role="group" aria-label="Pay cycle">
            <button type="button" className="icon-btn" disabled={index <= oldest} onClick={() => setIndex(index - 1)}>
              <Icon name="left" label="Cycle before" />
            </button>
            <span className="num">{r.current ? 'This cycle' : cycleRange(r.cycle)}</span>
            <button type="button" className="icon-btn" disabled={index >= now} onClick={() => setIndex(index + 1)}>
              <Icon name="right" label="Next cycle" />
            </button>
          </div>
          <button type="button" className="btn btn-quiet btn-sm" onClick={exportCycle}>
            <Icon name="down" />
            CSV
          </button>
          <button type="button" className="btn btn-quiet btn-sm" onClick={() => print()}>
            <span>
              Print<span className="wide-only"> report</span>
            </span>
          </button>
        </div>
      </header>

      <div className="in-top">
        <Score h={h} />
        <div className="in-stats">
          <Stat label="Money in" value={r.income} before={prev.income} since={since} good="up" />
          <Stat label="Everyday spending" value={r.needs + r.wants} before={prev.needs + prev.wants} since={since} good="down" extra={`${randWhole(r.perDay)} a day`} />
          <section className="card stat">
            <h3>{r.current ? 'Debit orders paid' : 'Debit orders'}</h3>
            <Money className="stat-v" value={r.fixed} roll />
            <p className="stat-sub faint">{paid === 0 ? 'None paid yet this cycle' : `${paid} paid this cycle`}</p>
            {r.current && sum.committed > 0 && (
              <p className="stat-foot">
                <span>{sum.shared ? 'Still to set aside' : 'Still to come'}</span>
                <Money className="num" value={sum.committed} />
              </p>
            )}
          </section>
          <Stat label="Saved" value={r.saved} before={prev.saved} since={since} good="up" extra={pay > 0 ? `${Math.round((r.saved / pay) * 100)}% of pay` : undefined} />
        </div>
      </div>

      <section className="card in-trend" aria-labelledby="trend-h">
        <div className="card-head">
          <div>
            <h2 id="trend-h">Where each pay went</h2>
            <p className="card-sub">The last six cycles. Choose one to look at it</p>
          </div>
        </div>
        <TrendChart
          data={trend.map((t) => ({ index: t.cycle.index, start: t.cycle.start, income: t.income, fixed: t.fixed, needs: t.needs, wants: t.wants, saved: t.saved }))}
          selected={index}
          onSelect={setIndex}
          shares={shares(r)}
        />
      </section>

      <div className="in-split">
        <section className="card" aria-labelledby="where-h">
          <div className="card-head">
            <h2 id="where-h">By category</h2>
            <span className="faint">{r.current ? 'vs same point last cycle' : 'vs cycle before'}</span>
          </div>
          {!r.categories.some((l) => l.spent > 0) ? (
            <p className="empty">Nothing spent in this cycle yet</p>
          ) : (
            <ol className="rank">
              {r.categories
                .filter((l) => l.spent > 0)
                .map((l) => {
                  const c = change(l.spent, l.before)
                  return (
                    <li key={l.category.id}>
                      <span className="rank-name">
                        <i className="dot" style={{ background: colorVar(l.category) }} />
                        {l.category.name}
                      </span>
                      <Money className="rank-v" value={l.spent} />
                      <Delta c={c} good="down" />
                      <span className="bar is-cat rank-bar" style={{ '--c': colorVar(l.category) } as CSSProperties}>
                        <i style={v(l.spent / Math.max(1, r.categories[0].spent))} />
                      </span>
                    </li>
                  )
                })}
            </ol>
          )}
        </section>

        <section className="card worth" aria-labelledby="worth-h">
          <div className="card-head">
            <h2 id="worth-h">Worth knowing</h2>
          </div>
          {worth.length === 0 ? (
            <p className="empty">Add a few entries and this fills in</p>
          ) : (
            <ul>
              {worth.map((n) => (
                <li key={n.text} className={`is-${n.tone}`}>
                  <i aria-hidden="true" />
                  {n.text}
                </li>
              ))}
            </ul>
          )}
          {r.current && (
            <Link to="/budget" className="link">
              Adjust your budget
            </Link>
          )}
        </section>
      </div>

      <div className="in-three">
        <section className="card" aria-labelledby="wk-h">
          <div className="card-head">
            <h2 id="wk-h">By weekday</h2>
            <span className="faint">Average a day</span>
          </div>
          <WeekdayBars values={r.weekday} />
        </section>

        <section className="card" aria-labelledby="pl-h">
          <div className="card-head">
            <h2 id="pl-h">Where you spend most</h2>
          </div>
          {r.places.length === 0 ? (
            <p className="empty">No everyday spending yet</p>
          ) : (
            <ol className="places">
              {r.places.map((p, i) => (
                <li key={p.name}>
                  <span className="places-n num">{i + 1}</span>
                  <span>
                    {p.name}
                    <small>
                      {p.count} {p.count === 1 ? 'time' : 'times'} · about {randWhole(p.total / p.count)}
                    </small>
                  </span>
                  <Money className="num" value={p.total} />
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="card" aria-labelledby="big-h">
          <div className="card-head">
            <h2 id="big-h">Biggest buys</h2>
          </div>
          {r.biggest.length === 0 ? (
            <p className="empty">No everyday spending yet</p>
          ) : (
            <ol className="places">
              {r.biggest.map((t) => (
                <li key={t.id}>
                  <span>
                    {t.note || 'Spending'}
                    <small>
                      {relativeDay(t.date, today)} · {state.categories.find((c) => c.id === t.categoryId)?.name ?? 'Spending'}
                    </small>
                  </span>
                  <Money className="num" value={t.amount} />
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <p className="in-foot faint">Worked out on this device from your own entries. Nothing is sent anywhere</p>
    </>
  )
}

/** The score: a gauge that fills to it, the grade, and the five things that make it up. */
function Score({ h }: { h: Health }) {
  const [drawn, setDrawn] = useState(false)
  useEffect(() => {
    const id = requestAnimationFrame(() => setDrawn(true))
    return () => cancelAnimationFrame(id)
  }, [])
  const R = 64
  const len = Math.PI * R
  return (
    <section className="card score" aria-labelledby="score-h">
      <div className="card-head">
        <h2 id="score-h">Money health</h2>
        <span className={`score-grade is-${h.grade === 'Strong' || h.grade === 'Steady' ? 'good' : 'bad'}`}>{h.grade}</span>
      </div>
      <div className="score-body">
        <div className="gauge">
          <svg viewBox="0 0 160 92" aria-hidden="true">
            <path className="gauge-track" d={`M16 80a${R} ${R} 0 0 1 128 0`} />
            <path className="gauge-fill" d={`M16 80a${R} ${R} 0 0 1 128 0`} style={{ strokeDasharray: `${len}`, strokeDashoffset: drawn ? len * (1 - h.score / 100) : len }} />
          </svg>
          <p>
            <Odometer className="gauge-n" text={String(h.score)} />
            <span className="faint">out of 100</span>
          </p>
        </div>
        <ul className="factors">
          {h.factors.map((f) => (
            <li key={f.key}>
              <div>
                <span>{f.label}</span>
                <span className="num faint">
                  {f.points}/{f.max}
                </span>
              </div>
              <span className="bar is-accent">
                <i style={v(f.points / f.max)} />
              </span>
              <small>{f.detail}</small>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

const SINCE_NOW = 'vs last cycle'

const COMING: [IconName, string, string][] = [
  ['pulse', 'A money health score', 'Out of 100, from what you save, your spending pace, budgets kept, fixed costs and your cushion'],
  ['budget', 'Where each pay went', 'Debit orders, needs, wants and savings, cycle by cycle'],
  ['list', 'Your biggest categories', 'And which ones you’re spending fast on'],
  ['today', 'The days you spend most', 'An average for each day of the week'],
]

/** Before the first entry: what this page will show, instead of a page of zeros. */
function FirstReport({ sum, onAdd }: { sum: Summary; onAdd: () => void }) {
  return (
    <>
      <header className="page-head">
        <div>
          <h1>Insights</h1>
          <p>
            {cycleRange(sum.cycle)} · day {sum.daysIn} of {sum.cycle.length}
          </p>
        </div>
      </header>
      <section className="card in-first" aria-labelledby="in-first-h">
        <div className="in-first-copy">
          <h2 id="in-first-h">Your first report fills in as you log</h2>
          <p>Insights compares each pay cycle with the one before. Log what you spend for a few days and this page shows where the money goes, worked out on this device.</p>
          <div className="in-first-actions">
            <button type="button" className="btn" onClick={onAdd}>
              <Icon name="plus" />
              Add an entry
            </button>
            <Link to="/budget" className="btn btn-quiet">
              Check your budget
            </Link>
          </div>
        </div>
        <ul className="in-first-list">
          {COMING.map(([icon, h, p]) => (
            <li key={h}>
              <span className="in-first-ico">
                <Icon name={icon} />
              </span>
              <span>
                <b>{h}</b>
                {p}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}

function Delta({ c, good }: { c: number | null; good: 'up' | 'down' }) {
  if (c === null) return <span className="delta faint">new</span>
  const r = Math.round(c * 100)
  if (r === 0) return <span className="delta faint">same</span>
  const better = good === 'up' ? r > 0 : r < 0
  return <span className={`delta num ${better ? 'good' : 'bad'}`}>{`${r > 0 ? '+' : '−'}${Math.abs(r)}%`}</span>
}

function Stat({ label, value, before, since, good, extra }: { label: string; value: Cents; before: Cents; since: string; good: 'up' | 'down'; extra?: string }) {
  return (
    <section className="card stat">
      <h3>{label}</h3>
      <Money className="stat-v" value={value} roll />
      <p className="stat-sub">
        <Delta c={change(value, before)} good={good} /> <span className="faint">{since}</span>
        {extra && <span className="stat-extra faint">{extra}</span>}
      </p>
      <p className="stat-foot">
        <span>{since === SINCE_NOW ? 'Last cycle' : 'The cycle before'}</span>
        <Money className="num" value={before} />
      </p>
    </section>
  )
}

/** What share of everything out went where in the chosen cycle, for the chart's key. */
function shares(r: CycleReport) {
  const total = r.fixed + r.needs + r.wants + r.saved
  const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0)
  return { fixed: pct(r.fixed), needs: pct(r.needs), wants: pct(r.wants), saved: pct(r.saved) }
}
