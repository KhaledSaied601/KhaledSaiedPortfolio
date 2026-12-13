import { useEffect, useRef, useState } from 'react'
import { store } from '../lib/store'
import { youtubeUrl, linkedinUrl } from '../data/content'
import { publicUrl } from '../lib/assets'
import { VideoFrame } from './Video'
import { IconCube, IconExternal, IconNext, IconPrev } from './icons'

// A swipeable "coverflow" slider for case-study media (images, 3D families, videos).
export function Slider({ items, kind = 'image', label }) {
  const [i, setI] = useState(0)
  const n = items.length
  const drag = useRef({ x: 0, moved: false, down: false })
  const thumbs = useRef()
  const go = (d) => setI((v) => Math.min(n - 1, Math.max(0, v + d)))
  const it = items[i] || items[0] // safety: never read past the end if the item list changes under us

  // keep the active thumbnail centred by scrolling ONLY the thumbnail strip, sideways.
  // (scrollIntoView would also scroll the whole case-study sheet down to the strip.)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const c = thumbs.current
    const t = c && c.children[i]
    if (c && t) c.scrollTo({ left: t.offsetLeft - c.clientWidth / 2 + t.clientWidth / 2, behavior: 'smooth' })
  }, [i])

  const onKey = (e) => {
    if (e.key === 'ArrowRight') (e.preventDefault(), go(1))
    else if (e.key === 'ArrowLeft') (e.preventDefault(), go(-1))
  }
  const down = (e) => (drag.current = { x: e.clientX, moved: false, down: true })
  const move = (e) => {
    if (drag.current.down && Math.abs(e.clientX - drag.current.x) > 8) drag.current.moved = true
  }
  const up = (e) => {
    if (!drag.current.down) return
    const dx = e.clientX - drag.current.x
    drag.current.down = false
    if (Math.abs(dx) > 48) go(dx < 0 ? 1 : -1)
  }
  const tilt = (e) => {
    const c = e.currentTarget
    const r = c.getBoundingClientRect()
    c.style.setProperty('--tx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3))
    c.style.setProperty('--ty', ((e.clientY - r.top) / r.height - 0.5).toFixed(3))
  }
  const untilt = (e) => {
    e.currentTarget.style.setProperty('--tx', 0)
    e.currentTarget.style.setProperty('--ty', 0)
  }
  const open3D = (m) => store.set({ viewer: { file: m.model, url: publicUrl(m.model), title: m.caption } })
  const enlarge = (k) => store.set({ lightbox: { items: items.map((x) => ({ src: x.src, caption: x.caption })), index: k } })
  const title = it.caption || it.title

  return (
    <div className="slider" data-kind={kind} role="group" aria-roledescription="carousel" aria-label={label}>
      <div className="sl-stage" tabIndex={0} onKeyDown={onKey} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up}>
        {items.map((m, k) => {
          const off = k - i
          const a = Math.abs(off)
          const active = off === 0
          return (
            <div key={k} className="sl-slide" data-active={active} data-far={a > 2} style={{ '--o': off, '--a': Math.min(a, 3) }} aria-hidden={!active} inert={active ? undefined : ''}
              onClick={() => { if (!drag.current.moved && !active) setI(k) }}>
              <div className="sl-card" onPointerMove={active ? tilt : undefined} onPointerLeave={active ? untilt : undefined}>
                {kind === 'video' ? (
                  <VideoFrame v={m} live={active} />
                ) : (
                  <>
                    <img src={m.src} alt={active ? m.caption : ''} loading="lazy" decoding="async" draggable="false" />
                    <div className="sl-shine" />
                    {active && kind === 'image' && (
                      <button className="sl-zoom" onClick={() => !drag.current.moved && enlarge(k)} aria-label={`Enlarge: ${m.caption}`}>Enlarge</button>
                    )}
                    {active && m.model && (
                      <button className="btn btn-solid sl-3d" onClick={() => open3D(m)}>
                        <IconCube width={16} height={16} /> View in 3D
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {n > 1 && (
        <>
          <button className="btn btn-icon sl-nav prev" onClick={() => go(-1)} disabled={i === 0} aria-label="Previous"><IconPrev /></button>
          <button className="btn btn-icon sl-nav next" onClick={() => go(1)} disabled={i === n - 1} aria-label="Next"><IconNext /></button>
        </>
      )}

      <div className="sl-meta" aria-live="polite">
        {title ? <div className="sl-title" key={i}>{title}</div> : <span />}
        <div className="sl-count">
          {kind === 'video' && (
            <a href={it.type === 'youtube' ? youtubeUrl(it.id) : linkedinUrl(it.urn)} target="_blank" rel="noopener noreferrer" className="sl-link">
              {it.type === 'youtube' ? 'YouTube' : 'LinkedIn'} <IconExternal width={14} height={14} />
            </a>
          )}
          <span>{String(i + 1).padStart(2, '0')} / {String(n).padStart(2, '0')}</span>
        </div>
      </div>
      <div className="sl-progress"><i style={{ width: `${((i + 1) / n) * 100}%` }} /></div>

      {n > 1 && (
        <div className="sl-thumbs" ref={thumbs}>
          {items.map((m, k) => (
            <button key={k} className="sl-thumb" data-active={k === i} onClick={() => setI(k)} aria-label={`Show ${m.caption || m.title}`}>
              {kind === 'video' ? <span>{k + 1}</span> : <img src={m.src} alt="" loading="lazy" decoding="async" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
