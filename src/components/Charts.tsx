import { type CSSProperties, type RefObject, useLayoutEffect, useRef, useState } from 'react'
import { MONTH_SHORT, fromDay, shortDate } from '../lib/dates.ts'
import type { Cycle } from '../lib/cycle.ts'
import type { CycleTotal } from '../lib/insights.ts'
import type { Cents } from '../lib/money.ts'

/** "R12k", "R850": short labels for chart axes. */
function compact(c: Cents) {
  const r = c / 100
  if (Math.abs(r) >= 1000) return `R${(r / 1000).toFixed(r % 1000 === 0 || Math.abs(r) >= 10_000 ? 0 : 1)}k`
  return `R${Math.round(r)}`
}

/** A round number just above the top of the data, for the axis. */
function niceMax(v: number) {
  if (v <= 0) return 100_000
  const mag = Math.pow(10, Math.floor(Math.log10(v)))
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * mag >= v) return m * mag
  return 10 * mag
}

const draw = { '--len': 1 } as CSSProperties

/** Charts are drawn at their real width, so labels stay the same size on a phone and a laptop. */
function useWidth(fallback: number): [RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(fallback)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setW(Math.max(260, Math.round(el.clientWidth))))
    ro.observe(el)
    setW(Math.max(260, Math.round(el.clientWidth)))
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

/**
 * The cycle so far: running total of everyday spending against an even pace through the
 * flexible budget, and a dotted line to payday at the current pace.
 */
export function PaceChart({ cycle, daily, budget, pace }: { cycle: Cycle; daily: Cents[]; budget: Cents; pace: Cents }) {
  const [box, W] = useWidth(600)
  const H = W < 480 ? 180 : 220
  const L = 44
  const R = 12
  const T = 12
  const B = 28
  const len = cycle.length
  const n = daily.length
  const last = daily[n - 1] ?? 0
  const end = last + pace * (len - n)
  const top = niceMax(Math.max(budget, end, last) * 1.05)
  const x = (i: number) => L + ((W - L - R) * (i + 1)) / len
  const y = (v: number) => T + (H - T - B) * (1 - v / top)

  const actual = [`M${L} ${y(0)}`, ...daily.map((v, i) => `L${x(i).toFixed(1)} ${y(v).toFixed(1)}`)].join(' ')
  const area = `${actual} L${x(n - 1).toFixed(1)} ${y(0)} Z`
  const over = end > budget
  const ticks = [0, top / 2, top]

  return (
    <figure style={{ margin: 0 }} ref={box}>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Spent ${compact(last)} so far this cycle, against a budget of ${compact(budget)}`}>
        {ticks.map((t) => (
          <g key={t}>
            <line className="grid" x1={L} x2={W - R} y1={y(t)} y2={y(t)} />
            <text x={L - 8} y={y(t) + 4} textAnchor="end">
              {compact(t)}
            </text>
          </g>
        ))}
        <line className="plan" x1={L} y1={y(0)} x2={x(len - 1)} y2={y(budget)} />
        {n > 0 && (
          <>
            <path className="area" d={area} />
            <path className="actual draw" d={actual} pathLength={1} style={draw} />
            {n < len && <line className={`ahead${over ? ' is-over' : ''}`} x1={x(n - 1)} y1={y(last)} x2={x(len - 1)} y2={y(end)} />}
            <circle className="dot" cx={x(n - 1)} cy={y(last)} r={5} />
          </>
        )}
        <text x={L} y={H - 8}>
          {shortDate(cycle.start)}
        </text>
        <text x={W - R} y={H - 8} textAnchor="end">
          {shortDate(cycle.end)}
        </text>
      </svg>
      <figcaption className="legend">
        <span>
          <i />
          Spent so far
        </span>
        <span>
          <i className="dash" />
          Even pace to payday
        </span>
      </figcaption>
    </figure>
  )
}

/** Spending per pay cycle, with a mark for what came in. The current cycle is green. */
export function HistoryChart({ data }: { data: CycleTotal[] }) {
  const [box, W] = useWidth(1000)
  const H = W < 480 ? 180 : 240
  const L = 44
  const T = 12
  const B = 28
  const top = niceMax(Math.max(...data.map((d) => Math.max(d.spent, d.income)), 1) * 1.05)
  const slot = (W - L) / data.length
  const bw = Math.min(44, slot * 0.5)
  const y = (v: number) => T + (H - T - B) * (1 - v / top)

  return (
    <div ref={box}>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Spending in each of the last pay cycles">
        {[0, top / 2, top].map((t) => (
          <g key={t}>
            <line className="grid" x1={L} x2={W} y1={y(t)} y2={y(t)} />
            <text x={L - 8} y={y(t) + 4} textAnchor="end">
              {compact(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = L + slot * i + slot / 2
          const isNow = i === data.length - 1
          const m = fromDay(d.cycle.start)
          return (
            <g key={d.cycle.index}>
              <rect className={isNow ? 'bar-now' : 'bar-past'} x={cx - bw / 2} y={y(d.spent)} width={bw} height={Math.max(0, y(0) - y(d.spent))} rx={4} />
              {d.income > 0 && <line className="income-tick" x1={cx - bw / 2 - 6} x2={cx + bw / 2 + 6} y1={y(d.income)} y2={y(d.income)} />}
              <text x={cx} y={H - 8} textAnchor="middle">
                {MONTH_SHORT[m.getMonth()]}
              </text>
              <title>{`${shortDate(d.cycle.start)} to ${shortDate(d.cycle.end)}: spent ${compact(d.spent)}, received ${compact(d.income)}`}</title>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

export interface TrendPoint {
  index: number
  start: string
  income: Cents
  fixed: Cents
  needs: Cents
  wants: Cents
  saved: Cents
}

const PARTS = [
  ['fixed', 'Debit orders'],
  ['needs', 'Needs'],
  ['wants', 'Wants'],
  ['saved', 'Saved'],
] as const

/**
 * Where each pay went, cycle by cycle: debit orders, needs, wants and savings stacked,
 * with pay drawn as a line across the top. The chosen cycle is in colour.
 */
export function TrendChart({ data, selected, onSelect, shares }: { data: TrendPoint[]; selected: number; onSelect: (index: number) => void; shares?: Record<(typeof PARTS)[number][0], number> }) {
  const [box, W] = useWidth(900)
  const H = W < 480 ? 220 : 300
  const L = 48
  const R = 8
  const T = 16
  const B = 30
  const total = (d: TrendPoint) => d.fixed + d.needs + d.wants + d.saved
  const top = niceMax(Math.max(...data.map((d) => Math.max(total(d), d.income)), 1) * 1.08)
  const slot = (W - L - R) / data.length
  const bw = Math.min(56, slot * 0.46)
  const y = (v: number) => T + (H - T - B) * (1 - v / top)
  const cx = (i: number) => L + slot * i + slot / 2
  // Every segment grows from the baseline, so a stack rises as one column.
  const grow = { transformOrigin: `0 ${y(0)}px` } as CSSProperties
  const pay = data.map((d, i) => `${i ? 'L' : 'M'}${cx(i).toFixed(1)} ${y(d.income).toFixed(1)}`).join(' ')

  return (
    <figure style={{ margin: 0 }} ref={box}>
      <svg className="chart trend" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Where each pay went over the last six cycles">
        {[0, top / 4, top / 2, (top * 3) / 4, top].map((t) => (
          <g key={t}>
            <line className="grid" x1={L} x2={W - R} y1={y(t)} y2={y(t)} />
            <text x={L - 10} y={y(t) + 4} textAnchor="end">
              {compact(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const on = d.index === selected
          let base = 0
          const m = fromDay(d.start)
          return (
            <g
              key={d.index}
              className={`trend-col${on ? ' is-on' : ''}`}
              style={{ '--i': i } as CSSProperties}
              onClick={() => onSelect(d.index)}
              role="button"
              tabIndex={0}
              aria-pressed={on}
              aria-label={`Cycle from ${shortDate(d.start)}: pay ${compact(d.income)}, out ${compact(total(d))}`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelect(d.index)
                }
              }}
            >
              <rect className="hit" rx={8} x={cx(i) - slot / 2} y={T} width={slot} height={H - T - B + 24} />
              {PARTS.map(([k]) => {
                const v = d[k]
                const y0 = y(base)
                base += v
                const h = Math.max(0, y0 - y(base))
                return v > 0 ? <rect key={k} className={`seg-${k}`} x={cx(i) - bw / 2} y={y(base)} width={bw} height={h} style={grow} /> : null
              })}
              <text className="trend-x" x={cx(i)} y={H - 8} textAnchor="middle">
                {MONTH_SHORT[m.getMonth()]}
                {slot >= 72 ? ` ${m.getDate()}` : ''}
              </text>
            </g>
          )
        })}
        <path className="pay-line draw" d={pay} pathLength={1} style={draw} />
        {data.map((d, i) => (
          <circle key={d.index} className={`pay-dot${d.index === selected ? ' is-on' : ''}`} cx={cx(i)} cy={y(d.income)} r={d.index === selected ? 4.5 : 3} />
        ))}
      </svg>
      <figcaption className="legend">
        {PARTS.map(([k, label]) => (
          <span key={k}>
            <i className={`sw sw-${k}`} />
            {label}
            {shares && <b className="num">{shares[k]}%</b>}
          </span>
        ))}
        <span>
          <i className="sw sw-pay" />
          Pay
        </span>
      </figcaption>
    </figure>
  )
}

/** Average everyday spending on each weekday, Monday first. The biggest day is marked. */
export function WeekdayBars({ values }: { values: Cents[] }) {
  const order = [1, 2, 3, 4, 5, 6, 0]
  const names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  const max = Math.max(...values, 1)
  const peak = values.indexOf(Math.max(...values))
  return (
    <div className="wk" role="img" aria-label={`Spending is highest on ${['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'][peak]}`}>
      {order.map((d, i) => (
        <div key={d} className={`wk-col${d === peak && values[d] > 0 ? ' is-peak' : ''}`} style={{ '--i': i } as CSSProperties}>
          <span className="wk-v num">{compact(values[d])}</span>
          <span className="wk-bar">
            <i style={{ '--v': values[d] / max } as CSSProperties} />
          </span>
          <span className="wk-d">{names[i]}</span>
        </div>
      ))}
    </div>
  )
}
