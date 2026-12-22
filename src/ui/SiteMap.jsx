import { useEffect, useRef } from 'react'
import { PROFILE, STATIONS, ZONES } from '../data/content'
import { store, useStore } from '../lib/store'
import { scrollToStation, pauseScroll, resumeScroll } from '../lib/scroll'
import { IconClose } from './icons'
import { track } from '../lib/analytics'

// where each stop is in the tower
const FLOOR_IDS = STATIONS.filter((s) => s.project).map((s) => s.id)
const placeOf = (s) => (s.project ? `Floor ${FLOOR_IDS.indexOf(s.id) + 1}` : { hero: 'Drawing', about: 'Lobby' }[s.id] || 'Roof')

// "Site plan": every zone of the site as a column on a drawing sheet. Click a cell to go there.
// Opens from the header button or the M key; closes with Esc, M, the close button or a click outside.
export function SiteMap() {
  const open = useStore((s) => s.map)
  const station = useStore((s) => s.station)
  const closeBtn = useRef()

  useEffect(() => {
    if (!open) return
    pauseScroll()
    const prev = document.activeElement
    const t = setTimeout(() => closeBtn.current && closeBtn.current.focus({ preventScroll: true }), 80)
    const onKey = (e) => {
      if (e.key === 'Escape' || e.key === 'm' || e.key === 'M') {
        e.preventDefault()
        store.set({ map: false })
      }
    }
    window.addEventListener('keydown', onKey)
    track('site-map')
    return () => {
      clearTimeout(t)
      window.removeEventListener('keydown', onKey)
      resumeScroll()
      prev && prev.focus && prev.focus({ preventScroll: true })
    }
  }, [open])

  const go = (i) => {
    store.set({ map: false })
    // let the sheet close and scrolling resume before flying to the station
    setTimeout(() => scrollToStation(i), 60)
  }

  return (
    <>
      <div className="scrim" data-open={open} onClick={() => store.set({ map: false })} aria-hidden="true" />
      <section className="sitemap" data-open={open} role="dialog" aria-modal="true" aria-label="Site plan" data-lenis-prevent inert={open ? undefined : ''}>
        <header className="sm-head">
          <div>
            <p className="sm-kicker">Site plan</p>
            <h2 className="sm-title">Pick a floor</h2>
          </div>
          <button ref={closeBtn} className="btn btn-icon" onClick={() => store.set({ map: false })} aria-label="Close site plan">
            <IconClose />
          </button>
        </header>

        <div className="sm-grid">
          {ZONES.map((z) => {
            const items = STATIONS.map((s, i) => ({ s, i })).filter((x) => x.s.zone === z.id)
            if (!items.length) return null
            return (
              <div key={z.id} className="sm-zone" style={{ '--zc': z.color }}>
                <div className="sm-zone-head">
                  <span className="sm-zone-id">{z.id}</span>
                  <span className="sm-zone-name">{z.title}</span>
                </div>
                <ol>
                  {items.map(({ s, i }) => (
                    <li key={s.id}>
                      <button className="sm-cell" aria-current={station === i} onClick={() => go(i)}>
                        <span className="sm-ref">{placeOf(s)}</span>
                        <span className="sm-cell-title">{s.title}</span>
                        {s.chapter && s.chapter !== z.title && !s.title.startsWith(s.chapter) && <span className="sm-cell-sub">{s.chapter}</span>}
                        {station === i && <span className="sm-here">You are here</span>}
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
            )
          })}
        </div>

        {/* drawing title block */}
        <footer className="sm-block">
          <span><b>Project</b>{PROFILE.name} · portfolio</span>
          <span><b>Drawing</b>Site plan · {FLOOR_IDS.length} project floors</span>
          <span><b>Key</b>M to open / close</span>
        </footer>
      </section>
    </>
  )
}
