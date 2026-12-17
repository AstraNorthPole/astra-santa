import { useRef, useState, type RefObject } from 'react'
import { ArrowRight, Check, ChevronDown, ChevronRight, Clock3, Copy, Download, Feather, FileUp, Gift as GiftIcon, ImagePlus, Languages, MailPlus, PenLine, Sparkles, X } from 'lucide-react'
import { budgets, currencies, deliveryOptions, money, validCurrency, wishes, type Budget, type Currency, type Draft, type Gift } from './types'
import { maxFileSize, unpack, validAmount } from './exchange'
import { buildInvitation, christmas } from './prompt'
import { prepareImage, saveBlob } from './pictures'
import { Insignia } from './Scene'
import { useLocale } from './lang'

interface ComposeProps {
  draft: Draft
  change: (next: Draft) => void
  post: () => void
  external: () => void
  busy: boolean
}

const validInput = (value: string) => /^\d{1,10}$/.test(value) && validAmount(Number(value))

export function CurrencyPicker({ value, onChange }: { value: Currency | ''; onChange: (currency: Currency) => void }) {
  const { t, lang } = useLocale()
  const names = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(lang, { type: 'currency' }) : null
  return <select id="currency" className="currency-picker" name="currency" aria-label={t('currency')}
    required value={value} onChange={e => { if (validCurrency(e.target.value)) onChange(e.target.value) }}>
    {!value && <option disabled value="">{t('currency')}</option>}
    {currencies.map(code => <option key={code} value={code} translate="no">{names ? code + ' · ' + names.of(code) : code}</option>)}
  </select>
}

export function Compose({ draft, change, post, external, busy }: ComposeProps) {
  const { lang, t } = useLocale()
  const options = budgets[draft.currency]
  const custom = draft.budgetMode === 'custom'
  const [amount, setAmount] = useState(String(draft.budget === 'unlimited' ? options[2] : draft.budget))
  const update = (fields: Partial<Draft>) => change({ ...draft, ...fields })
  const invalid = custom && !validInput(amount)
  const date = christmas(draft.time)
  const scheduled = draft.delivery === 'christmas'
  function choose(budget: Budget) {
    setAmount(String(budget === 'unlimited' ? options[2] : budget))
    update({ budget, budgetMode: 'preset' })
  }
  function chooseCurrency(currency: Currency) {
    const tier = options.indexOf(draft.budget)
    if (custom || tier < 0) return update({ currency, budgetMode: 'custom' })
    const budget = budgets[currency][tier]
    setAmount(String(budget === 'unlimited' ? budgets[currency][2] : budget))
    update({ currency, budget, budgetMode: 'preset' })
  }
  return <form className="pad compose" onSubmit={e => {
    e.preventDefault()
    if (!invalid && !busy) external()
  }}>
    <header className="paper-title">
      <span className="eyebrow">Dear Santa</span>
      <h2 id="screen-title">{t('compose')}</h2>
      <p>{t('composeHint')}</p>
    </header>
    <fieldset aria-describedby="budget-hint">
      <legend className="budget-title"><span>{t('budget')} <small>{t('free')}</small></span>
        <CurrencyPicker value={draft.currency} onChange={chooseCurrency}/>
      </legend>
      <div className="choices budget-grid">
        {options.map(budget => <button type="button" key={budget} aria-pressed={!custom && draft.budget === budget}
          translate={budget === 'unlimited' ? 'yes' : 'no'} onClick={() => choose(budget)}>{money(budget, lang, draft.currency, true)}</button>)}
        <button type="button" aria-pressed={custom} onClick={() => {
          if (validInput(amount)) update({ budget: Number(amount), budgetMode: 'custom' })
        }}>{t('custom')}</button>
      </div>
      {custom && <div className="custom">
        <input type="text" inputMode="numeric" autoFocus maxLength={10} value={amount} aria-label={t('amount', draft.currency)} placeholder="0" aria-invalid={invalid}
          onChange={e => {
            const v = e.target.value
            setAmount(v)
            if (validInput(v)) update({ budget: Number(v) })
          }}/>
        <span translate="no">{draft.currency}</span>
        {invalid && <small role="alert">{t('integer')}</small>}
      </div>}
      <p id="budget-hint" className="hint" aria-live="polite">
        {!invalid && <span>{t(draft.budget === 0 ? 'budgetZero' : draft.budget === 'unlimited' ? 'budgetInfinite' : 'budgetChoice')}</span>}
      </p>
    </fieldset>
    <fieldset className="delivery">
      <legend>{t('delivery')}</legend>
      <div className="choices delivery-grid">
        {deliveryOptions.map(delivery => <button type="button" key={delivery} aria-pressed={draft.delivery === delivery}
          onClick={() => update({ delivery })}>{t(delivery)}</button>)}
      </div>
      {scheduled && <div className="timing">
        <Clock3/><span>{t('dateAt', date.year)}<small>{date.zone}</small></span>
        <input aria-label={t('time')} type="time" value={draft.time} required onChange={e => update({ time: e.target.value })}/>
      </div>}
      <p className="hint">{t(scheduled ? 'scheduleNotice' : draft.delivery === 'chat' ? 'chatNotice' : 'emailNotice')}</p>
    </fieldset>
    <details className="add-note" open={draft.nickname || draft.preferredLanguage || draft.wish || draft.note ? true : undefined}>
      <summary><Feather/>{t('context')}<ChevronDown/></summary>
      <label className="inline-field">
        <strong>{t('nickname')}</strong>
        <input type="text" aria-label={t('nickname')} maxLength={16} placeholder={t('nicknameHint')} value={draft.nickname}
          translate="no" dir="auto" autoComplete="off" onChange={e => update({ nickname: e.target.value })}/>
      </label>
      <div className="preferred-language">
        <label htmlFor="preferred-language">{t('preferredLanguage')} <small>{t('optional')}</small></label>
        <input id="preferred-language" aria-label={t('preferredLanguage')} aria-describedby="language-help"
          maxLength={48} autoComplete="off" dir="auto" placeholder={t('languageHint')}
          value={draft.preferredLanguage} onChange={e => update({ preferredLanguage: e.target.value })}/>
        <p id="language-help" className="hint">{t('languageHelp')}</p>
      </div>
      <fieldset>
        <legend>{t('wish')} <small>{t('optional')}</small></legend>
        <div className="choices wish-grid">
          {wishes.map(wish => <button type="button" key={wish} aria-pressed={draft.wish === wish}
            onClick={() => update({ wish: draft.wish === wish ? '' : wish })}>{t(wish)}</button>)}
        </div>
      </fieldset>
      <div className="note-field">
        <label htmlFor="note">{t('note')} <small>{t('optional')}</small></label>
        <textarea id="note" rows={3} dir="auto" maxLength={200} value={draft.note} onChange={e => update({ note: e.target.value })} placeholder={t('noteHint')}/>
        <span>{draft.note.length} / 200</span>
      </div>
    </details>
    <button disabled={invalid || busy || (scheduled && !draft.time)} className="primary full" type="submit"><Sparkles/>{t('makePrompt')}</button>
    {draft.delivery === 'chat' && <>
      <button disabled={invalid || busy} className="text-btn center" type="button" onClick={post}><GiftIcon/>{t('tryLocal')}<ChevronRight/></button>
      <p className="hint center">{t('localNotice')}</p>
    </>}
  </form>
}

export function CopyButton({ area, text, button, className }: {
  area: RefObject<HTMLTextAreaElement | null>; text: string; button: string; className: string
}) {
  const { t } = useLocale()
  const [result, set] = useState<{ text: string; status: 'copied'|'select' }>()
  const status = result?.text === text ? result.status : 'idle'
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      set({ text, status: 'copied' })
    } catch {
      if (area.current?.value !== text) return
      area.current.focus()
      area.current.select()
      set({ text, status: 'select' })
    }
  }
  return <>
    {/* Translators can replace bare text nodes. Keep a stable sibling for the changing icon. */}
    <button type="button" className={className} onClick={copy} disabled={!text.trim()} aria-live="polite">
      {status === 'copied' ? <Check/> : <Copy/>}<span>{status === 'copied' ? t('copied') : button}</span>
    </button>
    {status === 'select' && <p role="status" className="hint">{t('selectAll')}</p>}
  </>
}

export function CopyArea({ text, label, button, rows, id }: { text: string; label: string; button: string; rows: number; id: string }) {
  const area = useRef<HTMLTextAreaElement>(null)
  return <>
    <textarea ref={area} id={id} aria-label={label} className="prompt-text notranslate" translate="no" spellCheck={false} rows={rows} readOnly value={text}/>
    <CopyButton area={area} text={text} button={button} className="primary full"/>
  </>
}

export function Prompt({ draft, next }: { draft: Draft; next: () => void }) {
  const { t, lang } = useLocale()
  const [{ text, review }] = useState(() => buildInvitation(draft, lang))
  const [reading, setReading] = useState(false)
  const inChat = draft.delivery === 'chat'
  return <section className="pad prompt">
    <header className="paper-title">
      <span className="eyebrow">By Air Mail</span>
      <h2 id="screen-title">{t('promptTitle')}</h2>
      <p>{t('promptCopyBody')}</p>
    </header>
    <CopyArea id="ai-prompt" text={text} label={t('promptLabel')} button={t('copyPrompt')} rows={6}/>
    <button type="button" className="text-btn center" onClick={() => {
      saveBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), 'santa-invitation-' + lang + '.txt')
    }}><Download/>{t('savePrompt')}</button>
    <details className="add-note prompt-review" onToggle={event => setReading(event.currentTarget.open)}>
      <summary><Languages/>{t('reviewPrompt')}<ChevronDown/></summary>
      {reading && <div translate="yes">
        <p className="hint">{t('reviewHelp')}</p>
        {review.map((part, i) => <p key={i}>{part}</p>)}
      </div>}
    </details>
    <ol className="steps">
      <li><strong>{t('stepPaste')}</strong><p>{t('stepPasteBody')}</p></li>
      <li><strong>{t(inChat ? 'stepOpen' : 'stepAuth')}</strong><p>{t(inChat ? 'stepOpenBody' : 'stepAuthBody')}</p></li>
    </ol>
    <button className="secondary full" onClick={next}>{t('import')} <ArrowRight/></button>
  </section>
}

function PhotoPicker({ label, id, onChange }: { label: string; id: string; onChange: (f?: File) => void }) {
  const { t } = useLocale()
  const [file, set] = useState<File>()
  const input = useRef<HTMLInputElement>(null)
  return <div className="upload-box">
    <input id={id} ref={input} hidden type="file" aria-label={label} accept="image/png,image/jpeg,image/webp" onChange={e => {
      const f = e.target.files?.[0]
      if (f) { set(f); onChange(f) }
    }}/>
    {file ? <button type="button" aria-label={t('removePhoto',label)} onClick={() => {
      if (input.current) input.current.value = ''
      set(undefined)
      onChange()
    }}><Check/><span>{label}</span><X/></button>
      : <button type="button" onClick={() => input.current?.click()}><ImagePlus/><span>{label}</span></button>}
  </div>
}

export function Photos({ photo, wrapping }: { photo: (f?: File) => void; wrapping: (f?: File) => void }) {
  const { t } = useLocale()
  return <>
    <h3>{t('photos')} <small>{t('photoMax')}</small></h3>
    <div className="uploads">
      <PhotoPicker id="wrapping" label={t('wrap')} onChange={wrapping}/>
      <PhotoPicker id="photo" label={t('giftImage')} onChange={photo}/>
    </div>
    <p className="hint">{t('imageHint')}</p>
  </>
}

export function Import({ submit, prompt, busy }: { submit: (gift: Gift) => Promise<void>; prompt: () => void; busy: boolean }) {
  const { t, lang } = useLocale()
  const [text, setText] = useState('')
  const [file, setFile] = useState<File>()
  const [photo, setPhoto] = useState<File>()
  const [wrapping, setWrapping] = useState<File>()
  const [parsing, parse] = useState(false)
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  function select(item?: File) {
    setFile(item)
    setError('')
    if (input.current) input.current.value = ''
  }
  async function receive() {
    parse(true)
    setError('')
    try {
      if (file && file.size > maxFileSize) throw Error(t('errFile'))
      const gift = unpack(file ? await file.text() : text, lang)
      gift.photo = await prepareImage(photo ?? gift.photo, lang)
      gift.wrapping = await prepareImage(wrapping ?? gift.wrapping, lang)
      await submit(gift)
    } catch (err) {
      setError(err instanceof Error ? err.message : t('errRead'))
    } finally { parse(false) }
  }
  return <section className="pad import">
    <header className="paper-title">
      <span className="eyebrow">Special Delivery</span>
      <h2 id="screen-title">{t('import')}</h2>
      <p>{t('importHint')}</p>
    </header>
    <input hidden ref={input} type="file" aria-label={t('giftFile')} accept=".json,.txt,application/json,text/plain" onChange={e => select(e.target.files?.[0])}/>
    <button className="choose-file" onClick={() => input.current?.click()}
      onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); select(e.dataTransfer.files[0]) }}>
      {file ? <Check/> : <FileUp/>}<span>{t(file ? 'hasFile' : 'selectFile')}</span>
      {!file && <small>{t('fileHint')}</small>}
    </button>
    {file ? <button className="text-btn" onClick={() => select()}>{t('removeFile')}</button>
      : <label className="paste-area">{t('pasteLabel')}
        <textarea value={text} rows={3} translate="no" className="notranslate" spellCheck={false} maxLength={100000} onChange={e => {setText(e.target.value);setError('')}} placeholder={t('pasteHint')}/>
      </label>}
    <Photos photo={setPhoto} wrapping={setWrapping}/>
    {error && <p className="error" role="alert">{error}</p>}
    <button className="primary full" disabled={parsing || busy || (!file && !text.trim())} onClick={receive}>
      <MailPlus/><span>{t(parsing ? 'loading' : 'importButton')}</span>
    </button>
    <button className="text-btn center" onClick={prompt}>{t('getPrompt')} <ChevronRight/></button>
  </section>
}

export function Guide({ write, first }: { write: () => void; first: () => void }) {
  const { t } = useLocale()
  return <section className="pad guide">
    <header className="paper-title">
      <Insignia/>
      <h2 id="screen-title">{t('guideTitle')}</h2>
    </header>
    <div className="guide-step"><Feather/><div><h3>{t('guide1')}</h3><p>{t('guideOne')}</p></div></div>
    <div className="guide-step"><Sparkles/><div><h3>{t('guide2')}</h3><p>{t('guideTwo')}</p></div></div>
    <div className="guide-step"><GiftIcon/><div><h3>{t('guide3')}</h3><p>{t('guideThree')}</p></div></div>
    <p className="hint privacy">{t('privacy')}</p>
    <p className="hint">{t('translationHelp')}</p>
    <button className="primary full" onClick={write}><PenLine/>{t('primary')}</button>
    <button onClick={first} className="text-btn center">{t('viewFirst')} <ChevronRight/></button>
  </section>
}
