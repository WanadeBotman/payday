/** Money is kept in cents as whole numbers, so sums never drift. */

export type Cents = number

const group = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f')

/**
 * "R1 250", "R1 250.50", "−R80". South African style: thin-space thousands.
 * Cents are shown only when there are any, unless `cents` asks for them.
 */
export function rand(c: Cents, opts: { cents?: boolean; sign?: boolean } = {}): string {
  const neg = c < 0
  const abs = Math.abs(Math.round(c))
  const whole = Math.floor(abs / 100)
  const part = abs % 100
  const showCents = opts.cents ?? part !== 0
  const body = `R${group(whole)}${showCents ? `.${String(part).padStart(2, '0')}` : ''}`
  if (neg) return `−${body}`
  return opts.sign && c > 0 ? `+${body}` : body
}

/** Rounded to whole rand, for headline figures. */
export const randWhole = (c: Cents) => rand(Math.round(c / 100) * 100, { cents: false })

/**
 * Reads what people type: "1250", "1 250", "1,250.50", "1250,50", "R80", "2.5k".
 * Returns cents, or null if there is no usable number.
 */
export function parseRand(input: string): Cents | null {
  let s = input
    .trim()
    .toLowerCase()
    .replace(/^r\s*/, '')
    .replace(/[\s\u2009\u202f\u00a0]/g, '')
  let mult = 1
  if (s.endsWith('k')) {
    mult = 1000
    s = s.slice(0, -1)
  }
  if (!s || !/^\d[\d.,]*$/.test(s)) return null
  // A comma or point followed by exactly one or two digits at the end is the decimal mark.
  const dec = s.match(/[.,](\d{1,2})$/)
  let whole = s
  let frac = ''
  if (dec) {
    whole = s.slice(0, dec.index)
    frac = dec[1]
  }
  whole = whole.replace(/[.,]/g, '')
  if (!whole) whole = '0'
  const value = Number(`${whole}.${frac || '0'}`) * mult
  if (!Number.isFinite(value) || value <= 0) return null
  return Math.round(value * 100)
}

export const sum = <T>(items: T[], f: (t: T) => number) => items.reduce((a, t) => a + f(t), 0)

/**
 * How a typed amount reads once you leave the box: "8500" becomes "8 500", "1249,9" becomes
 * "1 249.90". Text that isn't a number is left as it is, so nothing typed is ever lost.
 */
export function showField(text: string): string {
  const c = parseRand(text)
  if (c === null) return text
  return rand(c).slice(1)
}
