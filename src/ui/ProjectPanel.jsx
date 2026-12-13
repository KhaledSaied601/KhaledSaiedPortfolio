import { useEffect, useRef, useState } from 'react'
import { PROJECTS } from '../data/content'
import { closeProject } from '../lib/nav'
import { pauseScroll, resumeScroll } from '../lib/scroll'
import { store, useStore } from '../lib/store'
import { Slider } from './Slider'
import { IconClose } from './icons'
import { Facts } from './Facts'
import { track } from '../lib/analytics'

export function ProjectPanel() {
  const id = useStore((s) => s.project)
  const classic = useStore((s) => s.classic)
  const [shown, setShown] = useState(null)
  const [copied, setCopied] = useState(false)
  const closeBtn = useRef()
  const scroller = useRef()
  const open = !!id

  useEffect(() => {
    if (id) setShown(id)
  }, [id])

  useEffect(() => {
    if (!open) return
    const prevFocus = document.activeElement
    pauseScroll()
    if (classic) document.documentElement.style.overflow = 'hidden'
    const toTop = () => scroller.current && scroller.current.scrollTo({ top: 0, behavior: 'instant' })
    toTop()
    const raf = requestAnimationFrame(() => requestAnimationFrame(toTop))
    const late = setTimeout(toTop, 350)
    const t = setTimeout(() => closeBtn.current && closeBtn.current.focus({ preventScroll: true }), 120)
    const onKey = (e) => {
      if (e.key === 'Escape' && !store.get().lightbox && !store.get().viewer) closeProject()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(t)
      clearTimeout(late)
      cancelAnimationFrame(raf)
      window.removeEventListener('keydown', onKey)
      resumeScroll()
      document.documentElement.style.overflow = ''
      prevFocus && prevFocus.focus && prevFocus.focus({ preventScroll: true })
    }
  }, [open, classic, shown])

  const p = shown ? PROJECTS[shown] : null
  return (
    <>
      <div className="scrim" data-open={open} onClick={closeProject} aria-hidden="true" />
      <aside className="panel" data-open={open} role="dialog" aria-modal="true" aria-label={p ? p.title : 'Case study'} inert={open ? undefined : ''}>
        {p && (
          <>
            <div className="panel-head" style={{ gap: 10 }}>
              <span>{p.kind}</span>
              {!window.__INLINE__ && (
                <button
                  className="btn"
                  onClick={() => {
                    const link = new URL(`p/${shown}/`, window.location.href.split('#')[0]).href
                    navigator.clipboard && navigator.clipboard.writeText(link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); track('copy-link', { project: shown }) })
                  }}
                >
                  {copied ? 'Link copied' : 'Copy share link'}
                </button>
              )}
              <button ref={closeBtn} className="btn btn-icon" onClick={closeProject} aria-label="Close case study">
                <IconClose />
              </button>
            </div>
            <div className="panel-scroll" ref={scroller} data-lenis-prevent>
              <div className="panel-hero">
                <div>
                  <h1 className="panel-title">{p.title}</h1>
                  <Facts items={p.facts} />
                  <p className="role-label">{p.roleLabel || 'My role'}</p>
                  <p className="panel-role">{p.role}</p>
                </div>
                <div className="cover">
                  <img src={p.cover} alt={p.title} decoding="async" />
                </div>
              </div>
              {p.sections.map((sec, i) => (
                <section className="psec" key={`${shown}-${i}`}>
                  <h2>{sec.title}</h2>
                  {sec.subtitle && <p className="sub">{sec.subtitle}</p>}
                  {sec.text && <p className="body">{sec.text}</p>}
                  {sec.gallery && <Slider items={sec.gallery} kind="image" label={sec.title} />}
                  {sec.families && <Slider items={sec.families} kind="family" label={sec.title} />}
                  {sec.videos && <Slider items={sec.videos} kind="video" label={sec.title} />}
                </section>
              ))}
            </div>
          </>
        )}
      </aside>
    </>
  )
}
