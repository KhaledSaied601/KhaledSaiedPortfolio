import { useEffect, useRef } from 'react'
import { PROFILE, PROJECTS, STATIONS, STATION_COUNT, ZONES, stationRef, zoneOf } from '../data/content'
import { Facts } from './Facts'
import { store, useStore, world } from '../lib/store'
import { scrollToStation } from '../lib/scroll'
import { openProject } from '../lib/nav'
import { IconGrid, IconExternal, IconSpark, IconMap } from './icons'
import { track } from '../lib/analytics'

const sm = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

function CardActions({ s }) {
  const grouped = useStore((x) => x.navGrouped)
  if (s.id === 'navis')
    return (
      <div className="sheet-actions">
        <button className="btn btn-solid ptr" onClick={() => { store.set({ navGrouped: !grouped }); track('demo', { project: 'navis' }) }}>
          {grouped ? 'Scatter them again' : 'Group the clashes'}
        </button>
        <button className="btn ptr" onClick={() => openProject(s.project)}>Open case study</button>
      </div>
    )
  if (s.id === 'contact')
    return (
      <div className="sheet-actions">
        <a className="btn btn-solid ptr" href={PROFILE.links.linkedin} target="_blank" rel="noopener noreferrer" onClick={() => track('contact', { via: 'linkedin' })}>LinkedIn</a>
        <a className="btn ptr" href={`mailto:${PROFILE.links.email}?subject=Hello%20Khaled`} onClick={() => track('contact', { via: 'email' })}>Email</a>
        {PROFILE.cv && <a className="btn ptr" href={PROFILE.cv} download onClick={() => track('cv-download')}>Download CV</a>}
        <a className="btn ptr" href={PROFILE.links.github} target="_blank" rel="noopener noreferrer">GitHub</a>
      </div>
    )
  if (s.id === 'web')
    return (
      <div className="sheet-actions">
        {['galaxy', 'house', 'shop'].map((k, i) => {
          const w = [
            { id: 'galaxy', title: 'Galaxy', url: 'https://khaledsaied601.github.io/Galaxy/' },
            { id: 'house', title: 'Haunted house', url: 'https://khaledsaied601.github.io/Hunted-House/' },
            { id: 'shop', title: 'E-commerce', url: 'https://khaledsaied601.github.io/Ecommerce' },
          ][i]
          return (
            <a key={k} className="btn ptr" href={w.url} target="_blank" rel="noopener noreferrer">
              {w.title} <IconExternal width={15} height={15} />
            </a>
          )
        })}
      </div>
    )
  if (s.project)
    return (
      <div className="sheet-actions">
        <button className="btn btn-solid ptr" onClick={() => openProject(s.project)}>
          Open case study
        </button>
      </div>
    )
  return null
}

export function Overlay() {
  const station = useStore((x) => x.station)
  const blocked = useStore((x) => !!x.project || !!x.viewer || !!x.lightbox || x.tour || x.map)
  const refs = useRef([])
  const zoneTitle = useRef()

  // Cross-fade the sheets in sync with the camera (direct DOM writes, no React re-render)
  useEffect(() => {
    let raf
    // zone boundaries: station indices where a new zone starts (the title shows halfway through that flight)
    const bounds = STATIONS.map((s, i) => (i > 0 && STATIONS[i - 1].zone !== s.zone ? i : -1)).filter((i) => i > 0)
    let shownZone = null
    const loop = () => {
      const t = world.tCam
      // ── zone chapter title: fades in while flying into a new zone, gone before the camera parks ──
      const el = zoneTitle.current
      if (el) {
        let best = null
        let bd = 9
        for (const b of bounds) {
          const d = Math.abs(t - (b - 0.5))
          if (d < bd) (bd = d), (best = b)
        }
        const o = best != null ? 1 - sm(0.22, 0.42, bd) : 0
        if (best != null && o > 0.01 && shownZone !== STATIONS[best].zone) {
          const z = zoneOf(STATIONS[best])
          shownZone = z.id
          el.style.setProperty('--zc', z.color)
          el.querySelector('.zt-letter').textContent = z.id
          el.querySelector('.zt-name').textContent = z.title
        }
        el.style.opacity = o.toFixed(3)
        el.style.setProperty('--zp', o.toFixed(3)) // drives the line and the slight rise
        el.style.visibility = o < 0.01 ? 'hidden' : 'visible'
      }
      for (let i = 0; i < STATION_COUNT; i++) {
        const el = refs.current[i]
        if (!el) continue
        const d = t - i
        const o = 1 - sm(0.2, 0.46, Math.abs(d))
        el.style.opacity = o.toFixed(3)
        el.style.setProperty('--dy', `${(-d * 34).toFixed(1)}px`)
        el.style.visibility = o < 0.01 ? 'hidden' : 'visible'
        el.style.pointerEvents = o > 0.6 ? 'auto' : 'none'
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  // Keyboard: arrows / page keys / space step through the stations
  useEffect(() => {
    const onKey = (e) => {
      if (blocked || e.altKey || e.ctrlKey || e.metaKey) return
      const tag = (e.target && e.target.tagName) || ''
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return
      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault()
        store.set({ map: true })
        return
      }
      const cur = Math.round(world.t)
      let to = null
      if (['ArrowDown', 'PageDown', 'ArrowRight'].includes(e.key) || (e.key === ' ' && !e.shiftKey)) to = cur + 1
      else if (['ArrowUp', 'PageUp', 'ArrowLeft'].includes(e.key) || (e.key === ' ' && e.shiftKey)) to = cur - 1
      else if (e.key === 'Home') to = 0
      else if (e.key === 'End') to = STATION_COUNT - 1
      if (to === null) return
      e.preventDefault()
      scrollToStation(Math.min(STATION_COUNT - 1, Math.max(0, to)))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [blocked])

  return (
    <div className="overlay" inert={blocked ? '' : undefined}>
      <header className="hdr">
        <button className="wordmark ptr" onClick={() => scrollToStation(0)} aria-label="Back to the start">
          {PROFILE.name}
          <small>{PROFILE.role}</small>
        </button>
        <div className="hdr-actions ptr">
          <button className="btn hdr-icon" aria-label="Site plan (M)" onClick={() => store.set({ map: true })}>
            <IconMap width={16} height={16} /> <span className="lbl">Site plan</span>
          </button>
          <button className="btn hdr-icon" aria-label="Quick tour" onClick={() => store.set({ tour: true })}>
            <IconSpark width={16} height={16} /> <span className="lbl">Quick tour</span>
          </button>
          <button className="btn hdr-icon" aria-label="Classic view" onClick={() => store.set({ classic: true })}>
            <IconGrid width={16} height={16} /> <span className="lbl">Classic view</span>
          </button>
          <button className="btn btn-solid" onClick={() => scrollToStation(STATION_COUNT - 1)}>
            Contact
          </button>
        </div>
      </header>

      {STATIONS.map((s, i) => {
        const active = station === i
        if (i === 0)
          return (
            <section key={s.id} ref={(el) => (refs.current[i] = el)} className="hero-block" aria-hidden={!active} aria-label="Introduction">
              <h1 className="hero-name">{s.title}</h1>
              <p className="hero-role">{s.subtitle}</p>
              <p className="hero-intro">{s.text}</p>
              <div className="hero-actions">
                <button className="btn btn-solid ptr" onClick={() => scrollToStation(1)}>Start the walk</button>
                <button className="btn ptr" onClick={() => scrollToStation(STATION_COUNT - 1)}>Contact me</button>
              </div>
            </section>
          )
        return (
          <article key={s.id} ref={(el) => (refs.current[i] = el)} className="card" data-side={s.side} aria-hidden={!active} aria-label={s.title}>
            <div className="sheet-head">
              <span className="zone-tag" style={{ '--zc': zoneOf(s).color }}>
                {/* zone letter + the most specific label (the sub-group if it adds something, else the zone name) */}
                <b>{s.zone}</b> {s.chapter && s.chapter !== zoneOf(s).title && !s.title.startsWith(s.chapter) ? s.chapter : zoneOf(s).title}
              </span>
              <span>Sheet {stationRef(i)}</span>
            </div>
            <div className="sheet-body">
              <h2 className="sheet-title">{s.title}</h2>
              {(s.paras || [s.text]).map((t, k) => (
                <p key={k} className="sheet-text">{t}</p>
              ))}
              {s.project && <Facts items={PROJECTS[s.project]?.facts} compact />}
              {s.demo && <p className="sheet-demo">{s.demo}</p>}
            </div>
            <CardActions s={s} />
          </article>
        )
      })}

      {/* zone chapter title (text filled in by the loop above) */}
      <div className="zone-title" ref={zoneTitle} aria-hidden="true">
        <span className="zt-letter" />
        <span className="zt-kicker">Zone</span>
        <span className="zt-name" />
        <i className="zt-line" />
      </div>

      <nav className="rail ptr" aria-label="Walk through the portfolio">
        {ZONES.map((z) => {
          const items = STATIONS.map((s, i) => ({ s, i })).filter((x) => x.s.zone === z.id)
          if (!items.length) return null
          const here = STATIONS[station] && STATIONS[station].zone === z.id
          return (
            <div key={z.id} className="rail-zone" data-here={here} style={{ '--zc': z.color }}>
              <span className="rail-zone-id" title={z.title}>{z.id}</span>
              <ol>
                {items.map(({ s, i }) => (
                  <li key={s.id}>
                    <button className="bubble" aria-current={station === i} aria-label={`Go to ${stationRef(i)}: ${s.title}`} onClick={() => scrollToStation(i)}>
                      {stationRef(i).slice(1)}
                      <span className="tip"><b>{stationRef(i)}</b> {s.title}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          )
        })}
      </nav>

      {station === 0 && (
        <div className="hint" aria-hidden="true">
          <span>Scroll to start the walk</span>
          <i />
        </div>
      )}
    </div>
  )
}
