/*
 * Drag tilt: press on a card and drag, and it leans towards your finger like a slip of card
 * held at one corner. Let go and it settles back. Buttons, links and fields inside work as usual.
 */
const CARDS = '.card, .slip, .bd-tile, .goal-card, .tx-slip'
const SKIP = 'button, a, input, select, textarea, label, summary, [role="slider"], dialog, .seg, .chips'
const MAX = 7

export function installTilt(): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  let card: HTMLElement | null = null
  let id = -1

  const lean = (e: PointerEvent) => {
    if (!card || e.pointerId !== id) return
    const r = card.getBoundingClientRect()
    const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
    const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))
    // Bigger cards lean less, so a wide chart doesn't swing like a door.
    const k = Math.min(1, 360 / Math.max(r.width, r.height)) * MAX
    card.style.setProperty('--ry', `${((x - 0.5) * 2 * k).toFixed(2)}deg`)
    card.style.setProperty('--rx', `${((0.5 - y) * 2 * k).toFixed(2)}deg`)
    card.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`)
    card.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`)
  }
  const settle = (e: PointerEvent) => {
    if (!card || e.pointerId !== id) return
    const c = card
    card = null
    c.classList.remove('is-tilting')
    c.style.setProperty('--rx', '0deg')
    c.style.setProperty('--ry', '0deg')
  }

  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !(e.target instanceof Element) || e.target.closest(SKIP)) return
    const c = e.target.closest<HTMLElement>(CARDS)
    if (!c || !c.closest('.page')) return
    card = c
    id = e.pointerId
    // The entrance animation holds transform; once it's done it can let go.
    c.style.animation = 'none'
    c.classList.add('is-tilt', 'is-tilting')
    lean(e)
  })
  addEventListener('pointermove', lean, { passive: true })
  addEventListener('pointerup', settle)
  addEventListener('pointercancel', settle)
}
