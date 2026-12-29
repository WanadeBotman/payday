/**
 * The colours Payday can wear. Each one replaces the midnight navy: the accent for buttons and
 * highlights, and the vault for the dark figure cards. The full light and dark values live
 * in index.css under [data-accent]; these are only what the picker needs to draw a swatch.
 */
export const PALETTES = [
  { id: 'midnight', name: 'Midnight', light: '#1e2f4d', dark: '#93acd9', vault: '#1b2840' },
  { id: 'ocean', name: 'Ocean', light: '#1f5f8b', dark: '#6fb2e0', vault: '#12324a' },
  { id: 'indigo', name: 'Indigo', light: '#3f4a9e', dark: '#8f9bec', vault: '#1e2350' },
  { id: 'plum', name: 'Plum', light: '#7a3b6e', dark: '#d08bc3', vault: '#3a1a35' },
  { id: 'graphite', name: 'Graphite', light: '#2f3437', dark: '#d9ddd6', vault: '#1d2124' },
] as const

export type PaletteId = (typeof PALETTES)[number]['id']

export const paletteOf = (id?: string) => PALETTES.find((p) => p.id === id) ?? PALETTES[0]
