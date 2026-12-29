import { type CSSProperties, useState } from 'react'
import { DateField } from '../components/Pickers.tsx'
import { centsToField, Icon, MoneyField, Sheet, HoldButton, Odometer } from '../components/ui.tsx'
import { deleteGoal, saveGoal } from '../lib/actions.ts'
import { fromDay, shortDate } from '../lib/dates.ts'
import { goalStatus } from '../lib/insights.ts'
import { parseRand, rand, randWhole } from '../lib/money.ts'
import { newId } from '../lib/store.ts'
import type { Goal, State, Txn } from '../lib/types.ts'

const longDate = (d: string) => `${shortDate(d)} ${fromDay(d).getFullYear()}`

/** Each goal says when it will be reached, and what a deadline would take. */
export function Goals({ state, today, onMove }: { state: State; today: string; onMove: (preset: Partial<Txn>) => void }) {
  const [edit, setEdit] = useState<Goal | null>(null)
  const blank = (): Goal => ({ id: newId(), name: '', target: 0, monthly: 0, createdAt: today })

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Goals</h1>
          <p>Money for later, set aside each payday before you spend</p>
        </div>
        <button type="button" className="btn goal-new" onClick={() => setEdit(blank())}>
          <Icon name="plus" />
          New goal
        </button>
      </header>

      {state.goals.length > 1 && <GoalsSummary state={state} today={today} />}

      {state.goals.length ? (
        <div className="goals">
          {state.goals.map((g) => {
            const s = goalStatus(g, state, today)
            return (
              <article key={g.id} className="card goal" aria-label={g.name}>
                {s.done && <span className="stamp">FUNDED</span>}
                <div className="goal-top">
                  <h2>{g.name}</h2>
                  {!s.done && <span className="goal-pct">{Math.floor((s.saved / Math.max(1, g.target)) * 100)}%</span>}
                </div>
                <p className="goal-fig">
                  <Odometer text={rand(s.saved, { cents: false })} /> <span className="goal-of">of {rand(g.target, { cents: false })}</span>
                </p>
                <div className="bar is-accent" aria-hidden="true">
                  <i style={{ '--v': Math.min(1, s.saved / Math.max(1, g.target)) } as CSSProperties} />
                </div>
                {s.done ? (
                  <p className="goal-note good">Reached. Spend it, or keep it as a cushion</p>
                ) : (
                  <>
                    <dl className="goal-facts">
                      <div>
                        <dt>Each payday</dt>
                        <dd>{g.monthly > 0 ? randWhole(g.monthly) : 'Not set yet'}</dd>
                      </div>
                      {g.monthly > 0 && s.eta && (
                        <div>
                          <dt>Reached around</dt>
                          <dd>{longDate(s.eta)}</dd>
                        </div>
                      )}
                      <div>
                        <dt>Still to go</dt>
                        <dd>{randWhole(s.remaining)}</dd>
                      </div>
                    </dl>
                    {g.deadline && s.needed !== undefined && (
                      <p className={`goal-note ${s.onTrack ? 'good' : 'bad'}`}>
                        {s.onTrack ? `On track for ${longDate(g.deadline)}` : `Needs ${randWhole(s.needed)} each payday to make ${longDate(g.deadline)}`}
                      </p>
                    )}
                  </>
                )}
                <div className="goal-actions">
                  <button type="button" className="btn btn-sm goal-add" onClick={() => onMove({ kind: 'save', goalId: g.id })}>
                    <Icon name="plus" />
                    Add money
                  </button>
                  {s.saved > 0 && (
                    <button type="button" className="btn btn-quiet btn-sm" onClick={() => onMove({ kind: 'save', goalId: g.id, amount: -1 })}>
                      Take out
                    </button>
                  )}
                  <button type="button" className="btn btn-quiet btn-sm" onClick={() => setEdit(g)}>
                    Edit
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      ) : (
        <FirstGoal income={state.settings.income} frequency={state.settings.frequency} onMake={(g) => setEdit({ ...blank(), ...g })} />
      )}

      <Sheet open={!!edit} onClose={() => setEdit(null)} label="Goal">
        {edit && <GoalForm key={edit.id} g={edit} isNew={!state.goals.some((x) => x.id === edit.id)} onClose={() => setEdit(null)} />}
      </Sheet>
    </>
  )
}

/** Goals South Africans save for, to start one in a tap. Dates are the next time each comes round. */
function templates(today: string): { name: string; deadline?: string }[] {
  const y = Number(today.slice(0, 4))
  const next = (md: string) => (`${y}-${md}` > today ? `${y}-${md}` : `${y + 1}-${md}`)
  return [
    { name: 'Emergency fund' },
    { name: 'School fees and uniforms', deadline: next('01-10') },
    { name: 'December holidays', deadline: next('12-01') },
    { name: 'Stokvel' },
    { name: 'Lay-by' },
    { name: 'Car deposit' },
    { name: 'Tax-free savings' },
  ]
}

function GoalForm({ g, isNew, onClose }: { g: Goal; isNew: boolean; onClose: () => void }) {
  const [name, setName] = useState(g.name)
  const [target, setTarget] = useState(centsToField(g.target))
  const [monthly, setMonthly] = useState(centsToField(g.monthly))
  const [deadline, setDeadline] = useState(g.deadline ?? '')
  const t = parseRand(target)
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim() || !t) return
        saveGoal({ ...g, name: name.trim(), target: t, monthly: parseRand(monthly) ?? 0, deadline: deadline || undefined })
        onClose()
      }}
    >
      <div className="sheet-head">
        <h2>{isNew ? 'New goal' : g.name}</h2>
        <button type="button" className="icon-btn" onClick={onClose}>
          <Icon name="x" label="Close" />
        </button>
      </div>
      <label className="field">
        <span>What it's for</span>
        <input className="input" value={name} data-autofocus={isNew || undefined} placeholder="Cape Town in April" onChange={(e) => setName(e.target.value)} />
      </label>
      {isNew && (
        <div className="chips" role="group" aria-label="Common goals">
          {templates(g.createdAt).map((t) => (
            <button
              key={t.name}
              type="button"
              className="chip"
              aria-pressed={name === t.name}
              onClick={() => {
                setName(t.name)
                if (t.deadline && !deadline) setDeadline(t.deadline)
              }}
            >
              {t.name}
            </button>
          ))}
        </div>
      )}
      <div className="row-fields">
        <MoneyField label="Target" value={target} onChange={setTarget} />
        <MoneyField label="Each payday" value={monthly} onChange={setMonthly} />
      </div>
      <div className="field">
        <span>By when (optional)</span>
        <DateField label="By when" value={deadline} min={g.createdAt} onChange={setDeadline} clearable placeholder="No date" />
      </div>
      <p className="qa-hint">
        The amount each payday is set aside before your daily spending money is worked out.
        {/tax-free/i.test(name) ? ' A tax-free savings account takes up to R46 000 a year and R500 000 in your lifetime.' : ''}
      </p>
      <div className="sheet-actions">
        {!isNew && (
          <HoldButton
            onHold={() => {
              deleteGoal(g.id)
              onClose()
            }}
          >
            <Icon name="trash" />
            Delete
          </HoldButton>
        )}
        <span className="spacer" />
        <button type="button" className="btn btn-quiet" onClick={onClose}>
          Cancel
        </button>
        <button className="btn" disabled={!name.trim() || !t}>
          Save
        </button>
      </div>
    </form>
  )
}

/** On a laptop: every goal added up, and which one finishes first. */
function GoalsSummary({ state, today }: { state: State; today: string }) {
  const all = state.goals.map((g) => ({ g, s: goalStatus(g, state, today) }))
  const saved = all.reduce((n, x) => n + Math.max(0, x.s.saved), 0)
  const target = all.reduce((n, x) => n + x.g.target, 0)
  const monthly = all.reduce((n, x) => n + (x.s.done ? 0 : x.g.monthly), 0)
  const left = all.reduce((n, x) => n + (x.s.done ? 0 : x.s.remaining), 0)
  const next = all.filter((x) => !x.s.done && x.g.monthly > 0 && x.s.eta).sort((a, b) => (a.s.eta! < b.s.eta! ? -1 : 1))[0]
  const share = Math.min(1, saved / Math.max(1, target))
  return (
    <section className="goals-sum" aria-label="All goals">
      <div className="goals-sum-main">
        <span className="goals-sum-k">Saved across {all.length} goals</span>
        <p className="goals-sum-fig">
          <Odometer text={rand(saved, { cents: false })} /> <span>of {rand(target, { cents: false })}</span>
        </p>
        <div className="goals-sum-bar" aria-hidden="true">
          <i style={{ transform: `scaleX(${share})` }} />
        </div>
      </div>
      <dl className="goals-sum-facts">
        <div>
          <dt>Each payday</dt>
          <dd>{randWhole(monthly)}</dd>
        </div>
        <div>
          <dt>Still to go</dt>
          <dd>{randWhole(left)}</dd>
        </div>
        <div>
          <dt>Next to finish</dt>
          <dd>{next ? `${next.g.name} · ${longDate(next.s.eta!)}` : 'Set an amount each payday'}</dd>
        </div>
      </dl>
    </section>
  )
}

/**
 * No goals yet: the case for an emergency fund, with the goal already worked out from their pay
 * so one tap opens it filled in. The card on the right is that goal as it would look.
 */
function FirstGoal({ income, frequency, onMake }: { income: number; frequency: State['settings']['frequency']; onMake: (g: Partial<Goal>) => void }) {
  // Three months of pay, however often it lands.
  const months3 = frequency === 'weekly' ? 13 : frequency === 'fortnightly' ? 6.5 : 3
  const round = (n: number, to: number) => Math.max(to, Math.round(n / to) * to)
  const target = income > 0 ? round(income * months3, 100_000) : 3_000_000
  const monthly = income > 0 ? round(income * 0.1, 10_000) : 150_000
  const paydays = Math.ceil(target / monthly)
  return (
    <section className="card goal-first" aria-labelledby="first-h">
      <div className="goal-first-copy">
        <h2 id="first-h">Start with an emergency fund</h2>
        <p>
          Three months of pay set aside covers a lost job, a broken car or a hospital bill without touching a credit card. Even {randWhole(20_000)} each payday adds up to {randWhole(240_000)} in a
          year.
        </p>
        <div className="goal-first-actions">
          <button type="button" className="btn" onClick={() => onMake({ name: 'Emergency fund', target, monthly })}>
            <Icon name="plus" />
            Start an emergency fund
          </button>
          <button type="button" className="btn btn-quiet" onClick={() => onMake({})}>
            Name your own goal
          </button>
        </div>
      </div>
      <div className="goal-first-demo" aria-hidden="true">
        <span className="goal-first-tag">{income > 0 ? 'Worked out from your pay' : 'An example'}</span>
        <div className="goal-top">
          <h3>Emergency fund</h3>
          <span className="goal-pct">0%</span>
        </div>
        <p className="goal-fig">
          R0 <span className="goal-of">of {randWhole(target)}</span>
        </p>
        <div className="bar is-accent">
          <i style={{ '--v': 0 } as CSSProperties} />
        </div>
        <dl className="goal-facts">
          <div>
            <dt>Each payday</dt>
            <dd>{randWhole(monthly)}</dd>
          </div>
          <div>
            <dt>Reached in</dt>
            <dd>{paydays} paydays</dd>
          </div>
        </dl>
      </div>
    </section>
  )
}
