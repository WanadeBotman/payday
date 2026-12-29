import { useEffect, useMemo, useRef, useState } from 'react'
import { EntryMark } from './EntryMark.tsx'
import { Icon, type IconName, navigate } from './ui.tsx'
import { downloadBackup, saveSettings } from '../lib/actions.ts'
import { relativeDay } from '../lib/dates.ts'
import { rand } from '../lib/money.ts'
import type { State, Txn } from '../lib/types.ts'

interface Item {
  id: string
  group: 'Go to' | 'Do' | 'Entries'
  label: string
  hint?: string
  words: string
  icon?: IconName
  txn?: Txn
  run: () => void
}

const PAGES: [string, string, IconName, string][] = [
  ['/', 'Today', 'today', 'home safe to spend afford'],
  ['/budget', 'Budget', 'budget', 'categories plan debit orders'],
  ['/insights', 'Insights', 'pulse', 'health report history csv print'],
  ['/goals', 'Goals', 'goal', 'savings later'],
  ['/tax', 'Tax', 'tax', 'sars paye uif payslip salary take-home'],
  ['/activity', 'Activity', 'list', 'entries history search'],
  ['/settings', 'Settings', 'gear', 'payday colour theme backup restore'],
]

/** Every word typed has to start a word in the item, so "tak h" finds "Take-home". */
const fits = (words: string, q: string) => {
  const hay = words.toLowerCase().split(/[\s\-·,]+/)
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => hay.some((h) => h.startsWith(w)))
}

export function Command({ open, onClose, state, onAdd, onEdit }: { open: boolean; onClose: () => void; state: State; onAdd: (p?: Partial<Txn>) => void; onEdit: (t: Txn) => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [q, setQ] = useState('')
  const [at, setAt] = useState(0)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  const dark = document.documentElement.dataset.theme === 'dark'
  const items = useMemo<Item[]>(() => {
    const cat = (t: Txn) => state.categories.find((c) => c.id === t.categoryId)?.name ?? ''
    const base: Item[] = [
      ...PAGES.map(([to, label, icon, words]): Item => ({ id: to, group: 'Go to', label, icon, words: `${label} ${words}`, run: () => navigate(to) })),
      { id: 'spend', group: 'Do', label: 'Add spending', hint: 'N', icon: 'plus', words: 'add spend spending bought paid new entry', run: () => onAdd() },
      { id: 'income', group: 'Do', label: 'Add money in', icon: 'a-pay', words: 'add money in income received pay salary', run: () => onAdd({ kind: 'income' }) },
      { id: 'save', group: 'Do', label: 'Put money into savings', icon: 'a-piggy', words: 'put money savings save goal', run: () => onAdd({ kind: 'save' }) },
      {
        id: 'theme',
        group: 'Do',
        label: dark ? 'Switch to light mode' : 'Switch to dark mode',
        icon: dark ? 'sun' : 'moon',
        words: 'switch theme dark light mode appearance',
        run: () => saveSettings({ theme: dark ? 'light' : 'dark' }),
      },
      { id: 'backup', group: 'Do', label: 'Download a backup', icon: 'down', words: 'download backup export save file', run: () => downloadBackup(state) },
    ]
    if (q.trim().length < 2) return base.filter((i) => !q.trim() || fits(i.words, q))
    const found = state.txns
      .filter((t) => fits(`${t.note} ${cat(t)} ${t.kind === 'income' ? 'received income' : t.kind === 'save' ? 'saved savings' : ''}`, q))
      .sort((a, b) => (a.date < b.date ? 1 : -1))
      .slice(0, 6)
      .map((t): Item => ({
        id: t.id,
        group: 'Entries',
        label: t.note || cat(t) || (t.kind === 'income' ? 'Money in' : 'Saved'),
        hint: `${relativeDay(t.date)} · ${rand(t.amount, { cents: true, sign: false })}`,
        words: '',
        txn: t,
        run: () => onEdit(t),
      }))
    return [...base.filter((i) => fits(i.words, q)), ...found]
  }, [q, state, dark, onAdd, onEdit])

  const pick = Math.min(at, Math.max(0, items.length - 1))
  const close = () => {
    onClose()
    setQ('')
    setAt(0)
  }
  const run = (i?: Item) => {
    if (!i) return
    close()
    i.run()
  }

  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [pick])

  let last = ''
  return (
    <dialog
      ref={ref}
      className="cmd"
      aria-label="Search and commands"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => e.target === ref.current && close()}
    >
      {open && (
        <div className="cmd-in">
          <label className="cmd-search">
            <Icon name="search" />
            <input
              autoFocus
              value={q}
              placeholder="Search entries, pages and actions"
              aria-label="Search"
              role="combobox"
              aria-expanded="true"
              aria-controls="cmd-list"
              aria-activedescendant={items[pick] ? `cmd-${items[pick].id}` : undefined}
              onChange={(e) => {
                setQ(e.target.value)
                setAt(0)
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault()
                  setAt((pick + 1) % Math.max(1, items.length))
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault()
                  setAt((pick - 1 + items.length) % Math.max(1, items.length))
                } else if (e.key === 'Enter') {
                  e.preventDefault()
                  run(items[pick])
                }
              }}
            />
            <kbd className="kbd">esc</kbd>
          </label>
          <div className="cmd-list" id="cmd-list" role="listbox" ref={list}>
            {items.length === 0 && <p className="cmd-empty">Nothing matches “{q.trim()}”</p>}
            {items.map((i, n) => {
              const head = i.group !== last
              last = i.group
              return (
                <div key={i.id} role="presentation">
                  {head && <p className="cmd-group">{i.group}</p>}
                  <div id={`cmd-${i.id}`} role="option" aria-selected={n === pick} className="cmd-item" onMouseMove={() => n !== pick && setAt(n)} onClick={() => run(i)}>
                    {i.txn ? (
                      <EntryMark t={i.txn} state={state} />
                    ) : (
                      <span className="cmd-ico">
                        <Icon name={i.icon ?? 'right'} />
                      </span>
                    )}
                    <span className="cmd-label">{i.label}</span>
                    {i.hint && (i.hint.length === 1 ? <kbd className="kbd">{i.hint}</kbd> : <span className="cmd-hint">{i.hint}</span>)}
                  </div>
                </div>
              )
            })}
          </div>
          <div className="cmd-foot" aria-hidden="true">
            <span>
              <kbd className="kbd">↑</kbd>
              <kbd className="kbd">↓</kbd> to move
            </span>
            <span>
              <kbd className="kbd">↵</kbd> to open
            </span>
          </div>
        </div>
      )}
    </dialog>
  )
}
