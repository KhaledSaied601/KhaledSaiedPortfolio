import { useEffect, useState } from 'react'
import { useProgress } from '@react-three/drei'
import { PROFILE } from '../data/content'
import { store, useStore } from '../lib/store'

export function Loader() {
  const ready = useStore((s) => s.ready)
  const classic = useStore((s) => s.classic)
  const sceneReady = useStore((s) => s.sceneReady)
  const { progress, active, total } = useProgress()
  const [pct, setPct] = useState(0)
  const [gone, setGone] = useState(false)

  useEffect(() => {
    if (classic) {
      store.set({ ready: true })
      return
    }
    setPct((p) => Math.max(p, Math.round(progress)))
    // done when everything requested has loaded (or after a safety timeout)
    if (progress >= 100 && !active && total > 0 && sceneReady) {
      const t = setTimeout(() => store.set({ ready: true }), 450)
      return () => clearTimeout(t)
    }
  }, [progress, active, total, classic, sceneReady])

  useEffect(() => {
    const t = setTimeout(() => store.set({ ready: true }), 25000) // safety net on very slow devices
    return () => clearTimeout(t)
  }, [])
  useEffect(() => {
    if (!ready) return
    const t = setTimeout(() => setGone(true), 1000)
    return () => clearTimeout(t)
  }, [ready])
  if (gone) return null
  const shown = ready ? 100 : pct
  return (
    <div className="loader" data-done={ready} role="status" aria-live="polite">
      <div className="loader-box">
        <div className="loader-title">{PROFILE.name}</div>
        <div className="loader-sub">Preparing the site walk</div>
        <div className="loader-bar"><i style={{ width: `${shown}%` }} /></div>
        <div className="loader-foot"><span>{pct >= 100 ? (sceneReady ? 'Ready' : 'Preparing the scene') : 'Loading models'}</span><span>{shown}%</span></div>
      </div>
    </div>
  )
}
