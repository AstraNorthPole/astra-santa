import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { site } from './src/lang.ts'
import { score } from './src/music.ts'
import { makeWave } from './src/wave.ts'

// Some browsers can play a same-origin file but reject blob audio. Render
// these three tracks at build time from the same notes as the live synth.
function fallbackAudio(): Plugin {
  const tracks = new Map([undefined, 0, 1].map(bird => {
    const { file, notes, duration } = score(bird)
    return ['/audio/' + file, makeWave(notes, duration)]
  }))
  return {
    name: 'music-box-fallback',
    generateBundle() {
      for (const [url, source] of tracks) this.emitFile({ type: 'asset', fileName: url.slice(1), source })
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const wave = tracks.get(req.url?.split('?')[0] ?? '')
        if (!wave) return next()
        res.setHeader('Content-Type', 'audio/wav')
        res.setHeader('Content-Length', wave.byteLength)
        res.end(wave)
      })
    },
  }
}

// Some link previews resolve the icon against /astra-santa without its
// trailing slash. Give them the full asset URL, even on the static pages.
function pagesIcons(): Plugin {
  return {
    name: 'pages-icon-urls',
    apply: 'build',
    async writeBundle({ dir }) {
      if (!dir) throw new Error('Missing Pages output directory')
      for (const page of ['index.html', 'for-ai/index.html', 'postcards/index.html']) {
        const file = join(dir, page)
        const html = await readFile(file, 'utf8')
        const links = /(<link rel="(?:icon|apple-touch-icon|manifest)"[^>]* href=")\.\.?\/([^"]+)"/g
        await writeFile(file, html.replace(links, `$1${site}$2"`))
      }
    },
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), fallbackAudio(), mode === 'pages' && pagesIcons()],
  base: './',
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
  build: { target: 'es2022' },
}))
