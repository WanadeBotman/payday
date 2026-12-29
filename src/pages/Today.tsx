import { type CSSProperties, type ReactNode, useMemo, useState } from 'react'
import { PaceChart } from '../components/Charts.tsx'
import { EntryMark } from '../components/EntryMark.tsx'
import { Icon, Link, Money, MoneyField } from '../components/ui.tsx'
import { backupDue, downloadBackup, payBill, saveSettings, snoozeBackup, unpayBill } from '../lib/actions.ts'
import { colorVar } from '../lib/colors.ts'
import { earlyBecause } from '../lib/cycle.ts'
import { dayDate, daysBetween, relativeDay, shortDate } from '../lib/dates.ts'
import { canAfford, dailySpend, goalStatus, type Summary } from '../lib/insights.ts'
import { parseRand, rand, randWhole } from '../lib/money.ts'
import type { State, Txn } from '../lib/types.ts'

const v = (n: number) => ({ '--v': Math.max(0, Math.min(1, n)) }) as CSSProperties

export function Today({ state, sum, onAdd }: { state: State; sum: Summary; onAdd: (t?: Partial<Txn>, edit?: Txn) => void }) {
  const { cycle } = sum
  const daysToPay = daysBetween(sum.today, cycle.next)
  const why = earlyBecause(cycle.index + 1, state.settings)
  const longDecember = !!state.settings.december && cycle.start.slice(5, 7) === '12' && cycle.length > 33
  const twice = sum.bills.filter((b, i) => sum.bills.findIndex((x) => x.bill.id === b.bill.id) !== i).map((b) => b.bill.name)

  return (
    <>
      <header className="page-head">
        <div>
          <h1>{daysToPay === 1 ? 'Payday is tomorrow' : `${daysToPay} days to payday`}</h1>
          <div className="cycle-line">
            <span>
              {dayDate(cycle.start)} to {dayDate(cycle.end)}
            </span>
          </div>
          <div className="cycle-days" aria-hidden="true">
            {Array.from({ length: cycle.length }, (_, i) => (
              <i key={i} className={i < sum.daysIn - 1 ? 'gone' : i === sum.daysIn - 1 ? 'now' : ''} />
            ))}
          </div>
          {longDecember ? (
            <p className="cycle-note">
              December pay came early, so it has to last <b>{cycle.length} days</b>, until {dayDate(cycle.next)}
              {twice.length ? ` ${twice.join(', ')} ${twice.length === 1 ? 'goes' : 'go'} off twice before then, so both are set aside.` : ''}
            </p>
          ) : why ? (
            <p className="cycle-note">
              Paid early on {dayDate(cycle.next)}, because the usual day is {why}
            </p>
          ) : null}
        </div>
      </header>

      {backupDue(state, sum.today) && (
        <section className="backup-nudge" aria-labelledby="bk-h">
          <div>
            <h2 id="bk-h">{state.settings.lastBackup ? `Last backup ${dayDate(state.settings.lastBackup)}` : 'Your entries live only in this browser'}</h2>
            <p>Clearing browser data, or a phone that tidies up storage, would remove them. A backup file keeps them safe</p>
          </div>
          <div className="backup-nudge-actions">
            <button type="button" className="btn btn-quiet btn-sm" onClick={snoozeBackup}>
              Not now
            </button>
            <button type="button" className="btn btn-sm" onClick={() => downloadBackup(state)}>
              Download backup
            </button>
          </div>
        </section>
      )}

      <div className="today-grid">
        {/* Two columns on a laptop; on a phone they dissolve and the cards keep one reading order. */}
        <div className="today-left">
          <Slip sum={sum} />
          <Bills sum={sum} state={state} />
          <FirstSteps state={state} onAdd={() => onAdd()} />
          <Goals state={state} sum={sum} />
        </div>
        <div className="today-right">
          <Pace state={state} sum={sum} />
          <Afford sum={sum} state={state} />
          <Categories sum={sum} />
          <Recent state={state} onEdit={(t) => onAdd(undefined, t)} />
        </div>
      </div>
    </>
  )
}

/** A new budget's first four things to do. Each ticks itself off; the card goes once all are done or it's hidden. */
function FirstSteps({ state, onAdd }: { state: State; onAdd: () => void }) {
  const { settings } = state
  const steps: { done: boolean; title: string; text: string; act: ReactNode }[] = [
    {
      done: state.txns.some((t) => t.kind === 'spend'),
      title: 'Log something you spent',
      text: 'Type it the way you would say it, like “spar 120”',
      act: (
        <button type="button" className="btn btn-quiet btn-sm" onClick={onAdd}>
          Add
        </button>
      ),
    },
    {
      done: state.bills.length > 0,
      title: 'Add your debit orders',
      text: 'Rent, medical aid, a phone contract. They’re set aside the day you’re paid',
      act: (
        <Link to="/budget" className="btn btn-quiet btn-sm">
          Budget
        </Link>
      ),
    },
    {
      done: state.goals.length > 0,
      title: 'Start a goal',
      text: 'An emergency fund first. Even R200 each payday adds up',
      act: (
        <Link to="/goals" className="btn btn-quiet btn-sm">
          Goals
        </Link>
      ),
    },
    {
      done: !!settings.lastBackup,
      title: 'Keep a backup',
      text: 'Your entries live only in this browser',
      act: (
        <button type="button" className="btn btn-quiet btn-sm" onClick={() => downloadBackup(state)}>
          Download
        </button>
      ),
    },
  ]
  const done = steps.filter((s) => s.done).length
  if (settings.sample || settings.firstStepsHidden || done === steps.length) return null
  return (
    <section className="card first" aria-labelledby="first-h">
      <div className="card-head">
        <h2 id="first-h">First steps</h2>
        <span className="first-count num">
          {done} of {steps.length}
        </span>
      </div>
      <div className="bar first-bar" aria-hidden="true">
        <i style={v(done / steps.length)} />
      </div>
      <ol className="first-list">
        {steps.map((s) => (
          <li key={s.title} className={s.done ? 'is-done' : undefined}>
            <span className="first-tick" aria-hidden="true">
              {s.done && <Icon name="check" />}
            </span>
            <span className="first-text">
              <b>
                {s.title}
                {s.done && <span className="sr-only"> (done)</span>}
              </b>
              <small>{s.text}</small>
            </span>
            {!s.done && s.act}
          </li>
        ))}
      </ol>
      <button type="button" className="link first-hide" onClick={() => saveSettings({ firstStepsHidden: true })}>
        Hide these
      </button>
    </section>
  )
}

/** The till slip: today's number, and the sum that produced it. */
function Slip({ sum }: { sum: Summary }) {
  const over = sum.todayLeft < 0
  return (
    <section className="slip" aria-labelledby="slip-h">
      <div className="slip-label">
        <span id="slip-h">{over ? 'Over today by' : 'Safe to spend today'}</span>
        <span className="mono">{dayDate(sum.today)}</span>
      </div>
      <p className={`slip-big${over ? ' is-over' : ''}`}>
        <Money value={Math.abs(sum.todayLeft)} roll />
      </p>
      <p className="slip-sub">
        {sum.left <= 0 ? (
          <>Nothing left to spend until payday. Bills and savings are still covered.</>
        ) : over ? (
          <>Tomorrow's amount shrinks a little to make up for it.</>
        ) : (
          <>
            {randWhole(sum.allowance)} a day until payday{sum.spentToday > 0 ? `, ${randWhole(sum.spentToday)} spent today` : ''}
          </>
        )}
      </p>
      <div className={`bar slip-today${over ? ' is-over' : ' is-accent'}`} aria-hidden="true">
        <i style={v(sum.allowance > 0 ? sum.spentToday / sum.allowance : sum.spentToday > 0 ? 1 : 0)} />
      </div>
      <div className="slip-lines">
        <div>
          <span>Pay this cycle</span>
          <span>{rand(sum.income, { cents: true })}</span>
        </div>
        <div>
          <span>Spent so far</span>
          <span>−{rand(sum.spent, { cents: true })}</span>
        </div>
        {sum.committed > 0 && (
          <div>
            <span>{sum.shared ? 'Put away for debit orders' : 'Debit orders to come'}</span>
            <span>−{rand(sum.committed, { cents: true })}</span>
          </div>
        )}
        {sum.saved + sum.toSave > 0 && (
          <div>
            <span>Savings{sum.toSave > 0 ? ', incl. still to save' : ''}</span>
            <span>−{rand(sum.saved + sum.toSave, { cents: true })}</span>
          </div>
        )}
        <div className="total">
          <span>Left until payday</span>
          <span>{rand(sum.left, { cents: true })}</span>
        </div>
      </div>
    </section>
  )
}

/** "Can I afford it?": the real cost of a purchase in days, and in goals. */
function Afford({ sum, state }: { sum: Summary; state: State }) {
  const [text, setText] = useState('')
  const price = parseRand(text)
  const a = price ? canAfford(price, sum, state) : null
  const days = a ? (a.days < 1 ? 'less than a day' : a.days < 1.5 ? 'about a day' : `about ${Math.round(a.days)} days`) : ''
  return (
    <section className="card afford" aria-labelledby="afford-h">
      <h2 id="afford-h">Can I afford it?</h2>
      <MoneyField value={text} onChange={setText} label="Price" placeholder="What does it cost?" />
      {a && (
        <div className={`verdict${a.fits ? '' : ' is-no'}`} aria-live="polite">
          {a.fits ? (
            <>
              <b>Yes. That's {days} of spending money.</b>
              <p>
                Your daily amount would go from {randWhole(sum.allowance)} to {randWhole(a.newAllowance)} until payday
              </p>
            </>
          ) : (
            <>
              <b>Not from this month's money. You'd be {randWhole(a.short)} short.</b>
              <p>
                {a.fromGoal
                  ? `You could take it from ${a.fromGoal.goal.name}. That pushes the goal back about ${a.fromGoal.delayDays} days.`
                  : 'Waiting for payday, or saving for it, keeps your bills and goals safe.'}
              </p>
            </>
          )}
        </div>
      )}
    </section>
  )
}

function Bills({ sum, state }: { sum: Summary; state: State }) {
  if (!sum.bills.length && !(sum.shared && state.bills.length)) return null
  const toGo = sum.bills.filter((b) => !b.paid).length
  const per = state.settings.frequency === 'weekly' ? 'week' : 'fortnight'
  return (
    <section className="card td-bills" aria-labelledby="bills-h">
      <div className="card-head">
        <h2 id="bills-h">Debit orders</h2>
        <span className="faint">{sum.shared ? `${randWhole(sum.committed)} put away this ${per}` : toGo ? `${toGo} to go, ${randWhole(sum.committed)}` : 'All paid'}</span>
      </div>
      {sum.shared && (
        <p className="card-note">
          {sum.bills.length
            ? `Paid from what you put away each ${per}, not from this ${per}'s spending money.`
            : `None go off before payday. This ${per}'s share of ${state.bills.length === 1 ? 'your debit order' : `your ${state.bills.length} debit orders`} is still put away, ready for when they do.`}
        </p>
      )}
      <div className="list">
        {sum.bills.map(({ bill, date, paid }) => (
          <div key={bill.id + date} className={`item${paid ? ' is-done' : ''}`}>
            <div className="item-main">
              <b>{bill.name}</b>
              <span>{paid ? 'Paid' : date < sum.today ? `Was due ${shortDate(date)}` : date === sum.today ? 'Today' : dayDate(date)}</span>
            </div>
            <span className="item-amt">{randWhole(bill.amount)}</span>
            {paid ? (
              <button type="button" className="tick" onClick={() => unpayBill(bill, sum.cycle.start, sum.cycle.end)} aria-label={`Mark ${bill.name} as not paid`} title="Paid. Tap to undo">
                <Icon name="check" />
              </button>
            ) : (
              <button type="button" className="tick is-todo" onClick={() => payBill(bill, date)} aria-label={`Mark ${bill.name} as paid`} title="Mark as paid">
                <Icon name="check" />
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}

function Pace({ state, sum }: { state: State; sum: Summary }) {
  const daily = useMemo(() => dailySpend(state, sum.cycle, sum.today), [state, sum.cycle, sum.today])
  const f = sum.forecast
  return (
    <section className="card td-pace" aria-labelledby="pace-h">
      <div className="card-head">
        <h2 id="pace-h">This cycle so far</h2>
        <span className="faint num">{randWhole(sum.pace)} a day</span>
      </div>
      <p className="forecast">
        {sum.daysIn < 3 ? (
          <>It's early in the cycle. The forecast settles after a few days of spending.</>
        ) : f >= 0 ? (
          <>
            At this pace you'll have <b>{randWhole(f)}</b> spare on payday
          </>
        ) : (
          <>
            At this pace you'll run <b className="bad">{randWhole(-f)} short</b> before payday. Spending {randWhole(Math.max(0, sum.allowance))} a day keeps you on track.
          </>
        )}
      </p>
      <PaceChart cycle={sum.cycle} daily={daily} budget={Math.max(0, sum.flexBudget)} pace={sum.pace} />
    </section>
  )
}

function Categories({ sum }: { sum: Summary }) {
  const rows = sum.categories
    // Savings already shows on the slip and in Goals; this list is about spending.
    .filter((c) => c.category.group !== 'savings' && (c.category.plan > 0 || c.spent > 0))
    .sort((a, b) => b.spent / Math.max(1, b.category.plan) - a.spent / Math.max(1, a.category.plan))
    .slice(0, 6)
  return (
    <section className="card td-cats" aria-labelledby="cats-h">
      <div className="card-head">
        <h2 id="cats-h">Where it's going</h2>
        <Link to="/budget">Budget</Link>
      </div>
      {rows.length ? (
        <div className="list">
          {rows.map(({ category, spent, expected, left }) => {
            const over = left < 0
            const ahead = !over && spent > expected * 1.15 && spent - expected > 5000
            return (
              <div key={category.id} className="cat-row" style={{ '--c': colorVar(category) } as CSSProperties}>
                <div className="cat-top">
                  <b>
                    <i className="dot" aria-hidden="true" />
                    {category.name}
                  </b>
                  <span className={over ? 'bad' : ''}>
                    {over ? `${randWhole(-left)} over` : `${randWhole(left)} left`}
                    {ahead && (
                      <small className="ahead">
                        <span className="sep"> · </span>spending fast
                      </small>
                    )}
                  </span>
                </div>
                <div className={`bar is-cat${over ? ' is-over' : ''}`} aria-hidden="true" style={{ '--m': category.plan ? Math.min(1, expected / category.plan) : 0 } as CSSProperties}>
                  <i style={v(category.plan ? spent / category.plan : 1)} />
                  {category.plan > 0 && <b />}
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="empty">
          <p>Give your categories a plan to see how each one is doing.</p>
          <Link to="/budget" className="link">
            Set your budget
          </Link>
        </div>
      )}
    </section>
  )
}

function Goals({ state, sum }: { state: State; sum: Summary }) {
  if (!state.goals.length) return null
  return (
    <section className="card td-goals" aria-labelledby="goals-h">
      <div className="card-head">
        <h2 id="goals-h">Goals</h2>
        <Link to="/goals">All goals</Link>
      </div>
      <div className="list">
        {state.goals.map((g) => {
          const s = goalStatus(g, state, sum.today)
          return (
            <div key={g.id} className="goal-mini">
              <div className="cat-top">
                <b>{g.name}</b>
                <span>
                  {rand(s.saved, { cents: false })} of {rand(g.target, { cents: false })}
                </span>
              </div>
              <div className="bar is-accent" aria-hidden="true">
                <i style={v(s.saved / g.target)} />
              </div>
              <span className="faint" style={{ fontSize: 13 }}>
                {s.done ? 'Done' : s.eta ? `Reached around ${shortDate(s.eta)}` : 'Set an amount per payday to see when'}
              </span>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function Recent({ state, onEdit }: { state: State; onEdit: (t: Txn) => void }) {
  const rows = [...state.txns].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).slice(0, 5)
  if (!rows.length) return null
  return (
    <section className="card td-recent" aria-labelledby="recent-h">
      <div className="card-head">
        <h2 id="recent-h">Latest</h2>
        <Link to="/activity">Activity</Link>
      </div>
      <div className="list">
        {rows.map((t) => (
          <button key={t.id} type="button" className="item recent-item" onClick={() => onEdit(t)}>
            <EntryMark t={t} state={state} />
            <div className="item-main">
              <b>{t.note || label(state, t)}</b>
              <span>
                {relativeDay(t.date)}
                {t.note ? ` · ${label(state, t)}` : ''}
              </span>
            </div>
            <span className={`item-amt${t.kind === 'income' ? ' good' : ''}`}>{t.kind === 'income' ? `+${randWhole(t.amount)}` : randWhole(t.kind === 'save' ? Math.abs(t.amount) : t.amount)}</span>
          </button>
        ))}
      </div>
    </section>
  )
}

export function label(state: State, t: Txn) {
  if (t.kind === 'income') return 'Received'
  if (t.kind === 'save') return `${t.amount < 0 ? 'From' : 'To'} ${state.goals.find((g) => g.id === t.goalId)?.name ?? 'savings'}`
  return state.categories.find((c) => c.id === t.categoryId)?.name ?? 'Spending'
}
