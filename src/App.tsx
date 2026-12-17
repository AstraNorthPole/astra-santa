import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, X } from 'lucide-react'
import { compose, firstMail } from './catalog'
import { Compose, Guide, Import, Prompt } from './Compose'
import { unpack } from './exchange'
import { htmlLang, initialLang, Locale, translator, type Lang } from './lang'
import { Confirm, Email, Inbox, Photo, Read, Wrapped } from './Letters'
import { Poster } from './Poster'
import { award, emptyInbox, openMail, post, readAll, removeMail } from './mailbox'
import { Scene } from './Scene'
import { Sealed, Workshop } from './Studio'
import { blankDraft, mailYear, type Gift, type Mail } from './types'
import './paper.css'

type View = 'write'|'prompt'|'guide'|'import'|'inbox'|'wrapped'|'read'|'poster'|'email'|'award'|'delete'|'photo'|'studio'|'sealed'|'damaged'
const standalone = (view: View): View[] => [view]

function start(lang: Lang): { view: View[]; mail?: Mail } {
  if (location.hash.startsWith('#gift=')) {
    try {
      const gift = unpack(location.hash, lang)
      const mail: Mail = { ...gift, id: 'shared', source: 'import', date: Date.now(), serial: '' }
      return { view: ['wrapped'], mail }
    } catch { return { view: ['damaged'] } }
  }
  const query = new URLSearchParams(location.search)
  if (query.get('studio') === '1') return { view: ['studio'] }
  if (query.get('invite') === '1') return { view: ['write'] }
  if (query.get('import') === '1') return { view: ['import'] }
  if (query.get('story') === '1') return { view: ['wrapped'], mail: firstMail(lang) }
  return { view: [] }
}

export function App() {
  const [lang, language] = useState<Lang>(initialLang)
  const t = translator(lang)
  const [initial] = useState(() => start(lang))
  const [trail, setTrail] = useState<View[]>(initial.view)
  const [mail, setMail] = useState<Mail | undefined>(initial.mail)
  const [gift, setGift] = useState<Gift>()
  const [box, setBox] = useState(emptyInbox)
  const [draft, setDraft] = useState(() => blankDraft(lang))
  // A reply belongs only to this reading, including its photo and export previews.
  const [reply, setReply] = useState('')
  useEffect(() => {
    if (!trail.includes('read')) setReply('')
  }, [trail])
  const [busy, setBusy] = useState(false)
  const [opening, setOpening] = useState(false)
  const [playingGift, setPlayingGift] = useState(false)
  const [error, setError] = useState('')
  const view = trail.at(-1)
  const dialog = useRef<HTMLDialogElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const lastFocus = useRef<HTMLElement | null>(null)
  const lock = useRef(false)
  const shared = mail?.id === 'shared'

  const refresh = useCallback(async () => {
    try { setBox(await readAll()) }
    catch { setError(translator(lang)('errStore')) }
  }, [lang])

  useEffect(() => {
    void refresh()
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [refresh])
  useEffect(() => {
    // Following a wrapped link in an open tab can change only the fragment.
    // The browser keeps this document alive, including its current mailbox.
    function followGift(event: HashChangeEvent) {
      if (lock.current || location.href !== event.newURL) return
      if (!location.hash.startsWith('#gift=') && !new URL(event.oldURL).hash.startsWith('#gift=')) return
      const next = start(lang)
      setError('')
      setGift(undefined)
      setMail(next.mail)
      setTrail(next.view)
    }
    window.addEventListener('hashchange', followGift)
    return () => window.removeEventListener('hashchange', followGift)
  }, [lang])
  useLayoutEffect(() => {
    document.documentElement.lang = htmlLang(lang)
    document.title = translator(lang)('title') + ' · North Pole Post'
  }, [lang])
  function setLang(code: Lang) {
    if (!draft.budgetMode) {
      const { currency, budget } = blankDraft(code)
      setDraft({ ...draft, currency, budget })
    }
    language(code)
    try { localStorage.setItem('astra-santa-language', code) } catch { /* memory only */ }
    const url = new URL(location.href)
    url.searchParams.set('lang', code)
    history.replaceState(null,'',url)
  }

  function cleanAddress() {
    const url = new URL(location.href)
    url.hash = ''
    for (const key of ['studio','budget','currency','story','invite','import']) url.searchParams.delete(key)
    history.replaceState(null,'',url)
  }
  function go(next: View) {
    if (!view) lastFocus.current = document.activeElement as HTMLElement
    setError('')
    setTrail(prev => [...prev,next])
  }
  function close() {
    if (lock.current) return
    cleanAddress()
    setTrail([])
    setError('')
    setGift(undefined)
    setMail(undefined)
  }
  function back() {
    if (lock.current) return
    if (trail.length < 2) return close()
    setError('')
    setTrail(prev => prev.slice(0,-1))
  }

  useLayoutEffect(() => {
    const el = dialog.current!
    if (view) {
      if (!el.open) el.showModal()
      scroll.current?.scrollTo(0,0)
      const heading = el.querySelector<HTMLElement>('.sheet-scroll > :not([hidden]) #screen-title')
      if (heading) {
        heading.tabIndex = -1
        heading.focus({ preventScroll: true })
      }
    } else if (el.open) {
      el.close()
      lastFocus.current?.focus({ preventScroll: true })
    }
  }, [view])
  useEffect(() => {
    const el = scroll.current
    if (error && el) el.scrollTop = el.scrollHeight
  }, [error])

  async function perform(operation: () => Promise<void>) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError('')
    try { await operation() }
    catch (e) {
      setError(e instanceof Error && !(e instanceof DOMException) ? e.message : t('errStore'))
      await refresh()
    } finally { setBusy(false); setOpening(false); lock.current = false }
  }

  async function save(gift: Gift, source: 'local'|'import', opened = false) {
    const now = Date.now()
    const saved = await post({
      ...gift, source, date: now, opened: opened ? now : undefined,
      id: crypto.randomUUID(),
    })
    await refresh()
    return saved
  }
  function deliver(gift: Gift, source: 'local'|'import') {
    return perform(async () => {
      const received = await save(gift,source)
      setMail(received)
      setDraft(blankDraft(lang))
      setTrail(standalone('wrapped'))
    })
  }
  function pick(m: Mail) {
    setMail(m)
    go(m.opened ? 'read' : 'wrapped')
  }
  function first() { pick(firstMail(lang)) }
  function open() {
    if (!mail) return
    void perform(async () => {
      setOpening(true)
      const animation = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 880
      await new Promise(resolve => setTimeout(resolve, animation))
      if (shared) {
        setMail(await save(mail, 'import', true))
        cleanAddress()
      } else if (mail.source !== 'first') {
        setMail(await openMail(mail.id, lang))
        await refresh()
      }
      setTrail(prev => [...prev.slice(0, -1),'read'])
    })
  }
  function later() {
    if (shared && mail) {
      void perform(async () => {
        await save(mail,'import')
        cleanAddress()
        setTrail(standalone('inbox'))
      })
    } else setTrail(standalone('inbox'))
  }
  function confirm() {
    if (!mail) return
    void perform(async () => {
      if (view === 'award') await award(mail)
      else if (view === 'delete') await removeMail(mail)
      await refresh()
      setTrail(prev => prev.slice(0,-1))
    })
  }

  const dark = view === 'wrapped' || view === 'photo'
  return <Locale.Provider value={lang}>
    <Scene unread={box.letters.filter(m => !m.opened).length} open={go} first={first} overlay={!!view} quiet={playingGift} setLang={setLang}/>
    <dialog ref={dialog} aria-labelledby="screen-title" onCancel={e => { e.preventDefault(); back() }}
      onClick={e => { if (e.target === dialog.current && view !== 'studio') close() }}
      className={'overlay is-' + view + (dark ? ' dark' : '')}>
      {view && <div className="sheet">
        {trail.length > 1 && <button className="sheet-button back" onClick={back} disabled={busy} aria-label={t('back')}><ArrowLeft/></button>}
        <button className="sheet-button close" onClick={close} disabled={busy} aria-label={t('close')}><X/></button>
        <div className="sheet-scroll" ref={scroll}>
          {box.temporary && ['wrapped','read'].includes(view) && <p className="temporary">{t('temporary')}</p>}
          {view === 'guide' && <Guide write={() => go('write')} first={first}/>}
          {view === 'write' && <Compose draft={draft} change={setDraft} post={() => deliver(compose(draft,lang),'local')}
            external={() => go('prompt')} busy={busy}/>}
          {view === 'prompt' && <Prompt draft={draft} next={() => go('import')}/>}
          {view === 'import' && <Import submit={g => deliver(g,'import')} prompt={() => go('write')} busy={busy}/>}
          {view === 'inbox' && <Inbox data={box} pick={pick} remove={m => { setMail(m); go('delete') }}
            write={() => go('write')} bring={() => go('import')}/>}
          {(view === 'studio' || view === 'sealed') && <div hidden={view !== 'studio'}>
            <Workshop hidden={view !== 'studio'} seal={g => { setGift(g); go('sealed') }}/>
          </div>}
          {view === 'sealed' && gift && <Sealed gift={gift}/>}
          {view === 'wrapped' && mail && <Wrapped mail={mail} open={open} later={later} opening={opening} shared={shared}/>}
          {view === 'read' && mail && <Read mail={mail} chosen={box.awards.get(mailYear(mail))} go={go}
            onPlaying={setPlayingGift} reply={reply} onReply={setReply}/>}
          {view === 'poster' && mail && <Poster key={mail.id} mail={mail}/>}
          {view === 'email' && mail && <Email mail={mail}/>}
          {view === 'photo' && mail && <Photo mail={mail}/>}
          {(view === 'delete' || view === 'award') && mail && <Confirm mail={mail} mode={view} yes={confirm} no={back}/>}
          {view === 'damaged' && <section className="pad">
            <h2 id="screen-title">{t('errLink')}</h2>
            <button className="primary full" onClick={() => go('import')}>{t('import')}</button>
          </section>}
          {error && <p className="error" role="alert">{error}</p>}
        </div>
      </div>}
    </dialog>
  </Locale.Provider>
}
