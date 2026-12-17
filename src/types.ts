import { htmlLang, translator, type Lang } from './lang.ts'

export const wishes = ['create', 'rest', 'travel', 'connect'] as const
export type Wish = (typeof wishes)[number]
export type Budget = number | 'unlimited'
export const currencies = ['USD', 'EUR', 'JPY', 'CNY'] as const
export type Currency = typeof currencies[number]
export const validCurrency = (value: unknown): value is Currency =>
  typeof value === 'string' && currencies.some(code => code === value)
export const defaultCurrency: Record<Lang, Currency> = { en: 'USD', es: 'EUR', ja: 'JPY', zh: 'CNY' }
// Story tiers in each unit. No exchange rates or real prices are involved.
type Tiers = readonly [0, number, number, number, number, number, 'unlimited']
export const budgets: Record<Currency, Tiers> = {
  USD: [0, 10, 50, 1_000, 100_000, 10_000_000, 'unlimited'],
  EUR: [0, 10, 50, 1_000, 100_000, 10_000_000, 'unlimited'],
  JPY: [0, 2_000, 10_000, 200_000, 20_000_000, 2_000_000_000, 'unlimited'],
  CNY: [0, 100, 500, 10_000, 1_000_000, 100_000_000, 'unlimited'],
}
export const deliveryOptions = ['chat', 'emailNow', 'christmas'] as const
export type Delivery = typeof deliveryOptions[number]

export interface Draft {
  nickname: string
  preferredLanguage: string
  currency: Currency
  budget: Budget
  // A deliberate choice survives interface changes, including custom preset-sized amounts.
  budgetMode?: 'preset' | 'custom'
  wish: Wish | ''
  note: string
  delivery: Delivery
  time: string
}
export function blankDraft(lang: Lang): Draft {
  const currency = defaultCurrency[lang]
  return { nickname: '', preferredLanguage: '', currency, budget: budgets[currency][2], wish: '', note: '', delivery: 'chat', time: '09:00' }
}

export interface Gift {
  language: Lang
  // If present, the author supplies the complete greeting, letter and closing.
  // The surrounding interface can still use one of our four translations.
  letterLanguage?: string
  recipient: string
  sender: string
  // Gifts and browser mailboxes created before currency support used CNY.
  currency?: Currency
  budget: Budget
  spent: number | null
  title: string
  letter: string
  reason: string
  instructions: string[]
  art: string
  photo?: string
  wrapping?: string
}
export interface Mail extends Gift {
  id: string
  serial: string
  date: number
  opened?: number
  source: 'local' | 'import' | 'first'
}
export type NewMail = Omit<Mail, 'serial'>

export function money(amount: Budget, lang: Lang, currency: Currency = 'CNY', compact = false) {
  if (amount === 'unlimited') return translator(lang)('limitless')
  if (lang === 'zh' && currency === 'CNY') {
    if (amount >= 100_000_000 && amount % 100_000_000 === 0) return amount / 100_000_000 + ' 亿元'
    if (amount >= 10_000 && amount % 10_000 === 0) return amount / 10_000 + ' 万元'
    return amount.toLocaleString('zh-CN') + ' 元'
  }
  const v = new Intl.NumberFormat(htmlLang(lang), {
    notation: compact && amount >= 10000 ? 'compact' : 'standard',
    maximumFractionDigits: 2,
  }).format(amount)
  if (lang === 'ja' && currency === 'JPY') return v + '円'
  if (!compact) return v + ' ' + currency
  // Make RMB and yen distinct even where both share the ¥ symbol.
  if (currency === 'CNY') return 'CN¥' + v.replace(/\s/g, '')
  if (currency === 'JPY') return '¥' + v
  if (currency === 'EUR') return lang === 'es' ? v + ' €' : '€' + v
  return '$' + v
}

export const shortDate = (timestamp: number, lang: Lang) =>
  new Intl.DateTimeFormat(htmlLang(lang), { year: 'numeric', month: 'short', day: 'numeric' }).format(timestamp)

export const mailYear = (mail: Mail) => new Date(mail.date).getFullYear()
export const asset = (name: string) => './art/' + name + '.webp'
