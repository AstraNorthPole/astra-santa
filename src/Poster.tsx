import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, LockKeyhole, RotateCcw, Share2 } from 'lucide-react'
import { CopyButton } from './Compose'
import { useLocale } from './lang'
import { postcard, saveBlob } from './pictures'
import { cardNameLimit, publicCard, shareData, validCardName, type PublicCard } from './sharing'
import type { Mail } from './types'

interface Rendered {
  card: PublicCard
  image?: { src: string; file: File }
}

// Never leave an older image available for export while the user is removing
// a photo, editing a public name or hiding the budget.
function usePreview(card: PublicCard | undefined) {
  const [rendered, set] = useState<Rendered>()
  useEffect(() => {
    if (!card) return
    let live = true
    let src: string | undefined
    const timer = window.setTimeout(async () => {
      try {
        const blob = await postcard(card)
        if (!live) return
        const file = new File([blob], 'astra-christmas-card.png', { type: 'image/png' })
        src = URL.createObjectURL(file)
        set({ card, image: { src, file } })
      } catch { if (live) set({ card }) }
    }, 100)
    return () => {
      live = false
      window.clearTimeout(timer)
      if (src) URL.revokeObjectURL(src)
    }
  }, [card])
  return rendered?.card === card ? rendered : undefined
}

export function Poster({ mail }: { mail: Mail }) {
  const { t,lang } = useLocale()
  const [name, setName] = useState('')
  const [showPhoto, setPhoto] = useState(false)
  const [showBudget, setBudget] = useState(false)
  const [failed, setFailed] = useState<PublicCard>()
  const caption = useRef<HTMLTextAreaElement>(null)
  const fallback = useMemo(() => publicCard(mail,lang), [mail,lang])
  const card = useMemo(() => validCardName(name)
    ? publicCard(mail,lang,{ name, showPhoto, showBudget }) : undefined, [mail,lang,name,showPhoto,showBudget])
  const rendered = usePreview(card)
  const image = rendered?.image
  const data = card && image && shareData(card,image.file,navigator)
  const canUseName = mail.source === 'import' && validCardName(mail.title) && mail.title !== fallback.name
  async function share() {
    if (!data) return
    setFailed(undefined)
    try { await navigator.share(data) }
    catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) setFailed(card)
    }
  }
  return <section className="pad preview">
    <h2 id="screen-title">{t('poster')}</h2>
    <div className="card-layout">
      <div className="card-preview" aria-busy={!!card && !rendered}>
        {image && card ? <img src={image.src} alt={[card.heading,card.name,card.budget,t('posterQuestion')].filter(Boolean).join(' · ')} translate="no"/>
          : <p className="hint">{t(!card ? 'poster' : rendered ? 'errExport' : 'loading')}</p>}
      </div>
      <div className="card-controls">
        <p className="card-privacy"><LockKeyhole aria-hidden="true"/>{t('posterNotice')}</p>
        <div className="card-name-row">
          <label htmlFor="card-name">{t('cardName')}</label>
          {name ? <button type="button" className="text-btn" onClick={() => setName('')}><RotateCcw/>{t('cardReset')}</button>
            : canUseName && <button type="button" className="text-btn" onClick={() => setName(mail.title)}>{t('cardUseTitle')}</button>}
        </div>
        <input id="card-name" maxLength={cardNameLimit} value={name} placeholder={fallback.name} dir="auto"
          translate="no" autoComplete="off" spellCheck={false} aria-invalid={!card}
          aria-describedby={card ? 'card-check' : 'card-error'} onChange={e => setName(e.target.value)}/>
        {!card && <p role="alert" id="card-error" className="error">{t('cardNameError')}</p>}
        <div className="card-choices">
          {mail.photo && <label><input type="checkbox" id="card-photo" checked={showPhoto}
            onChange={e => setPhoto(e.target.checked)}/>{t('cardPhoto')}</label>}
          {mail.source !== 'first' && <label><input type="checkbox" id="card-budget" checked={showBudget}
            onChange={e => setBudget(e.target.checked)}/>{t('cardBudget')}</label>}
        </div>
        <p className="hint" id="card-check">{t('cardCheck')}</p>
        <label htmlFor="card-caption">{t('cardCaption')}</label>
        <textarea id="card-caption" ref={caption} spellCheck={false} className="notranslate" translate="no"
          readOnly value={card?.caption ?? ''} rows={4}/>
        <div className="form-actions">
          <button type="button" className={data ? 'secondary' : 'primary'} disabled={!image}
            onClick={() => image && saveBlob(image.file,image.file.name)}><Download/>{t('saveImage')}</button>
          {data && <button type="button" onClick={share} className="primary"><Share2/>{t(data.text ? 'systemShare' : 'cardShareImage')}</button>}
        </div>
        <CopyButton area={caption} text={card?.caption ?? ''} button={t('cardCopy')} className="text-btn center"/>
        {rendered && !image && <p className="error" role="alert">{t('errExport')}</p>}
        {card && failed === card && <p className="error" role="alert">{t('cardShareError')}</p>}
      </div>
    </div>
  </section>
}
