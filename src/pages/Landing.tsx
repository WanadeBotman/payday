import { Icon, Link, Mark, navigate } from '../components/ui.tsx'
import { replaceAll } from '../lib/store.ts'
import { demoState } from '../lib/demo.ts'
import { today } from '../lib/dates.ts'
import { TAX_YEAR } from '../lib/tax.ts'

const STEPS: [string, string][] = [
  ['Tell it when you’re paid', 'The 25th, the last working day, every two weeks or every week. A payday on a weekend or public holiday moves to the working day before.'],
  ['Give every rand a job', 'Split your pay into needs, wants and savings. Debit orders and savings come off first, the day you’re paid.'],
  ['Check one number', 'What’s safe to spend today. Spend less and tomorrow’s amount grows. Spend more and it shrinks a little, so payday still arrives with something left.'],
]

const LOCAL: [string, string][] = [
  [`SARS ${TAX_YEAR} tax`, 'Brackets, age rebates, medical credits, retirement deductions, bonuses and UIF, worked out like a payslip'],
  ['Public holidays', 'Every South African public holiday, so an early payday shows up before it happens'],
  ['The long December', 'Paid early before Christmas? Payday stretches the money to the January payday and sets aside debit orders that go off twice'],
  ['How you pay', 'Debit orders on the 1st, a tax-free account, an RA or a stokvel. Type “spar 120” and it files the entry under Groceries'],
]

export function Landing({ onStart, inApp }: { onStart: () => void; inApp: boolean }) {
  const sample = () => {
    replaceAll(demoState(today()))
    navigate('/')
  }
  return (
    <div className="ld">
      <header className="ld-nav">
        <Link to="/" className="brand">
          <Mark />
          Payday
        </Link>
        <nav className="ld-links" aria-label="Sections">
          <a href="#how">How it works</a>
          <a href="#za">For South Africa</a>
          <Link to="/privacy">Privacy</Link>
        </nav>
        <button type="button" className="btn btn-sm" onClick={onStart}>
          {inApp ? 'Open Payday' : 'Start'}
        </button>
      </header>

      <main id="main" tabIndex={-1}>
        <section className="ld-hero">
          <div className="ld-copy">
            <h1>Know what you can spend today, every day until payday</h1>
            <p className="ld-lede">
              Payday takes your debit orders and savings off the day you’re paid, then splits what’s left over the days until the next payday. Spend less and tomorrow’s amount grows.
            </p>
            <div className="ld-actions">
              <button type="button" className="btn btn-lg" onClick={onStart}>
                {inApp ? 'Open Payday' : 'Start your budget'}
              </button>
              {!inApp && (
                <button type="button" className="link ld-sample" onClick={sample}>
                  Look around with sample data
                </button>
              )}
            </div>
            <p className="ld-meta">Free · No account · Works offline</p>
          </div>

          <div className="ld-shot" aria-label="Payday’s Today screen, with example figures" role="img">
            <div className="ld-window">
              <div className="slip ld-slip">
                <div className="slip-label">
                  <span>Safe to spend today</span>
                  <span className="mono">Thu 31 Dec</span>
                </div>
                <p className="slip-big">R416</p>
                <p className="slip-sub">R416 a day until payday</p>
                <div className="bar slip-today is-accent">
                  <i style={{ transform: 'scaleX(0.08)' }} />
                </div>
                <div className="slip-lines">
                  <div>
                    <span>Pay this cycle</span>
                    <span>R28 500.00</span>
                  </div>
                  <div>
                    <span>Spent so far</span>
                    <span>−R6 240.50</span>
                  </div>
                  <div>
                    <span>Debit orders to come</span>
                    <span>−R9 850.00</span>
                  </div>
                  <div>
                    <span>Savings</span>
                    <span>−R2 000.00</span>
                  </div>
                  <div className="total">
                    <span>Left until payday</span>
                    <span>R10 409.50</span>
                  </div>
                </div>
              </div>
              <div className="ld-bills">
                <div className="ld-bills-head">
                  <b>Debit orders</b>
                  <span>4 to go, R9 850</span>
                </div>
                {(
                  [
                    ['Rent', 'Fri 1 Jan', 'R7 200'],
                    ['Medical aid', 'Fri 1 Jan', 'R1 650'],
                    ['Phone contract', 'Sun 3 Jan', 'R599'],
                    ['Gym', 'Fri 15 Jan', 'R401'],
                  ] as const
                ).map(([n, d, a]) => (
                  <div key={n} className="ld-bill">
                    <span>
                      <b>{n}</b>
                      <small>{d}</small>
                    </span>
                    <span className="num">{a}</span>
                    <i aria-hidden="true" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="ld-how" id="how" aria-labelledby="how-h">
          <h2 id="how-h">Three steps, then one number a day</h2>
          <ol className="ld-steps">
            {STEPS.map(([h, p], i) => (
              <li key={h}>
                <span className="ld-n">{i + 1}</span>
                <h3>{h}</h3>
                <p>{p}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="ld-za" id="za" aria-labelledby="za-h">
          <div className="ld-za-copy">
            <h2 id="za-h">Built around South African pay</h2>
            <p className="ld-sub">Payday thinks in paydays and rand, not calendar months. Everything below is built in, with nothing to set up.</p>
            <ul className="ld-facts">
              {LOCAL.map(([h, p]) => (
                <li key={h}>
                  <b>{h}</b>
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="ld-ps-wrap" role="img" aria-label="Example payslip: R36 000 salary, R29 378.13 take-home">
            <div className="slip ld-payslip">
              <div className="ld-ps-head">
                <span>Payslip estimate</span>
                <span className="mono">{TAX_YEAR}</span>
              </div>
              <p className="ld-ps-big">R29 378.13</p>
              <p className="ld-ps-sub">Take-home a month from R36 000</p>
              <div className="ld-ps-lines">
                <div>
                  <span>Basic salary</span>
                  <span>R36 000.00</span>
                </div>
                <div>
                  <span>PAYE income tax</span>
                  <span>−R6 444.75</span>
                </div>
                <div>
                  <span>UIF</span>
                  <span>−R177.12</span>
                </div>
                <div className="total">
                  <span>Net pay</span>
                  <span>R29 378.13</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="ld-private" aria-labelledby="pv-h">
          <div>
            <h2 id="pv-h">Your money stays on your phone</h2>
            <p>No account, no bank login, and nothing is sent anywhere. Payday saves to this browser, works without signal, and gives you a backup file whenever you want one.</p>
          </div>
          <Link to="/privacy" className="btn btn-quiet">
            How your data is handled
          </Link>
        </section>

        <section className="ld-end" aria-labelledby="end-h">
          <h2 id="end-h">Start with your next payday</h2>
          <p>It takes a minute: when you’re paid, and roughly how much</p>
          <div className="ld-actions">
            <button type="button" className="btn btn-lg" onClick={onStart}>
              {inApp ? 'Open Payday' : 'Start your budget'}
            </button>
          </div>
        </section>
      </main>

      <footer className="foot ld-foot">
        <div className="foot-brand">
          <Mark size={20} />
          <span>
            <b>Payday</b> · Budgeting from one payday to the next
          </span>
        </div>
        <nav className="foot-links" aria-label="Footer">
          <Link to="/privacy">Privacy</Link>
          <a className="foot-gh" href="https://github.com/WanadeBotman" target="_blank" rel="noreferrer">
            <Icon name="github" />
            WanadeBotman
          </a>
        </nav>
        <p className="foot-note">Stored on this device only · {today().slice(0, 4)}</p>
      </footer>
    </div>
  )
}
