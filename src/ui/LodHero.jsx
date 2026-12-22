import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useSpring, useTransform } from 'motion/react'
import { LOD_STORY, PROFILE } from '../data/content'
import { IMG } from '../data/images'
import { openProject } from '../lib/nav'
import { IconChevron, IconExternal } from './icons'

const BuildingStage = lazy(() => import('../dioramas/BuildingStage').then((m) => ({ default: m.BuildingStage })))
const LAST = LOD_STORY.length - 1
const spring = { type: 'spring', stiffness: 170, damping: 26 }

function useNarrow() {
  const q = '(max-width: 860px)'
  const [n, setN] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const on = () => setN(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return n
}

// The opening of the Classic page: one screen that stays put while the building goes from LOD 100 to LOD 500.
export function LodHero({ webgl, onWork }) {
  const wrap = useRef()
  const target = useRef(0)
  const [step, setStep] = useState(0)
  const narrow = useNarrow()
  const { scrollYProgress } = useScroll({ target: wrap, offset: ['start start', 'end end'] })
  const fill = useSpring(scrollYProgress, { stiffness: 140, damping: 28 })
  const hint = useTransform(scrollYProgress, [0, 0.06], [1, 0])
  useMotionValueEvent(scrollYProgress, 'change', (p) => {
    const x = p * LAST
    const i = Math.floor(x)
    // rest on each level, then build the next one while scrolling through the middle 60 % of the step
    const k = Math.min(1, Math.max(0, (x - i - 0.2) / 0.6))
    target.current = i + k * k * (3 - 2 * k)
    setStep(Math.round(x))
  })
  const jump = (i) => {
    const r = wrap.current.getBoundingClientRect()
    window.scrollTo({ top: window.scrollY + r.top + (i / LAST) * (r.height - window.innerHeight), behavior: 'smooth' })
  }
  const s = LOD_STORY[step]

  return (
    <section ref={wrap} className="cv-hero" aria-label="Introduction">
      <div className="cv-sticky">
        <div className="cv-visual">
          {webgl ? (
            <Suspense fallback={null}>
              <BuildingStage target={target} narrow={narrow} />
            </Suspense>
          ) : (
            <img className="cv-still" src={IMG.lodStill} alt="A steel building model at LOD 500" />
          )}
        </div>

        <div className="cv-story">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={step} className="cv-step" initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -18, transition: { duration: 0.16 } }} transition={spring}
            >
              {step === 0 ? (
                <>
                  <h1 className="cv-name">{s.title}</h1>
                  <p className="cv-role">{PROFILE.role}</p>
                  <p className="cv-lead">{s.text}</p>
                  <div className="cv-actions">
                    <button className="btn btn-solid" onClick={onWork}>See the work</button>
                    <a className="btn" href={PROFILE.links.linkedin} target="_blank" rel="noopener noreferrer">
                      LinkedIn <IconExternal width={15} height={15} />
                    </a>
                  </div>
                </>
              ) : (
                <>
                  <p className="cv-lod"><span>LOD</span> {s.lod}</p>
                  <h2 className="cv-step-title">{s.title}</h2>
                  <p className="cv-lead">{s.text}</p>
                  <div className="cv-actions">
                    <button className="btn btn-solid" onClick={() => openProject(s.project)}>
                      {s.cta} <IconChevron width={15} height={15} />
                    </button>
                    {step === LAST && <button className="btn" onClick={onWork}>All projects</button>}
                  </div>
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* the level picker, drawn as a dimension line */}
        <nav className="cv-dim" aria-label="Level of development">
          <span className="cv-dim-line"><motion.i style={{ scaleX: fill }} /></span>
          {LOD_STORY.map((x, i) => (
            <button
              key={x.lod} style={{ left: `${(i / LAST) * 100}%` }} aria-current={i === step ? 'step' : undefined}
              data-done={i <= step} onClick={() => jump(i)} aria-label={`LOD ${x.lod}`}
            >
              <i aria-hidden="true" />
              <span>{x.lod}</span>
            </button>
          ))}
        </nav>
        <motion.p className="cv-hint" style={{ opacity: hint }} aria-hidden="true">Scroll to build it</motion.p>
      </div>
    </section>
  )
}
