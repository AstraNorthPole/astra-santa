import { useState, type FormEvent } from 'react'
import { Download, ExternalLink, Gift as GiftIcon } from 'lucide-react'
import { letters } from './catalog'
import { CopyArea, CurrencyPicker, Photos } from './Compose'
import { decode, encode, giftLink, maxBudget, validAmount } from './exchange'
import { htmlLang, languageTag, useLocale } from './lang'
import { prepareImage, saveBlob } from './pictures'
import { budgets, defaultCurrency, validCurrency, type Currency, type Gift } from './types'

export function downloadGift(gift: Gift) {
  saveBlob(new Blob([encode(gift)], { type: 'application/json' }), 'santa.json')
}

export function Workshop({ seal, hidden }: { seal: (gift: Gift) => void; hidden: boolean }) {
  const { lang, t } = useLocale()
  const params = new URLSearchParams(location.search)
  const budget = params.get('budget')
  // An old workshop URL with a budget and no currency always meant CNY.
  const [currency, setCurrency] = useState<Currency | ''>(() => {
    const code = params.get('currency')
    if (code === null) return budget === null ? defaultCurrency[lang] : 'CNY'
    return validCurrency(code) ? code : ''
  })
  // Only the initial suggestion changes with the unit. A supplied or typed amount is exact.
  const [amount, setAmount] = useState<string | undefined>(() =>
    budget && validAmount(Number(budget)) ? String(Number(budget)) : undefined)
  const fallback = budgets[currency || defaultCurrency[lang]][2]
  const [unlimited, setUnlimited] = useState(budget === 'unlimited')
  const [letterLanguage, setLetterLanguage] = useState('')
  const tag = languageTag(letterLanguage.trim())
  const authored = !!letterLanguage.trim()
  const [photo, setPhoto] = useState<File>()
  const [wrapping, setWrapping] = useState<File>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function wrap(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    const form = new FormData(event.currentTarget)
    const read = (key: string) => String(form.get(key) ?? '').trim()
    try {
      const gift = decode(JSON.stringify({
        language: lang, letterLanguage: read('letterLanguage') || undefined, recipient: read('recipient'), sender: read('sender'),
        budget: unlimited ? 'unlimited' : Number(read('budget')), currency,
        spent: read('spent') ? Number(read('spent')) : null,
        title: read('title'), letter: read('letter'), reason: read('reason'),
        instructions: read('instructions').split('\n').map(s => s.trim()).filter(Boolean),
        art: read('art'),
      }), lang)
      gift.photo = await prepareImage(photo, lang)
      gift.wrapping = await prepareImage(wrapping, lang)
      seal(gift)
    } catch (e) { setError(e instanceof Error ? e.message : t('errRead')) }
    finally { setBusy(false) }
  }
  return <form className="pad studio" onSubmit={wrap} id="gift-workshop">
    <header className="paper-title">
      <span className="eyebrow">Secret Santa</span>
      <h2 id={hidden ? undefined : 'screen-title'}>{t('studio')}</h2>
      <p>{t('studioIntro')}</p>
      <a className="text-btn center" href="./for-ai/" target="_blank" rel="noreferrer">{t('agentDoc')}<ExternalLink/></a>
    </header>
    <div className="form-pair">
      <label>{t('recipient')}<input id="recipient" name="recipient" maxLength={32} required autoComplete="off" translate="no" dir="auto"/></label>
      <label>{t('sender')}<input id="sender" name="sender" maxLength={32} required autoComplete="off" translate="no" dir="auto" placeholder="Codex"/></label>
    </div>
    <div className="budget-title">
      <label htmlFor="currency">{t('currency')} <small>{t('free')}</small></label>
      <CurrencyPicker value={currency} onChange={setCurrency}/>
    </div>
    {!currency && <p className="error" role="alert">{t('errCurrency')}</p>}
    <div className="form-pair">
      <label>{t('budget')} · <span translate="no">{currency}</span><input id="budget" name="budget" type="number" min="0" max={maxBudget} required={!unlimited}
        disabled={unlimited} value={amount ?? fallback} onChange={e => setAmount(e.target.value)}/></label>
      <label>{t('spent')} · <span translate="no">{currency}</span><input id="spent" name="spent" type="number" placeholder={t('optional')} min="0" max={maxBudget}/></label>
    </div>
    <label className="check"><input id="unlimited" type="checkbox" checked={unlimited} onChange={e => setUnlimited(e.target.checked)}/>{t('limitless')}</label>
    <label>{t('languageCode')} <small>{t('optional')}</small>
      <input id="letterLanguage" name="letterLanguage" translate="no" spellCheck={false} autoComplete="off"
        placeholder="fr, pt-BR, ar…" maxLength={24} aria-describedby="letter-language-hint"
        value={letterLanguage} aria-invalid={authored && !tag} onChange={e => setLetterLanguage(e.target.value)}/>
    </label>
    <p className="hint" id="letter-language-hint">{t(!authored ? 'bodyHint' : tag ? 'customLetterHint' : 'errLanguage')}</p>
    <label>{t('giftName')}<input id="title" name="title" dir="auto" lang={tag ?? htmlLang(lang)} maxLength={72} required/></label>
    <label>{t('letterLabel')}<textarea id="letter" name="letter" dir="auto" lang={tag ?? htmlLang(lang)} rows={6} required maxLength={3000}/></label>
    <label>{t('why')}<textarea id="reason" name="reason" dir="auto" lang={tag ?? htmlLang(lang)} rows={3} required maxLength={600} aria-describedby="choice-hint"/></label>
    <p id="choice-hint" className="hint">{t('choiceHint')}</p>
    <label>{t('directions')}<textarea id="instructions" name="instructions" dir="auto" lang={tag ?? htmlLang(lang)} rows={2} required maxLength={1404}/></label>
    <label>{t('artwork')}
      <select id="art" name="art">
        <option value="ticket">{t('ticket')}</option>
        {Object.entries(letters[lang]).map(([key, [title]]) =>
          <option value={key} key={key}>{title} · {key}</option>)}
      </select>
    </label>
    <Photos photo={setPhoto} wrapping={setWrapping}/>
    {error && <p role="alert" className="error">{error}</p>}
    <button className="primary full" type="submit" id="wrap-gift" disabled={busy || !currency || (authored && !tag)}><GiftIcon/><span>{t(busy ? 'loading' : 'seal')}</span></button>
  </form>
}

export function Sealed({ gift }: { gift: Gift }) {
  const { t } = useLocale()
  const link = giftLink(gift)
  return <section className="pad sealed">
    <header className="paper-title">
      <span className="eyebrow">North Pole Post</span>
      <h2 id="screen-title">{t('linkTitle')}</h2>
      <p>{t('linkPrivacy')}</p>
    </header>
    <img src={gift.wrapping ?? './art/parcel.webp'} alt={t('wrap')}/>
    {link ? <CopyArea id="gift-link" label={t('linkLabel')} text={link} button={t('copyLink')} rows={3}/>
      : <p className="hint">{t('large')}</p>}
    <button id="download-gift" className={(link ? 'secondary' : 'primary') + ' full'} onClick={() => downloadGift(gift)}>
      <Download/>{t('downloadGift')}
    </button>
  </section>
}
