import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** Link previews need full addresses. Netlify sets URL to the site's address at build time; locally the paths stay relative. */
const site = (): Plugin => ({
  name: 'site-url',
  transformIndexHtml: (html) => html.replaceAll('%SITE%', (process.env.URL ?? '').replace(/\/$/, '')),
})

/**
 * The browser only finds a font once the styles are parsed and the text is laid out. Preloading
 * the two Latin files the first screen uses starts them with the page instead, so text appears
 * in Plex sooner on a slow connection. Other scripts (Cyrillic, Greek) still load only if needed.
 */
const fonts = (): Plugin => ({
  name: 'preload-fonts',
  transformIndexHtml: {
    order: 'post',
    handler: (_html, ctx) =>
      Object.keys(ctx.bundle ?? {})
        .filter((f) => /ibm-plex-(sans-latin-wght-normal|mono-latin-400-normal)-.*\.woff2$/.test(f))
        .map((f) => ({ tag: 'link', attrs: { rel: 'preload', href: `/${f}`, as: 'font', type: 'font/woff2', crossorigin: '' }, injectTo: 'head' as const })),
  },
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), site(), fonts()],
})
