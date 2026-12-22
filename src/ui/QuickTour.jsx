import { useEffect } from 'react'
import { PROFILE, PROJECTS, QUICK_TOUR } from '../data/content'
import { store, useStore } from '../lib/store'
import { openProject } from '../lib/nav'
import { track } from '../lib/analytics'
import { scrollToStation } from '../lib/scroll'
import { AppCard, iconFor } from './AppCard'
import { IconClose, IconCube } from './icons'

// A 30-second path for visitors in a hurry: who, what, three best projects, contact.
export function QuickTour() {
  const open = useStore((s) => s.tour)
  const classic = useStore((s) => s.classic)
  useEffect(() => {
    if (!open) return
    track('quick-tour')
    const onKey = (e) => e.key === 'Escape' && store.set({ tour: false })
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])
  return (
    <>
      <div className="scrim tour-scrim" data-open={open} onClick={() => store.set({ tour: false })} aria-hidden="true" />
      <section className="tour" data-open={open} role="dialog" aria-modal="true" aria-label="Quick tour" data-lenis-prevent inert={open ? undefined : ''}>
        <header className="tour-head">
          <div>
            <h2>{PROFILE.name}</h2>
            <p className="tour-role">{PROFILE.role}</p>
            <p className="tour-intro">{PROFILE.intro}</p>
          </div>
          <button className="btn btn-icon" onClick={() => store.set({ tour: false })} aria-label="Close quick tour"><IconClose /></button>
        </header>
        <p className="tour-label">Three projects to start with</p>
        <div className="tour-grid">
          {QUICK_TOUR.map((id, i) => {
            const p = PROJECTS[id]
            return (
              <AppCard key={id} as="button" i={i} reveal={false} media={p.cover} badge={p.kind} icon={iconFor(p.kind)} title={p.title} sub={p.kind} onClick={() => openProject(id)} />
            )
          })}
        </div>
        <div className="tour-foot">
          <a className="btn btn-solid" href={PROFILE.links.linkedin} target="_blank" rel="noopener noreferrer" onClick={() => track('contact', { via: 'linkedin' })}>LinkedIn</a>
          <a className="btn" href={`mailto:${PROFILE.links.email}`} onClick={() => track('contact', { via: 'email' })}>{PROFILE.links.email}</a>
          {PROFILE.cv && (
            <a className="btn" href={PROFILE.cv} download onClick={() => track('cv-download')}>Download CV</a>
          )}
          {!classic && (
            <button className="btn" onClick={() => { store.set({ tour: false }); scrollToStation(0) }}>
              <IconCube width={16} height={16} /> Build the tower
            </button>
          )}
        </div>
      </section>
    </>
  )
}
