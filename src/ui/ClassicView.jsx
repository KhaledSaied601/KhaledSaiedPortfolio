import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, MotionConfig, useScroll, useSpring } from 'motion/react'
import { PROFILE, PROJECTS, STATIONS, TOOLBOX, WEB_PROJECTS, stationRef, zoneOf } from '../data/content'
import { store } from '../lib/store'
import { openProject } from '../lib/nav'
import { track } from '../lib/analytics'
import { IconChevron, IconCube, IconExternal } from './icons'
import { LodHero } from './LodHero'
import './classic.css'

const LINKS = [['work', 'Work'], ['about', 'About'], ['web', 'Web'], ['contact', 'Contact']]

// Order on the page: strongest first. The second value drives the filter.
const WORK = [
  ['cma', 'freelance'], ['airport', 'coordination'],
  ['drawings', 'compute'], ['navis', 'tools'], ['qiddiya', 'freelance'],
  ['titan', 'compute'], ['marina', 'coordination'],
  ['exit10', 'coordination'], ['zood', 'freelance'], ['grasshopper', 'compute'],
].map(([id, cat]) => {
  const i = STATIONS.findIndex((s) => s.project === id)
  return { id, cat, p: PROJECTS[id], refNo: stationRef(i), color: zoneOf(STATIONS[i]).color }
})
const FILTERS = [['all', 'All'], ['coordination', 'Coordination'], ['freelance', 'Freelance'], ['compute', 'Computational design'], ['tools', 'Coordination tools']]

// Column spans (of 12) so every row is filled whatever the filter leaves. The CMA tower gets a tall card, two rows high.
const spansFor = (items) => {
  const n = items.length
  if (items[0].id === 'cma') return n === 3 ? [4, 8, 8] : [4, 8, ...Array(n - 2).fill(4)]
  return Array(n).fill(n === 1 ? 8 : 12 / n)
}

const spring = { type: 'spring', stiffness: 210, damping: 30 }
const rise = {
  initial: { opacity: 0, y: 34 }, whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '0px 0px -8% 0px' }, transition: { type: 'spring', stiffness: 120, damping: 22 },
}

// Which section crosses the middle of the screen (for the navigation highlight)
function useActive() {
  const [active, setActive] = useState('')
  useEffect(() => {
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => setActive((a) => (e.isIntersecting ? e.target.id : a === e.target.id ? '' : a))),
      { rootMargin: '-45% 0px -50% 0px' },
    )
    LINKS.forEach(([id]) => io.observe(document.getElementById(id)))
    return () => io.disconnect()
  }, [])
  return active
}

function Work() {
  const [f, setF] = useState('all')
  const items = useMemo(() => WORK.filter((w) => f === 'all' || w.cat === f), [f])
  const spans = spansFor(items)
  return (
    <section id="work" className="cv-sec">
      <motion.h2 className="cv-h" {...rise}>Work</motion.h2>
      <div className="cv-filters" role="group" aria-label="Filter projects">
        {FILTERS.map(([id, label]) => (
          <button key={id} aria-pressed={f === id} onClick={() => setF(id)}>
            {f === id && <motion.i layoutId="cv-filter" className="cv-pill" transition={spring} />}
            <span>{label}</span>
          </button>
        ))}
      </div>
      <div className="cv-bento">
        <AnimatePresence mode="popLayout" initial={false}>
          {items.map(({ id, p, refNo, color }, i) => (
            <motion.button
              key={id} layout className="cv-card" data-wide={spans[i] > 5} data-tall={id === 'cma'} style={{ '--span': spans[i], '--zc': color }}
              initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.94 }}
              transition={spring} whileTap={{ scale: 0.985 }} onClick={() => openProject(id)}
            >
              <span className="cv-card-img"><img src={p.cover} alt="" loading="lazy" decoding="async" /></span>
              <span className="cv-card-body">
                <b className="cv-ref" aria-hidden="true">{refNo}</b>
                <span className="cv-card-text">
                  <strong>{p.title}</strong>
                  <small>{p.facts ? `${p.facts[0].v} ${p.facts[0].l}` : p.kind}</small>
                </span>
                <span className="cv-go" aria-hidden="true"><IconChevron width={18} height={18} /></span>
              </span>
            </motion.button>
          ))}
        </AnimatePresence>
      </div>
    </section>
  )
}

function About() {
  const line = useRef()
  const { scrollYProgress } = useScroll({ target: line, offset: ['start 75%', 'end 55%'] })
  const grow = useSpring(scrollYProgress, { stiffness: 120, damping: 26 })
  return (
    <section id="about" className="cv-sec cv-about">
      <div>
        <motion.h2 className="cv-h" {...rise}>About</motion.h2>
        {PROFILE.about.map((t, i) => (
          <motion.p key={i} className={i ? '' : 'cv-first'} {...rise}>{t}</motion.p>
        ))}
      </div>
      <ol className="cv-time" ref={line}>
        <motion.i className="cv-time-line" style={{ scaleY: grow }} aria-hidden="true" />
        {PROFILE.timeline.map((t, i) => (
          <motion.li key={i} {...rise}>
            <span>{t.when}</span>
            <strong>{t.title}</strong>
            <em>{t.detail}</em>
          </motion.li>
        ))}
      </ol>
      <motion.dl className="cv-tools" {...rise}>
        {TOOLBOX.map((g) => (
          <div key={g.group}>
            <dt>{g.group}</dt>
            <dd>{g.items.map((x) => <span key={x}>{x}</span>)}</dd>
          </div>
        ))}
      </motion.dl>
    </section>
  )
}

export function ClassicView({ canExit3D }) {
  const active = useActive()
  const to = (id) => document.getElementById(id).scrollIntoView({ behavior: 'smooth' })
  const go = (id) => (e) => (e.preventDefault(), to(id))
  const { links } = PROFILE

  return (
    <MotionConfig reducedMotion="user">
      <div className="cv">
        <header className="cv-nav">
          <a className="cv-brand" href="#top" onClick={(e) => (e.preventDefault(), window.scrollTo({ top: 0, behavior: 'smooth' }))}>{PROFILE.name}</a>
          <nav aria-label="Sections">
            {LINKS.map(([id, label]) => (
              <a key={id} href={`#${id}`} onClick={go(id)} aria-current={active === id ? 'true' : undefined}>
                {active === id && <motion.i layoutId="cv-nav" className="cv-pill" transition={spring} />}
                <span>{label}</span>
              </a>
            ))}
          </nav>
          {canExit3D && (
            <button className="btn btn-solid" onClick={() => store.set({ classic: false })}>
              <IconCube width={16} height={16} /> 3D tower
            </button>
          )}
        </header>

        <main id="top">
          <LodHero webgl={canExit3D} onWork={() => to('work')} />
          <div className="cv-body">
            <Work />
            <About />
            <section id="web" className="cv-sec">
              <motion.h2 className="cv-h" {...rise}>Web projects</motion.h2>
              <div className="cv-bento">
                {WEB_PROJECTS.map((w) => (
                  <motion.a key={w.id} className="cv-card" style={{ '--span': 4 }} href={w.url} target="_blank" rel="noopener noreferrer" {...rise} whileTap={{ scale: 0.985 }}>
                    <span className="cv-card-img"><img src={w.image} alt="" loading="lazy" decoding="async" /></span>
                    <span className="cv-card-body">
                      <span className="cv-card-text"><strong>{w.title}</strong><small>{w.text}</small></span>
                      <span className="cv-go" aria-hidden="true"><IconExternal width={16} height={16} /></span>
                    </span>
                  </motion.a>
                ))}
              </div>
            </section>
            <motion.section id="contact" className="cv-contact" {...rise}>
              <h2>Let’s keep in touch</h2>
              <p>Send me a message on LinkedIn or by email.</p>
              <div className="cv-actions">
                <a className="btn btn-solid" href={links.linkedin} target="_blank" rel="noopener noreferrer" onClick={() => track('contact', { via: 'linkedin' })}>LinkedIn</a>
                <a className="btn" href={`mailto:${links.email}`} onClick={() => track('contact', { via: 'email' })}>{links.email}</a>
                {PROFILE.cv && <a className="btn" href={PROFILE.cv} download onClick={() => track('cv-download')}>Download CV</a>}
                <a className="btn" href={links.github} target="_blank" rel="noopener noreferrer">GitHub</a>
              </div>
            </motion.section>
          </div>
        </main>
        <footer className="cv-foot">© {new Date().getFullYear()} {PROFILE.name}</footer>
      </div>
    </MotionConfig>
  )
}
