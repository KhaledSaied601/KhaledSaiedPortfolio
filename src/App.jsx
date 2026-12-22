import { Suspense, lazy, useEffect } from 'react'
import { store, useStore } from './lib/store'
import { detectQuality, detectWebGL } from './lib/quality'
import { initHashSync } from './lib/nav'
import { TowerView } from './opening/TowerView'
import { ProjectPanel } from './ui/ProjectPanel'
import { Lightbox } from './ui/Lightbox'
import { Loader } from './ui/Loader'
import { ClassicView } from './ui/ClassicView'
import { QuickTour } from './ui/QuickTour'
import { SiteMap } from './ui/SiteMap'
import { initAnalytics } from './lib/analytics'

const FragmentViewer = lazy(() => import('./ui/FragmentViewer'))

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
      {classic ? <ClassicView canExit3D={webgl} /> : <TowerView />}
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
