import { Suspense, lazy, useEffect } from 'react'
import { STATION_COUNT, stationIndex, STATIONS } from './data/content'
import { store, useStore } from './lib/store'
import { detectQuality, detectWebGL } from './lib/quality'
import { initHashSync, projectFromHash, stationForProject } from './lib/nav'
import { scrollToStation, startScroll } from './lib/scroll'
import { World } from './world/World'
import { Overlay } from './ui/Overlay'
import { ProjectPanel } from './ui/ProjectPanel'
import { Lightbox } from './ui/Lightbox'
import { Loader } from './ui/Loader'
import { ClassicView } from './ui/ClassicView'
import { QuickTour } from './ui/QuickTour'
import { SiteMap } from './ui/SiteMap'
import { initAnalytics } from './lib/analytics'

const FragmentViewer = lazy(() => import('./ui/FragmentViewer'))

function ThreeDWalk() {
  const reduced = useStore((s) => s.reduced)
  useEffect(() => {
    const stop = startScroll({ smooth: !reduced })
    // deep link to a case study: park the camera at its station
    const id = projectFromHash()
    if (id) setTimeout(() => scrollToStation(stationForProject(id), { immediate: true }), 50)
    return stop
  }, [reduced])
  return (
    <>
      <World />
      {/* gives the page its scroll length: one "stage" per station */}
      <div className="scroll-space" style={{ height: `calc(${(STATION_COUNT - 1) * 118}svh + 100svh)` }} aria-hidden="true" />
      <Overlay />
    </>
  )
}

export default function App() {
  const classic = useStore((s) => s.classic)
  const webgl = useStore((s) => s.webgl)
  const viewer = useStore((s) => s.viewer)

  // one-time environment detection
  useEffect(() => {
    const gl = detectWebGL()
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const forceClassic = new URLSearchParams(window.location.search).get('view') === 'classic'
    store.set({ webgl: gl, reduced, quality: detectQuality(), classic: !gl || forceClassic || reduced })
    initAnalytics()
    return initHashSync()
  }, [])

  // classic <-> 3D: reset scroll when switching
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [classic])

  return (
    <>
      {classic ? <ClassicView canExit3D={webgl} /> : <ThreeDWalk />}
      <ProjectPanel />
      <QuickTour />
      {!classic && <SiteMap />}
      <Lightbox />
      {viewer && (
        <Suspense fallback={null}>
          <FragmentViewer viewer={viewer} />
        </Suspense>
      )}
      <Loader />
    </>
  )
}
