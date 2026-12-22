import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import { PROFILE, STATIONS, STATION_COUNT, WEB_PROJECTS } from '../data/content'
import { openProject, projectFromHash, stationForProject } from '../lib/nav'
import { scrollToY, setTower, startScroll } from '../lib/scroll'
import { store, useStore } from '../lib/store'
import { track } from '../lib/analytics'
import { IconGrid, IconMap, IconSpark } from '../ui/icons'
import { OpeningScene } from './OpeningScene'
import { FLOORS, N } from './floors'
import { newGame } from './roof'
import './opening.css'

// The 3D view of the site: one tower, built by the visitor's scroll.
//   opening (drawing → tower → lens) · lobby (about me) · ten project floors · roof (last beam, web projects, contact)

// [from, title, text]
const STEPS = [
  [0.34, 'The drawing stands up.', 'Every line becomes a steel member.'],
  [0.56, 'The model becomes a building.', 'Façade follows steel, floor by floor.'],
  [0.84, 'Now look inside.', null],
]
const LEGEND = [['#ff7a2e', 'Steel'], ['#2fb4ff', 'Ducts'], ['#35e0a1', 'Pipes'], ['#ff2747', 'Clashes']]
const spring = { type: 'spring', stiffness: 160, damping: 26 }
const up = { initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -14, transition: { duration: 0.15 } }, transition: spring }
const side = { initial: { opacity: 0, x: -30 }, animate: { opacity: 1, x: 0 }, exit: { opacity: 0, x: -20, transition: { duration: 0.15 } }, transition: spring }
// scroll length of each part, in screen heights; the last one is one screen longer than its travel
const LEN = { open: 5.2, lobby: 1.7, floor: 1.5, roof: 4.2 }
// where in each part a jump stops: lobby text in view · hall open, guide presenting · on the roof, crane ready
const AT = { lobby: 0.75, floor: 0.68, roof: 0.42 }
const LOBBY = -2 // floor number the scene reports for the lobby
const MSAA = { high: 4, medium: 2, low: 0 }
const c01 = (v) => Math.min(1, Math.max(0, v))

// the name is printed into textures (the sheet, the rooftop sign), so the fonts have to be there before the scene
function useFonts() {
  const [ok, setOk] = useState(false)
  useEffect(() => {
    let on = true
    const done = () => on && setOk(true)
    const t = setTimeout(done, 4000)
    Promise.all([document.fonts.load('900 40px "Big Shoulders Display"'), document.fonts.load('600 20px "Instrument Sans"')]).then(done, done)
    return () => { on = false; clearTimeout(t) }
  }, [])
  return ok
}

export function TowerView() {
  const progress = useRef({ p: 0, l: 0, f: 0, e: 0, snap: false })
  const pointer = useRef({ x: 0, y: 0, nx: 0, ny: 0, used: false })
  const game = useRef(newGame()) // the crane, see roof.js
  const ring = useRef(), A = useRef(), L = useRef(), B = useRef(), R = useRef()
  const [step, setStep] = useState(-1)
  const [level, setLevel] = useState(1)
  const [floor, setFloor] = useState(-1)
  const [phase, setPhase] = useState('open') // open · ride
  const [roof, setRoof] = useState('') // swing · placing · done
  const [cut, setCut] = useState(false)
  const [paper, setPaper] = useState(true) // still looking at the drawing: the header is ink on paper
  const quality = useStore((s) => s.quality)
  const reduced = useStore((s) => s.reduced)
  // stop drawing behind an open case study, but never before the first frames are ready (share links open one on load)
  const paused = useStore((s) => (!!s.project || !!s.viewer) && s.sceneReady)
  const blocked = useStore((s) => !!s.project || !!s.viewer || !!s.lightbox || s.tour || s.map)
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio, window.innerWidth < 860 ? 1.5 : 1.75))
  const fonts = useFonts()

  // page position (px) of every part
  const marks = useCallback(() => {
    const a = A.current.offsetHeight, l = L.current.offsetHeight, b = B.current.offsetHeight
    return { a, l, b, r: R.current.offsetHeight - window.innerHeight }
  }, [])
  // every place a jump can stop at: the sheet, the lens, the lobby, floors 1..N, the roof, the end
  const stops = useCallback(() => {
    const { a, l, b, r } = marks()
    return [0, a, a + AT.lobby * l, ...FLOORS.map((_, i) => a + l + ((i + AT.floor) / N) * b), a + l + b + AT.roof * r, a + l + b + r]
  }, [marks])

  const read = useCallback(() => {
    if (!A.current) return
    const y = window.scrollY, { a, l, b, r } = marks()
    Object.assign(progress.current, { p: c01(y / a), l: c01((y - a) / l), f: c01((y - a - l) / b) * N, e: c01((y - a - l - b) / r) })
    setStep(STEPS.reduce((k, s, i) => (y / a >= s[0] ? i : k), -1))
    setPaper(y / a < 0.12)
    setPhase(y <= a + l * 0.12 ? 'open' : 'ride')
  }, [marks])

  // Go to stop k. Near ones ride there; far ones cut, so nobody has to rush past every floor.
  const goTo = useCallback((k, { immediate = false } = {}) => {
    const s = stops(), y = window.scrollY, last = s.length - 1
    const cur = s.reduce((m, v, i) => (Math.abs(v - y) < Math.abs(s[m] - y) ? i : m), 0)
    const to = Math.min(last, Math.max(0, k))
    if (!immediate && Math.abs(to - cur) <= 3 && !(to === last && cur < last - 1)) return scrollToY(s[to])
    const jump = () => {
      if (to === last) Object.assign(game.current, { want: 0, th: 0, ph: 0, v: 0, t: 99 }) // straight to the contact details
      scrollToY(s[to], { immediate: true })
      read()
      progress.current.snap = true
    }
    if (immediate) return jump()
    setCut(true)
    setTimeout(jump, 260)
    setTimeout(() => setCut(false), 420)
  }, [stops, read])
  // next (+1) or previous (-1) stop from wherever the page is now
  const goBy = useCallback((d) => {
    const s = stops(), y = window.scrollY
    const k = d > 0 ? s.findIndex((v) => v > y + 8) : s.findLastIndex((v) => v < y - 8)
    if (k >= 0) scrollToY(s[k])
  }, [stops])

  // the rest of the site speaks in stations (data/content.js): the site plan, the Quick tour, share links
  const station = useMemo(() => ({
    go: (i, o) => {
      const s = STATIONS[i]
      goTo(i <= 0 ? 0 : s.id === 'about' ? 2 : s.project ? 3 + FLOORS.findIndex((f) => f.id === s.project) : N + 4, o)
    },
    at: (y) => {
      const { a, l, b } = marks()
      return y < a + l * 0.12 ? 0 : y < a + l ? 1 : y < a + l + b ? STATIONS.findIndex((s) => s.project === FLOORS[Math.min(N - 1, Math.floor(((y - a - l) / b) * N))].id) : STATION_COUNT - 1
    },
  }), [goTo, marks])

  useEffect(() => {
    setTower(station)
    const stop = startScroll({ smooth: !reduced })
    const id = projectFromHash()
    const t = id && setTimeout(() => station.go(stationForProject(id), { immediate: true }), 50)
    const move = (e) => {
      const c = pointer.current
      c.x = e.clientX
      c.y = e.clientY - (e.pointerType === 'touch' ? 70 : 0) // keep the lens above the finger
      c.nx = (e.clientX / window.innerWidth) * 2 - 1
      c.ny = 1 - (e.clientY / window.innerHeight) * 2
      if (progress.current.p > 0.8) c.used = true
      // on the roof a sideways drag swings the crane; the beam follows the finger (view width / jib radius, rad per screen width)
      const g = game.current
      if (e.type === 'pointerdown') c.from = progress.current.e > 0.2 && !e.target.closest('a, button, [role="dialog"]') ? e.clientX : null
      else if (c.from != null && e.buttons && g.t < 0) {
        g.want = Math.min(1, Math.max(-1, g.want + ((e.clientX - c.from) / window.innerWidth) * (window.innerWidth < window.innerHeight ? 2 : 3.6)))
        c.from = e.clientX
      }
    }
    read()
    window.addEventListener('scroll', read, { passive: true })
    window.addEventListener('resize', read)
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerdown', move, { passive: true })
    return () => {
      clearTimeout(t)
      stop()
      setTower(null)
      window.removeEventListener('scroll', read)
      window.removeEventListener('resize', read)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerdown', move)
    }
  }, [reduced, read, station])

  // keyboard: M opens the site plan; inside the tower the arrow and page keys go stop by stop
  useEffect(() => {
    const onKey = (e) => {
      if (blocked || e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.('input, textarea, select')) return
      if (e.key === 'm' || e.key === 'M') { e.preventDefault(); return store.set({ map: true }) }
      if (e.key === ' ' && e.target.closest?.('a, button')) return // space presses the focused button
      const d = ['ArrowDown', 'PageDown'].includes(e.key) || (e.key === ' ' && !e.shiftKey) ? 1 : ['ArrowUp', 'PageUp'].includes(e.key) || e.key === ' ' ? -1 : 0
      if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); return goTo(e.key === 'Home' ? 0 : N + 4) }
      if (!d || progress.current.l === 0) return // the opening scrolls normally
      e.preventDefault()
      goBy(d)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [blocked, goBy, goTo])

  // if the browser drops the graphics context, show the Classic view instead of a black screen
  const onCreated = ({ gl }) => gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (gl.domElement.isConnected) store.set({ classic: true }) })

  const last = step === STEPS.length - 1
  const ride = phase === 'ride'
  const lift = ride && roof !== 'placing' && roof !== 'done'
  const F = FLOORS[floor]
  const { links } = PROFILE
  const key = (id, label, name, color, here, k) => (
    <button key={id} className="op-key" style={{ '--c': color }} aria-current={here ? 'step' : undefined} aria-label={name} onClick={() => goTo(k)}>{label}<span>{name}</span></button>
  )

  return (
    <MotionConfig reducedMotion="user">
      <div className="op-stage" data-swing={roof === 'swing'} aria-hidden="true">
        {fonts && (
          <Canvas shadows="soft" flat dpr={quality === 'low' ? 1 : dpr} frameloop={paused ? 'never' : 'always'} onCreated={onCreated} camera={{ fov: 32, near: 0.5, far: 900 }} gl={{ antialias: false, powerPreference: 'high-performance' }}>
            {/* slower devices get a lower resolution instead of a lower frame rate */}
            <PerformanceMonitor bounds={() => [26, 58]} onDecline={() => setDpr((d) => Math.max(0.8, d - 0.25))} />
            <OpeningScene progress={progress} pointer={pointer} ring={ring} onLevel={setLevel} onFloor={setFloor} game={game} onRoof={setRoof} reduced={reduced} msaa={MSAA[quality]} />
          </Canvas>
        )}
        <div className="op-ring" ref={ring}><b>Level {level}</b></div>
      </div>

      <main className="op-text" inert={blocked ? '' : undefined}>
        <h1 className="op-sr">{PROFILE.name}, {PROFILE.role}</h1>
        <AnimatePresence mode="wait">
          {!ride && step >= 0 && (
            <motion.section key={`s${step}`} className="op-step" {...up}>
              <h2>{STEPS[step][1]}</h2>
              {STEPS[step][2] && <p>{STEPS[step][2]}</p>}
              {last && (
                <>
                  <p>Move the lens over the tower to see the BIM model behind the façade.</p>
                  <ul>{LEGEND.map(([c, t]) => <li key={t}><i style={{ background: c }} />{t}</li>)}</ul>
                  <div className="op-act">
                    <button className="op-btn op-main" onClick={() => goTo(3)}>See my projects</button>
                    <button className="op-btn" onClick={() => goTo(2)}>About me</button>
                  </div>
                </>
              )}
            </motion.section>
          )}
          {ride && floor === LOBBY && (
            <motion.section key="lobby" className="op-step op-floor op-lobby" style={{ '--c': '#ffb27a' }} {...side}>
              <p className="op-no">Lobby</p>
              <h2>About me</h2>
              <p>{PROFILE.about[0]}</p>
              <ol>{PROFILE.timeline.map((x) => <li key={x.title}><b>{x.when}</b><span>{x.title}<small>{x.detail}</small></span></li>)}</ol>
              <button className="op-btn op-main" onClick={() => goTo(3)}>Ride up to floor 1</button>
            </motion.section>
          )}
          {ride && F && (
            <motion.section key={`f${floor}`} className="op-step op-floor" style={{ '--c': F.color }} {...side}>
              <p className="op-no">Floor {floor + 1}</p>
              <h2>{F.title}</h2>
              {F.facts.length ? (
                <dl>{F.facts.map((x) => <div key={x.l}><dt>{x.v}</dt><dd>{x.l}</dd></div>)}</dl>
              ) : <p>{F.text}</p>}
              <button className="op-btn op-main" onClick={() => openProject(F.id)}>Open case study</button>
            </motion.section>
          )}
          {roof === 'swing' && (
            <motion.section key="roof" className="op-step op-roof" {...up}>
              <h2>One beam left.</h2>
              <p>Drag left or right to swing it over the gap.</p>
              <button className="op-btn" onClick={() => { game.current.want = 0 }}>Place it for me</button>
            </motion.section>
          )}
          {roof === 'done' && (
            <motion.section key="end" className="op-step op-end" {...up}>
              <h2>Let’s keep in touch</h2>
              <div className="op-act">
                <a className="op-btn op-main" href={links.linkedin} target="_blank" rel="noopener noreferrer" onClick={() => track('contact', { via: 'linkedin' })}>LinkedIn</a>
                <a className="op-btn" href={`mailto:${links.email}?subject=Hello%20Khaled`} onClick={() => track('contact', { via: 'email' })}>{links.email}</a>
                {PROFILE.cv && <a className="op-btn" href={PROFILE.cv} download onClick={() => track('cv-download')}>Download CV</a>}
                <a className="op-btn" href={links.github} target="_blank" rel="noopener noreferrer">GitHub</a>
              </div>
              <h3>I also build for the web</h3>
              <ul className="op-web">
                {WEB_PROJECTS.map((w) => <li key={w.id}><a href={w.url} target="_blank" rel="noopener noreferrer"><img src={w.image} alt="" />{w.title}</a></li>)}
              </ul>
            </motion.section>
          )}
        </AnimatePresence>
        <p className="op-hint" data-on={!ride && step < 0}>Scroll to build it</p>

        {/* the lift panel */}
        <nav className="op-lift" data-on={lift} inert={lift ? undefined : ''} aria-label="Floors">
          <button className="op-arrow" aria-label="Up one floor" onClick={() => goBy(1)}><i /></button>
          {key('roof', 'R', 'Roof', '#fff0dc', floor === N, N + 3)}
          {FLOORS.map((x) => key(x.id, x.i + 1, `Floor ${x.i + 1}: ${x.title}`, x.color, x.i === floor, 3 + x.i)).reverse()}
          {key('lobby', 'L', 'Lobby: about me', '#ffb27a', floor === LOBBY, 2)}
          <b className="op-now" aria-hidden="true">{floor === N ? 'R' : floor === LOBBY ? 'L' : F ? floor + 1 : '·'}</b>
          <button className="op-arrow op-down" aria-label="Down one floor" onClick={() => goBy(-1)}><i /></button>
        </nav>
      </main>

      <div className="overlay" data-paper={paper} inert={blocked ? '' : undefined}>
        <header className="hdr">
          <button className="wordmark ptr" onClick={() => goTo(0)} aria-label="Back to the start">{PROFILE.name}<small>{PROFILE.role}</small></button>
          <div className="hdr-actions ptr">
            <button className="btn hdr-icon" aria-label="Site plan (M)" onClick={() => store.set({ map: true })}><IconMap width={16} height={16} /> <span className="lbl">Site plan</span></button>
            <button className="btn hdr-icon" aria-label="Quick tour" onClick={() => store.set({ tour: true })}><IconSpark width={16} height={16} /> <span className="lbl">Quick tour</span></button>
            <button className="btn hdr-icon" aria-label="Classic view" onClick={() => store.set({ classic: true })}><IconGrid width={16} height={16} /> <span className="lbl">Classic view</span></button>
            <button className="btn btn-solid" onClick={() => goTo(N + 4)}>Contact</button>
          </div>
        </header>
      </div>
      <div className="op-cut" data-on={cut} aria-hidden="true" />

      <div ref={A} style={{ height: `${LEN.open * 100}vh` }} aria-hidden="true" />
      <div ref={L} style={{ height: `${LEN.lobby * 100}vh` }} aria-hidden="true" />
      <div ref={B} style={{ height: `${N * LEN.floor * 100}vh` }} aria-hidden="true" />
      <div ref={R} style={{ height: `${LEN.roof * 100}vh` }} aria-hidden="true" />
    </MotionConfig>
  )
}
