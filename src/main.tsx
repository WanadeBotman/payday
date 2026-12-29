import '@fontsource-variable/ibm-plex-sans'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { installTilt } from './lib/tilt.ts'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

/*
 * The loading screen stays up until the fonts are in, so nothing reflows under it. On a first
 * visit it holds a moment longer so the slip can finish printing; after that it goes the
 * moment the page is ready. Then it wipes upward and the page arrives.
 */
const splash = document.getElementById('splash')
if (splash) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const seen = sessionStorage.getItem('payday:seen') === '1'
  sessionStorage.setItem('payday:seen', '1')
  const min = calm || seen ? 0 : 650
  const wait = new Promise((r) => setTimeout(r, Math.max(0, min - performance.now())))
  Promise.all([document.fonts.ready, wait]).then(() => {
    splash.classList.add('is-done')
    document.documentElement.classList.remove('is-loading')
    // Skeleton handoff: as the loading screen lifts, the cards stand there as grey outlines
    // of themselves, then the real figures fade up into them.
    if (!calm) {
      const root = document.documentElement
      root.classList.add('is-skel')
      setTimeout(() => {
        root.classList.replace('is-skel', 'is-unskel')
        setTimeout(() => root.classList.remove('is-unskel'), 700)
      }, 450)
    }
    const done = () => splash.remove()
    splash.addEventListener('animationend', (e) => e.target === splash && done())
    setTimeout(done, 1200)
  })
}

installTilt()

// Works offline once it has loaded: the service worker keeps a copy of the app.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js'))
}
