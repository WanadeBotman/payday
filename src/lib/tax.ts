import type { Cents } from './money.ts'

/**
 * A take-home pay estimate from a monthly salary before tax, using SARS rates for the
 * 2027 tax year (1 March 2026 to 28 February 2027). It's an estimate: a payslip can also
 * carry bonuses, allowances, fringe benefits and other deductions this leaves out.
 *
 * Source: sars.gov.za, Rates of tax for individuals; medical scheme fees tax credit.
 * Update these each February when the Budget changes them.
 */
export const TAX_YEAR = '2026/27'
/** The last day these rates apply. After it, the pages say the figures may be a year old. */
export const TAX_YEAR_END = '2027-02-28'
export const ratesOutOfDate = (day: string) => day > TAX_YEAR_END

/** [from, base tax, rate] per bracket of annual taxable income, in rand. */
const BRACKETS: [number, number, number][] = [
  [0, 0, 0.18],
  [245_100, 44_118, 0.26],
  [383_100, 79_998, 0.31],
  [530_200, 125_599, 0.36],
  [695_800, 185_215, 0.39],
  [887_000, 259_783, 0.41],
  [1_878_600, 666_339, 0.45],
]
const REBATE = { primary: 17_820, secondary: 9_765, tertiary: 3_249 }
/** Monthly medical scheme fees tax credit. */
const MEDICAL = { first: 376, second: 376, more: 254 }
/** UIF: 1% from the employee, on pay up to this ceiling a month. */
const UIF_CEILING = 17_712
/** Retirement fund contributions are deductible up to 27.5% of pay, capped per year. */
const RETIRE_CAP = 430_000

export type Age = 'under65' | '65to74' | '75plus'

export interface TaxInput {
  /** Pay before tax for one pay period. */
  gross: Cents
  /** Pay periods a year: 12 monthly, 26 fortnightly, 52 weekly. PAYE works on the yearly total. */
  periods?: number
  age: Age
  /** People on the medical aid, the main member included. */
  medical: number
  /** Your share of the medical aid premium a month, when it comes off the payslip. The credit needs it. */
  premium?: Cents
  /** Pension, provident or retirement annuity contributions a pay period. */
  retirement: Cents
}

export interface TaxResult {
  paye: Cents
  uif: Cents
  medical: Cents
  retirement: Cents
  net: Cents
}

function annualTax(taxable: number): number {
  let row = BRACKETS[0]
  for (const b of BRACKETS) if (taxable > b[0]) row = b
  return row[1] + (taxable - row[0]) * row[2]
}

/** The quick estimate: the same working as the full payslip, without the extras. */
export function takeHome({ gross, periods = 12, age, medical, premium = 0, retirement }: TaxInput): TaxResult {
  const p = payslip({ gross, periods, age, members: medical, medical: premium, retirement, other: 0, bonus: 0 })
  return { paye: p.paye, uif: p.uif, medical: p.medical, retirement: p.retirement, net: Math.max(0, p.net) }
}

/* ---------- The full payslip, for the Tax page ---------- */

export interface PayslipInput {
  /** Pay before tax for one pay period. */
  gross: Cents
  /** Pay periods a year: 12, 26 or 52. */
  periods: number
  age: Age
  /** People on the medical aid, the main member included. */
  members: number
  /** Your share of the medical aid premium, a month. */
  medical: Cents
  /** Pension, provident or retirement annuity, a pay period. */
  retirement: Cents
  /** Anything else taken off the payslip a pay period: union fees, a staff loan, funeral cover. */
  other: Cents
  /** A bonus or 13th cheque paid in this tax year. */
  bonus: Cents
}

export interface Bracket {
  from: number
  to: number | null
  base: number
  rate: number
}

export interface Payslip {
  /** Per pay period, in cents. */
  gross: Cents
  paye: Cents
  uif: Cents
  medical: Cents
  retirement: Cents
  other: Cents
  net: Cents
  /** What the employer pays on top: its own 1% UIF and 1% Skills Development Levy. */
  employerUif: Cents
  sdl: Cents
  /** Yearly figures, in cents. */
  year: {
    /** Salary for the year, then the bonus on top; taxable income and tax include both. */
    gross: Cents
    bonus: Cents
    retirementDeducted: Cents
    taxable: Cents
    taxBeforeCredits: Cents
    rebate: Cents
    medicalCredit: Cents
    tax: Cents
  }
  /** Tax on the next rand earned, and tax as a share of all pay. */
  marginal: number
  effective: number
  /** The bracket the taxable income falls in, an index into BRACKET_TABLE. */
  bracket: number
  /** Below this yearly income no tax is due, for this age. In rand. */
  threshold: number
  /** The bonus, the PAYE on it and what's left of it. */
  bonus: { gross: Cents; tax: Cents; uif: Cents; net: Cents }
}

export const BRACKET_TABLE: Bracket[] = BRACKETS.map(([from, base, rate], i) => ({ from, base, rate, to: BRACKETS[i + 1] ? BRACKETS[i + 1][0] : null }))

function rebateFor(age: Age) {
  return REBATE.primary + (age !== 'under65' ? REBATE.secondary : 0) + (age === '75plus' ? REBATE.tertiary : 0)
}

/** Medical scheme fees tax credit a month, for this many people on the scheme. */
export function medicalCredit(members: number) {
  return members <= 0 ? 0 : MEDICAL.first + (members >= 2 ? MEDICAL.second : 0) + Math.max(0, members - 2) * MEDICAL.more
}

/**
 * PAYE works on the year: the pay is annualised, retirement contributions come off within
 * the 27.5% and R430 000 limits, tax is read from the brackets, then the age rebates and
 * the medical credit come off. A bonus counts in the year's taxable income, and its PAYE
 * is the extra tax it adds to the year.
 */
export function payslip(i: PayslipInput): Payslip {
  const g = i.gross / 100
  const yearly = g * i.periods
  const bonus = i.bonus / 100
  // Up to 27.5% of pay and R430 000 a year come off before tax.
  const retireOff = (pay: number) => Math.min((i.retirement / 100) * i.periods, pay * 0.275, RETIRE_CAP)
  const rebate = rebateFor(i.age)
  // The credit is for fees actually paid, so it needs a premium as well as people on the scheme.
  const credit = i.medical > 0 ? medicalCredit(i.members) * 12 : 0
  const net = (taxable: number) => Math.max(0, annualTax(taxable) - rebate - credit)

  // PAYE each period works on the salary alone; the bonus is taxed as the extra tax it adds to the year.
  const salaryTax = net(Math.max(0, yearly - retireOff(yearly)))
  const taxable = Math.max(0, yearly + bonus - retireOff(yearly + bonus))
  const before = annualTax(taxable)
  const tax = net(taxable)
  const bonusTax = bonus > 0 ? Math.max(0, tax - salaryTax) : 0

  const cap = (UIF_CEILING * 12) / i.periods
  const uifBase = Math.min(g, cap)
  const cents = (r: number) => Math.round(r * 100)
  const paye = cents(salaryTax / i.periods)
  const uif = cents(uifBase * 0.01)
  // A bonus paid in one period carries UIF too, on whatever room that period has under the ceiling.
  const bonusUif = bonus > 0 ? cents(Math.min(bonus, Math.max(0, cap - g)) * 0.01) : 0
  const medical = i.medical > 0 && i.members > 0 ? Math.round((i.medical * 12) / i.periods) : 0
  const out = {
    gross: i.gross,
    paye,
    uif,
    medical,
    retirement: i.retirement,
    other: i.other,
    net: i.gross - paye - uif - medical - i.retirement - i.other,
    employerUif: uif,
    sdl: cents(g * 0.01),
  }
  const bracket = BRACKET_TABLE.reduce((k, b, n) => (taxable > b.from ? n : k), 0)
  return {
    ...out,
    year: {
      gross: cents(yearly),
      bonus: i.bonus,
      retirementDeducted: cents(retireOff(yearly + bonus)),
      taxable: cents(taxable),
      taxBeforeCredits: cents(before),
      rebate: cents(rebate),
      medicalCredit: cents(credit),
      tax: cents(tax),
    },
    marginal: tax > 0 ? BRACKET_TABLE[bracket].rate : 0,
    effective: yearly + bonus > 0 ? tax / (yearly + bonus) : 0,
    bracket,
    threshold: Math.ceil(rebate / BRACKETS[0][2]),
    bonus: { gross: i.bonus, tax: cents(bonusTax), uif: bonusUif, net: i.bonus - cents(bonusTax) - bonusUif },
  }
}
