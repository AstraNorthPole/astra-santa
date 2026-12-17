import { useEffect, useMemo, useRef, useState } from 'react'
import { Archive, ArrowRight, ArrowUpRight, Award, BookOpen, Check, ChevronDown, ChevronRight, Download, Expand, Feather, Gift as GiftIcon, Heart, Mail as Envelope, MailOpen, MailPlus, Share2, Sparkles, Stamp, Trash2 } from 'lucide-react'
import { CopyButton } from './Compose'
import { makeEmail } from './email'
import { contentLang, dictionaries, translator, useLocale, type Lang } from './lang'
import type { Snapshot } from './mailbox'
import { useRobins } from './music'
import { asJpeg, giftPicture, postcard, saveBlob, wrappedPicture } from './pictures'
import { Divider, Insignia, Star, Starlight } from './Scene'
import { downloadGift } from './Studio'
import { tipCheckout, tipsEnabled } from './tips'
import { mailYear, money, shortDate, type Mail } from './types'

function withName(lang: Lang, key: 'dear' | 'from' | 'parcel', name: string) {
  const [before, after] = dictionaries[lang][key].split('{0}')
  return <span>{before}<bdi translate="no">{name}</bdi>{after}</span>
}

function wrappedTitle(mail: Mail, lang: Lang) {
  const t = translator(lang)
  if (mail.source === 'first') return t('firstParcel')
  if (mail.recipient === translator(mail.language)('friend')) return t('personalParcel')
  return withName(lang, 'parcel', mail.recipient)
}

export function Inbox({ data, pick, remove, write, bring }: {
  data: Snapshot; pick: (m: Mail) => void; remove: (m: Mail) => void; write: () => void; bring: () => void
}) {
  const { t, lang } = useLocale()
  const [yearly, setYearly] = useState(false)
  const entries = data.letters.filter(m => !yearly || data.awards.get(mailYear(m)) === m.id)
  return <section className="pad mailbox">
    <header className="paper-title">
      <Insignia/>
      <h2 id="screen-title">{t('inbox')}</h2>
    </header>
    <div className="tabs">
      <button aria-pressed={!yearly} onClick={() => setYearly(false)}>{t('all')} <span>{data.letters.length}</span></button>
      <button aria-pressed={yearly} onClick={() => setYearly(true)}><Award/>{t('awards')}</button>
    </div>
    {entries.length ? <ul className="mail-list">
      {entries.map(m => {
        const awarded = data.awards.get(mailYear(m)) === m.id
        return <li key={m.id}>
          <button className="letter-row" onClick={() => pick(m)}>
            <span className={'mail-symbol' + (m.opened ? ' opened' : '')}>{m.opened ? <MailOpen/> : <Envelope/>}</span>
            <span>
              <small>{shortDate(m.date, lang)} · Nº {m.serial}</small>
              <strong lang={m.opened ? contentLang(m) : undefined} dir="auto">{m.opened ? m.title : wrappedTitle(m, lang)}</strong>
              <small>{withName(lang, 'from', m.sender)}{!m.opened && <b>{t('unread')}</b>}{awarded && <Award/>}</small>
            </span>
            <ChevronRight/>
          </button>
          <button className="delete-btn" aria-label={t('delete') + ' ' + m.serial} onClick={() => remove(m)}><Trash2/></button>
        </li>
      })}
    </ul> : <div className="empty"><MailOpen/><p>{t(yearly ? 'emptyYear' : 'empty')}</p></div>}
    <div className="form-actions">
      <button className="primary" onClick={write}><Feather/>{t('primary')}</button>
      <button className="secondary" onClick={bring}><MailPlus/>{t('import')}</button>
    </div>
    <p className="hint center">{t(data.temporary ? 'temporary' : 'storage')}</p>
  </section>
}

export function Wrapped({ mail, open, later, opening, shared }: {
  mail: Mail; open: () => void; later: () => void; opening: boolean; shared: boolean
}) {
  const { t,lang } = useLocale()
  const first = mail.source === 'first'
  return <section className={'parcel' + (opening ? ' unwrapping' : '')}>
    <header>
      <p className="post-label"><Star/> {first ? t('storyIntro') : t('newGift')} <Star/></p>
      <h2 id="screen-title">{wrappedTitle(mail, lang)}</h2>
      <p className="parcel-id">{withName(lang, 'from', mail.sender)} · {shared ? shortDate(mail.date, lang) : 'Nº ' + mail.serial}</p>
    </header>
    <button className="box-photo" onClick={open} tabIndex={-1} disabled={opening} aria-label={t('wrap')}>
      <img src={wrappedPicture(mail)} alt={t('wrap')}/>
      <span className="shine"/>
      <Starlight/>
    </button>
    <button className="write-btn" onClick={open} disabled={opening}>
      <Star/><GiftIcon/><span>{t(opening ? 'unwrapping' : first ? 'openStory' : 'openGift')}</span><Star/>
    </button>
    {!first && <button className="later" disabled={opening} onClick={later}>{t(shared ? 'accept' : 'later')}<ChevronRight/></button>}
    {shared && <p className="shared-notice">{t('labelUntrusted')}</p>}
  </section>
}

function MusicBox({ onPlaying }: { onPlaying: (playing: boolean) => void }) {
  const { t } = useLocale()
  const { active, wind, bird, unavailable } = useRobins(onPlaying)
  return <>
    <button type="button" className="secondary wind" onClick={wind} aria-live="polite">
      <span aria-hidden="true">{active ? '■' : bird ? '♫' : '♪'}</span>
      <span>{t(active ? 'stopBox' : bird ? 'answerBox' : 'windBox')}</span>
    </button>
    {unavailable && <p role="status" className="hint">{t('soundFail')}</p>}
  </>
}

type ReadActions = 'poster' | 'email' | 'award' | 'photo' | 'write'
export function Read({ mail, chosen, go, onPlaying, reply, onReply }: {
  mail: Mail; chosen?: string; go: (view: ReadActions) => void; onPlaying: (playing: boolean) => void
  reply: string; onReply: (value: string) => void
}) {
  const { lang,t } = useLocale()
  const inside = translator(mail.language)
  const written = contentLang(mail)
  const [details, show] = useState(false)
  const replyArea = useRef<HTMLTextAreaElement>(null)
  const replyTitle = t(mail.source === 'local' ? 'replyLocal' : 'reply')
  const year = mailYear(mail)
  const img = useMemo(() => giftPicture(mail), [mail])
  const first = mail.source === 'first'
  const showTips = tipsEnabled || (import.meta.env.DEV && import.meta.env.MODE === 'tips-preview')
  return <section className="read">
    <aside>
      <div className="polaroid">
        <button onClick={() => go('photo')} aria-label={t('zoom')}>
          <img className={mail.photo ? 'custom-art' : ''} alt={mail.title} src={img}/>
          <span><Expand/></span>
        </button>
        <div className="print-info" translate="no"><Star/> Nº {mail.serial} <Star/></div>
      </div>
      <h2 id="screen-title" lang={written} dir="auto">{mail.title}</h2>
      {mail.art === 'token-3' && !mail.photo && <MusicBox onPlaying={onPlaying}/>}
      {first ? <button className="text-btn" onClick={() => go('write')}><Sparkles/>{t('tryMe')}<ChevronRight/></button>
        : chosen ? <p className="annual"><Award/>{chosen === mail.id ? t('year',year) : t('chosen',year)}</p>
        : <button className="text-btn" onClick={() => go('award')}><Heart/>{t('chooseYear',year)}</button>}
    </aside>
    <article>
      <div className="letterhead"><Insignia/><span translate="no">NORTH POLE POST</span><time>{shortDate(mail.date,lang)}</time></div>
      <div className="tabs">
        <button aria-pressed={!details} onClick={() => show(false)}><MailOpen/>{t('letter')}</button>
        <button aria-pressed={details} onClick={() => show(true)}><BookOpen/>{t('details')}</button>
      </div>
      {details ? <div className="manual">
        <h3>{t('why')}</h3><p lang={written} dir="auto">{mail.reason}</p>
        <dl className="receipt">
          <div><dt>{t('budget')}</dt><dd translate={mail.budget === 'unlimited' ? 'yes' : 'no'}>{money(mail.budget, lang, mail.currency)}</dd></div>
          <div><dt>{t('spent')}</dt><dd translate={mail.spent === null ? 'yes' : 'no'}>{mail.spent === null ? t('priceless') : money(mail.spent,lang,mail.currency)}</dd></div>
        </dl>
        <h3>{t('howTo')}</h3>
        <ol lang={written} dir="auto">{mail.instructions.map((v,i) => <li key={i} dir="auto">{v}</li>)}</ol>
      </div> : <div className="letter-body" lang={written} dir="auto" translate="yes">
        {!mail.letterLanguage && <p className="salutation">{withName(mail.language, 'dear', mail.recipient)}</p>}
        <p>{mail.letter}</p>
        <div className="sign">{!mail.letterLanguage && <>{inside('merry')}<br/></>}
          <bdi translate="no" className={mail.sender === 'Astra' ? 'signature' : ''}>{mail.sender}</bdi>
        </div>
      </div>}
      {!first && <details className="add-note reply" hidden={details} open={reply ? true : undefined}>
        <summary><Feather/><span>{replyTitle}</span><ChevronDown/></summary>
        <textarea ref={replyArea} aria-label={replyTitle} aria-describedby="reply-help" dir="auto" rows={3}
          spellCheck={false} autoComplete="off" translate="no" className="notranslate" placeholder={t('replyPlaceholder')}
          value={reply} onChange={e => onReply(e.target.value)}/>
        <p id="reply-help" className="hint">{t(mail.source === 'local' ? 'replyLocalHelp' : 'replyHelp')}</p>
        <CopyButton area={replyArea} text={reply} button={t('copyReply')} className="secondary"/>
      </details>}
      <footer className="letter-actions">
        <div className="form-actions">
          <button className="primary" onClick={() => go('poster')}><Share2/>{t('share')}</button>
          <button className="secondary" onClick={() => go('email')}><Envelope/>{t('saveEmail')}</button>
        </div>
        <button onClick={() => downloadGift(mail)} className="text-btn center"><Archive/>{t('backup')}</button>
        {showTips && !details && <div className="post-support">
          <a href={tipCheckout} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer"
            aria-describedby="tip-note" aria-label={t('tipLabel')}>
            <Stamp aria-hidden="true"/>{t('tip')}<ArrowUpRight aria-hidden="true"/>
          </a>
          <p id="tip-note">{t('tipNote')}</p>
        </div>}
      </footer>
    </article>
  </section>
}

export function Photo({ mail }: { mail: Mail }) {
  const { t } = useLocale()
  const [wrap, setWrap] = useState(false)
  const src = useMemo(() => wrap ? wrappedPicture(mail) : giftPicture(mail), [wrap, mail])
  const [fail,setFail] = useState(false)
  async function download() {
    try {
      const data = await asJpeg(src)
      const response = await fetch(data)
      saveBlob(await response.blob(), (wrap ? 'wrapped-' : 'gift-') + mail.serial + '.jpg')
    } catch { setFail(true) }
  }
  return <section className="picture-view">
    <h2 id="screen-title" lang={contentLang(mail)} dir="auto">{mail.title}</h2>
    <img alt={wrap ? t('wrap') : mail.title} src={src}/>
    <div className="form-actions">
      <button className="secondary" onClick={() => setWrap(!wrap)}><span>{t(wrap ? 'giftImage' : 'wrap')}</span><ArrowRight/></button>
      <button className="primary" onClick={download}><Download/>{t('saveImage')}</button>
    </div>
    {fail && <p role="alert">{t('errExport')}</p>}
  </section>
}

export function Poster({ mail }: { mail: Mail }) {
  const { t,lang } = useLocale()
  const [poster,set] = useState<{ src: string; file: File }>()
  const [fail,setFail] = useState(false)
  useEffect(() => {
    let live = true
    postcard(mail,lang).then(async src => {
      const blob = await (await fetch(src)).blob()
      if (live) set({ src, file: new File([blob], 'Christmas-' + mail.serial + '.png', { type: 'image/png' }) })
    }).catch(() => { if (live) setFail(true) })
    return () => { live = false }
  }, [mail,lang])
  async function share() {
    try { if (poster) await navigator.share({ files: [poster.file], title: t('title') }) }
    catch (err) { if (!(err instanceof DOMException && err.name === 'AbortError')) setFail(true) }
  }
  return <section className="pad preview">
    <h2 id="screen-title">{t('poster')}</h2>
    {poster ? <img src={poster.src} alt={t('poster')}/> : !fail && <p role="status">{t('loading')}</p>}
    <p className="hint">{t('posterNotice')}</p>
    <div className="form-actions">
      <button className="primary" disabled={!poster} onClick={() => poster && saveBlob(poster.file,poster.file.name)}><Download/>{t('saveImage')}</button>
      {poster && navigator.canShare?.({ files: [poster.file] }) && <button onClick={share} className="secondary"><Share2/>{t('systemShare')}</button>}
    </div>
    {fail && <p className="error" role="alert">{t('errExport')}</p>}
  </section>
}

export function Email({ mail }: { mail: Mail }) {
  const { t } = useLocale()
  const [state,set] = useState<'ready'|'busy'|'saved'|'error'>('ready')
  async function download() {
    set('busy')
    try {
      const [box, gift] = await Promise.all([asJpeg(wrappedPicture(mail)), asJpeg(giftPicture(mail))])
      saveBlob(new Blob([makeEmail(mail,box,gift)], { type: 'message/rfc822' }), 'Christmas-' + mail.serial + '.eml')
      set('saved')
    } catch { set('error') }
  }
  return <section className="pad export">
    <header className="paper-title">
      <Insignia/>
      <h2 id="screen-title">{t('emlTitle')}</h2>
      <p>{t('emlHint')}</p>
    </header>
    <div className="pair"><img alt={t('wrap')} src={wrappedPicture(mail)}/><img alt={mail.title} src={giftPicture(mail)}/></div>
    {state === 'error' && <p className="error" role="alert">{t('errExport')}</p>}
    <button className="primary full" disabled={state === 'busy'} onClick={download}>
      {state === 'saved' ? <Check/> : <Download/>}<span>{t(state === 'busy' ? 'loading' : 'downloadEml')}</span>
    </button>
  </section>
}

export function Confirm({ mail, mode, yes, no }: { mail: Mail; mode: 'award' | 'delete'; yes: () => void; no: () => void }) {
  const { t } = useLocale()
  const picked = mode === 'award'
  return <section className="pad confirm">
    <header className="paper-title">
      <Divider/>
      <h2 id="screen-title">{t(picked ? 'chooseTitle' : 'deleteTitle')}</h2>
      <p lang={picked ? contentLang(mail) : undefined} dir="auto">{picked ? mail.title : 'Nº ' + mail.serial}</p>
      <p>{t(picked ? 'chooseBody' : 'deleteBody',mailYear(mail))}</p>
    </header>
    <div className="form-actions">
      <button className="secondary" onClick={no}>{t('cancel')}</button>
      <button className="primary" onClick={yes}>{t(picked ? 'confirm' : 'delete')}</button>
    </div>
  </section>
}
