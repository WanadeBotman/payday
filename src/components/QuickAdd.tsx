import { useMemo, useState } from 'react'
import { addTxn, deleteTxn, saveTxn } from '../lib/actions.ts'
import { relativeDay, today } from '../lib/dates.ts'
import { categoryOptions, fallbackFor } from '../lib/defaults.ts'
import { parseRand, rand } from '../lib/money.ts'
import { parseEntry } from '../lib/parse.ts'
import { useStore } from '../lib/store.ts'
import type { Txn } from '../lib/types.ts'
import { DateField, Select } from './Pickers.tsx'
import { centsToField, Icon, MoneyField, Seg, Sheet, HoldButton } from './ui.tsx'

export interface QuickAddOpen {
  editing?: Txn
  preset?: Partial<Txn>
}

const EXAMPLES = ['coffee 45', 'petrol 800 yesterday', 'woolies 1 249,90', '+2500 freelance', 'save 500 holiday']

type Fields = { kind: Txn['kind']; amount: string; categoryId: string; goalId: string; date: string; note: string; out: boolean }

/**
 * Adding money is one line of text, read as you type: "coffee 45" is R45 on Eating out,
 * today. The fields underneath show what was understood, and can be changed by hand.
 */
export function QuickAdd({ open, onClose }: { open: QuickAddOpen | null; onClose: () => void }) {
  return (
    <Sheet open={!!open} onClose={onClose} label={open?.editing ? 'Edit entry' : 'Add money in or out'}>
      {open && <Form key={open.editing?.id ?? 'new'} open={open} onClose={onClose} />}
    </Sheet>
  )
}

function Form({ open, onClose }: { open: QuickAddOpen; onClose: () => void }) {
  const state = useStore()
  const now = today()
  const e = open.editing
  const p = open.preset
  const [text, setText] = useState('')
  const [touched, setTouched] = useState<Set<keyof Fields>>(() => new Set(e ? ['kind', 'amount', 'categoryId', 'goalId', 'date', 'note'] : p ? (Object.keys(p).filter((k) => k !== 'amount') as (keyof Fields)[]) : []))
  const [f, setF] = useState<Fields>(() => ({
    kind: e?.kind ?? p?.kind ?? 'spend',
    amount: e ? centsToField(Math.abs(e.amount)) : '',
    categoryId: e?.categoryId ?? p?.categoryId ?? fallbackFor(state.categories),
    goalId: e?.goalId ?? p?.goalId ?? state.goals[0]?.id ?? '',
    date: e?.date ?? now,
    note: e?.note ?? '',
    out: (e?.amount ?? 0) < 0 || !!(p?.amount && p.amount < 0),
  }))

  const set = <K extends keyof Fields>(k: K, v: Fields[K]) => {
    setTouched((t) => new Set(t).add(k))
    setF((x) => ({ ...x, [k]: v }))
  }

  const onText = (v: string) => {
    setText(v)
    const r = parseEntry(v, state.categories, state.goals, now)
    setF((x) => ({
      ...x,
      kind: touched.has('kind') ? x.kind : r.kind,
      amount: touched.has('amount') ? x.amount : r.amount ? centsToField(r.amount) : '',
      categoryId: touched.has('categoryId') || !r.categoryId ? x.categoryId : r.categoryId,
      goalId: touched.has('goalId') || !r.goalId ? x.goalId : r.goalId,
      date: touched.has('date') ? x.date : r.date,
      note: touched.has('note') ? x.note : r.note,
    }))
  }

  const cents = parseRand(f.amount)
  const needsGoal = f.kind === 'save' && !state.goals.some((g) => g.id === f.goalId)
  const ok = !!cents && !needsGoal && f.date <= now

  const preview = useMemo(() => {
    if (!cents) return null
    if (f.kind === 'income') return `${rand(cents)} received`
    if (f.kind === 'save') return `${rand(cents)} ${f.out ? 'taken from' : 'put towards'} ${state.goals.find((g) => g.id === f.goalId)?.name ?? 'a goal'}`
    return `${rand(cents)} on ${state.categories.find((c) => c.id === f.categoryId)?.name ?? 'spending'}`
  }, [cents, f, state.goals, state.categories])

  const submit = () => {
    if (!ok || !cents) return
    const t: Omit<Txn, 'id'> = {
      kind: f.kind,
      amount: f.kind === 'save' && f.out ? -cents : cents,
      date: f.date,
      note: f.note.trim(),
      ...(f.kind === 'spend' && f.categoryId ? { categoryId: f.categoryId } : {}),
      ...(f.kind === 'save' ? { goalId: f.goalId } : {}),
      ...(e?.billId && f.kind === 'spend' ? { billId: e.billId } : {}),
    }
    if (e) saveTxn({ ...t, id: e.id })
    else addTxn(t)
    onClose()
  }

  return (
    <form
      className="stack"
      onSubmit={(ev) => {
        ev.preventDefault()
        submit()
      }}
    >
      <div className="sheet-head">
        <h2>{e ? 'Edit entry' : 'Add'}</h2>
        <button type="button" className="icon-btn" onClick={onClose}>
          <Icon name="x" label="Close" />
        </button>
      </div>

      {!e && (
        <div className="field">
          <input
            className="qa-input"
            data-autofocus
            autoComplete="off"
            enterKeyHint="done"
            placeholder="Type what you spent"
            aria-label="Type what you spent or received"
            value={text}
            onChange={(ev) => onText(ev.target.value)}
          />
          {!text ? (
            <div className="chips" aria-label="Examples">
              {EXAMPLES.map((x) => (
                <button key={x} type="button" className="chip" onClick={() => onText(x)}>
                  {x}
                </button>
              ))}
            </div>
          ) : (
            <p className="qa-hint" aria-live="polite">
              {preview ? `${preview}, ${relativeDay(f.date, now).toLowerCase()}` : 'Add an amount, like 45 or 1 250'}
            </p>
          )}
        </div>
      )}

      <div className="qa-read">
        <Seg
          label="Type"
          value={f.kind}
          options={[
            ['spend', 'Spent'],
            ['income', 'Received'],
            ['save', 'Saved'],
          ]}
          onChange={(v) => set('kind', v)}
        />
        <div className="row-fields">
          <MoneyField label="Amount" value={f.amount} onChange={(v) => set('amount', v)} />
          <div className="field">
            <span>Date</span>
            <DateField label="Date" max={now} value={f.date} onChange={(d) => set('date', d || now)} />
          </div>
        </div>
        {f.kind === 'spend' && (
          <div className="field">
            <span>Category</span>
            <Select label="Category" value={f.categoryId} onChange={(v) => set('categoryId', v)} options={categoryOptions(state.categories, f.categoryId)} />
          </div>
        )}
        {f.kind === 'save' &&
          (state.goals.length ? (
            <div className="row-fields">
              <div className="field">
                <span>Goal</span>
                <Select label="Goal" value={f.goalId ?? ''} onChange={(v) => set('goalId', v)} options={state.goals.map((g) => [g.id, g.name] as const)} />
              </div>
              <div className="field">
                <span>Direction</span>
                <Select
                  label="Direction"
                  value={f.out ? 'out' : 'in'}
                  onChange={(v) => set('out', v === 'out')}
                  options={[
                    ['in', 'Put in'],
                    ['out', 'Take out'],
                  ]}
                />
              </div>
            </div>
          ) : (
            <p className="qa-hint">Make a goal first, on the Goals page, then save towards it here.</p>
          ))}
        <label className="field">
          <span>Note</span>
          <input className="input" value={f.note} placeholder="Optional" onChange={(ev) => set('note', ev.target.value)} />
        </label>
      </div>

      <div className="sheet-actions">
        {e && (
          <HoldButton
            onHold={() => {
              deleteTxn(e.id)
              onClose()
            }}
          >
            <Icon name="trash" />
            Delete
          </HoldButton>
        )}
        <span className="spacer" />
        <button type="button" className="btn btn-quiet" onClick={onClose}>
          Cancel
        </button>
        <button className="btn" disabled={!ok}>
          {e ? 'Save' : 'Add'}
        </button>
      </div>
    </form>
  )
}
