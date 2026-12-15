import { encode as qr } from 'uqr'
import { maxFileSize } from './exchange'
import { site, translator, type Lang } from './lang'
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
  let size = max
  const token = (value.includes(' ') && !/[\u3000-\u9fff]/.test(value)) ? value.split(' ') : Array.from(value)
  const glue = token.join('') === value ? '' : ' '
  let lines: string[]
  do {
    ctx.font = '600 ' + size + 'px ' + family
    lines = ['']
    for (const word of token) {
      const last = lines.length - 1
      const next = [lines[last], word].filter(Boolean).join(glue)
      if (lines[last] && ctx.measureText(next).width > width) lines.push(word)
      else lines[last] = next
    }
    if (lines.length <= 2 && lines.every(line => ctx.measureText(line).width <= width)) break
    size -= 2
  } while (size >= 26)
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

export async function postcard(gift: Gift, lang: Lang) {
  const t = translator(lang)
  await document.fonts.ready
  const img = await imageReady(giftPicture(gift))
  const ctx = paper(1080, 1440)
  ctx.fillStyle = night
  ctx.fillRect(0,0,1080,1440)
  ctx.fillStyle = cream
  ctx.textAlign = 'center'
  ctx.font = '600 37px Cormorant, Georgia, serif'
  ctx.fillText('N O R T H   P O L E   P O S T',540,106)
  ctx.fillStyle = gold
  star(ctx,219,91,21)
  star(ctx,861,91,21)
  const w = img.naturalWidth, h = img.naturalHeight
  const scale = Math.min(940 / w, 840 / h)
  const dw = Math.round(scale * w), dh = Math.round(scale * h)
  const x = Math.round((1080 - dw) / 2), y = 148 + Math.round((840 - dh) / 2)
  ctx.drawImage(img, x, y, dw, dh)
  ctx.strokeStyle = gold
  ctx.lineWidth = 2
  ctx.strokeRect(x - 8, y - 8, dw + 16, dh + 16)
  ctx.fillStyle = gold
  ctx.font = '36px system-ui, sans-serif'
  ctx.fillText(t('posterMain'), 540, 1056)
  ctx.fillStyle = cream
  fit(ctx, gift.title, 910, 1147, 78, gift.language)
  ctx.strokeStyle = '#e8c78f82'
  ctx.beginPath()
  ctx.moveTo(85,1242)
  ctx.lineTo(995,1242)
  ctx.stroke()
  ctx.textAlign = 'left'
  ctx.fillStyle = cream
  ctx.font = '600 34px system-ui, sans-serif'
  ctx.fillText(t('posterQuestion'), 94, 1301, 735)
  ctx.fillStyle = gold
  ctx.font = '600 30px Cormorant, Georgia, serif'
  ctx.fillText('ASTRA   ·   CHRISTMAS POST', 94, 1356)
  const code = qr(site, { ecc: 'M', border: 4 })
  const side = Math.floor(155 / code.size), size = side * code.size
  ctx.fillStyle = '#fff7e4'
  ctx.fillRect(912 - Math.floor(size/2), 1325 - Math.floor(size/2), size, size)
  ctx.fillStyle = night
  code.data.forEach((row, j) => row.forEach((on, i) => {
    if (on) ctx.fillRect(912 - Math.floor(size/2) + i * side, 1325 - Math.floor(size/2) + j * side, side, side)
  }))
  border(ctx, 32)
  return ctx.canvas.toDataURL('image/png')
}
