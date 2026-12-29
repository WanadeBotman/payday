import type { CSSProperties } from 'react'
import { activityIcon } from '../lib/activityIcon.ts'
import { colorVar } from '../lib/colors.ts'
import type { State, Txn } from '../lib/types.ts'
import { Icon } from './ui.tsx'

/** An entry's icon on a tile in its category's colour: green for pay in, brass for savings. */
export function EntryMark({ t, state }: { t: Txn; state: State }) {
  const cat = t.kind === 'spend' ? state.categories.find((c) => c.id === t.categoryId) : undefined
  return (
    <span className={`txn-mark is-${t.kind}${cat ? ' is-cat' : ''}`} style={cat ? ({ '--c': colorVar(cat) } as CSSProperties) : undefined} aria-hidden="true">
      <Icon name={activityIcon(t, state.categories)} />
    </span>
  )
}
