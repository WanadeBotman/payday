import type { PaletteId } from './palettes.ts'
import type { PaySettings } from './cycle.ts'
import type { Day } from './dates.ts'
import type { Cents } from './money.ts'

/** Needs and wants are spending. Savings is money put away: a tax-free account, an RA, a stokvel. */
export type Group = 'needs' | 'wants' | 'savings'

export interface Category {
  id: string
  name: string
  group: Group
  /** Planned spend per pay cycle. */
  plan: Cents
  /** Words that file a quick entry here: "woolies", "uber", "netflix". */
  keywords: string[]
  /** A colour key from lib/colors.ts; starting categories have one by default. */
  color?: string
}

/**
 * Money in or out.
 * - spend: an expense, filed under a category
 * - income: pay, a refund, money from someone
 * - save: moved into a goal (a negative amount takes money back out)
 */
export interface Txn {
  id: string
  kind: 'spend' | 'income' | 'save'
  amount: Cents
  date: Day
  note: string
  categoryId?: string
  goalId?: string
  /** Set when this pays a debit order, so it isn't counted as coming up any more. */
  billId?: string
}

/** A debit order or other fixed monthly payment. */
export interface Bill {
  id: string
  name: string
  amount: Cents
  /** Day of the month it goes off. */
  day: number
  categoryId: string
}

export interface Goal {
  id: string
  name: string
  target: Cents
  /** Planned amount to put away each payday. */
  monthly: Cents
  deadline?: Day
  createdAt: Day
}

export interface Settings extends PaySettings {
  /** Expected take-home pay per cycle. */
  income: Cents
  theme: 'system' | 'light' | 'dark'
  /** The colour in place of the midnight navy. Missing, or the old emerald, means midnight. */
  palette?: PaletteId
  onboarded: boolean
  /** The day a backup file was last downloaded. */
  lastBackup?: string
  /** Hidden from Today once dismissed or done. */
  firstStepsHidden?: boolean
  /** "Not now" on the backup reminder hides it until this day. */
  backupSnooze?: string
  /** Set on the sample data, which needs no backup. */
  sample?: boolean
}

export interface State {
  /** 2 since a budget can be cleared down to "Everything else" on purpose; older data gets a Savings category added. */
  version: 1 | 2
  settings: Settings
  categories: Category[]
  txns: Txn[]
  bills: Bill[]
  goals: Goal[]
}
