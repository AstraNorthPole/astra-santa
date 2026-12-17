import { artKeys } from './catalog.ts'
import { languageTag, site, translator, validLang, type Lang } from './lang.ts'
import { validCurrency, type Gift } from './types.ts'

export const maxFileSize = 10 * 1024 * 1024
export const maxBudget = 9_999_999_999
export const linkLimit = 7600
export function validAmount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= maxBudget
}

export function decode(text: string, lang: Lang = 'en'): Gift {
  const t = translator(lang)
  if (text.length > maxFileSize) throw Error(t('errFile'))
  const trimmed = text.trim()
  const json = trimmed.startsWith('{') ? trimmed
    : /\x60{3}(?:json)?\s*(\{[\s\S]*?\})\s*\x60{3}/i.exec(trimmed)?.[1] ?? trimmed
  let obj: Record<string, unknown>
  try {
    obj = JSON.parse(json)
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw Error()
  } catch {
    throw Error(t('errJson'))
  }
  function field(value: unknown, label: string, max: number, multiline = false) {
    if (typeof value !== 'string' || !value.trim()) throw Error(t('errField', label, max))
    const str = value.trim().replace(/\r\n?/g, '\n')
    if (Array.from(str).length > max ||
        /[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(str) ||
        (!multiline && /[\n\t]/.test(str))) throw Error(t('errField', label, max))
    return str
  }
  const { budget, instructions, spent = null, currency = 'CNY' } = obj
  if (!validCurrency(currency)) throw Error(t('errCurrency'))
  // Tolerate assistants that put a content locale in the legacy UI field.
  const letterLanguage = obj.letterLanguage === undefined
    ? validLang(obj.language) ? undefined : languageTag(obj.language)
    : languageTag(obj.letterLanguage)
  if (obj.letterLanguage !== undefined && !letterLanguage) throw Error(t('errLanguage'))
  if (budget !== 'unlimited' && !validAmount(budget)) throw Error(t('errBudget'))
  if (spent !== null && (!validAmount(spent) || (budget !== 'unlimited' && spent > budget))) throw Error(t('errSpent'))
  if (!Array.isArray(instructions) || !instructions.length || instructions.length > 5) throw Error(t('errSteps'))
  function imageValue(image: unknown) {
    if (image === undefined) return undefined
    if (typeof image !== 'string' || image.length > 4_800_000 ||
        !/^data:image\/(?:png|jpeg|webp);base64,[a-zA-Z0-9+/]+={0,2}$/.test(image)) throw Error(t('errImage'))
    return image
  }
  return {
    language: validLang(obj.language) ? obj.language : lang,
    letterLanguage,
    sender: field(obj.sender, t('sender'), 32),
    recipient: field(obj.recipient, t('recipient'), 32),
    title: field(obj.title, t('giftName'), 72),
    letter: field(obj.letter, t('letter'), 3000, true),
    reason: field(obj.reason, t('why'), 600, true),
    instructions: instructions.map(x => field(x, t('directions'), 280, true)),
    budget, currency, spent,
    art: typeof obj.art === 'string' && artKeys.has(obj.art) ? obj.art : 'ticket',
    photo: imageValue(obj.photo), wrapping: imageValue(obj.wrapping),
  }
}

export function encode(gift: Gift, compact = false) {
  const { language, letterLanguage, sender, recipient, title, letter, reason, instructions, budget, currency = 'CNY', spent, art, photo, wrapping } = gift
  return JSON.stringify({ language, letterLanguage, sender, recipient, title, letter, reason, instructions, budget, currency, spent, art, photo, wrapping }, null, compact ? 0 : 2)
}

// Use an open, reproducible fragment format. It hides spoilers from the preview,
// but offers no confidentiality to anyone who already has the link.
export function giftLink(gift: Gift, root = site) {
  if (gift.wrapping || gift.photo) return null
  const bytes = new TextEncoder().encode(encode(gift, true))
  if (bytes.length > linkLimit) return null
  const data = btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
  const url = root + '?lang=' + gift.language + '#gift=' + data
  return url.length <= linkLimit ? url : null
}

export function unpack(text: string, lang: Lang) {
  let trimmed = text.trim()
  // Assistants often put one sealed URL inside a sentence or Markdown link.
  // Only extract our own format. Never visit any links in a pasted reply.
  if (trimmed.length <= 100_000 && !trimmed.startsWith('{') && !/\x60{3}(?:json)?\s*\{/i.test(trimmed)) {
    const start = trimmed.indexOf(site)
    if (start >= 0) {
      const rest = trimmed.slice(start + site.length)
      const wrapped = /^(?:\?lang=[a-z]{2})?#gift=[\w-]+(?=$|[\s)\]>.,!。！）»”])/.exec(rest)
      if (wrapped) {
        if (trimmed.indexOf('#gift=') !== trimmed.lastIndexOf('#gift=')) throw Error(translator(lang)('errLink'))
        trimmed = site + wrapped[0]
      }
    }
  }
  if (!/^(?:https?:\/\/[^\s#]+)?#gift=/.test(trimmed)) return decode(trimmed, lang)
  const t = translator(lang)
  const fragment = trimmed.slice(trimmed.indexOf('#gift=') + 6)
  if (trimmed.length > linkLimit || !/^[\w-]+$/.test(fragment)) throw Error(t('errLink'))
  let json = ''
  try {
    const bytes = atob(fragment.replaceAll('-', '+').replaceAll('_','/'))
    json = new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bytes, c => c.charCodeAt(0)))
  } catch { throw Error(t('errLink')) }
  const gift = decode(json, lang)
  if (gift.photo || gift.wrapping) throw Error(t('errLink'))
  return gift
}
