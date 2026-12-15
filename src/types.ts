import { htmlLang, translator, type Lang } from './lang.ts'

export const wishes = ['create', 'rest', 'travel', 'connect'] as const
export type Wish = (typeof wishes)[number]
export type Budget = number | 'unlimited'
export const budgets: Budget[] = [0, 100, 500, 10_000, 1_000_000, 100_000_000, 'unlimited']
export const deliveryOptions = ['chat', 'emailNow', 'christmas'] as const
export type Delivery = typeof deliveryOptions[number]

export interface Draft {
  nickname: string
  preferredLanguage: string
  budget: Budget
  wish: Wish | ''
  note: string
  delivery: Delivery
  time: string
}
export const blankDraft: Draft = { nickname: '', preferredLanguage: '', budget: 500, wish: '', note: '', delivery: 'chat', time: '09:00' }

export interface Gift {
  language: Lang
  // If present, the author supplies the complete greeting, letter and closing.
  // The surrounding interface can still use one of our four translations.
  letterLanguage?: string
  recipient: string
  sender: string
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

export function money(amount: Budget, lang: Lang, compact = false) {
  if (amount === 'unlimited') return translator(lang)('limitless')
  if (lang === 'zh') {
    if (amount >= 100_000_000 && amount % 100_000_000 === 0) return amount / 100_000_000 + ' 亿元'
    if (amount >= 10_000 && amount % 10_000 === 0) return amount / 10_000 + ' 万元'
    return amount.toLocaleString('zh-CN') + ' 元'
  }
  const v = new Intl.NumberFormat(htmlLang(lang), {
    notation: compact && amount >= 10000 ? 'compact' : 'standard',
    maximumFractionDigits: 2,
  }).format(amount)
  return compact ? (lang === 'ja' ? v + '元' : '¥' + v) : v + ' CNY'
}

export const shortDate = (timestamp: number, lang: Lang) =>
  new Intl.DateTimeFormat(htmlLang(lang), { year: 'numeric', month: 'short', day: 'numeric' }).format(timestamp)

export const mailYear = (mail: Mail) => new Date(mail.date).getFullYear()
export const asset = (name: string) => './art/' + name + '.webp'
