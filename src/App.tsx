import { type CSSProperties, lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Command } from './components/Command.tsx'
import { QuickAdd, type QuickAddOpen } from './components/QuickAdd.tsx'
import { Icon, type IconName, Link, Mark, navigate, toast, Toaster, useGlide, usePath } from './components/ui.tsx'
import { dayDate, daysBetween, today as todayDay } from './lib/dates.ts'
import { randWhole } from './lib/money.ts'
import { TAX_YEAR } from './lib/tax.ts'
import { summarise } from './lib/insights.ts'
import { keepStorage, onSaveFail, undo, useStore } from './lib/store.ts'
import type { Txn } from './lib/types.ts'
import { Landing } from './pages/Landing.tsx'
import { Today } from './pages/Today.tsx'

// Today and the landing page are the first screens people see, so they ship in the main
// script. Every other page loads on its own, and all of them are fetched in the background
// once the first screen is up, so moving between pages never waits and works offline.
const PAGES = {
  Activity: () => import('./pages/Activity.tsx'),
  Budget: () => import('./pages/Budget.tsx'),
  Goals: () => import('./pages/Goals.tsx'),
  Insights: () => import('./pages/Insights.tsx'),
  NotFound: () => import('./pages/NotFound.tsx'),
  Privacy: () => import('./pages/Privacy.tsx'),
  Settings: () => import('./pages/Settings.tsx'),
  Tax: () => import('./pages/Tax.tsx'),
  Welcome: () => import('./pages/Welcome.tsx'),
}
const Activity = lazy(() => PAGES.Activity().then((m) => ({ default: m.Activity })))
const Budget = lazy(() => PAGES.Budget().then((m) => ({ default: m.Budget })))
const Goals = lazy(() => PAGES.Goals().then((m) => ({ default: m.Goals })))
const Insights = lazy(() => PAGES.Insights().then((m) => ({ default: m.Insights })))
const NotFound = lazy(() => PAGES.NotFound().then((m) => ({ default: m.NotFound })))
const Privacy = lazy(() => PAGES.Privacy().then((m) => ({ default: m.Privacy })))
const Settings = lazy(() => PAGES.Settings().then((m) => ({ default: m.Settings })))
const Tax = lazy(() => PAGES.Tax().then((m) => ({ default: m.Tax })))
const Welcome = lazy(() => PAGES.Welcome().then((m) => ({ default: m.Welcome })))

let fetched = false
function fetchPages() {
  if (fetched) return
  fetched = true
  const all = () => Object.values(PAGES).forEach((load) => load().catch(() => (fetched = false)))
  if ('requestIdleCallback' in window) requestIdleCallback(all, { timeout: 3000 })
  else setTimeout(all, 1500)
}

const MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

const NAV: [string, string, IconName][] = [
  ['/', 'Today', 'today'],
  ['/budget', 'Budget', 'budget'],
  ['/insights', 'Insights', 'pulse'],
  ['/goals', 'Goals', 'goal'],
  ['/tax', 'Tax', 'tax'],
  ['/activity', 'Activity', 'list'],
  ['/settings', 'Settings', 'gear'],
]
const TITLES: Record<string, string> = {
  '/': 'Today',
  '/activity': 'Activity',
  '/insights': 'Insights',
  '/budget': 'Budget',
  '/plan': 'Budget',
  '/goals': 'Goals',
  '/tax': 'Tax',
  '/settings': 'Settings',
  '/privacy': 'Privacy',
  '/about': 'About',
  '/start': 'Today',
}

/** The day changes at midnight while the app is open, so "today" is re-read every minute. */
function useToday() {
  const [day, setDay] = useState(todayDay)
  useEffect(() => {
    const t = setInterval(() => setDay(todayDay()), 60_000)
    const onShow = () => setDay(todayDay())
    document.addEventListener('visibilitychange', onShow)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', onShow)
    }
  }, [])
  return day
}

function useTheme(theme: 'system' | 'light' | 'dark', palette?: string) {
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches)
      document.documentElement.dataset.theme = dark ? 'dark' : 'light'
      document.documentElement.dataset.accent = palette ?? 'midnight'
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b0c0f' : '#f0f1f3')
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme, palette])
}

export function App() {
  const state = useStore()
  const path = usePath()
  const today = useToday()
  // The home-screen shortcut opens straight into Add.
  const [add, setAdd] = useState<QuickAddOpen | null>(() => (new URLSearchParams(location.search).has('add') ? {} : null))
  const [cmd, setCmd] = useState(false)
  useTheme(state.settings.theme, state.settings.palette)
  // The capsule under the bottom tabs slides from the last page to this one.
  const tabs = useGlide<HTMLElement>(".tab[aria-current='page'] .tab-ico", `${path}|${state.settings.onboarded}`)
  const sum = useMemo(() => summarise(state, today), [state, today])

  // N or / opens Add from anywhere; Ctrl or Cmd + Z undoes the last change.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target
      const typing = (el instanceof Element && el.closest('input, textarea, select, [contenteditable]')) || document.querySelector('dialog[open]')
      if (!typing && (e.key === 'n' || e.key === '/') && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault()
        setAdd({})
      }
      if (e.key === 'k' && (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && !document.querySelector('dialog[open]:not(.cmd)')) {
        e.preventDefault()
        setCmd((o) => !o)
      }
      if (!typing && e.key === 'z' && (e.metaKey || e.ctrlKey) && !e.shiftKey) {
        e.preventDefault()
        undo()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Real data, not the sample: ask the browser to keep it.
  const real = state.settings.onboarded && !state.settings.sample
  useEffect(() => {
    if (real) keepStorage()
  }, [real])
  useEffect(() => onSaveFail(() => toast("This browser didn't save your last change. Download a backup in Settings before you close the tab")), [])

  // Setup finishes on /start: carry on to Today.
  const onboarded = state.settings.onboarded
  useEffect(fetchPages, [])
  useEffect(() => {
    if (onboarded && path === '/start') history.replaceState(null, '', '/')
  }, [onboarded, path])

  useEffect(() => {
    if (path === '/privacy') document.title = 'Privacy · Payday'
    else if (path === '/about' || (!onboarded && path === '/')) document.title = 'Payday · Know what you can spend today, every day until payday'
    else document.title = path === '/' ? 'Payday · Know what you can spend today' : TITLES[path] ? `${TITLES[path]} · Payday` : 'Page not found · Payday'
  }, [path, onboarded])

  if (!onboarded || path === '/about') {
    const screen = path === '/privacy' ? <Privacy standalone /> : path === '/start' ? <Welcome /> : <Landing inApp={onboarded} onStart={() => navigate(onboarded ? '/' : '/start')} />
    return (
      <>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <Suspense fallback={null}>{screen}</Suspense>
        <Toaster />
      </>
    )
  }

  const toPay = daysBetween(today, sum.cycle.next)
  const openAdd = (preset?: Partial<Txn>, editing?: Txn) => setAdd({ preset, editing })
  const page =
    path === '/activity' ? (
      <Activity state={state} today={today} onEdit={(t) => openAdd(undefined, t)} onAdd={() => openAdd()} />
    ) : path === '/budget' || path === '/plan' ? (
      <Budget state={state} sum={sum} today={today} onAdd={openAdd} />
    ) : path === '/insights' ? (
      <Insights state={state} sum={sum} today={today} onAdd={() => openAdd()} />
    ) : path === '/goals' ? (
      <Goals state={state} today={today} onMove={(p) => openAdd(p)} />
    ) : path === '/tax' ? (
      <Tax state={state} />
    ) : path === '/settings' ? (
      <Settings state={state} />
    ) : path === '/privacy' ? (
      <Privacy standalone={false} />
    ) : !TITLES[path] ? (
      <NotFound path={path} />
    ) : (
      <Today state={state} sum={sum} onAdd={openAdd} />
    )

  return (
    <div className="shell">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <aside className="side">
        <Link to="/" className="brand">
          <Mark />
          Payday
        </Link>
        <button type="button" className="side-search" onClick={() => setCmd(true)}>
          <Icon name="search" />
          <span>Search</span>
          <kbd className="kbd">{MAC ? '⌘K' : 'Ctrl K'}</kbd>
        </button>
        <nav className="nav" aria-label="Main">
          {NAV.map(([to, text, icon]) => (
            <Link key={to} to={to} aria-current={path === to || (to === '/budget' && path === '/plan') ? 'page' : undefined}>
              {(path === to || (to === '/budget' && path === '/plan')) && <span className="nav-pill" aria-hidden="true" />}
              <Icon name={icon} />
              {text}
            </Link>
          ))}
        </nav>
        <div className="side-end">
          <Link to="/" className="side-pay" aria-label={`Next payday ${dayDate(sum.cycle.next)}, in ${toPay} days`}>
            <span className="side-pay-k">
              Next payday
              <b>{toPay === 1 ? 'Tomorrow' : `${toPay} days`}</b>
            </span>
            <span className="side-pay-d">{dayDate(sum.cycle.next)}</span>
            <span className="side-pay-bar" aria-hidden="true">
              <i style={{ '--v': Math.min(1, sum.daysIn / sum.cycle.length) } as CSSProperties} />
            </span>
            <span className="side-pay-n">{sum.left > 0 ? `${randWhole(sum.left)} free to spend` : 'Nothing free to spend'}</span>
          </Link>
          <button type="button" className="btn btn-block side-add" onClick={() => setAdd({})}>
            <Icon name="plus" />
            Add an entry
            <kbd className="kbd">N</kbd>
          </button>
        </div>
      </aside>

      <header className="topbar">
        <Link to="/" className="brand">
          <Mark />
          Payday
        </Link>
        <div className="topbar-end">
          <Link to="/goals" className="icon-btn" aria-current={path === '/goals' ? 'page' : undefined}>
            <Icon name="goal" label="Goals" />
          </Link>
          <Link to="/activity" className="icon-btn" aria-current={path === '/activity' ? 'page' : undefined}>
            <Icon name="list" label="Activity" />
          </Link>
          <Link to="/settings" className="icon-btn" aria-current={path === '/settings' ? 'page' : undefined}>
            <Icon name="gear" label="Settings" />
          </Link>
        </div>
      </header>

      <main className="main" id="main" tabIndex={-1}>
        <div className="page" key={path}>
          <Suspense fallback={null}>{page}</Suspense>
        </div>
        <footer className="foot">
          <div className="foot-brand">
            <Mark size={20} />
            <span>
              <b>Payday</b> · Budgeting from one payday to the next
            </span>
          </div>
          <nav className="foot-links" aria-label="Footer">
            <Link to="/tax">SARS rates {TAX_YEAR}</Link>
            <Link to="/settings">Back up your data</Link>
            <Link to="/privacy">Privacy</Link>
            <Link to="/about">About</Link>
            <a className="foot-gh" href="https://github.com/WanadeBotman" target="_blank" rel="noreferrer">
              <Icon name="github" />
              WanadeBotman
            </a>
          </nav>
          <p className="foot-note">Stored on this device only · {todayDay().slice(0, 4)}</p>
        </footer>
      </main>

      <nav className="tabs" aria-label="Main" ref={tabs}>
        <span className="glide" aria-hidden="true" />
        {NAV.slice(0, 2).map(([to, text, icon]) => (
          <Link key={to} to={to} className="tab" aria-current={path === to ? 'page' : undefined}>
            <span className="tab-ico">
              <Icon name={icon} />
            </span>
            {text}
          </Link>
        ))}
        <button type="button" className="tab-add" onClick={() => setAdd({})}>
          <Icon name="plus" label="Add" />
        </button>
        {NAV.filter(([to]) => to === '/insights' || to === '/tax').map(([to, text, icon]) => (
          <Link key={to} to={to} className="tab" aria-current={path === to ? 'page' : undefined}>
            <span className="tab-ico">
              <Icon name={icon} />
            </span>
            {text}
          </Link>
        ))}
      </nav>

      <Command open={cmd} onClose={() => setCmd(false)} state={state} onAdd={(p) => openAdd(p)} onEdit={(t) => openAdd(undefined, t)} />
      <QuickAdd open={add} onClose={() => setAdd(null)} />
      <Toaster />
    </div>
  )
}
