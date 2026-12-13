import { useEffect, useRef } from 'react'
import { PROFILE, PROJECTS, STATIONS, WEB_PROJECTS } from '../data/content'
import { store } from '../lib/store'
import { openProject } from '../lib/nav'
import { IconCube, IconExternal, IconGlobe } from './icons'
import { AppCard, iconFor } from './AppCard'
import { track } from '../lib/analytics'

const TOOLS = ['Revit', 'Tekla Structures', 'Navisworks', 'Grasshopper', 'Rhino', 'Karamba3D', 'Galapagos', 'Kangaroo', 'BIM 360', 'C#', 'Three.js', 'React']

const GROUPS = [
  // same zones as the 3D walk (see ZONES in data/content.js)
  { id: 'bim', title: 'B · Projects: Coordination', ids: ['exit10', 'marina', 'airport'] },
  { id: 'freelance', title: 'B · Projects: Freelance', ids: ['qiddiya', 'zood', 'cma'] },
  { id: 'interop', title: 'C · Computational design: Interoperability', ids: ['drawings', 'titan'] },
  { id: 'code', title: 'C · Computational design: Grasshopper', ids: ['grasshopper'] },
  { id: 'tools', title: 'D · Coordination tools', ids: ['navis'] },
]

function useReveal(root) {
  useEffect(() => {
    const els = root.current.querySelectorAll('.rv')
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && (e.target.classList.add('in'), io.unobserve(e.target))),
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [root])
}

export function ClassicView({ canExit3D }) {
  const root = useRef()
  useReveal(root)
  useEffect(() => {
    window.scrollTo(0, 0)
    const el = root.current
    const move = (e) => {
      el.style.setProperty('--cx', `${e.clientX}px`)
      el.style.setProperty('--cy', `${e.clientY}px`)
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [])
  const go = (id) => (e) => (e.preventDefault(), document.getElementById(id).scrollIntoView({ behavior: 'smooth' }))
  const links = [['about', 'About'], ['work', 'Work'], ['web', 'Web'], ['contact', 'Contact']]

  return (
    <div className="cl ios-root" ref={root}>
      <div className="cl-bg" aria-hidden="true">
        <i className="blob b1" /><i className="blob b2" /><i className="blob b3" />
        <i className="stars s1" /><i className="stars s2" />
        <i className="grid" />
      </div>
      <div className="cl-glow" aria-hidden="true" />

      <header className="cl-nav">
        <a className="cl-brand" href="#top" onClick={(e) => (e.preventDefault(), window.scrollTo({ top: 0, behavior: 'smooth' }))}>{PROFILE.name}</a>
        <nav aria-label="Sections">
          {links.map(([id, label]) => (
            <a key={id} href={`#${id}`} onClick={go(id)}>{label}</a>
          ))}
        </nav>
        {canExit3D && (
          <button className="btn btn-solid shine" onClick={() => store.set({ classic: false })}>
            <IconCube width={16} height={16} /> <span><span className="long">Enter the </span>3D walk</span>
          </button>
        )}
      </header>

      <main id="top">
        <section className="cl-hero">
          <p className="cl-pill rv">Civil Engineering, Ain Shams University</p>
          <h1 className="cl-name rv" style={{ '--d': '80ms' }}>{PROFILE.name}</h1>
          <p className="cl-role rv" style={{ '--d': '160ms' }}>{PROFILE.role}</p>
          <p className="cl-intro rv" style={{ '--d': '240ms' }}>{PROFILE.intro}</p>
          <div className="cl-stack" aria-hidden="true">
            {[PROJECTS.exit10.cover, PROJECTS.airport.cover, PROJECTS.qiddiya.cover].map((src, i) => (
              <img key={i} src={src} alt="" style={{ '--i': i }} decoding="async" />
            ))}
          </div>
          <div className="cl-actions rv" style={{ '--d': '320ms' }}>
            <a className="btn btn-solid shine" href="#work" onClick={go('work')}>See the work</a>
            <a className="btn shine" href={PROFILE.links.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn <IconExternal width={15} height={15} /></a>
          </div>
        </section>

        <div className="cl-marquee" aria-label="Tools I work with">
          <div className="track">
            {[...TOOLS, ...TOOLS].map((t, i) => (
              <span key={i} aria-hidden={i >= TOOLS.length}>{t}</span>
            ))}
          </div>
        </div>

        <section id="about" className="cl-sec">
          <h2 className="cl-h rv">About</h2>
          <div className="cl-about">
            <div className="cl-widget rv">
              {PROFILE.about.map((t, i) => (
                <p key={i}>{t}</p>
              ))}
            </div>
            <ol className="cl-timeline">
              {PROFILE.timeline.map((t, i) => (
                <li key={i} className="rv" style={{ '--d': `${i * 110}ms` }}>
                  <span className="when">{t.when}</span>
                  <strong>{t.title}</strong>
                  <em>{t.detail}</em>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="work" className="cl-sec">
          <h2 className="cl-h rv">Work</h2>
          {GROUPS.map((g) => (
            <div key={g.id} className="cl-group">
              <h3 className="cl-gh rv">{g.title}</h3>
              <div className="cl-grid">
                {g.ids.map((id, i) => {
                  const p = PROJECTS[id]
                  return (
                    <AppCard key={id} as="button" i={i} onClick={() => openProject(id)}
                      media={p.cover} badge={p.kind} icon={iconFor(p.kind)}
                      title={p.title} sub={p.kind} />
                  )
                })}
              </div>
            </div>
          ))}
        </section>

        <section id="web" className="cl-sec">
          <h2 className="cl-h rv">Web projects</h2>
          <div className="cl-grid">
            {WEB_PROJECTS.map((w, i) => (
              <AppCard key={w.id} as="a" i={i} href={w.url} target="_blank" rel="noopener noreferrer"
                media={w.image} badge="Live project" icon={IconGlobe}
                title={w.title} sub={`Built with ${w.tech}`} />
            ))}
          </div>
        </section>

        <section id="contact" className="cl-sec">
          <div className="cl-contact rv">
            <h2 className="cl-big">Let’s keep in touch</h2>
            <p>Send me a message on LinkedIn or by email.</p>
            <div className="cl-actions">
              <a className="btn btn-solid shine" href={PROFILE.links.linkedin} target="_blank" rel="noopener noreferrer" onClick={() => track('contact', { via: 'linkedin' })}>LinkedIn</a>
              <a className="btn shine" href={`mailto:${PROFILE.links.email}`} onClick={() => track('contact', { via: 'email' })}>{PROFILE.links.email}</a>
              {PROFILE.cv && <a className="btn shine" href={PROFILE.cv} download onClick={() => track('cv-download')}>Download CV</a>}
              <a className="btn shine" href={PROFILE.links.github} target="_blank" rel="noopener noreferrer">GitHub</a>
            </div>
          </div>
        </section>
      </main>
      <footer className="cl-foot">© {new Date().getFullYear()} {PROFILE.name}</footer>

      <nav className="cl-dock" aria-label="Quick navigation">
        {links.map(([id, label]) => (
          <a key={id} href={`#${id}`} onClick={go(id)}>{label}</a>
        ))}
      </nav>
    </div>
  )
}
