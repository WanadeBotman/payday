import type { Category, Group } from './types.ts'

/**
 * Category colours: muted inks that sit on paper and on the dark theme alike. Green is
 * left out on purpose, so the ledger green stays the one colour for savings and actions.
 * The values live in index.css as --cat-<key>, with a lighter step for dark mode.
 */
export const COLORS = ['clay', 'ochre', 'olive', 'teal', 'sky', 'blue', 'indigo', 'plum', 'rose', 'slate'] as const
export type ColorKey = (typeof COLORS)[number]

const DEFAULTS: Record<string, ColorKey> = {
  home: 'indigo',
  groceries: 'olive',
  transport: 'sky',
  utilities: 'ochre',
  phone: 'teal',
  health: 'rose',
  debt: 'slate',
  kids: 'blue',
  eating: 'clay',
  fun: 'plum',
  shopping: 'rose',
  care: 'teal',
  family: 'ochre',
  other: 'slate',
}

/** A category's colour: its own, the default for a starting category, or one picked from its id. */
export function colorOf(c: Pick<Category, 'id' | 'color'>): ColorKey {
  if (c.color && (COLORS as readonly string[]).includes(c.color)) return c.color as ColorKey
  if (DEFAULTS[c.id]) return DEFAULTS[c.id]
  let h = 0
  for (const ch of c.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return COLORS[h % COLORS.length]
}

/** Savings categories always take the ledger green, the colour savings have everywhere in the app. */
export const colorVar = (c: Pick<Category, 'id' | 'color'> & { group?: Group }) => (c.group === 'savings' ? 'var(--accent)' : `var(--cat-${colorOf(c)})`)
