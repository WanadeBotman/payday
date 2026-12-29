import { Icon, Link, Mark } from '../components/ui.tsx'

const STORED = [
  'When you’re paid and how much',
  'Your categories and what each one is budgeted',
  'Every entry: the amount, the date, the note and its category',
  'Debit orders and savings goals',
  'Your mode and colour, and when you last downloaded a backup',
]

const NOT_USED = [
  'An account, a password or an email address',
  'A bank login or bank statements',
  'Analytics, ads, trackers or cookies',
  'Fonts or scripts from other websites. Everything Payday needs ships with it',
]

export function Privacy({ standalone }: { standalone: boolean }) {
  const BODY = (
    <article className="pv-in">
      <header className="page-head pv-head">
        <div>
          <h1>Privacy</h1>
          <p>Updated 29 December 2026</p>
        </div>
      </header>

      <section className="pv-short" aria-labelledby="pv-short-h">
        <h2 id="pv-short-h">The short version</h2>
        <p>Payday has no account and no server that holds your data. Everything you type stays in this browser, on this device. Nobody else can see it, including the person who made Payday.</p>
      </section>

      <div className="pv-cols">
        <section aria-labelledby="pv-kept-h">
          <h2 id="pv-kept-h">What’s kept in your browser</h2>
          <ul className="pv-list">
            {STORED.map((s) => (
              <li key={s}>
                <Icon name="check" />
                {s}
              </li>
            ))}
          </ul>
          <p className="pv-note">
            It’s saved in the browser’s own storage under the name <code>payday:v1</code>. The app’s files are also kept so it opens without signal.
          </p>
        </section>
        <section aria-labelledby="pv-not-h">
          <h2 id="pv-not-h">What Payday doesn’t use</h2>
          <ul className="pv-list is-not">
            {NOT_USED.map((s) => (
              <li key={s}>
                <Icon name="x" />
                {s}
              </li>
            ))}
          </ul>
          <p className="pv-note">The host that serves the app’s files sees ordinary web requests, like any website does. It never sees your budget, because your budget is never sent.</p>
        </section>
      </div>

      <section className="pv-block" aria-labelledby="pv-bk-h">
        <h2 id="pv-bk-h">Backups</h2>
        <p>
          A backup is a file you download from Settings. It holds everything above as plain text, so anyone with the file can read it. Keep it where you keep other private documents, and use Restore
          in Settings to load it on a new phone or laptop.
        </p>
      </section>

      <section className="pv-block" aria-labelledby="pv-del-h">
        <h2 id="pv-del-h">Deleting your data</h2>
        <p>
          Clear everything in Settings removes it all from this browser. Clearing your browser’s site data does the same. There’s no copy anywhere else, so a backup file you’ve downloaded is the only
          way back.
        </p>
      </section>

      <section className="pv-block" aria-labelledby="pv-tax-h">
        <h2 id="pv-tax-h">Tax figures</h2>
        <p>The tax calculator uses the published SARS rates for the year and runs on your device. Its results are estimates to plan with, not tax advice. Your payslip and SARS have the final say.</p>
      </section>

      <section className="pv-block" aria-labelledby="pv-q-h">
        <h2 id="pv-q-h">Questions</h2>
        <p>
          Payday is made by{' '}
          <a href="https://github.com/WanadeBotman" target="_blank" rel="noreferrer">
            WanadeBotman on GitHub
          </a>
          , the place to ask about it.
        </p>
      </section>
    </article>
  )
  return (
    <div className={standalone ? 'pv pv-alone' : 'pv'}>
      {standalone && (
        <header className="ld-nav pv-nav">
          <Link to="/" className="brand">
            <Mark />
            Payday
          </Link>
          <Link to="/" className="btn btn-quiet btn-sm">
            Back to Payday
          </Link>
        </header>
      )}
      {standalone ? (
        <main id="main" tabIndex={-1}>
          {BODY}
        </main>
      ) : (
        BODY
      )}
    </div>
  )
}
