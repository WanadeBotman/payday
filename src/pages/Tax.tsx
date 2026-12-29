import { type CSSProperties, useEffect, useState } from 'react'
import { Select } from '../components/Pickers.tsx'
import { centsToField, Icon, MoneyField, Odometer, Seg } from '../components/ui.tsx'
import { saveSettings } from '../lib/actions.ts'
import { cyclesPerYear } from '../lib/cycle.ts'
import { parseRand, rand, randWhole } from '../lib/money.ts'
import { type Age, BRACKET_TABLE, medicalCredit, payslip, ratesOutOfDate, TAX_YEAR } from '../lib/tax.ts'
import { today } from '../lib/dates.ts'
import type { State } from '../lib/types.ts'

/**
 * The tax calculator: a salary before tax becomes a payslip, with PAYE, UIF, medical aid,
 * retirement and anything else taken off, then what the employer adds on top and where
 * the salary sits in the SARS brackets. Inputs stay on this device, like everything else.
 */

const KEY = 'payday:tax'
type Per = 'period' | 'year'
interface Fields {
  gross: string
  per: Per
  periods: number
  age: Age
  members: number
  medical: string
  retirement: string
  other: string
  bonus: string
}

const FREQ: [string, string][] = [
  ['12', 'Monthly'],
  ['26', 'Fortnightly'],
  ['52', 'Weekly'],
]
const PERIOD: Record<number, { noun: string; per: string; short: string }> = {
  12: { noun: 'month', per: 'a month', short: 'mo' },
  26: { noun: 'fortnight', per: 'a fortnight', short: 'fn' },
  52: { noun: 'week', per: 'a week', short: 'wk' },
}

function load(periods: number, income: number): Fields {
  const blank: Fields = { gross: '', per: 'period', periods, age: 'under65', members: 0, medical: '', retirement: '', other: '', bonus: '' }
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...blank, ...JSON.parse(raw) }
  } catch {
    // Nothing saved, or blocked storage: start empty.
  }
  // A first visit starts from a salary that would give about today's take-home pay.
  return income > 0 ? { ...blank, gross: centsToField(Math.round((income * 1.28) / 100_000) * 100_000) } : blank
}

const pct = (n: number, d = 1) => `${(n * 100).toFixed(d).replace(/\.0$/, '')}%`

export function Tax({ state }: { state: State }) {
  const own = cyclesPerYear(state.settings)
  const [f, setF] = useState<Fields>(() => load(own, state.settings.income))
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(f))
    } catch {
      // Storage full or blocked: the calculator still works for this visit.
    }
  }, [f])
  const set = <K extends keyof Fields>(k: K, v: Fields[K]) => setF((x) => ({ ...x, [k]: v }))

  const P = PERIOD[f.periods] ?? PERIOD[12]
  const typed = parseRand(f.gross) ?? 0
  const gross = f.per === 'year' ? Math.round(typed / f.periods) : typed
  const slip = payslip({
    gross,
    periods: f.periods,
    age: f.age,
    members: f.members,
    medical: f.members > 0 ? (parseRand(f.medical) ?? 0) : 0,
    retirement: parseRand(f.retirement) ?? 0,
    other: parseRand(f.other) ?? 0,
    bonus: parseRand(f.bonus) ?? 0,
  })
  const has = gross > 0
  const takeHome = Math.round(slip.net / 100) * 100
  const canUse = has && f.periods === own && takeHome > 0 && takeHome !== state.settings.income

  // On a phone the payslip sits below the form, so a small bar keeps the take-home in view
  // until the payslip itself scrolls onto the screen.
  const [slipSeen, setSlipSeen] = useState(true)
  // On a phone the optional deductions start folded, unless one is already filled in.
  const [more, setMore] = useState(() => !!(f.retirement || f.other || f.bonus))
  const useBtn = canUse && (
    <button type="button" className="btn tx-use" onClick={() => saveSettings({ income: takeHome })}>
      <Icon name="check" />
      Use {randWhole(takeHome)} as my pay
    </button>
  )
  useEffect(() => {
    const el = document.getElementById('tx-slip')
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setSlipSeen(e.isIntersecting || e.boundingClientRect.top < 0), { rootMargin: '0px 0px -80px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Tax</h1>
          <p>SARS rates for the {TAX_YEAR} tax year, 1 March 2026 to 28 February 2027</p>
          {ratesOutOfDate(today()) && (
            <p className="tx-stale" role="status">
              That tax year has ended. New rates usually start on 1 March, so these figures may be out by a little until Payday is updated
            </p>
          )}
        </div>
        {useBtn && <div className="tx-use-top">{useBtn}</div>}
      </header>

      <div className="tx-layout">
        <form className="card tx-form" onSubmit={(e) => e.preventDefault()} aria-label="Your pay">
          <fieldset>
            <legend>Salary</legend>
            <div className="field">
              <span>Paid</span>
              <Seg label="Paid" value={String(f.periods)} onChange={(v) => set('periods', Number(v))} options={FREQ} />
            </div>
            <div className="tx-salary">
              <MoneyField
                label={f.per === 'year' ? 'Salary a year, before tax' : `Salary ${P.per}, before tax`}
                value={f.gross}
                onChange={(v) => set('gross', v)}
                placeholder={f.per === 'year' ? '420 000' : '35 000'}
              />
              <div className="tx-per">
                <Seg
                  label="Salary entered"
                  value={f.per}
                  onChange={(v) => setF((x) => ({ ...x, per: v, gross: convert(x.gross, x.per, v, x.periods) }))}
                  options={[
                    ['period', `Per ${P.noun}`],
                    ['year', 'Per year'],
                  ]}
                />
              </div>
            </div>
            <div className="field">
              <span>Your age on 28 February 2027</span>
              <Seg
                label="Age"
                value={f.age}
                onChange={(v) => set('age', v)}
                options={[
                  ['under65', 'Under 65'],
                  ['65to74', '65 to 74'],
                  ['75plus', '75 or older'],
                ]}
              />
            </div>
          </fieldset>

          <fieldset>
            <legend>Medical aid</legend>
            <div className="field">
              <span>People on your medical aid</span>
              <Select
                label="People on your medical aid"
                value={String(f.members)}
                onChange={(v) => set('members', Number(v))}
                options={[['0', 'No medical aid'], ['1', 'Just me'], ...[2, 3, 4, 5, 6, 7].map((n) => [String(n), `Me and ${n - 1} ${n === 2 ? 'dependant' : 'dependants'}`] as const)]}
              />
            </div>
            {f.members > 0 && (
              <>
                <MoneyField label="Your share of the premium a month" value={f.medical} onChange={(v) => set('medical', v)} placeholder="2 400" />
                <p className="qa-hint">Discovery, Bonitas, Momentum, GEMS: use what comes off your payslip, not what your employer adds.</p>
              </>
            )}
          </fieldset>

          <fieldset className={`tx-more${more ? '' : ' is-shut'}`}>
            <legend>Other deductions</legend>
            <button type="button" className="tx-more-btn" onClick={() => setMore(true)} aria-expanded={more}>
              <Icon name="plus" />
              <span>
                <b>Pension, other deductions or a bonus</b>
                <small>Optional. Retirement contributions lower your tax</small>
              </span>
            </button>
            <MoneyField label={`Pension, provident or RA ${P.per}`} value={f.retirement} onChange={(v) => set('retirement', v)} placeholder="0" />
            <MoneyField label={`Anything else off your payslip ${P.per}`} value={f.other} onChange={(v) => set('other', v)} placeholder="Union fees, a staff loan" />
            <MoneyField label="Bonus or 13th cheque this tax year" value={f.bonus} onChange={(v) => set('bonus', v)} placeholder="0" />
          </fieldset>
        </form>

        <div className="tx-results">
          <Payslip slip={slip} has={has} per={P} periods={f.periods} />
          {useBtn && <div className="tx-use-low">{useBtn}</div>}
          {has && (
            <>
              <Rand slip={slip} />
              <div className="tx-pair">
                <Brackets slip={slip} />
                <Extras slip={slip} members={f.members} per={P} />
              </div>
            </>
          )}
        </div>
      </div>

      <button
        type="button"
        className={`tx-live${has && !slipSeen ? ' is-on' : ''}`}
        tabIndex={has && !slipSeen ? 0 : -1}
        aria-hidden={!has || slipSeen}
        onClick={() => document.getElementById('tx-slip')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
      >
        <span>Take-home {P.per}</span>
        <b>{randWhole(slip.net)}</b>
        <Icon name="down" />
      </button>

      <p className="tx-foot">
        An estimate on SARS’s published rates. A real payslip can differ with allowances, a company car, overtime or other fringe benefits, and your yearly assessment settles the exact amount. Worked
        out on this device; nothing you type is sent anywhere
      </p>
    </>
  )
}

/** Switching between a monthly and a yearly salary keeps the same salary, just written the other way. */
function convert(text: string, from: Per, to: Per, periods: number) {
  const n = parseRand(text)
  if (!n || from === to) return text
  return centsToField(to === 'year' ? n * periods : Math.round(n / periods / 100) * 100)
}

type Slip = ReturnType<typeof payslip>

/** The payslip itself: the one rich object on the page, printed on the vault paper. */
function Payslip({ slip, has, per, periods }: { slip: Slip; has: boolean; per: { per: string }; periods: number }) {
  const rows: [string, number][] = [
    ['PAYE income tax', slip.paye],
    ['UIF', slip.uif],
    ['Medical aid', slip.medical],
    ['Retirement', slip.retirement],
    ['Other', slip.other],
  ]
  const shown = rows.filter(([, v], i) => i < 2 || v > 0)
  const deductions = slip.gross - slip.net
  return (
    <section className="tx-slip" id="tx-slip" aria-labelledby="slip-h">
      <div className="tx-slip-main">
        <div className="tx-slip-top">
          <h2 id="slip-h">Take-home {per.per}</h2>
          <span className="tx-slip-tag">Payslip estimate</span>
        </div>
        <p className="tx-slip-net">
          <Odometer text={has ? rand(slip.net, { cents: true }) : 'R0.00'} />
        </p>
        <p className="tx-slip-sub">
          {has ? (
            <>
              {pct(slip.gross > 0 ? slip.net / slip.gross : 0, 0)} of your salary reaches your account · <span className="nowrap">{randWhole(slip.net * periods)} a year</span>
            </>
          ) : (
            'Type your salary before tax to see your payslip'
          )}
        </p>
      </div>
      <div className="tx-slip-lines" aria-live="polite">
        <div className="tx-slip-head">
          <span>Earnings</span>
          <span>Amount</span>
        </div>
        <div>
          <span>Basic salary</span>
          <span>{rand(slip.gross, { cents: true })}</span>
        </div>
        <div className="tx-slip-head">
          <span>Deductions</span>
          <span />
        </div>
        {shown.map(([k, v]) => (
          <div key={k}>
            <span>{k}</span>
            <span>{v ? `−${rand(v, { cents: true })}` : rand(0, { cents: true })}</span>
          </div>
        ))}
        <div className="tx-slip-total">
          <span>Total deductions</span>
          <span>−{rand(deductions, { cents: true })}</span>
        </div>
        <div className="tx-slip-total is-net">
          <span>Net pay</span>
          <span>{rand(slip.net, { cents: true })}</span>
        </div>
      </div>
    </section>
  )
}

/** Every R100 of salary, split the way the payslip splits it. */
function Rand({ slip }: { slip: Slip }) {
  const parts = [
    { key: 'net', label: 'Take-home', value: slip.net },
    { key: 'paye', label: 'Income tax', value: slip.paye },
    { key: 'uif', label: 'UIF', value: slip.uif },
    { key: 'med', label: 'Medical aid', value: slip.medical },
    { key: 'ret', label: 'Retirement', value: slip.retirement },
    { key: 'oth', label: 'Other', value: slip.other },
  ].filter((p) => p.value > 0)
  const of100 = (v: number) => Math.round((v / slip.gross) * 1000) / 10
  return (
    <section className="card tx-rand" aria-labelledby="rand-h">
      <div className="card-head">
        <h2 id="rand-h">Of every R100 you earn</h2>
        <span className="faint">Effective tax rate {pct(slip.effective)}</span>
      </div>
      <div className="tx-bar" role="img" aria-label={parts.map((p) => `${p.label} R${of100(p.value)}`).join(', ')}>
        {parts.map((p, i) => (
          <i key={p.key} className={`sw-${p.key}`} style={{ '--w': p.value / slip.gross, '--d': `${i * 60}ms` } as CSSProperties} />
        ))}
      </div>
      <ul className="tx-legend">
        {parts.map((p) => (
          <li key={p.key}>
            <i className={`sw-${p.key}`} aria-hidden="true" />
            <span>{p.label}</span>
            <b>R{of100(p.value).toFixed(2)}</b>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The SARS brackets as a ladder, with the step this salary stands on. */
function Brackets({ slip }: { slip: Slip }) {
  const taxable = slip.year.taxable / 100
  const k = (n: number) => (n >= 1_000_000 ? `R${(n / 1_000_000).toFixed(2).replace(/0$/, '')}m` : n === 0 ? 'R0' : `R${Math.round(n / 1000)}k`)
  const keep = 1 - slip.marginal - (slip.uif < Math.round(slip.gross * 0.01) ? 0 : 0.01)
  return (
    <section className="card tx-brackets" aria-labelledby="br-h">
      <div className="card-head">
        <h2 id="br-h">Your tax bracket</h2>
        <span className="faint">Taxable {randWhole(slip.year.taxable)} a year</span>
      </div>
      <ol className="tx-ladder">
        {BRACKET_TABLE.map((b, i) => {
          const on = i === slip.bracket && slip.marginal > 0
          const fill = taxable <= b.from ? 0 : b.to === null ? 1 : Math.min(1, (taxable - b.from) / (b.to - b.from))
          return (
            <li key={b.from} className={on ? 'is-on' : taxable > b.from ? 'is-past' : undefined}>
              <span className="tx-rate">{Math.round(b.rate * 100)}%</span>
              <span className="tx-range">{b.to === null ? `${k(b.from)} and up` : `${k(b.from)} to ${k(b.to)}`}</span>
              <span className="tx-fill" aria-hidden="true" style={{ '--v': fill } as CSSProperties}>
                <i />
              </span>
            </li>
          )
        })}
      </ol>
      <p className="tx-note">
        {slip.marginal > 0 ? (
          <>
            On the next R1 000 of salary you keep about <b>{randWhole(keep * 100_000)}</b>. Below {randWhole(slip.threshold * 100)} a year no tax is due at your age
          </>
        ) : (
          <>No income tax at this salary: below {randWhole(slip.threshold * 100)} a year, the rebate covers it</>
        )}
      </p>
    </section>
  )
}

/** The working behind the PAYE line, and what the employer pays on top. */
function Extras({ slip, members, per }: { slip: Slip; members: number; per: { per: string } }) {
  const y = slip.year
  return (
    <section className="card tx-extras" aria-labelledby="ex-h">
      <div className="card-head">
        <h2 id="ex-h">How the tax is worked out</h2>
        <span className="faint">For the year</span>
      </div>
      <dl className="tx-work">
        <div>
          <dt>Salary</dt>
          <dd>{randWhole(y.gross)}</dd>
        </div>
        {y.bonus > 0 && (
          <div>
            <dt>Bonus</dt>
            <dd>{randWhole(y.bonus)}</dd>
          </div>
        )}
        {y.retirementDeducted > 0 && (
          <div>
            <dt>Less retirement, up to 27.5%</dt>
            <dd>−{randWhole(y.retirementDeducted)}</dd>
          </div>
        )}
        <div className="is-sum">
          <dt>Taxable income</dt>
          <dd>{randWhole(y.taxable)}</dd>
        </div>
        <div>
          <dt>Tax from the brackets</dt>
          <dd>{randWhole(y.taxBeforeCredits)}</dd>
        </div>
        <div>
          <dt>Less rebate for your age</dt>
          <dd>−{randWhole(Math.min(y.rebate, y.taxBeforeCredits))}</dd>
        </div>
        {y.medicalCredit > 0 && (
          <div>
            <dt>Less medical aid credit</dt>
            <dd>−{randWhole(Math.min(y.medicalCredit, Math.max(0, y.taxBeforeCredits - y.rebate)))}</dd>
          </div>
        )}
        <div className="is-sum">
          <dt>Income tax for the year</dt>
          <dd>{randWhole(y.tax)}</dd>
        </div>
      </dl>
      <div className="tx-also">
        {y.medicalCredit > 0 && (
          <p>
            Medical aid credit: up to <b>{randWhole(medicalCredit(members) * 100)}</b> a month off your tax for {members === 1 ? 'you' : `${members} people`}
            {y.medicalCredit > Math.max(0, y.taxBeforeCredits - y.rebate) ? ', more than the tax it comes off, so the rest is lost' : ''}
          </p>
        )}
        {members > 0 && y.medicalCredit === 0 && <p>Add your share of the premium to get the medical aid credit off your tax</p>}
        {slip.bonus.gross > 0 && (
          <p>
            Bonus: of {randWhole(slip.bonus.gross)}, about <b>{randWhole(slip.bonus.tax)}</b> goes to PAYE{slip.bonus.uif > 0 ? ` and ${randWhole(slip.bonus.uif)} to UIF` : ''}, and you keep{' '}
            {randWhole(slip.bonus.net)}
          </p>
        )}
        <p>
          Your employer also pays <b>{randWhole(slip.employerUif)}</b> UIF {per.per}, and <b>{randWhole(slip.sdl)}</b> skills levy if its payroll is over R500 000 a year, so you cost about{' '}
          {randWhole(slip.gross + slip.employerUif + slip.sdl)}
        </p>
      </div>
    </section>
  )
}
