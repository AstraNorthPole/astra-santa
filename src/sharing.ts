import { artKeys, letters } from './catalog.ts'
import { site, translator, type Lang } from './lang.ts'
import { asset, money, type Mail } from './types.ts'

// Only this projection can reach the card renderer or the OS share sheet.
// In particular, a private "ticket" is an image with the original title baked in.
export interface PublicCard {
  lang: Lang
  picture: string
  heading: string
  name: string
  budget?: string
  caption: string
}

export const cardNameLimit = 48
export function validCardName(name: string) {
  return name.length <= cardNameLimit &&
    !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]|#gift\s*=|https?:|www\.|\S+@\S+\.\S+/i.test(name)
}

type CardSource = Pick<Mail, 'art'|'source'|'photo'|'budget'|'currency'>
interface Choices {
  name?: string
  showPhoto?: boolean
  showBudget?: boolean
}

export function publicCard(gift: CardSource, lang: Lang, choices: Choices = {}): PublicCard {
  const t = translator(lang)
  const original = gift.source === 'import'
  const sample = gift.source === 'first'
  // A catalog illustration is safe to reuse. Custom photos and their titles
  // can identify someone, so start with the public parcel instead.
  const catalog = !gift.photo && gift.art !== 'ticket' && artKeys.has(gift.art)
  const picture = choices.showPhoto && gift.photo && /^data:image\/(jpeg|png|webp);base64,/.test(gift.photo)
    ? gift.photo : asset(catalog ? gift.art : 'parcel')
  const custom = choices.name?.trim() ?? ''
  if (!validCardName(custom)) throw new Error(t('cardNameError'))
  const name = custom || (catalog && !original ? letters[lang][gift.art][0] : t('cardSurprise'))
  const budget = choices.showBudget ? t('budget') + ' · ' + money(gift.budget,lang,gift.currency) : undefined
  const heading = t(original ? 'posterMain' : sample ? 'posterSample' : 'posterAstra')
  const caption = [
    original && !custom ? t('cardSecret') : t(original ? 'cardMyAI' : sample ? 'cardSample' : 'cardAstra', name),
    budget,
    t(budget ? 'cardBudgetQuestion' : 'cardQuestion'),
    site + '?lang=' + lang + '&invite=1',
  ].filter(Boolean).join('\n')
  return { lang, picture, heading, name, budget, caption }
}

// Do not use the page address here. It may have started as a private gift link.
export function shareData(card: PublicCard, file: File, api: Pick<Navigator, 'canShare' | 'share'>): ShareData | undefined {
  if (typeof api.share !== 'function' || typeof api.canShare !== 'function') return
  const files = [file]
  const data = { files, text: card.caption, title: translator(card.lang)('title') }
  try {
    if (api.canShare(data)) return data
    if (api.canShare({ files })) return { files }
  } catch { /* The image download and caption still work. */ }
}
