import { createContext, useContext } from 'react'
import en from './copy/en.json' with { type: 'json' }
import es from './copy/es.json' with { type: 'json' }
import ja from './copy/ja.json' with { type: 'json' }
import zh from './copy/zh.json' with { type: 'json' }

export const languages = { en: 'English', es: 'Español', ja: '日本語', zh: '简体中文' }
export type Lang = keyof typeof languages
export type CopyKey = keyof typeof en
export const dictionaries: Record<Lang, Record<CopyKey, string>> = { en, es, ja, zh }
export const languageCodes = Object.keys(languages) as Lang[]
export const validLang = (value: unknown): value is Lang => typeof value === 'string' && languageCodes.includes(value as Lang)
export const Locale = createContext<Lang>('en')
export const htmlLang = (lang: Lang) => lang === 'zh' ? 'zh-CN' : lang

export function initialLang() {
  const value = new URLSearchParams(location.search).get('lang')
  if (validLang(value)) return value
  try {
    const saved = localStorage.getItem('astra-santa-language')
    if (validLang(saved)) return saved
  } catch { /* A private browser can disable storage. */ }
  return 'en'
}

export function translator(lang: Lang) {
  return (key: CopyKey, ...values: (string | number)[]) =>
    dictionaries[lang][key].replace(/\{(\d+)\}/g, (_, n) => String(values[Number(n)] ?? ''))
}
export function useLocale() {
  const lang = useContext(Locale)
  return { lang, t: translator(lang) }
}

export const site = 'https://themajunjian.github.io/astra-santa/'
