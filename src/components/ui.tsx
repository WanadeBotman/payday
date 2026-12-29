import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { type Cents, rand, showField } from '../lib/money.ts'

/* ---------- Icons: one line set, 1.6 stroke ---------- */

const PATHS = {
  today: 'M4 5.5h16v14H4zM4 10h16M8 3v4M16 3v4',
  github:
    'M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4M9 18c-4.51 2-5-2-7-2',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  plan: 'M4 7h10M18 7h2M4 17h4M12 17h8M14 4v6M8 14v6',
  goal: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 12h.01',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z',
  plus: 'M12 5v14M5 12h14',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z',
  pulse: 'M3 12h4l3-7 4 14 3-7h4',
  budget: 'M12 3a9 9 0 1 0 9 9h-9V3ZM15 3.5a9 9 0 0 1 5.5 5.5H15V3.5Z',
  pencil: 'M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-4-4',
  left: 'm15 18-6-6 6-6',
  right: 'm9 18 6-6-6-6',
  check: 'm5 12 5 5L20 7',
  x: 'M18 6 6 18M6 6l12 12',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  down: 'M12 4v12M6 11l6 6 6-6M5 20h14',
  tax: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9.5 14.5l5-5M9.8 9.8h.01M14.2 14.2h.01',
  'fold-open': 'M6 15l6-6 6 6',
  'fold-shut': 'M6 9l6 6 6-6',
  up: 'M12 20V8M6 13l6-6 6 6M5 4h14',
  // Entries: what the money went on.
  'a-cart': 'M8 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2ZM19 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2ZM2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12',
  'a-car':
    'M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM9 17h6M17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  'a-fuel': 'M3 22h12M4 9h10M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0V9.83a2 2 0 0 0-.59-1.42L18 5',
  'a-bus':
    'M8 6v6M15 6v6M2 12h19.6M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3M7 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM9 18h5M16 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  'a-home': 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1Z',
  'a-bolt': 'M13 2 3 14h9l-1 8 10-12h-9l1-8Z',
  'a-water': 'M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5S12.5 5.5 12 3c-.5 2.5-2 4.9-4 6.5S5 13 5 15a7 7 0 0 0 7 7Z',
  'a-phone': 'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2ZM12 18h.01',
  'a-wifi': 'M12 20h.01M2 8.82a15 15 0 0 1 20 0M5 12.86a10 10 0 0 1 14 0M8.5 16.43a5 5 0 0 1 7 0',
  'a-health': 'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7ZM3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27',
  'a-shield': 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1Z',
  'a-card': 'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM2 10h20M6 15h4',
  'a-book': 'M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2ZM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7Z',
  'a-food': 'M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7',
  'a-coffee': 'M10 2v2M14 2v2M6 2v2M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1',
  'a-play': 'M2 6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2ZM10 9l5 3-5 3Z',
  'a-bag': 'M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4ZM3 6h18M16 10a4 4 0 0 1-8 0',
  'a-scissors': 'M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM20 4 8.12 15.88M14.47 14.48 20 20M8.12 8.12 12 12',
  'a-gift': 'M3 8h18v4H3ZM12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5',
  'a-heart': 'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z',
  'a-gym': 'M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11',
  'a-plane':
    'M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2Z',
  'a-pay': 'M2 6h20v12H2ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6 12h.01M18 12h.01',
  'a-piggy': 'M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5V20h4v-2h3v2h4v-4c1-.5 1.7-1 2-2h2v-4h-2c0-1-.5-1.5-1-2V5ZM2 9v1c0 1.1.9 2 2 2h1M16 11h.01',
  'a-pet':
    'M11 4a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM17 4a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM21 9a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM7 9a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM8.5 14.5c1-2 2-3 3.5-3s2.5 1 3.5 3 2.5 3 1.5 5c-.8 1.5-3 1-5 1s-4.2.5-5-1c-1-2 .5-3 1.5-5Z',
  'a-tag': 'M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4ZM7.5 7.5h.01',
} as const

export type IconName = keyof typeof PATHS

export function Icon({ name, label }: { name: IconName; label?: string }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden={label ? undefined : true} aria-label={label} role={label ? 'img' : undefined}>
      <path d={PATHS[name]} />
    </svg>
  )
}

/** The mark: a till slip with a torn edge on a midnight-navy tile, its total ruled in brass. */
export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" style={{ fill: 'var(--vault, #1b2840)' }} />
      <path d="M9 6.5h14v18.5l-2.33-1.6L18.33 25 16 23.4 13.67 25l-2.34-1.6L9 25z" fill="#f2efe6" />
      <path d="M12 11h8M12 14.5h5" style={{ stroke: 'var(--vault, #1b2840)' }} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M12 19h8" stroke="#b08d4f" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

/* ---------- A figure that counts to its new value ---------- */

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

export function useTween(target: number, ms = 600): number {
  const [shown, setShown] = useState(target)
  const from = useRef(target)
  useEffect(() => {
    if (reduced() || from.current === target) {
      from.current = target
      setShown(target)
      return
    }
    const start = performance.now()
    const a = from.current
    let raf = 0
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / ms)
      const e = 1 - Math.pow(1 - k, 3)
      setShown(Math.round(a + (target - a) * e))
      if (k < 1) raf = requestAnimationFrame(step)
      else from.current = target
    }
    raf = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(raf)
      from.current = target
    }
  }, [target, ms])
  return shown
}

export function Money({ value, whole = true, sign = false, roll = false, className }: { value: Cents; whole?: boolean; sign?: boolean; roll?: boolean; className?: string }) {
  const v = useTween(value)
  if (roll) return <Odometer text={rand(whole ? Math.round(value / 100) * 100 : value, { cents: whole ? false : undefined, sign })} className={className ?? 'num'} />
  const shown = whole ? Math.round(v / 100) * 100 : v
  return <span className={className ?? 'num'}>{rand(shown, { cents: whole ? false : undefined, sign })}</span>
}

/* ---------- Odometer: each digit is a strip of 0 to 9 that rolls to its place ---------- */

/** Digits are keyed from the right, so units stay units when a figure grows a digit. On first show every wheel rolls up from 0. */
export function Odometer({ text, className }: { text: string; className?: string }) {
  const [ready, setReady] = useState(reduced)
  useEffect(() => {
    if (ready) return
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)))
    return () => cancelAnimationFrame(id)
  }, [ready])
  const chars = [...text]
  return (
    <span className={`odo ${className ?? 'num'}`}>
      <span className="sr-only">{text}</span>
      {chars.map((ch, i) => {
        const fromRight = chars.length - i
        if (!/\d/.test(ch)) {
          return (
            <span key={`c${fromRight}`} className="odo-c" aria-hidden="true">
              {ch}
            </span>
          )
        }
        const d = ready ? Number(ch) : 0
        return (
          <span key={`d${fromRight}`} className="odo-d" aria-hidden="true">
            <span className="odo-s" style={{ transform: `translateY(${-d * 10}%)`, transitionDelay: `${i * 40}ms` }}>
              {DIGITS}
            </span>
          </span>
        )
      })}
    </span>
  )
}
const DIGITS = Array.from({ length: 10 }, (_, n) => <span key={n}>{n}</span>)

/* ---------- Glide: one highlight that slides to whichever item is chosen ---------- */

/** Puts the container's `.glide` child over the element matching `sel`, and slides it there when the choice changes. */
export function useGlide<T extends HTMLElement>(sel: string, dep: unknown) {
  const ref = useRef<T>(null)
  useLayoutEffect(() => {
    const box = ref.current
    if (!box) return
    const place = () => {
      const g = box.querySelector<HTMLElement>(':scope > .glide')
      const el = box.querySelector<HTMLElement>(sel)
      if (!g) return
      if (!el) {
        g.style.opacity = '0'
        return
      }
      const a = box.getBoundingClientRect()
      const b = el.getBoundingClientRect()
      const first = g.dataset.on !== '1'
      if (first) g.style.transition = 'none'
      g.style.opacity = '1'
      g.style.width = `${b.width}px`
      g.style.height = `${b.height}px`
      g.style.transform = `translate(${b.left - a.left - box.clientLeft}px, ${b.top - a.top - box.clientTop}px)`
      if (first) {
        void g.offsetWidth
        g.style.transition = ''
        g.dataset.on = '1'
      }
    }
    place()
    const ro = new ResizeObserver(place)
    ro.observe(box)
    return () => ro.disconnect()
  }, [sel, dep])
  return ref
}

/* ---------- Hold to delete: press and keep holding while the fill crosses the button ---------- */

export function HoldButton({
  onHold,
  children,
  ms = 900,
  className = 'btn btn-danger-quiet',
  what = 'delete',
}: {
  onHold: () => void
  children: ReactNode
  ms?: number
  className?: string
  what?: string
}) {
  const [state, setState] = useState<'idle' | 'holding' | 'hint'>('idle')
  const timer = useRef(0)
  const hint = useRef(0)
  const start = () => {
    clearTimeout(hint.current)
    setState('holding')
    timer.current = window.setTimeout(() => {
      setState('idle')
      navigator.vibrate?.(12)
      onHold()
    }, ms)
  }
  const stop = () => {
    if (!timer.current) return
    clearTimeout(timer.current)
    timer.current = 0
    setState('hint')
    hint.current = window.setTimeout(() => setState('idle'), 1600)
  }
  useEffect(
    () => () => {
      clearTimeout(timer.current)
      clearTimeout(hint.current)
    },
    [],
  )
  return (
    <button
      type="button"
      className={`${className} hold${state === 'holding' ? ' is-holding' : ''}`}
      style={{ '--hold': `${ms}ms` } as CSSProperties}
      onPointerDown={(e) => {
        if (e.button === 0) start()
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault()
          start()
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') stop()
      }}
      aria-label={`Hold to ${what}`}
    >
      <span className="hold-fill" aria-hidden="true" />
      <span className="hold-text">{state === 'holding' ? 'Keep holding' : state === 'hint' ? `Hold to ${what}` : children}</span>
    </button>
  )
}

/** A mouse or trackpad. On touch screens fields aren't focused for the person, so the keyboard only opens when they tap one. */
const finePointer = () => typeof matchMedia !== 'undefined' && matchMedia('(hover: hover) and (pointer: fine)').matches

/* ---------- Sheet: a dialog that rises from the bottom on phones ---------- */

/*
 * While a sheet is open the page behind it stays put. A modal dialog alone lets the page
 * scroll under it, so the page's overflow is turned off, and on touch screens a drag that
 * starts outside the sheet (or would only push the sheet past its end) is stopped too.
 */
/** When a dropdown or calendar last closed by a tap outside: that tap closes it, not the sheet behind. */
let popoverClosedAt = 0
export const notePopoverClosed = () => {
  popoverClosedAt = performance.now()
}

let locks = 0
const blockTouch = (e: TouchEvent) => {
  const sheet = (e.target as Element | null)?.closest?.('.sheet')
  if (!sheet || sheet.scrollHeight <= sheet.clientHeight) e.preventDefault()
}
function lockScroll() {
  if (locks++ > 0) return
  const gap = window.innerWidth - document.documentElement.clientWidth
  document.documentElement.style.setProperty('--lock-gap', `${gap}px`)
  document.documentElement.classList.add('is-locked')
  document.addEventListener('touchmove', blockTouch, { passive: false })
}
function unlockScroll() {
  if (locks === 0 || --locks > 0) return
  document.documentElement.classList.remove('is-locked')
  document.removeEventListener('touchmove', blockTouch)
}

export function Sheet({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  // Keep the last content on screen while the sheet slides away.
  const last = useRef<ReactNode>(children)
  // oxlint-disable-next-line react/refs -- a snapshot of the content, read only while closing
  if (open) last.current = children
  const [closing, setClosing] = useState(false)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open) {
      if (!d.open) {
        d.showModal()
        // The dialog was hidden when React tried to focus the field, so focus it now it's open.
        // Only with a mouse or trackpad: on a phone that would pop the keyboard up before the
        // person has chosen to type, so there the sheet itself takes focus and the field waits for a tap.
        const field = d.querySelector<HTMLElement>('[data-autofocus]')
        if (field && finePointer()) field.focus()
        else d.focus()
      }
      lockScroll()
      return unlockScroll
    }
    if (!d.open) return
    if (calm()) return d.close()
    // oxlint-disable-next-line react/set-state-in-effect -- the dialog is outside React: start its exit, then close it
    setClosing(true)
    const t = setTimeout(() => {
      d.close()
      setClosing(false)
    }, 260)
    return () => clearTimeout(t)
  }, [open])
  return (
    <dialog
      ref={ref}
      className={`sheet${closing && !open ? ' is-closing' : ''}`}
      aria-label={label}
      tabIndex={-1}
      onCancel={(e) => {
        // Escape: let the sheet animate out instead of vanishing.
        e.preventDefault()
        onClose()
      }}
      onClose={() => open && onClose()}
      onClick={(e) => {
        if (e.target === ref.current && performance.now() - popoverClosedAt > 400) onClose()
      }}
    >
      {/* oxlint-disable-next-line react/refs -- see above */}
      {(open || closing) && <div className="sheet-in">{open ? children : last.current}</div>}
    </dialog>
  )
}

/* ---------- Toast with undo ---------- */

interface ToastMsg {
  id: number
  text: string
  undo?: () => void
}
let toastMsg: ToastMsg | null = null
let toastTimer = 0
const toastListeners = new Set<() => void>()
const emitToast = () => toastListeners.forEach((l) => l())

export function toast(text: string, undo?: () => void) {
  toastMsg = { id: Date.now(), text, undo }
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    toastMsg = null
    emitToast()
  }, 5000)
  emitToast()
}

export function Toaster() {
  const msg = useSyncExternalStore(
    (l) => {
      toastListeners.add(l)
      return () => toastListeners.delete(l)
    },
    () => toastMsg,
  )
  if (!msg) return null
  return (
    <div className="toast" role="status" key={msg.id}>
      <span>{msg.text}</span>
      {msg.undo && (
        <button
          type="button"
          onClick={() => {
            msg.undo?.()
            toastMsg = null
            emitToast()
          }}
        >
          Undo
        </button>
      )}
    </div>
  )
}

/* ---------- Routing: five pages, real URLs ---------- */

const routeListeners = new Set<() => void>()
const path = () => (typeof location === 'undefined' ? '/' : location.pathname.replace(/\/index\.html$/, '/').replace(/(.)\/+$/, '$1'))

const calm = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Page changes run inside a view transition where the browser has them: the old page
 * fades, the new one rises, and the highlight in the menu slides to its new place.
 */
function transition(change: () => void) {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void>; ready: Promise<void> } }
  // A hidden tab can't animate, and the browser would only abort the transition.
  if (!doc.startViewTransition || calm() || document.hidden) return change()
  // While the transition runs, sliding highlights jump straight to their place, so the
  // transition itself can glide them from the old snapshot to the new one.
  const root = document.documentElement
  root.classList.add('is-vt')
  const vt = doc.startViewTransition(() => flushSync(change))
  // If the browser skips the animation, the change has still happened: nothing to report.
  vt.ready.catch(() => {})
  vt.finished.finally(() => root.classList.remove('is-vt'))
}

export function navigate(to: string) {
  if (to === path()) return
  transition(() => {
    history.pushState(null, '', to)
    window.scrollTo({ top: 0 })
    routeListeners.forEach((l) => l())
  })
}
if (typeof window !== 'undefined') window.addEventListener('popstate', () => transition(() => routeListeners.forEach((l) => l())))

export function usePath() {
  return useSyncExternalStore((l) => {
    routeListeners.add(l)
    return () => routeListeners.delete(l)
  }, path)
}

export function Link({ to, children, className, ...rest }: { to: string; children: ReactNode; className?: string; 'aria-current'?: 'page'; 'aria-label'?: string }) {
  return (
    <a
      href={to}
      className={className}
      {...rest}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
        e.preventDefault()
        navigate(to)
      }}
    >
      {children}
    </a>
  )
}

/* ---------- Inputs ---------- */

export function MoneyField({
  value,
  onChange,
  label,
  autoFocus,
  big,
  placeholder = '0',
}: {
  value: string
  onChange: (v: string) => void
  label?: string
  autoFocus?: boolean
  big?: boolean
  placeholder?: string
}) {
  return <MoneyFieldIn value={value} onChange={onChange} label={label} autoFocus={autoFocus} big={big} placeholder={placeholder} />
}

/**
 * The amount is spaced like every other figure (8 500). Clicking in changes nothing, so a selection
 * or the caret stays put; from the first keystroke the box shows exactly what you type, and it is
 * spaced again once you leave it.
 */
function MoneyFieldIn({
  value,
  onChange,
  label,
  autoFocus,
  big,
  placeholder,
}: {
  value: string
  onChange: (v: string) => void
  label?: string
  autoFocus?: boolean
  big?: boolean
  placeholder: string
}) {
  const [edited, setEdited] = useState(false)
  const input = (
    <div className={`money-input${big ? ' big-money' : ''}`}>
      <input
        className="input"
        inputMode="decimal"
        autoComplete="off"
        placeholder={placeholder}
        value={edited ? value : showField(value)}
        onBlur={() => setEdited(false)}
        autoFocus={autoFocus && finePointer()}
        data-autofocus={autoFocus || undefined}
        aria-label={label}
        onChange={(e) => {
          setEdited(true)
          onChange(e.target.value)
        }}
      />
    </div>
  )
  if (!label) return input
  return (
    <label className="field">
      <span>{label}</span>
      {input}
    </label>
  )
}

export const centsToField = (c: Cents) => (c ? String(c % 100 ? (c / 100).toFixed(2) : c / 100) : '')

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" role="switch" className="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} />
}

export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  const ref = useGlide<HTMLDivElement>("button[aria-pressed='true']", value)
  return (
    <div className="seg" role="group" aria-label={label} ref={ref}>
      <span className="glide" aria-hidden="true" />
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  )
}
