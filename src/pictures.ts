import { encode as qr } from 'uqr'
import { maxFileSize } from './exchange'
import { site, translator, type Lang } from './lang'
import type { PublicCard } from './sharing'
import { asset, type Gift } from './types'

const cream = '#ffefcd'
const gold = '#ebc179'
const night = '#0d203d'

function paper(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  return ctx
}

export function imageReady(url: string): Promise<HTMLImageElement> {
  const picture = new Image()
  picture.src = url
  return picture.decode().then(() => picture)
}

// Only accept local raster bytes. Re-encoding normalizes orientation and
// discards EXIF, including location data. No arbitrary URLs are requested.
export async function prepareImage(file: string | File | undefined, lang: Lang) {
  if (file === undefined) return
  const t = translator(lang)
  let url: string | undefined
  try {
    const blob = typeof file === 'string'
      ? new Blob([Uint8Array.from(atob(file.split(',')[1]), c => c.charCodeAt(0))])
      : file
    if (!blob.size || blob.size > maxFileSize) throw Error()
    const header = new Uint8Array(await blob.slice(0, 12).arrayBuffer())
    const signature = String.fromCharCode(...header)
    const mime = signature.startsWith('\x89PNG\r\n\x1a\n') ? 'image/png'
      : signature.startsWith('\xff\xd8\xff') ? 'image/jpeg'
      : signature.startsWith('RIFF') && signature.endsWith('WEBP') ? 'image/webp' : null
    if (!mime) throw Error()
    url = URL.createObjectURL(blob.slice(0, blob.size, mime))
    const img = await imageReady(url)
    const w = img.naturalWidth, h = img.naturalHeight
    if (!w || !h || w * h > 40_000_000) throw Error()
    const ratio = Math.min(1, 1440 / Math.max(w, h))
    const ctx = paper(Math.max(1, Math.round(w * ratio)), Math.max(1, Math.round(h * ratio)))
    ctx.fillStyle = cream
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
    ctx.drawImage(img, 0, 0, ctx.canvas.width, ctx.canvas.height)
    return ctx.canvas.toDataURL('image/jpeg', .88)
  } catch { throw Error(t('errImage')) }
  finally { if (url) URL.revokeObjectURL(url) }
}

export function saveBlob(data: Blob, filename: string) {
  const url = URL.createObjectURL(data)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  ctx.beginPath()
  for (let i = 0; i < 16; i++) {
    const angle = i * Math.PI / 8
    const r = radius * (i % 4 === 0 ? 1 : i % 2 === 0 ? .64 : .21)
    ctx.lineTo(x + r * Math.cos(angle), y + r * Math.sin(angle))
  }
  ctx.closePath()
  ctx.fill()
}

function border(ctx: CanvasRenderingContext2D, inset: number) {
  const { width, height } = ctx.canvas
  ctx.strokeStyle = gold
  ctx.fillStyle = gold
  ctx.lineWidth = 2
  ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2)
  for (const x of [inset, width - inset]) for (const y of [inset, height - inset]) star(ctx, x, y, 18)
}

function fit(ctx: CanvasRenderingContext2D, value: string, width: number, y: number, max: number, lang: Lang) {
  const family = lang === 'en' || lang === 'es' ? 'Cormorant, Georgia, serif' : '"Songti SC","Yu Mincho","SimSun",serif'
  ctx.font = '600 ' + max + 'px ' + family
  const measure = (line: string) => ctx.measureText(line).width
  let widest = measure(value)
  let lines = [value]
  // First try a slightly smaller single line. Otherwise balance two lines
  // at a natural word boundary, including in scripts without spaces.
  if (widest > width * 1.26) {
    const cuts = typeof Intl.Segmenter === 'function'
      ? Array.from(new Intl.Segmenter(lang, { granularity: 'word' }).segment(value), token => token.index)
      : Array.from(value.matchAll(/\s+/g), match => match.index)
    for (const cut of cuts) {
      const left = value.slice(0,cut).trimEnd(), right = value.slice(cut).trimStart()
      if (!left || !right || /^[,.:!?…、。！？」』ー’]/.test(right)) continue
      const longest = Math.max(measure(left), measure(right))
      if (longest < widest) {
        widest = longest
        lines = [left,right]
      }
    }
  }
  const size = Math.max(26, Math.floor(max * Math.min(lines.length > 1 ? .89 : 1, width / widest)))
  ctx.font = '600 ' + size + 'px ' + family
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  lines.forEach((line, i) => ctx.fillText(line, ctx.canvas.width / 2, y + (i - (lines.length - 1) / 2) * size * 1.08, width))
}

function ticket(gift: Gift) {
  const ctx = paper(920, 920)
  const wash = ctx.createRadialGradient(460,400,20,460,430,625)
  wash.addColorStop(0, '#304774')
  wash.addColorStop(1, '#051730')
  ctx.fillStyle = wash
  ctx.fillRect(0,0,920,920)
  border(ctx, 36)
  ctx.fillStyle = gold
  for (let i = 0; i < 86; i++) {
    const x = 62 + (i * 381) % 795, y = 60 + (i * 221) % 796
    if (y < 320 || y > 630) star(ctx, x, y, i % 10 === 0 ? 11 : 4)
  }
  ctx.beginPath()
  ctx.arc(460,229,100,0,Math.PI * 2)
  ctx.stroke()
  star(ctx,460,229,82)
  ctx.fillStyle = cream
  fit(ctx,gift.title,790,479,88,gift.language)
  ctx.fillStyle = gold
  ctx.textAlign = 'center'
  ctx.font = '600 33px Cormorant, Georgia, serif'
  ctx.fillText('N O R T H   P O L E   P O S T',460,620)
  ctx.font = '92px Vibes, serif'
  ctx.fillText('Astra',460,731)
  return ctx.canvas.toDataURL('image/jpeg',.93)
}

export const giftPicture = (gift: Gift) =>
  gift.photo ?? (gift.art === 'ticket' ? ticket(gift) : asset(gift.art))

export const wrappedPicture = (gift: Gift) => gift.wrapping ?? asset('parcel')

export async function asJpeg(url: string) {
  if (url.startsWith('data:image/jpeg;base64,')) return url
  const img = await imageReady(url)
  const ctx = paper(img.naturalWidth, img.naturalHeight)
  ctx.drawImage(img, 0, 0)
  return ctx.canvas.toDataURL('image/jpeg', .9)
}

export async function postcard(card: PublicCard) {
  const t = translator(card.lang)
  const [img] = await Promise.all([imageReady(card.picture), document.fonts.load('600 37px Cormorant'), document.fonts.ready])
  const ctx = paper(1080, 1440)
  const wash = ctx.createRadialGradient(540,400,130,540,400,1000)
  wash.addColorStop(0, '#244573')
  wash.addColorStop(1, '#081731')
  ctx.fillStyle = wash
  ctx.fillRect(0,0,1080,1440)
  ctx.fillStyle = cream
  ctx.textAlign = 'center'
  ctx.font = '600 37px Cormorant, Georgia, serif'
  ctx.fillText('N O R T H   P O L E   P O S T',540,106)
  ctx.fillStyle = gold
  star(ctx,219,91,21)
  star(ctx,861,91,21)
  const w = img.naturalWidth, h = img.naturalHeight
  const height = card.budget ? 756 : 810
  const scale = Math.min(924 / w, height / h)
  const dw = Math.round(scale * w), dh = Math.round(scale * h)
  const x = Math.round((1080 - dw) / 2), y = 148 + Math.round((height - dh) / 2)
  ctx.drawImage(img, x, y, dw, dh)
  ctx.strokeStyle = gold
  ctx.lineWidth = 2
  ctx.strokeRect(x - 8, y - 8, dw + 16, dh + 16)
  ctx.fillStyle = gold
  for (const px of [x - 8, x + dw + 8]) for (const py of [y - 8, y + dh + 8]) star(ctx, px, py, 12)
  ctx.font = '500 37px system-ui, sans-serif'
  const offset = card.budget ? 62 : 0
  ctx.fillText(card.heading, 540, 1030 - offset, 900)
  ctx.fillStyle = cream
  fit(ctx, card.name, 910, 1126 - offset, 78, card.lang)
  if (card.budget) {
    ctx.font = '500 32px system-ui, sans-serif'
    ctx.fillStyle = gold
    ctx.fillText(card.budget, 540, 1174, 910)
  }
  ctx.strokeStyle = '#e8c78f82'
  ctx.beginPath()
  ctx.moveTo(78,1216)
  ctx.lineTo(1002,1216)
  ctx.stroke()
  ctx.textAlign = 'left'
  ctx.fillStyle = cream
  ctx.font = '600 38px system-ui, sans-serif'
  ctx.fillText(t('posterQuestion'), 82, 1283, 690)
  ctx.fillStyle = gold
  ctx.font = '600 32px Cormorant, Georgia, serif'
  ctx.fillText('ASTRA’S CHRISTMAS GIFT', 82, 1345)
  const code = qr(site, { ecc: 'M', border: 4 })
  const side = Math.floor(177 / code.size), size = side * code.size
  const qx = 911 - Math.floor(size/2), qy = 1312 - Math.floor(size/2)
  ctx.fillStyle = '#fff7e4'
  ctx.fillRect(qx, qy, size, size)
  ctx.fillStyle = night
  code.data.forEach((row, j) => row.forEach((on, i) => {
    if (on) ctx.fillRect(qx + i * side, qy + j * side, side, side)
  }))
  border(ctx, 32)
  return new Promise<Blob>((resolve,reject) => {
    ctx.canvas.toBlob(blob => blob ? resolve(blob) : reject(Error(t('errExport'))), 'image/png')
  })
}
