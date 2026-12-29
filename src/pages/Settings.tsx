import { DateField, Select } from '../components/Pickers.tsx'
import { type CSSProperties, useRef } from 'react'
import { Icon, Seg, Switch, toast, HoldButton } from '../components/ui.tsx'
import { PALETTES, paletteOf } from '../lib/palettes.ts'
import { downloadBackup, saveSettings, setFrequency } from '../lib/actions.ts'
import { cycleAt, nextWeekday, PAY_WEEKDAYS, periodOf } from '../lib/cycle.ts'
import { dayDate, fromDay, today } from '../lib/dates.ts'
import { demoState } from '../lib/demo.ts'
import { emptyState } from '../lib/defaults.ts'
import { replaceAll, undo } from '../lib/store.ts'
import type { State } from '../lib/types.ts'
import { download, toCsv } from '../lib/export.ts'

export function Settings({ state }: { state: State }) {
  const file = useRef<HTMLInputElement>(null)
  const s = state.settings
  const next = cycleAt(today(), s).next
  const freq = s.frequency ?? 'monthly'
  const periodic = periodOf(s) > 0

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Settings</h1>
          <p>Everything is stored in this browser only. Nothing is sent anywhere</p>
        </div>
      </header>
      <div className="settings">
        <section className="card set-pay" aria-labelledby="pay-h">
          <h2 id="pay-h">Payday</h2>
          <div className="set-row">
            <div>
              <h3>How often</h3>
              <p>Changing this changes your pay and plan to match</p>
            </div>
            <Seg
              label="How often you get paid"
              value={freq}
              onChange={(v) => v !== freq && setFrequency(v)}
              options={[
                ['monthly', 'Monthly'],
                ['fortnightly', 'Every two weeks'],
                ['weekly', 'Weekly'],
              ]}
            />
          </div>
          <div className="set-row">
            <div>
              <h3>When you get paid</h3>
              <p>Next payday: {dayDate(next)}</p>
            </div>
            {freq === 'weekly' ? (
              <Select
                className="input set-input"
                label="Payday"
                value={String(fromDay(s.anchor ?? next).getDay())}
                onChange={(v) => saveSettings({ anchor: nextWeekday(today(), Number(v)) })}
                options={PAY_WEEKDAYS.map(([d, text]) => [String(d), `Every ${text}`] as const)}
              />
            ) : freq === 'fortnightly' ? (
              <DateField className="input set-input" label="A payday, your next or your last" value={s.anchor ?? next} onChange={(d) => d && saveSettings({ anchor: d })} />
            ) : (
              <Select
                className="input set-input"
                label="Payday"
                value={String(s.payday)}
                onChange={(v) => saveSettings({ payday: v === 'last' ? 'last' : Number(v) })}
                options={[
                  ['last', 'Last working day'],
                  ...Array.from({ length: 31 }, (_, i) => i + 1).map(
                    (d) => [String(d), `The ${d}${d === 1 || d === 21 || d === 31 ? 'st' : d === 2 || d === 22 ? 'nd' : d === 3 || d === 23 ? 'rd' : 'th'}`] as const,
                  ),
                ]}
              />
            )}
          </div>
          {(s.payday !== 'last' || periodic) && (
            <div className="set-row is-switch">
              <div>
                <h3>Paid early on weekends and public holidays</h3>
                <p>If payday is a Saturday, Sunday or public holiday, the money comes on the working day before</p>
              </div>
              <Switch label="Paid early on weekends and public holidays" checked={s.weekendEarly} onChange={(v) => saveSettings({ weekendEarly: v })} />
            </div>
          )}
          {!periodic && (
            <div className="set-row">
              <div>
                <h3>December pay</h3>
                <p>Many employers pay early before the holidays, which makes the stretch to January payday longer</p>
              </div>
              <Select
                className="input set-input"
                label="December pay"
                value={s.december ? String(s.december) : ''}
                onChange={(v) => saveSettings({ december: v ? Number(v) : null })}
                options={[['', 'On the usual day'], ...Array.from({ length: 24 }, (_, i) => [String(i + 1), `Early, on ${i + 1} Dec`] as const)]}
              />
            </div>
          )}
        </section>

        <Appearance theme={s.theme} palette={s.palette} />

        <section className="card set-data" aria-labelledby="data-h">
          <h2 id="data-h">Your data</h2>
          <div className="set-row">
            <div>
              <h3>Back up</h3>
              <p>
                A file with everything, to keep or move to another device.{' '}
                <span className={s.lastBackup ? undefined : 'set-warn'}>{s.lastBackup ? `Last backup ${dayDate(s.lastBackup)}` : 'No backup yet'}</span>
              </p>
            </div>
            <button type="button" className="btn btn-quiet" onClick={() => downloadBackup(state)}>
              Download backup
            </button>
          </div>
          <div className="set-row">
            <div>
              <h3>Restore</h3>
              <p>Replaces what's here with a backup file</p>
            </div>
            <button type="button" className="btn btn-quiet" onClick={() => file.current?.click()}>
              Choose file
            </button>
            <input
              ref={file}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (!f) return
                try {
                  const data = JSON.parse(await f.text())
                  if (!data || !Array.isArray(data.txns)) throw new Error('not a backup')
                  replaceAll(data)
                  toast('Backup restored', undo)
                } catch {
                  toast("That file isn't a Payday backup")
                }
              }}
            />
          </div>
          <div className="set-row">
            <div>
              <h3>Spreadsheet</h3>
              <p>Every entry as a CSV file, for Excel or Google Sheets</p>
            </div>
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => {
                download(`payday-${today()}.csv`, 'text/csv', toCsv(state, state.txns))
              }}
            >
              Download CSV
            </button>
          </div>
          <div className="set-row">
            <div>
              <h3>Sample data</h3>
              <p>Replaces what's here with six months of example entries</p>
            </div>
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => {
                replaceAll(demoState(today()))
                toast('Sample data loaded', undo)
              }}
            >
              Load sample
            </button>
          </div>
        </section>

        <section className="card set-danger" aria-labelledby="over-h">
          <h2 id="over-h">Start over</h2>
          <div className="set-row">
            <div>
              <h3>Clear everything</h3>
              <p>Clears every entry, goal and plan from this browser</p>
            </div>
            <HoldButton
              ms={1600}
              what="clear everything"
              className="btn btn-danger"
              onHold={() => {
                replaceAll(emptyState())
                toast('Everything cleared', undo)
              }}
            >
              Clear everything
            </HoldButton>
          </div>
        </section>
      </div>
    </>
  )
}

const MODES = [
  ['system', 'Auto'],
  ['light', 'Light'],
  ['dark', 'Dark'],
] as const

/**
 * How Payday looks: light, dark or following the device, and the colour in place of the
 * midnight navy. Both apply straight away; the small slip at the top shows the result.
 */
function Appearance({ theme, palette }: { theme: State['settings']['theme']; palette?: string }) {
  const p = paletteOf(palette)
  const art = { '--pl': p.light, '--pd': p.dark, '--pv': p.vault } as CSSProperties
  return (
    <section className="card set-look" aria-labelledby="look-h">
      <h2 id="look-h">Appearance</h2>

      <div className="look-preview" aria-hidden="true">
        <div className="look-slip">
          <span>Left to spend today</span>
          <b>R812</b>
          <i>
            <em />
          </i>
        </div>
        <div className="look-row">
          <span className="look-btn">Add</span>
          <span className="look-chip">Groceries</span>
          <span className="look-pct">64%</span>
        </div>
      </div>

      <div className="look-block">
        <h3 id="mode-h">Mode</h3>
        <div className="look-modes" role="radiogroup" aria-labelledby="mode-h">
          {MODES.map(([v, text]) => (
            <button key={v} type="button" role="radio" aria-checked={theme === v} className="look-mode" onClick={() => saveSettings({ theme: v }, false)}>
              <span className={`look-art is-${v}`} style={art} aria-hidden="true">
                <span className="a-side" />
                <span className="a-card" />
                <span className="a-dot" />
              </span>
              <span className="look-name">{text}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="look-block">
        <h3 id="colour-h">Colour</h3>
        <div className="look-swatches" role="radiogroup" aria-labelledby="colour-h">
          {PALETTES.map((x) => (
            <button
              key={x.id}
              type="button"
              role="radio"
              aria-checked={p.id === x.id}
              className="look-swatch"
              style={{ '--sl': x.light, '--sd': x.dark, '--sv': x.vault } as CSSProperties}
              onClick={() => saveSettings({ palette: x.id }, false)}
            >
              <span className="look-dot" aria-hidden="true">
                {p.id === x.id && <Icon name="check" />}
              </span>
              <span className="look-name">{x.name}</span>
            </button>
          ))}
        </div>
        <p className="look-note">Changes buttons, highlights and the dark figure cards. Good and bad amounts keep their green and red</p>
      </div>
    </section>
  )
}
