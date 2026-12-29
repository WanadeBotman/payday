import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react'
import { Select } from '../components/Pickers.tsx'
import { TaxEstimate } from '../components/TaxEstimate.tsx'
import { centsToField, Icon, Link, Money, MoneyField, Seg, Sheet, HoldButton } from '../components/ui.tsx'
import { addToPlan, clearPlans, deleteBill, deleteCategory, saveBill, saveCategory, saveSettings, setPlan } from '../lib/actions.ts'
import { COLORS, type ColorKey, colorOf, colorVar } from '../lib/colors.ts'
import { cycleAt, cycleByIndex, inCycle, type PaySettings, periodOf, shareOf } from '../lib/cycle.ts'
import { shortDate } from '../lib/dates.ts'
import { categoryOptions, FALLBACK_CATEGORY } from '../lib/defaults.ts'
import { activeGoals, type Summary } from '../lib/insights.ts'
import { parseRand, randWhole, showField, sum } from '../lib/money.ts'
import { newId } from '../lib/store.ts'
import type { Bill, Category, Group, State, Txn } from '../lib/types.ts'

const v = (n: number) => ({ '--v': Math.max(0, Math.min(1, n)) }) as CSSProperties

const GROUPS: { key: Group; title: string; hint: string; example: string }[] = [
  {
    key: 'needs',
    title: 'Needs',
    hint: 'What it costs to live and get to work',
    example: 'Petrol, school fees, a car service',
  },
  {
    key: 'wants',
    title: 'Wants',
    hint: 'Nice to have, and the first to trim in a tight month',
    example: 'Takeaways, streaming, a weekend away',
  },
  {
    key: 'savings',
    title: 'Savings',
    hint: 'Put away as soon as you’re paid, before you spend',
    example: 'A tax-free account, an RA, a stokvel',
  },
]

/**
 * The budget dashboard: where each pay goes, then needs, wants and savings, each with a
 * card for every category and what's left in it, then the debit orders that go off on
 * their own. Every rand gets a job.
 */
export function Budget({ state, sum: s, today, onAdd }: { state: State; sum: Summary; today: string; onAdd: (t?: Partial<Txn>) => void }) {
  const { settings, categories, bills } = state
  const [editCat, setEditCat] = useState<Category | null>(null)
  const [editBill, setEditBill] = useState<Bill | null>(null)
  const [show, setShow] = useState<'all' | Group>('all')
  // Groups can be folded away to a single line, handy on a phone.
  const [folded, setFolded] = useState<ReadonlySet<Group>>(() => new Set())
  const fold = (g: Group) =>
    setFolded((f) => {
      const n = new Set(f)
      if (n.has(g)) n.delete(g)
      else n.add(g)
      return n
    })
  const last = cycleByIndex(cycleAt(today, settings).index - 1, settings)
  const lastSpent = (id: string) =>
    sum(
      state.txns.filter((t) => t.kind === 'spend' && t.categoryId === id && inCycle(t.date, last)),
      (t) => t.amount,
    )

  // Paid weekly or fortnightly, each pay carries its share of the monthly debit orders.
  const shared = periodOf(settings) > 0
  const per = settings.frequency === 'weekly' ? 'week' : 'fortnight'
  const billTotal = bills.reduce((n, b) => n + b.amount, 0)
  const income = settings.income
  const billByCat = (id: string) =>
    sum(
      bills.filter((b) => b.categoryId === id),
      (b) => shareOf(b.amount, settings),
    )
  // A category's budget already covers its own debit orders, so it never counts below them.
  const budgetOf = (c: Category) => Math.max(c.plan, billByCat(c.id))
  const inGroup = (g: Group) => categories.filter((c) => c.group === g)
  const groupTotal = (g: Group) => sum(inGroup(g), budgetOf)
  const goals = activeGoals(state.goals, state.txns)
  const goalPlan = sum(goals, (g) => g.monthly)
  const budgeted = groupTotal('needs') + groupTotal('wants')
  const saving = groupTotal('savings') + goalPlan
  const free = income - budgeted - saving
  const pct = (n: number) => (income > 0 ? Math.round((n / income) * 100) : 0)
  const savingsCat = inGroup('savings')[0]

  const status = new Map(s.categories.map((c) => [c.category.id, c]))
  const spentOf = (c: Category) => status.get(c.id)?.spent ?? 0
  const spent = sum(
    categories.filter((c) => c.group !== 'savings'),
    spentOf,
  )
  const goalSaved = sum(
    state.txns.filter((t) => t.kind === 'save' && inCycle(t.date, s.cycle)),
    (t) => t.amount,
  )
  const blank = (group: Group): Category => ({
    id: newId(),
    name: '',
    group,
    plan: 0,
    keywords: [],
    color: COLORS[categories.length % COLORS.length],
  })
  const shownGroups = GROUPS.filter((g) => show === 'all' || g.key === show)

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Budget</h1>
          <p>
            {shortDate(s.cycle.start)} to {shortDate(s.cycle.end)} · {s.daysLeft === 1 ? 'last day' : `${s.daysLeft} days left`}
          </p>
        </div>
        <div className="bd-head-actions">
          {(categories.length > 0 || bills.length > 0) && (
            <HoldButton onHold={clearPlans} ms={1200} what="clear" className="btn btn-danger-quiet">
              Clear budget
            </HoldButton>
          )}
          <button type="button" className="btn" onClick={() => setEditCat(blank(show === 'all' ? 'needs' : show))}>
            <Icon name="plus" />
            New category
          </button>
        </div>
      </header>

      <div className="bd-top">
        <section className="card bd-alloc" aria-labelledby="alloc-h">
          <div className="card-head">
            <h2 id="alloc-h">{shared ? `Each ${per}'s pay, given a job` : 'Your pay, given a job'}</h2>
          </div>
          <div className="bd-alloc-in">
            <Ring
              income={income}
              parts={[
                ...(['needs', 'wants', 'savings'] as const).flatMap((g) =>
                  categories
                    .filter((c) => c.group === g)
                    .map((c, i) => ({
                      key: c.id,
                      value: budgetOf(c),
                      color: RING_TONE[g][i % 2],
                      label: c.name,
                    })),
                ),
                {
                  key: 'goals',
                  value: goalPlan,
                  color: 'var(--accent)',
                  label: 'Savings goals',
                },
              ]}
              center={
                income === 0 ? (
                  <span>No pay set</span>
                ) : free === 0 ? (
                  <>
                    <span>Every rand</span>
                    <b>has a job</b>
                  </>
                ) : (
                  <>
                    <span>{free > 0 ? 'Not budgeted' : 'Over by'}</span>
                    <Money value={Math.abs(free)} className={`num${free < 0 ? ' bad' : ''}`} roll />
                  </>
                )
              }
            />
            <div className="bd-alloc-side">
              <IncomeField value={income} periods={settings} />
              <div className="bd-groups">
                {GROUPS.map((g) => (
                  <div key={g.key}>
                    <span>
                      <i
                        className="dot"
                        style={
                          {
                            '--c': RING_TONE[g.key][0],
                          } as CSSProperties
                        }
                        aria-hidden="true"
                      />
                      {g.title}
                    </span>
                    <b className={g.key === 'savings' ? 'acc' : undefined}>{pct(g.key === 'savings' ? saving : groupTotal(g.key))}%</b>
                    <small>{randWhole(g.key === 'savings' ? saving : groupTotal(g.key))}</small>
                  </div>
                ))}
              </div>
              {income > 0 && free > 0 && savingsCat ? (
                <div className="bd-nudge">
                  <p>
                    <b>{randWhole(free)}</b> has no job yet. Put it into Savings so every rand has one
                  </p>
                  <button type="button" className="btn btn-sm" onClick={() => addToPlan(savingsCat, free)}>
                    Add it to {savingsCat.name}
                  </button>
                </div>
              ) : income > 0 && free < 0 ? (
                <div className="bd-nudge is-over">
                  <p>
                    You've planned <b>{randWhole(-free)}</b> more than you take home. Lower a budget below to balance it
                  </p>
                </div>
              ) : (
                <p className="faint bd-guide">A common guide is 50% needs, 30% wants and 20% savings</p>
              )}
            </div>
          </div>
        </section>

        <section className="card bd-stats" aria-label="This cycle">
          <Stat label="Budgeted for spending" value={budgeted} note={income > 0 ? `${pct(budgeted)}% of your pay, plus ${randWhole(saving)} to save` : 'Add your pay to start'} />
          <Stat
            label="Spent this cycle"
            value={spent}
            note={budgeted > 0 ? `${pct2(spent, budgeted)}% of the budget, ${pct2(s.daysIn, s.cycle.length)}% of the way to payday` : 'Nothing budgeted yet'}
          />
          <Stat
            label={budgeted - spent >= 0 ? 'Left in your budgets' : 'Over your budgets'}
            value={Math.abs(budgeted - spent)}
            bad={budgeted - spent < 0}
            note={budgeted - spent > 0 ? `About ${randWhole((budgeted - spent) / s.daysLeft)} a day until payday` : 'Move money from another category to cover it'}
          />
        </section>
      </div>

      <div className="bd-bar-row">
        <h2>Categories</h2>
        <Seg
          label="Show"
          value={show}
          onChange={setShow}
          options={[
            ['all', 'All'],
            ['needs', 'Needs'],
            ['wants', 'Wants'],
            ['savings', 'Savings'],
          ]}
        />
      </div>

      {shownGroups.map((g) => {
        const cats = inGroup(g.key)
        const isSave = g.key === 'savings'
        const total = isSave ? saving : groupTotal(g.key)
        const used = isSave ? sum(cats, spentOf) + goalSaved : sum(cats, spentOf)
        const left = total - used
        const shut = folded.has(g.key)
        return (
          <section key={g.key} className={`bd-group is-${g.key}`} aria-labelledby={`grp-${g.key}`}>
            <header className="bd-group-head">
              <div>
                <h3 id={`grp-${g.key}`}>
                  <button type="button" className="bd-fold" aria-expanded={!shut} aria-controls={`grp-body-${g.key}`} onClick={() => fold(g.key)}>
                    {g.title}
                    <Icon name={shut ? 'fold-shut' : 'fold-open'} />
                  </button>
                </h3>
                <p>{g.hint}</p>
              </div>
              <p className="bd-group-sum">
                {total === 0 ? (
                  <span>Nothing planned yet</span>
                ) : isSave ? (
                  left > 0 ? (
                    <>
                      <b>{randWhole(left)}</b> still to put away <span>of {randWhole(total)}</span>
                    </>
                  ) : (
                    <>
                      <b>{randWhole(used)}</b> put away <span>· the full plan</span>
                    </>
                  )
                ) : (
                  <>
                    <b className={left < 0 ? 'bad' : undefined}>{randWhole(Math.abs(left))}</b> {left < 0 ? 'over' : 'left'} <span>of {randWhole(total)}</span>
                  </>
                )}
              </p>
              <div className={`bd-group-bar${!isSave && left < 0 ? ' is-over' : ''}`} aria-hidden="true">
                <i style={v(total > 0 ? used / total : 0)} />
              </div>
            </header>
            <div className="bd-grid" id={`grp-body-${g.key}`} hidden={shut}>
              {cats.map((c) => (
                <Tile
                  key={c.id}
                  c={c}
                  spent={spentOf(c)}
                  budget={budgetOf(c)}
                  bills={billByCat(c.id)}
                  last={lastSpent(c.id)}
                  pace={s.daysIn / s.cycle.length}
                  onEdit={() => setEditCat(c)}
                  onSpend={() => onAdd({ kind: 'spend', categoryId: c.id })}
                />
              ))}
              {isSave && goals.length > 0 && <GoalsTile saved={goalSaved} plan={goalPlan} count={goals.length} onSave={() => onAdd({ kind: 'save' })} />}
              <button type="button" className="bd-new" onClick={() => setEditCat(blank(g.key))}>
                <Icon name="plus" />
                <b>New {g.key === 'needs' ? 'need' : g.key === 'wants' ? 'want' : 'savings category'}</b>
                <span>{g.example}</span>
              </button>
            </div>
          </section>
        )
      })}

      <section className="card span" aria-labelledby="bills-h">
        <div className="card-head">
          <h2 id="bills-h">Debit orders</h2>
          <button
            type="button"
            className="btn btn-quiet btn-sm"
            onClick={() =>
              setEditBill({
                id: newId(),
                name: '',
                amount: 0,
                day: 1,
                categoryId: categories.find((c) => c.id === 'home')?.id ?? categories[0]?.id ?? '',
              })
            }
          >
            <Icon name="plus" />
            Debit order
          </button>
        </div>
        {bills.length ? (
          <div className="list bd-bills">
            <div className="bd-bills-head" aria-hidden="true">
              <span>Day</span>
              <span>Debit order</span>
              <span>Category</span>
              <span>Amount</span>
            </div>
            {[...bills]
              .sort((a, b) => a.day - b.day)
              .map((b) => {
                const c = categories.find((x) => x.id === b.categoryId)
                return (
                  <button key={b.id} type="button" className="item bd-bill" onClick={() => setEditBill(b)}>
                    <i
                      className="dot"
                      style={
                        {
                          '--c': c ? colorVar(c) : 'var(--ink-3)',
                        } as CSSProperties
                      }
                      aria-hidden="true"
                    />
                    <div className="item-main">
                      <b>{b.name}</b>
                      <span>
                        On the {ordinal(b.day)} · {c?.name ?? 'No category'}
                      </span>
                    </div>
                    <span className="bd-bill-day" aria-hidden="true">
                      {ordinal(b.day)}
                    </span>
                    <span className="bd-bill-cat" aria-hidden="true">
                      {c?.name ?? 'No category'}
                    </span>
                    <span className="item-amt">
                      {randWhole(b.amount)}
                      {shared && (
                        <small className="faint">
                          {' '}
                          · {randWhole(shareOf(b.amount, settings))} a {per}
                        </small>
                      )}
                    </span>
                  </button>
                )
              })}
            <div className="bd-bills-total">
              <span>
                {bills.length} debit order{bills.length === 1 ? '' : 's'}, set aside on payday
              </span>
              <b>
                {randWhole(billTotal)}
                {shared && (
                  <small className="faint">
                    {' '}
                    · {randWhole(shareOf(billTotal, settings))} a {per}
                  </small>
                )}
              </b>
            </div>
          </div>
        ) : (
          <div className="empty">
            <p>Rent, medical aid, a phone contract: add what goes off every month, and it's set aside as soon as you're paid.</p>
          </div>
        )}
      </section>

      <CategorySheet c={editCat} categories={categories} onClose={() => setEditCat(null)} />
      <BillSheet b={editBill} state={state} onClose={() => setEditBill(null)} />
    </>
  )
}

const pct2 = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0)

function Stat({ label, value, note, bad }: { label: string; value: number; note: string; bad?: boolean }) {
  return (
    <div className="bd-stat">
      <span>{label}</span>
      <Money value={value} className={`num${bad ? ' bad' : ''}`} roll />
      <p>{note}</p>
    </div>
  )
}

/** The pay as a ring: one arc per category in its colour, savings in green, the gap is what's not budgeted. */
/** The ring is shaded by group, in two alternating steps so neighbours stay apart: needs in grey, wants in brass, savings in navy. */
const RING_TONE = {
  needs: ['var(--ink-2)', 'color-mix(in oklab, var(--ink-2) 62%, var(--surface))'],
  wants: ['var(--brass)', 'color-mix(in oklab, var(--brass) 60%, var(--surface))'],
  savings: ['var(--accent)', 'color-mix(in oklab, var(--accent) 70%, var(--surface))'],
}

function Ring({ income, parts, center }: { income: number; parts: { key: string; value: number; color: string; label: string }[]; center: ReactNode }) {
  const [drawn, setDrawn] = useState(false)
  useEffect(() => {
    const id = requestAnimationFrame(() => setDrawn(true))
    return () => cancelAnimationFrame(id)
  }, [])
  const total = Math.max(
    income,
    sum(parts, (p) => p.value),
    1,
  )
  const R = 80
  const C = 2 * Math.PI * R
  const gap = 2.5
  const arcs = parts.filter((p) => p.value > 0)
  const lens = arcs.map((p) => (p.value / total) * C)
  const starts = lens.map((_, i) => sum(lens.slice(0, i), (l) => l))
  return (
    <div className="ring">
      <svg viewBox="0 0 200 200" role="img" aria-label="Where your pay goes">
        <circle className="ring-track" cx="100" cy="100" r={R} />
        {arcs.map((p, i) => {
          const len = lens[i]
          const start = starts[i]
          const shownLen = drawn ? Math.max(0, len - gap) : 0
          return (
            <circle key={p.key} className="ring-arc" cx="100" cy="100" r={R} stroke={p.color} strokeDasharray={`${shownLen} ${C}`} strokeDashoffset={-start} style={{ transitionDelay: `${i * 35}ms` }}>
              <title>{`${p.label}: ${randWhole(p.value)}`}</title>
            </circle>
          )
        })}
      </svg>
      <div className="ring-center">{center}</div>
    </div>
  )
}

function Tile({
  c,
  spent,
  budget,
  bills,
  last,
  pace,
  onEdit,
  onSpend,
}: {
  c: Category
  spent: number
  budget: number
  bills: number
  last: number
  pace: number
  onEdit: () => void
  onSpend: () => void
}) {
  const isSave = c.group === 'savings'
  const left = budget - spent
  // Saving more than planned is good news, so only spending can go over.
  const over = !isSave && left < 0
  const done = isSave && budget > 0 && left <= 0
  const ahead = !isSave && !over && budget > 0 && spent > budget * pace * 1.1
  const label =
    budget === 0 ? (isSave ? 'nothing planned yet' : 'no budget yet') : isSave ? (done ? 'put away, all done' : 'still to put away') : over ? 'over budget' : ahead ? 'left, spending fast' : 'left'
  return (
    <article className={`bd-tile${over ? ' is-over' : ''}${isSave ? ' is-save' : ''}`} style={{ '--c': colorVar(c) } as CSSProperties}>
      <header>
        <i className="dot" aria-hidden="true" />
        <button type="button" className="bd-name" onClick={onEdit}>
          {c.name}
        </button>
        <button type="button" className="icon-btn icon-sm" onClick={onEdit}>
          <Icon name="pencil" label={`Edit ${c.name}`} />
        </button>
      </header>
      <p className="bd-left">
        <Money value={done ? spent : Math.abs(left)} className={`num${over ? ' bad' : ''}`} />
        <span>{label}</span>
      </p>
      <div className={`bar is-cat bd-meter${over ? ' is-over' : ''}`} aria-hidden="true" style={{ '--m': Math.min(1, pace) } as CSSProperties}>
        <i style={v(budget > 0 ? spent / budget : spent > 0 ? 1 : 0)} />
        {budget > 0 && !isSave && <b />}
      </div>
      <div className="bd-line">
        <span>
          {randWhole(spent)} {isSave ? 'saved' : 'spent'}
        </span>
        <BudgetInput c={c} />
      </div>
      <footer>
        <span>{bills > 0 ? `${randWhole(bills)} by debit order` : last > 0 ? `Last cycle ${randWhole(last)}` : 'Nothing last cycle'}</span>
        <button type="button" className="bd-spend" onClick={onSpend} aria-label={`${isSave ? 'Save into' : 'Spend from'} ${c.name}`}>
          <Icon name="plus" />
          {isSave ? 'Save' : 'Spend'}
        </button>
      </footer>
    </article>
  )
}

/** Goals live on their own page; here they show as one card in Savings, so the whole plan is in one place. */
function GoalsTile({ saved, plan, count, onSave }: { saved: number; plan: number; count: number; onSave: () => void }) {
  const left = plan - saved
  const done = plan > 0 && left <= 0
  return (
    <article className="bd-tile is-save" style={{ '--c': 'var(--accent)' } as CSSProperties}>
      <header>
        <i className="dot" aria-hidden="true" />
        <Link to="/goals" className="bd-name">
          Savings goals
        </Link>
        <Link to="/goals" className="icon-btn icon-sm" aria-label="Open goals">
          <Icon name="right" />
        </Link>
      </header>
      <p className="bd-left">
        <Money value={done ? saved : Math.max(0, left)} className="num" />
        <span>{plan === 0 ? 'nothing planned yet' : done ? 'put away, all done' : 'still to put away'}</span>
      </p>
      <div className="bar is-cat bd-meter" aria-hidden="true">
        <i style={v(plan > 0 ? saved / plan : 0)} />
      </div>
      <div className="bd-line">
        <span>{randWhole(saved)} saved</span>
        <span>of {randWhole(plan)}</span>
      </div>
      <footer>
        <span>
          {count} {count === 1 ? 'goal' : 'goals'}
        </span>
        <button type="button" className="bd-spend" onClick={onSave}>
          <Icon name="plus" />
          Save
        </button>
      </footer>
    </article>
  )
}

/** The budget figure, edited in place. Saves as you type, like the rest of the plan. */
function BudgetInput({ c }: { c: Category }) {
  const [text, setText] = useState(centsToField(c.plan))
  const typing = useRef(false)
  const [edited, setEdited] = useState(false)
  // Follow changes made elsewhere, like the category sheet, but never while typing here.
  useEffect(() => {
    if (!typing.current) setText(centsToField(c.plan))
  }, [c.plan])
  // Spaced like every other figure; from the first keystroke it shows exactly what you type.
  const shown = edited ? text : showField(text)
  return (
    <label className="bd-input">
      <span>of R</span>
      <input
        inputMode="decimal"
        aria-label={`Budget for ${c.name}`}
        placeholder="0"
        value={shown}
        style={{ width: `${Math.max(3, shown.length) + 0.5}ch` }}
        onFocus={() => (typing.current = true)}
        onBlur={() => {
          typing.current = false
          setEdited(false)
        }}
        onChange={(e) => {
          setEdited(true)
          setText(e.target.value)
          const n = parseRand(e.target.value)
          if (n !== null || e.target.value.trim() === '') setPlan(c.id, n ?? 0)
        }}
      />
    </label>
  )
}

const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`

function IncomeField({ value, periods }: { value: number; periods: PaySettings }) {
  const [text, setText] = useState(centsToField(value))
  const [tax, setTax] = useState(false)
  return (
    <div className="stack" style={{ gap: 8 }}>
      <MoneyField
        label="Take-home pay"
        value={text}
        onChange={(v) => {
          setText(v)
          const c = parseRand(v)
          if (c !== null || v.trim() === '') saveSettings({ income: c ?? 0 }, false)
        }}
      />
      <button type="button" className="link text-btn" style={{ justifySelf: 'start', fontSize: 13 }} onClick={() => setTax(true)}>
        Work it out from my salary before tax
      </button>
      <TaxEstimate
        pay={periods}
        open={tax}
        onClose={() => setTax(false)}
        onUse={(net) => {
          setText(centsToField(net))
          saveSettings({ income: net })
          setTax(false)
        }}
      />
    </div>
  )
}

/**
 * Deleting asks once, right under the sheet's title, so it can't happen by a stray tap
 * and the question is never below the fold on a phone. Undo stays in the toast after.
 */
function ConfirmDelete({ what, detail, onCancel, onDelete }: { what: string; detail: string; onCancel: () => void; onDelete: () => void }) {
  return (
    <div className="confirm" role="alertdialog" aria-labelledby="confirm-h" aria-describedby="confirm-p">
      <div>
        <b id="confirm-h">Delete {what}?</b>
        <p id="confirm-p">{detail}</p>
      </div>
      <div className="confirm-actions">
        <button type="button" className="btn btn-quiet btn-sm" onClick={onCancel} autoFocus>
          Keep it
        </button>
        <button type="button" className="btn btn-danger btn-sm" onClick={onDelete}>
          <Icon name="trash" />
          Delete
        </button>
      </div>
    </div>
  )
}

function CategorySheet({ c, categories, onClose }: { c: Category | null; categories: Category[]; onClose: () => void }) {
  return (
    <Sheet open={!!c} onClose={onClose} label="Category">
      {c && <CategoryForm key={c.id} c={c} categories={categories} onClose={onClose} />}
    </Sheet>
  )
}

function CategoryForm({ c, categories, onClose }: { c: Category; categories: Category[]; onClose: () => void }) {
  const [name, setName] = useState(c.name)
  const [group, setGroup] = useState<Group>(c.group)
  const [words, setWords] = useState(c.keywords.join(', '))
  const [plan, setPlanText] = useState(centsToField(c.plan))
  const [color, setColor] = useState<ColorKey>(colorOf(c))
  const isNew = !c.name
  const [asking, setAsking] = useState(false)
  const canDelete = !isNew
  // Where its entries go: deleteCategory keeps savings with savings when it can.
  const home = (c.group === 'savings' && categories.find((x) => x.group === 'savings' && x.id !== c.id)) || categories.find((x) => x.id === FALLBACK_CATEGORY && x.id !== c.id)
  const remove = () => {
    deleteCategory(c.id)
    onClose()
  }
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim()) return
        saveCategory({
          ...c,
          name: name.trim(),
          group,
          color,
          plan: parseRand(plan) ?? 0,
          keywords: words
            .split(',')
            .map((w) => w.trim().toLowerCase())
            .filter(Boolean),
        })
        onClose()
      }}
    >
      <div className="sheet-head">
        <h2>{isNew ? (c.group === 'savings' ? 'New savings category' : 'New category') : c.name}</h2>
        <div className="sheet-tools">
          {canDelete && (
            <button type="button" className="icon-btn is-danger" onClick={() => setAsking(true)} aria-pressed={asking}>
              <Icon name="trash" label={`Delete ${c.name}`} />
            </button>
          )}
          <button type="button" className="icon-btn" onClick={onClose}>
            <Icon name="x" label="Close" />
          </button>
        </div>
      </div>
      {asking && (
        <ConfirmDelete
          what={c.name}
          detail={`${home ? `Its entries and debit orders move to ${home.name}` : 'Its entries keep counting with no category'}, so your totals stay right. You can undo straight after`}
          onCancel={() => setAsking(false)}
          onDelete={remove}
        />
      )}
      <label className="field">
        <span>Name</span>
        <input
          className="input"
          value={name}
          data-autofocus={isNew || undefined}
          placeholder={group === 'savings' ? 'Tax-free savings, RA, stokvel' : 'Petrol, school fees, gym'}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <div className="row-fields">
        <MoneyField label={group === 'savings' ? 'To put away each cycle' : 'Budget each cycle'} value={plan} onChange={setPlanText} />
        <div className="field">
          <span>Kind</span>
          <Seg
            label="Kind"
            value={group}
            onChange={setGroup}
            options={[
              ['needs', 'Need'],
              ['wants', 'Want'],
              ['savings', 'Saving'],
            ]}
          />
        </div>
      </div>
      {group === 'savings' ? (
        <p className="qa-hint">Money filed here counts as saved, not spent, and its budget is set aside on payday like a goal.</p>
      ) : (
        <div className="field">
          <span>Colour</span>
          <div className="swatches" role="radiogroup" aria-label="Colour">
            {COLORS.map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={color === k}
                aria-label={k}
                className="swatch"
                style={{ '--c': `var(--cat-${k})` } as CSSProperties}
                onClick={() => setColor(k)}
              />
            ))}
          </div>
        </div>
      )}
      <label className="field">
        <span>Words that file an entry here</span>
        <input className="input" value={words} placeholder={group === 'savings' ? 'tfsa, easy equities, satrix' : 'checkers, woolies, spar'} onChange={(e) => setWords(e.target.value)} />
      </label>
      <p className="qa-hint">When you type "spar 120" in Add, any of these words sends it to this category.</p>
      <div className="sheet-actions">
        {canDelete && (
          <HoldButton onHold={remove}>
            <Icon name="trash" />
            Delete
          </HoldButton>
        )}
        <span className="spacer" />
        <button type="button" className="btn btn-quiet" onClick={onClose}>
          Cancel
        </button>
        <button className="btn" disabled={!name.trim()}>
          Save
        </button>
      </div>
    </form>
  )
}

function BillSheet({ b, state, onClose }: { b: Bill | null; state: State; onClose: () => void }) {
  return (
    <Sheet open={!!b} onClose={onClose} label="Debit order">
      {b && <BillForm key={b.id} b={b} state={state} onClose={onClose} />}
    </Sheet>
  )
}

function BillForm({ b, state, onClose }: { b: Bill; state: State; onClose: () => void }) {
  const [name, setName] = useState(b.name)
  const [amount, setAmount] = useState(centsToField(b.amount))
  const [day, setDay] = useState(b.day)
  const [cat, setCat] = useState(b.categoryId)
  const isNew = !state.bills.some((x) => x.id === b.id)
  const cents = parseRand(amount)
  const [asking, setAsking] = useState(false)
  const remove = () => {
    deleteBill(b.id)
    onClose()
  }
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim() || !cents) return
        saveBill({
          ...b,
          name: name.trim(),
          amount: cents,
          day,
          categoryId: cat,
        })
        onClose()
      }}
    >
      <div className="sheet-head">
        <h2>{isNew ? 'New debit order' : b.name}</h2>
        <div className="sheet-tools">
          {!isNew && (
            <button type="button" className="icon-btn is-danger" onClick={() => setAsking(true)} aria-pressed={asking}>
              <Icon name="trash" label={`Delete ${b.name}`} />
            </button>
          )}
          <button type="button" className="icon-btn" onClick={onClose}>
            <Icon name="x" label="Close" />
          </button>
        </div>
      </div>
      {asking && (
        <ConfirmDelete
          what={b.name}
          detail="It stops being set aside each payday. Payments already made stay in your history. You can undo straight after"
          onCancel={() => setAsking(false)}
          onDelete={remove}
        />
      )}
      <label className="field">
        <span>Name</span>
        <input className="input" value={name} data-autofocus={isNew || undefined} placeholder="Medical aid" onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="row-fields">
        <MoneyField label="Amount" value={amount} onChange={setAmount} />
        <div className="field">
          <span>Goes off on the</span>
          <Select label="Day of the month" value={String(day)} onChange={(v) => setDay(Number(v))} options={Array.from({ length: 31 }, (_, i) => [String(i + 1), ordinal(i + 1)] as const)} />
        </div>
      </div>
      <div className="field">
        <span>Category</span>
        <Select label="Category" value={cat} onChange={setCat} options={categoryOptions(state.categories, cat)} />
      </div>
      <div className="sheet-actions">
        {!isNew && (
          <HoldButton onHold={remove}>
            <Icon name="trash" />
            Delete
          </HoldButton>
        )}
        <span className="spacer" />
        <button type="button" className="btn btn-quiet" onClick={onClose}>
          Cancel
        </button>
        <button className="btn" disabled={!name.trim() || !cents}>
          Save
        </button>
      </div>
    </form>
  )
}
