import { type KeyboardEvent, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { addDays, DAY_LONG, type Day, fromDay, MONTH_SHORT, toDay, today as todayDay } from '../lib/dates.ts'
import { Icon, notePopoverClosed } from './ui.tsx'

/*
 * Dropdowns and date pickers drawn by the app, so they look the same in every browser.
 * Each opens in a popover in the top layer: never clipped by a sheet or a card, closed
 * by a tap outside or Escape, and placed under its field, or above it when there's no room.
 */

const GAP = 6
const EDGE = 8

function place(trigger: HTMLElement, pop: HTMLElement, minWidth: number, cap: number) {
  const r = trigger.getBoundingClientRect()
  const vw = document.documentElement.clientWidth
  const vh = window.innerHeight
  const width = Math.min(Math.max(r.width, minWidth), vw - EDGE * 2)
  pop.style.width = `${width}px`
  const left = Math.min(Math.max(EDGE, r.left), vw - width - EDGE)
  pop.style.maxHeight = `${cap}px`
  const h = pop.offsetHeight
  const below = vh - r.bottom - GAP - EDGE
  const above = r.top - GAP - EDGE
  const up = h > below && above > below
  pop.style.left = `${left}px`
  pop.style.top = `${up ? Math.max(EDGE, r.top - GAP - h) : r.bottom + GAP}px`
  pop.style.maxHeight = `${Math.max(160, Math.min(cap, up ? above : below))}px`
  pop.dataset.side = up ? 'top' : 'bottom'
}

/** A popover tied to a trigger: open state, placement that follows scrolling, and focus back on close. */
function usePopover(minWidth: number, cap: number, onOpen: () => void) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  // The latest onOpen, read when the popover opens, so the toggle listener never goes stale.
  const opened = useRef(onOpen)
  useLayoutEffect(() => {
    opened.current = onOpen
  })
  useEffect(() => {
    const p = pop.current
    if (!p) return
    const onToggle = (e: Event) => {
      const isOpen = (e as ToggleEvent).newState === 'open'
      if (isOpen) opened.current()
      setOpen(isOpen)
      if (isOpen && trigger.current) place(trigger.current, p, minWidth, cap)
    }
    // beforetoggle fires at once, before the tap that closed it reaches the sheet; toggle comes later.
    const onBefore = (e: Event) => (e as ToggleEvent).newState === 'closed' && notePopoverClosed()
    p.addEventListener('toggle', onToggle)
    p.addEventListener('beforetoggle', onBefore)
    return () => {
      p.removeEventListener('toggle', onToggle)
      p.removeEventListener('beforetoggle', onBefore)
    }
  }, [minWidth, cap])
  useEffect(() => {
    if (!open) return
    const follow = () => trigger.current && pop.current && place(trigger.current, pop.current, minWidth, cap)
    window.addEventListener('resize', follow)
    window.addEventListener('scroll', follow, true)
    return () => {
      window.removeEventListener('resize', follow)
      window.removeEventListener('scroll', follow, true)
    }
  }, [open, minWidth, cap])
  const show = () => {
    const p = pop.current
    if (!p || p.matches(':popover-open')) return
    p.showPopover()
  }
  const hide = (refocus = true) => {
    const p = pop.current
    if (p?.matches(':popover-open')) p.hidePopover()
    if (refocus) trigger.current?.focus()
  }
  return { id, trigger, pop, open, show, hide }
}

/* ---------- Select ---------- */

export type Option<T extends string> = readonly [value: T, label: string]

export function Select<T extends string>({
  value,
  onChange,
  options,
  label,
  className = 'input',
}: {
  value: T
  onChange: (v: T) => void
  options: readonly Option<T>[]
  label?: string
  className?: string
}) {
  const list = useRef<HTMLDivElement>(null)
  const chosen = Math.max(
    0,
    options.findIndex(([v]) => v === value),
  )
  const [active, setActive] = useState(chosen)
  // Each time it opens, start on the chosen option.
  const { id, trigger, pop, open, show, hide } = usePopover(180, 320, () => setActive(chosen))
  const typed = useRef({ text: '', at: 0 })

  // Once open, the list takes the keyboard, with the chosen option scrolled into view.
  useLayoutEffect(() => {
    if (!open) return
    list.current?.focus({ preventScroll: true })
    list.current?.querySelector<HTMLElement>(`[data-i="${chosen}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [open, chosen])
  useLayoutEffect(() => {
    if (open) list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active, open])

  const pick = (i: number) => {
    const o = options[i]
    if (o && o[0] !== value) onChange(o[0])
    hide()
  }
  const onListKey = (e: KeyboardEvent) => {
    const last = options.length - 1
    const go = (i: number) => {
      e.preventDefault()
      setActive(Math.max(0, Math.min(last, i)))
    }
    if (e.key === 'ArrowDown') go(active + 1)
    else if (e.key === 'ArrowUp') go(active - 1)
    else if (e.key === 'Home') go(0)
    else if (e.key === 'End') go(last)
    else if (e.key === 'PageDown') go(active + 8)
    else if (e.key === 'PageUp') go(active - 8)
    else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      pick(active)
    } else if (e.key === 'Escape') {
      // Close the list only, not a sheet it sits in.
      e.preventDefault()
      e.stopPropagation()
      hide()
    } else if (e.key === 'Tab') hide(false)
    else if (e.key.length === 1 && /\S/.test(e.key)) {
      // Type to jump: letters build up for a moment, like a native list.
      const t = typed.current
      t.text = Date.now() - t.at < 700 ? t.text + e.key.toLowerCase() : e.key.toLowerCase()
      t.at = Date.now()
      const from = (i: number) => options.findIndex(([, l], j) => j >= i && l.toLowerCase().startsWith(t.text))
      const i = from(t.text.length === 1 ? active + 1 : active)
      const j = i >= 0 ? i : from(0)
      if (j >= 0) setActive(j)
    }
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={`${className} pick-trigger`}
        popoverTarget={`${id}-pop`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label ? `${label}: ${options[chosen]?.[1] ?? ''}` : undefined}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            show()
          }
        }}
      >
        <span className="pick-value">{options[chosen]?.[1]}</span>
        <svg className="pick-chev" viewBox="0 0 16 16" aria-hidden="true">
          <path d="m4 6 4 4 4-4" />
        </svg>
      </button>
      <div ref={pop} id={`${id}-pop`} popover="auto" className="pick-pop">
        <div ref={list} className="pick-list" role="listbox" tabIndex={-1} aria-label={label} aria-activedescendant={`${id}-o${active}`} onKeyDown={onListKey}>
          {options.map(([v, l], i) => (
            <div
              key={v}
              id={`${id}-o${i}`}
              data-i={i}
              role="option"
              aria-selected={v === value}
              className={`pick-opt${i === active ? ' is-active' : ''}`}
              onPointerMove={() => i !== active && setActive(i)}
              onClick={() => pick(i)}
            >
              <span>{l}</span>
              {v === value && (
                <svg className="pick-tick" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="m5 12 5 5L20 7" />
                </svg>
              )}
            </div>
          ))}
        </div>
      </div>
    </>
  )
}

/* ---------- Date picker ---------- */

const WEEK = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
const MONTH_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** "Mon 28 Dec", with the year when it isn't this year. */
function shown(day: Day, now: Day) {
  const d = fromDay(day)
  const year = d.getFullYear() !== fromDay(now).getFullYear() ? ` ${d.getFullYear()}` : ''
  return `${DAY_LONG[d.getDay()].slice(0, 3)} ${d.getDate()} ${MONTH_SHORT[d.getMonth()]}${year}`
}
const monthOf = (day: Day) => day.slice(0, 7)
const addMonths = (month: string, n: number) => {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function DateField({
  value,
  onChange,
  min,
  max,
  label,
  placeholder = 'Pick a date',
  clearable = false,
  className = 'input',
}: {
  value: Day | ''
  onChange: (d: Day | '') => void
  min?: Day
  max?: Day
  label?: string
  placeholder?: string
  clearable?: boolean
  className?: string
}) {
  const now = todayDay()
  const clamp = (d: Day) => (min && d < min ? min : max && d > max ? max : d)
  const start = clamp(value || now)
  const [focus, setFocus] = useState<Day>(start)
  const [month, setMonth] = useState(monthOf(start))
  const grid = useRef<HTMLDivElement>(null)
  // Each time it opens, start on the chosen day, or today.
  const { id, trigger, pop, open, hide } = usePopover(296, 520, () => {
    setFocus(start)
    setMonth(monthOf(start))
  })
  useLayoutEffect(() => {
    if (open) grid.current?.querySelector<HTMLElement>(`[data-day="${focus}"]`)?.focus({ preventScroll: true })
  }, [focus, month, open])

  const ok = (d: Day) => (!min || d >= min) && (!max || d <= max)
  const choose = (d: Day) => {
    if (!ok(d)) return
    onChange(d)
    hide()
  }
  const move = (d: Day) => {
    const c = clamp(d)
    setFocus(c)
    setMonth(monthOf(c))
  }

  // Six weeks from the Monday on or before the 1st, so the grid never changes height.
  const first = fromDay(`${month}-01`)
  const lead = (first.getDay() + 6) % 7
  const gridStart = addDays(`${month}-01`, -lead)
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i))
  const [y, m] = month.split('-').map(Number)
  const canPrev = !min || addMonths(month, -1) >= monthOf(min)
  const canNext = !max || addMonths(month, 1) <= monthOf(max)

  const onKey = (e: KeyboardEvent) => {
    const step: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
    if (e.key in step) {
      e.preventDefault()
      move(addDays(focus, step[e.key]))
    } else if (e.key === 'Home') {
      e.preventDefault()
      move(addDays(focus, -((fromDay(focus).getDay() + 6) % 7)))
    } else if (e.key === 'End') {
      e.preventDefault()
      move(addDays(focus, 6 - ((fromDay(focus).getDay() + 6) % 7)))
    } else if (e.key === 'PageUp' || e.key === 'PageDown') {
      e.preventDefault()
      const d = fromDay(focus)
      const t = new Date(d.getFullYear(), d.getMonth() + (e.key === 'PageUp' ? -1 : 1), 1)
      const lastDay = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate()
      t.setDate(Math.min(d.getDate(), lastDay))
      move(toDay(t))
    } else if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      hide()
    }
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={`${className} pick-trigger${value ? '' : ' is-empty'}`}
        popoverTarget={`${id}-pop`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${label ? `${label}: ` : ''}${value ? shown(value, now) : placeholder}`}
      >
        <svg className="pick-cal" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 5.5h16v14H4zM4 10h16M8 3v4M16 3v4" />
        </svg>
        <span className="pick-value">{value ? (value === now ? `Today, ${shown(value, now)}` : shown(value, now)) : placeholder}</span>
      </button>
      <div ref={pop} id={`${id}-pop`} popover="auto" className="pick-pop is-cal" role="dialog" aria-label={label ? `Choose ${label.toLowerCase()}` : 'Choose a date'}>
        <div className="cal-head">
          <button type="button" className="icon-btn" disabled={!canPrev} onClick={() => setMonth(addMonths(month, -1))}>
            <Icon name="left" label="Previous month" />
          </button>
          <b aria-live="polite">
            {MONTH_LONG[m - 1]} {y}
          </b>
          <button type="button" className="icon-btn" disabled={!canNext} onClick={() => setMonth(addMonths(month, 1))}>
            <Icon name="right" label="Next month" />
          </button>
        </div>
        <div className="cal-week" aria-hidden="true">
          {WEEK.map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>
        <div ref={grid} className="cal-grid" onKeyDown={onKey}>
          {days.map((d) => {
            const inMonth = monthOf(d) === month
            const dd = fromDay(d)
            return (
              <button
                key={d}
                type="button"
                data-day={d}
                tabIndex={d === focus ? 0 : -1}
                disabled={!ok(d)}
                aria-pressed={d === value}
                aria-label={`${DAY_LONG[dd.getDay()]} ${dd.getDate()} ${MONTH_LONG[dd.getMonth()]} ${dd.getFullYear()}${d === now ? ', today' : ''}`}
                className={`cal-day${inMonth ? '' : ' is-out'}${d === now ? ' is-today' : ''}${d === value ? ' is-on' : ''}`}
                onClick={() => choose(d)}
              >
                {dd.getDate()}
              </button>
            )
          })}
        </div>
        <div className="cal-foot">
          {ok(now) ? (
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => choose(now)}>
              Today
            </button>
          ) : (
            <span />
          )}
          {clearable && value ? (
            <button
              type="button"
              className="btn btn-quiet btn-sm"
              onClick={() => {
                onChange('')
                hide()
              }}
            >
              Clear
            </button>
          ) : null}
        </div>
      </div>
    </>
  )
}

