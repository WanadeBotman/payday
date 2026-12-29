import { type CSSProperties, useState } from 'react'
import { DateField, Select } from '../components/Pickers.tsx'
import { TaxEstimate } from '../components/TaxEstimate.tsx'
import { centsToField, Mark, MoneyField, Seg, Switch } from '../components/ui.tsx'
import { cycleAt, type Frequency, nextWeekday, PAY_WEEKDAYS } from '../lib/cycle.ts'
import { addDays, type Day, DAY_LONG, dayDate, daysBetween, fromDay, shortDate, today } from '../lib/dates.ts'
import { holidayOn } from '../lib/holidays.ts'
import { demoState } from '../lib/demo.ts'
import { emptyState, startingCategories } from '../lib/defaults.ts'
import { parseRand, randWhole } from '../lib/money.ts'
import { replaceAll } from '../lib/store.ts'

const DAYS: [number | 'last', string][] = [
  [25, 'The 25th'],
  ['last', 'Last working day'],
  [15, 'The 15th'],
  [1, 'The 1st'],
]

/** Two questions, then a first plan built from the answers. Or straight into sample data. */
export function Welcome() {
  const [step, setStep] = useState(0)
  const [payday, setPayday] = useState<number | 'last'>(25)
  const [early, setEarly] = useState(true)
  const [frequency, setFrequency] = useState<Frequency>('monthly')
  const [anchor, setAnchor] = useState(() => nextWeekday(today(), 5))
  const [pay, setPay] = useState('')
  const [tax, setTax] = useState(false)
  const income = parseRand(pay)
  const paySettings = { payday, weekendEarly: early, frequency, anchor }
  const cycle = cycleAt(today(), paySettings)
  const next = cycle.next
  const now = today()
  const away = daysBetween(now, next)
  const awayText = away <= 0 ? 'Today' : away === 1 ? 'Tomorrow' : `${away} days away`
  const per = frequency === 'weekly' ? 'week' : frequency === 'fortnightly' ? 'two weeks' : 'payday'

  const finish = () => {
    const s = emptyState()
    replaceAll({ ...s, settings: { ...s.settings, ...paySettings, income: income ?? 0, onboarded: true }, categories: startingCategories(income ?? 0) })
  }

  return (
    <main className="welcome" id="main" tabIndex={-1}>
      <div className="welcome-in">
        <div className="welcome-form">
          <div className="brand">
            <Mark size={32} />
            Payday
          </div>
          <div className="steps-dots" aria-hidden="true">
            <i className="on" />
            <i className={step >= 1 ? 'on' : ''} />
          </div>

          {step === 0 ? (
            <section className="welcome-step" aria-labelledby="w1">
              <h1 id="w1">Know what you can spend today, every day until payday</h1>
              <p className="lede">Your budget runs from one payday to the next. When do you get paid?</p>
              <Seg
                label="How often"
                value={frequency}
                onChange={setFrequency}
                options={[
                  ['monthly', 'Monthly'],
                  ['fortnightly', 'Every two weeks'],
                  ['weekly', 'Weekly'],
                ]}
              />
              {frequency === 'monthly' ? (
                <div className="chips wel-chips" role="group" aria-label="Payday">
                  {DAYS.map(([d, text]) => (
                    <button key={text} type="button" className="chip" aria-pressed={payday === d} onClick={() => setPayday(d)}>
                      {text}
                    </button>
                  ))}
                  <Select
                    className={`chip wel-other${DAYS.some(([d]) => d === payday) ? '' : ' is-on'}`}
                    label="Another day"
                    value={DAYS.some(([d]) => d === payday) ? '' : String(payday)}
                    onChange={(v) => v && setPayday(Number(v))}
                    options={[['', 'Another day'], ...Array.from({ length: 31 }, (_, i) => [String(i + 1), `The ${i + 1}`] as const)]}
                  />
                </div>
              ) : frequency === 'weekly' ? (
                <div className="chips wel-chips" role="group" aria-label="Pay day of the week">
                  {PAY_WEEKDAYS.map(([d, text]) => (
                    <button key={d} type="button" className="chip" aria-pressed={fromDay(anchor).getDay() === d} onClick={() => setAnchor(nextWeekday(today(), d))}>
                      {text}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="field wel-anchor">
                  <span>Your next payday, or your last one</span>
                  <DateField label="Your next payday, or your last one" value={anchor} onChange={(d) => d && setAnchor(d)} />
                </div>
              )}
              {(payday !== 'last' || frequency !== 'monthly') && (
                <label className="set-row is-switch wel-switch">
                  <div>
                    <h3>Paid the day before if it's a weekend or public holiday</h3>
                  </div>
                  <Switch label="Paid the day before if it's a weekend or public holiday" checked={early} onChange={setEarly} />
                </label>
              )}
              <p className="wel-next" aria-live="polite">
                <span>Next payday</span>
                <b>{dayDate(next)}</b>
                <small>{awayText}</small>
              </p>
              <div className="welcome-foot">
                <button type="button" className="link wel-sample" onClick={() => replaceAll(demoState(today()))}>
                  Look around with sample data
                </button>
                <button type="button" className="btn btn-lg" onClick={() => setStep(1)}>
                  Next
                </button>
              </div>
            </section>
          ) : (
            <form
              className="welcome-step"
              aria-labelledby="w2"
              onSubmit={(e) => {
                e.preventDefault()
                if (income) finish()
              }}
            >
              <h1 id="w2">How much lands in your account each {per}?</h1>
              <p className="lede">Your take-home pay, after tax. Payday suggests a first plan from it, which you can change any time.</p>
              <MoneyField value={pay} onChange={setPay} big autoFocus placeholder="25 000" />
              {income ? <p className="muted wel-perday">That's about {randWhole(income / cycle.length)} a day before bills and savings</p> : null}
              <button type="button" className="link text-btn wel-tax" onClick={() => setTax(true)}>
                Only know your salary before tax? Work it out
              </button>
              <p className="faint wel-private">Everything stays on this device. There's no account and nothing is sent anywhere.</p>
              <div className="welcome-foot">
                <button type="button" className="btn btn-quiet btn-lg" onClick={() => setStep(0)}>
                  Back
                </button>
                <button className="btn btn-lg" disabled={!income}>
                  Start budgeting
                </button>
              </div>
            </form>
          )}
        </div>
        <aside className="wel-panel" aria-hidden="true">
          {step && income ? (
            <div className="wel-hero" key="day">
              <span className="wel-k">To spend each day</span>
              <b className="wel-fig">{randWhole(income / cycle.length)}</b>
              <span className="wel-away">Before bills and savings</span>
            </div>
          ) : (
            <div className="wel-hero" key="date">
              <span className="wel-k">Next payday</span>
              <small className="wel-day">{DAY_LONG[fromDay(next).getDay()]}</small>
              <b className="wel-fig">{shortDate(next)}</b>
              <span className="wel-away">{awayText}</span>
            </div>
          )}
          <CycleCalendar start={cycle.start} payday={next} now={now} />
          <div className="wel-ends">
            <span>
              Day {Math.max(1, daysBetween(cycle.start, now) + 1)} of {cycle.length}
            </span>
            <span className="wel-legend">
              <i className="is-hol" /> Public holiday
            </span>
            <span className="wel-legend">
              <i className="is-pay" /> Payday
            </span>
          </div>
          <dl className="wel-facts">
            {step && income ? (
              <div>
                <dt>Next payday</dt>
                <dd>
                  {dayDate(next)} · {awayText.toLowerCase()}
                </dd>
              </div>
            ) : null}
            <div>
              <dt>Pay cycle</dt>
              <dd>
                {shortDate(cycle.start)} to {shortDate(cycle.end)} · {cycle.length} days
              </dd>
            </div>
          </dl>
          <p className="wel-note">Stays on this device. No account, nothing sent anywhere</p>
        </aside>
        <TaxEstimate
          pay={paySettings}
          open={tax}
          onClose={() => setTax(false)}
          onUse={(net) => {
            setPay(centsToField(net))
            setTax(false)
          }}
        />
      </div>
    </main>
  )
}

/** The pay cycle as a month view: days gone are filled, today is ringed, payday is brass, holidays are marked. */
function CycleCalendar({ start, payday, now }: { start: Day; payday: Day; now: Day }) {
  const n = daysBetween(start, payday) + 1
  const lead = (fromDay(start).getDay() + 6) % 7
  const days = Array.from({ length: n }, (_, i) => addDays(start, i))
  return (
    <div className="wel-cal" style={{ '--rows': Math.ceil((lead + n) / 7) } as CSSProperties}>
      {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
        <b key={i}>{d}</b>
      ))}
      {days.map((d, i) => {
        const date = fromDay(d)
        const wd = date.getDay()
        const cls = [d < now && 'is-gone', d === now && 'is-now', d === payday && 'is-pay', (wd === 0 || wd === 6) && 'is-off', holidayOn(d) && 'is-hol'].filter(Boolean).join(' ')
        return (
          <span key={d} className={cls} style={i === 0 ? { gridColumnStart: lead + 1 } : undefined}>
            {date.getDate()}
          </span>
        )
      })}
    </div>
  )
}
