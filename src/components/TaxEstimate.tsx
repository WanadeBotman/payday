import { useState } from 'react'
import { cyclesPerYear, type PaySettings } from '../lib/cycle.ts'
import { parseRand, rand } from '../lib/money.ts'
import { type Age, ratesOutOfDate, TAX_YEAR, takeHome } from '../lib/tax.ts'
import { today } from '../lib/dates.ts'
import { Select } from './Pickers.tsx'
import { Icon, MoneyField, Seg, Sheet } from './ui.tsx'

/** Works out take-home pay from a salary before tax, for people who only know their CTC or gross. */
export function TaxEstimate({ pay, open, onClose, onUse }: { pay: PaySettings; open: boolean; onClose: () => void; onUse: (net: number) => void }) {
  return (
    <Sheet open={open} onClose={onClose} label="Take-home pay estimate">
      {open && <Form periods={cyclesPerYear(pay)} onClose={onClose} onUse={onUse} />}
    </Sheet>
  )
}

const PER: Record<number, [string, string]> = { 12: ['Salary', 'a month'], 26: ['Wage', 'every two weeks'], 52: ['Wage', 'a week'] }

function Form({ periods, onClose, onUse }: { periods: number; onClose: () => void; onUse: (net: number) => void }) {
  const [noun, per] = PER[periods] ?? PER[12]
  const [gross, setGross] = useState('')
  const [retire, setRetire] = useState('')
  const [age, setAge] = useState<Age>('under65')
  const [medical, setMedical] = useState(0)
  const [premium, setPremium] = useState('')
  const g = parseRand(gross)
  const r = g ? takeHome({ gross: g, periods, age, medical, premium: medical > 0 ? (parseRand(premium) ?? 0) : 0, retirement: parseRand(retire) ?? 0 }) : null

  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        // This sheet can sit inside another form, like the welcome step: don't submit that too.
        e.stopPropagation()
        if (r) onUse(Math.round(r.net / 100) * 100)
      }}
    >
      <div className="sheet-head">
        <h2>Work out take-home pay</h2>
        <button type="button" className="icon-btn" onClick={onClose}>
          <Icon name="x" label="Close" />
        </button>
      </div>
      <MoneyField label={`${noun} ${per}, before tax`} value={gross} onChange={setGross} autoFocus placeholder={periods === 12 ? '30 000' : periods === 26 ? '12 000' : '6 000'} />
      <MoneyField label={`Pension or retirement annuity ${per} (optional)`} value={retire} onChange={setRetire} placeholder="0" />
      <div className="field">
        <span>Your age</span>
        <Seg
          label="Age"
          value={age}
          onChange={setAge}
          options={[
            ['under65', 'Under 65'],
            ['65to74', '65 to 74'],
            ['75plus', '75 or older'],
          ]}
        />
      </div>
      <div className="field">
        <span>People on your medical aid</span>
        <Select
          label="People on your medical aid"
          value={String(medical)}
          onChange={(v) => setMedical(Number(v))}
          options={[['0', 'No medical aid'], ['1', 'Just me'], ...[2, 3, 4, 5, 6].map((n) => [String(n), `${n} people`] as const)]}
        />
      </div>
      {medical > 0 && <MoneyField label="Your share of the premium a month, off your payslip" value={premium} onChange={setPremium} placeholder="0" />}

      {r && (
        <div className="tax-slip">
          <div>
            <span>{noun}</span>
            <span>{rand(g!, { cents: true })}</span>
          </div>
          <div>
            <span>PAYE</span>
            <span>−{rand(r.paye, { cents: true })}</span>
          </div>
          <div>
            <span>UIF</span>
            <span>−{rand(r.uif, { cents: true })}</span>
          </div>
          {r.medical > 0 && (
            <div>
              <span>Medical aid</span>
              <span>−{rand(r.medical, { cents: true })}</span>
            </div>
          )}
          {r.retirement > 0 && (
            <div>
              <span>Retirement</span>
              <span>−{rand(r.retirement, { cents: true })}</span>
            </div>
          )}
          <div className="tax-net">
            <span>Take-home, about</span>
            <span>{rand(r.net, { cents: true })}</span>
          </div>
        </div>
      )}
      <p className="qa-hint">
        An estimate with SARS rates for {TAX_YEAR}
        {ratesOutOfDate(today()) ? ', a tax year that has ended, so it may be out by a little' : ''}. Your payslip can differ if you get allowances, a car or other deductions, so use the figure on it
        if you have one.
      </p>
      <div className="sheet-actions">
        <span className="spacer" />
        <button type="button" className="btn btn-quiet" onClick={onClose}>
          Cancel
        </button>
        <button className="btn" disabled={!r}>
          Use this amount
        </button>
      </div>
    </form>
  )
}
