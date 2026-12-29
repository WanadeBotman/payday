import { Icon, Link } from '../components/ui.tsx'

/** The pages there are, for the suggestion and the links. */
const PAGES: [string, string][] = [
  ['/', 'Today'],
  ['/budget', 'Budget'],
  ['/insights', 'Insights'],
  ['/goals', 'Goals'],
  ['/tax', 'Tax'],
  ['/activity', 'Activity'],
  ['/settings', 'Settings'],
]

/** Letters to change to turn one word into the other. */
function distance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const keep = row[j]
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = keep
    }
  }
  return row[b.length]
}

/** A typo like /budgte or /setting points at the page it nearly spells. */
function closest(path: string): [string, string] | undefined {
  const word = path.toLowerCase().split('/').filter(Boolean)[0] ?? ''
  if (!word) return undefined
  let best: [string, string] | undefined
  let score = Infinity
  for (const page of PAGES.slice(1)) {
    const d = distance(word, page[0].slice(1))
    if (d < score) [best, score] = [page, d]
  }
  return score <= Math.max(2, Math.floor(word.length / 3)) ? best : undefined
}

export function NotFound({ path }: { path: string }) {
  const near = closest(path)
  const shown = path.length > 28 ? `${path.slice(0, 27)}…` : path
  return (
    <section className="nf" aria-labelledby="nf-h">
      <div className="nf-copy">
        <span className="nf-code">404</span>
        <h1 id="nf-h">This page isn't here</h1>
        <p className="lede">The link may be old, or the address has a typo. Your budget and entries are safe on this device.</p>
        <div className="nf-actions">
          {near ? (
            <Link to={near[0]} className="btn btn-lg">
              Go to {near[1]}
            </Link>
          ) : (
            <Link to="/" className="btn btn-lg">
              Go to Today
            </Link>
          )}
          {near && (
            <Link to="/" className="btn btn-lg btn-quiet">
              Today
            </Link>
          )}
        </div>
        <nav className="nf-pages" aria-label="All pages">
          {PAGES.map(([to, name]) => (
            <Link key={to} to={to}>
              {name}
              <Icon name="right" />
            </Link>
          ))}
        </nav>
      </div>

      <div className="slip nf-slip" aria-hidden="true">
        <div className="nf-row nf-head">
          <span>Payday</span>
          <span>Slip 404</span>
        </div>
        <div className="nf-row">
          <span>Looked for</span>
          <span>{shown}</span>
        </div>
        <div className="nf-row">
          <span>Found</span>
          <span>Nothing</span>
        </div>
        {near && (
          <div className="nf-row">
            <span>Closest page</span>
            <span>{near[0]}</span>
          </div>
        )}
        <div className="nf-row nf-total">
          <span>Charged</span>
          <span>R0.00</span>
        </div>
      </div>
    </section>
  )
}
