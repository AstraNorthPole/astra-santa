import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { ArrowUpRight, BookOpen, ChevronDown, ChevronRight, Feather, Globe2, Mail, MailPlus, Music2, Volume2 } from 'lucide-react'
import { languageCodes, languages, useLocale, type Lang } from './lang'
import { useMusic } from './music'

export function Star({ className = '' }: { className?: string }) {
  return <svg aria-hidden="true" viewBox="0 0 32 32" className={'star ' + className}>
    <path fill="currentColor" d="m16 0 1.6 11 6-2.6-3.1 5.5L32 16l-11.5 1.7 3.1 5.9-6-3.1L16 32l-1.8-11.5-5.8 3.1 2.8-5.9L0 16l11.2-2.1-2.8-5.5 5.8 2.6Z" />
  </svg>
}

export function Insignia() {
  return <svg aria-hidden="true" className="insignia" viewBox="0 0 80 54" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round" strokeLinecap="round">
    <path d="M23 21H2Q4 28 13 28H23M9 28q2 6 10 6h4m-8 0q2 5 8 5M57 21h21q-2 7-11 7H57m14 0q-2 6-10 6h-4m8 0q-2 5-8 5"/>
    <rect x="23" y="19" width="34" height="24" rx="2.4"/>
    <path d="m24 21 14 11q2 1.5 4 0l14-11M25 41l11-10m19 10L44 31M34 48q6-1 12 0M29 14l-2-3m24 3 2-3"/>
    <path d="m40 1 1.8 6.5L48 9l-6.2 1.5L40 17l-1.8-6.5L32 9l6.2-1.5Z" fill="currentColor" stroke="none"/>
  </svg>
}

export function Divider() {
  return <div className="divider" aria-hidden="true"><i/><Star/><i/></div>
}

function Snow() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    let width = 0, height = 0, frame = 0, last = 0
    const flakes = Array.from({ length: 110 }, () => ({
      x: Math.random(), y: Math.random(), phase: Math.random() * 6.28,
      depth: Math.random() ** 2, speed: Math.random() * 10 + 12,
    }))
    function resize() {
      const scale = Math.min(window.devicePixelRatio, 1.6)
      width = canvas.clientWidth
      height = canvas.clientHeight
      canvas.width = Math.round(width * scale)
      canvas.height = Math.round(height * scale)
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
    }
    const paint = (time: number) => {
      frame = requestAnimationFrame(paint)
      if (time - last < 1000 / 30 || !height) return
      const dt = Math.min((time - last) / 1000, 0.06)
      last = time
      ctx.clearRect(0, 0, width, height)
      ctx.fillStyle = '#fffefa'
      for (let i = 0; i < (width < 700 ? 40 : flakes.length); i++) {
        const f = flakes[i]
        f.y = (f.y + dt * (f.speed + 20 * f.depth) / height) % 1
        f.x = (1 + f.x + dt * (6 * Math.sin(time / 2500 + f.phase) - 4) / width) % 1
        const radius = .55 + f.depth * 1.9
        ctx.globalAlpha = (.23 + .35 * Math.sin(f.phase + time / 3000) ** 2) * (1 - f.depth * .44)
        ctx.beginPath()
        ctx.arc(f.x * width, f.y * height, radius, 0, 2 * Math.PI)
        ctx.fill()
      }
    }
    function motion() {
      cancelAnimationFrame(frame)
      ctx.clearRect(0, 0, width, height)
      if (!reduce.matches && !document.hidden) frame = requestAnimationFrame(paint)
    }
    resize()
    motion()
    window.addEventListener('resize', resize)
    reduce.addEventListener('change', motion)
    document.addEventListener('visibilitychange', motion)
    return () => {
      window.removeEventListener('resize', resize)
      reduce.removeEventListener('change', motion)
      document.removeEventListener('visibilitychange', motion)
      cancelAnimationFrame(frame)
    }
  }, [])
  return <canvas ref={ref} aria-hidden="true" className="snow"/>
}

type SceneProps = {
  unread: number
  open: (screen: 'write' | 'inbox' | 'guide' | 'import' | 'studio') => void
  first: () => void
  overlay: boolean
  quiet: boolean
  setLang: (code: Lang) => void
}

export function Scene({ unread, open, first, overlay, quiet, setLang }: SceneProps) {
  const { lang, t } = useLocale()
  const { active, toggle, unavailable } = useMusic(quiet)
  const [motion, setMotion] = useState(true)
  return <main className="scene" inert={overlay} aria-hidden={overlay || undefined}>
    <picture className="landscape">
      <source media="(max-aspect-ratio: 5/6)" srcSet="./art/mobile.webp" />
      <img src="./art/hero.webp" alt="" fetchPriority="high" />
    </picture>
    <div className="shade"/>
    {motion && !overlay && <Snow/>}
    <header className="top">
      <div className="brand">
        <Insignia/>
        <span>{t('brand')}<small>{t('brandSmall')}</small></span>
      </div>
      <nav aria-label={t('brand')}>
        <button className="nav-guide" onClick={() => open('guide')} aria-label={t('guide')}><BookOpen/><span>{t('guide')}</span></button>
        <button className="nav-box" onClick={() => open('inbox')} aria-label={t('inbox') + (unread ? ' · ' + t('unopened', unread) : '')}>
          <Mail/><span>{t('inbox')}</span>{unread > 0 && <b>{unread}</b>}
        </button>
        <label className="languages" translate="no">
          <Globe2/><span>{lang.toUpperCase()}</span><ChevronDown/>
          <select aria-label={t('language')} value={lang} onChange={e => setLang(e.target.value as Lang)}>
            {languageCodes.map(id => <option key={id} value={id} lang={id}>{languages[id]}</option>)}
          </select>
        </label>
        <span className="v-line" />
        <button className={'round music' + (active ? ' playing' : '')} aria-label={t(active ? 'soundOff' : 'soundOn')}
          aria-pressed={active} onClick={toggle} title={t(active ? 'soundOff' : 'soundOn')}>
          {active ? <Volume2/> : <Music2/>}
        </button>
        {unavailable && <span role="status" className="sound-error">{t('soundFail')}</span>}
      </nav>
    </header>
    <section className="hero">
      <div className="hero-content">
        <h1 aria-label={t('title')}>
          <span className="hero-name">
            <span className="script">{t('titleTop')}</span><span className="de">{t('possessive')}</span>
            <Star className="twinkle1"/><Star className="twinkle2"/><Star className="twinkle3"/>
          </span>
          <span className="gift-title">{t('titleBottom')}</span>
        </h1>
        <Divider/>
        <p>{t('teaser1')}<br/>{t('teaser2')}</p>
        <button className="write-btn" onClick={() => open('write')}>
          <Star/><Feather className="quill"/>{t('primary')}<Star/>
        </button>
        <button className="import-btn" onClick={() => open('import')}>
          <MailPlus/> {t('import')} <ChevronRight/>
        </button>
      </div>
    </section>
    <footer className="bottom">
      <button className="story" onClick={first}>
        <span translate="no" className="story-number">Nº 000001</span><i/> {t('first')} <ArrowUpRight/>
      </button>
      <div className="bottom-controls">
        <button className="for-ai" onClick={() => open('studio')}>{t('forAI')} <ArrowUpRight/></button>
        <button className="weather" title={t(motion ? 'snowPause' : 'snowPlay')} aria-label={t(motion ? 'snowPause' : 'snowPlay')} aria-pressed={motion} onClick={() => setMotion(!motion)}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true">
          {[0, 60, 120].map(angle => <path key={angle} transform={'rotate(' + angle + ' 12 12)'} d="M12 2v20M9 4l3 3 3-3M9 20l3-3 3 3"/>)}
        </svg>
        <span>{t(motion ? 'snow' : 'noSnow')}</span>
        </button>
      </div>
    </footer>
  </main>
}

export function Starlight() {
  return <div aria-hidden="true" className="starlight">
    {Array.from({ length: 32 }, (_, i) => <i key={i} style={{'--index': i} as CSSProperties}><Star/></i>)}
  </div>
}
