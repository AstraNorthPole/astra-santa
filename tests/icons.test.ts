import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import sharp from 'sharp'
import { build } from 'vite'
import { site } from '../src/lang.ts'

test('Pages previews find the seal even when the service strips the trailing slash', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'astra-icons-'))
  t.after(() => rm(dir, {recursive: true, force: true}))
  await build({ mode: 'pages', logLevel: 'silent', build: { outDir: dir, emptyOutDir: false } })
  for (const path of ['', 'for-ai/', 'postcards/']) {
    const html = await readFile(join(dir, path, 'index.html'), 'utf8')
    const links = [...html.matchAll(/<link rel="(?:icon|apple-touch-icon|manifest)"[^>]* href="([^"]+)"/g)]
    const expected = ['favicon.png', 'favicon.ico', 'star.svg', 'apple-touch-icon.png', 'site.webmanifest']
    for (const base of [site + path, (site + path).slice(0, -1)]) {
      const urls = links.map(([, href]) => new URL(href, base).href)
      assert.deepEqual(urls.sort(), expected.map(name => site + name).sort(), base)
    }
  }
})

test('favicon and home screen images decode at their advertised sizes', async () => {
  const manifest = JSON.parse(await readFile('public/site.webmanifest', 'utf8'))
  for (const icon of [...manifest.icons, {src:'favicon.png', sizes:'96x96'}, {src:'apple-touch-icon.png', sizes:'180x180'}]) {
    const meta = await sharp(join('public',icon.src)).metadata()
    assert.equal(meta.format, 'png')
    assert.equal(`${meta.width}x${meta.height}`, icon.sizes)
    if (icon.src === 'apple-touch-icon.png') assert.equal(meta.hasAlpha, false)
  }
  const ico = await readFile('public/favicon.ico')
  assert.equal(ico.readUInt16LE(2), 1)
  assert.equal(ico.readUInt16LE(4), 3)
  for (const [i, size] of [16, 32, 48].entries()) {
    const entry = 6 + i * 16
    const length = ico.readUInt32LE(entry + 8)
    const start = ico.readUInt32LE(entry + 12)
    const meta = await sharp(ico.subarray(start, start + length)).metadata()
    assert.deepEqual([ico[entry], ico[entry+1], meta.width, meta.height], [size, size, size, size])
  }
})
