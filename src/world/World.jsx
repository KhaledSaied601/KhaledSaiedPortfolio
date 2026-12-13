import { Suspense, useEffect, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Environment, Lightformer, PerformanceMonitor } from '@react-three/drei'
import { ACESFilmicToneMapping, NoToneMapping } from 'three'
import { store, useStore, world } from '../lib/store'
import { TIERS } from '../lib/quality'
import { C } from './theme'
import { Space } from './Space'
import { CameraRig } from './CameraRig'
import { Ground, Route } from './Ground'
import { Effects } from './Effects'
import { STATION_SCENES } from './stations'
import { Guide } from './Guide'
import { useThree } from '@react-three/fiber'

// Marks the scene as ready after its first frames have drawn. The very first frame compiles every shader,
// which can take seconds on a phone; the loader waits for it so visitors never see a black canvas.
function FirstFrames() {
  const n = useRef(0)
  useFrame(() => {
    if (n.current < 8 && ++n.current === 8) store.set({ sceneReady: true })
  })
  return null
}

function ToneSetter({ composer }) {
  const gl = useThree((s) => s.gl)
  // if the browser drops the GPU context, fall back to the Classic view instead of leaving a black screen
  useEffect(() => {
    const el = gl.domElement
    const lost = (e) => {
      e.preventDefault()
      store.set({ classic: true })
    }
    el.addEventListener('webglcontextlost', lost)
    return () => el.removeEventListener('webglcontextlost', lost)
  }, [gl])
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  useEffect(() => {
    // ?debug only: lets you inspect the scene and capture stills (e.g. case-study covers) from the console
    if (window.__w) Object.assign(window.__w, { scene, gl, camera })
  }, [scene, gl, camera])
  useEffect(() => {
    gl.toneMapping = composer ? NoToneMapping : ACESFilmicToneMapping
    gl.toneMappingExposure = 1
  }, [gl, composer])
  return null
}

// Add ?fps to the address: a small readout of frame rate, resolution and GPU load, to send back when tuning.
function FpsHud({ quality, dprFactor }) {
  const gl = useThree((s) => s.gl)
  const el = useRef(null)
  const acc = useRef({ t: 0, n: 0, gpu: '' })
  useEffect(() => {
    const d = document.createElement('pre')
    d.style.cssText = 'position:fixed;left:10px;bottom:10px;z-index:200;margin:0;padding:10px 12px;border-radius:14px;background:rgba(0,0,0,.72);color:#9dffb0;font:12px/1.45 ui-monospace,Menlo,monospace;pointer-events:none;white-space:pre'
    document.body.appendChild(d)
    el.current = d
    // read the GPU name from a throwaway canvas so the real rendering context is never touched
    try {
      const c = document.createElement('canvas').getContext('webgl')
      const ext = c && c.getExtension('WEBGL_debug_renderer_info')
      acc.current.gpu = ext ? c.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown GPU'
    } catch (e) {
      acc.current.gpu = 'unknown GPU'
    }
    return () => d.remove()
  }, [gl])
  useFrame((_, dt) => {
    const a = acc.current
    a.t += dt
    a.n++
    if (a.t < 0.6 || !el.current) return
    const r = gl.info.render
    el.current.textContent =
      `${(a.n / a.t).toFixed(0)} fps   tier: ${quality}   res x${gl.getPixelRatio().toFixed(2)} (adapt ${dprFactor.toFixed(2)})\n` +
      `calls ${r.calls}  tris ${(r.triangles / 1000).toFixed(0)}k  geoms ${gl.info.memory.geometries}  tex ${gl.info.memory.textures}\n` +
      `${a.gpu}\n${window.innerWidth}x${window.innerHeight}  cores ${navigator.hardwareConcurrency || '?'}  mem ${navigator.deviceMemory || '?'}GB`
    a.t = 0
    a.n = 0
  })
  return null
}

function Lights() {
  return (
    <>
      <hemisphereLight args={['#7f8cff', '#1c1244', 0.6]} />
      <directionalLight position={[40, 26, 34]} color="#ffc9a0" intensity={2.1} />
      <directionalLight position={[-36, 18, 24]} color="#6a7dff" intensity={1.0} />
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={3} color="#ff9a5a" position={[-8, 3, -9]} scale={[14, 4, 1]} />
        <Lightformer form="rect" intensity={1.6} color="#9a7bff" position={[9, 5, 6]} scale={[10, 3, 1]} />
        <Lightformer form="ring" intensity={1.2} color="#ffffff" position={[0, 9, 0]} rotation-x={Math.PI / 2} scale={8} />
      </Environment>
    </>
  )
}

export function World() {
  const quality = useStore((s) => s.quality)
  // pause rendering behind an open case study, but never before the first frames are drawn:
  // a deep link (#p-airport, used by the share pages) opens a case study on load, and the loader waits for those frames
  const paused = useStore((s) => (!!s.project || !!s.viewer) && s.sceneReady)
  const tier = TIERS[quality]
  const [dprFactor, setDprFactor] = useState(1)
  const ready = useStore((s) => s.ready)
  const [armed, setArmed] = useState(false) // start judging performance only after the first-frame hitching is over
  useEffect(() => {
    if (!ready) return
    const t = setTimeout(() => setArmed(true), 3500)
    return () => clearTimeout(t)
  }, [ready])
  const showFps = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('fps')
  const forced = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('quality')

  // debug hook for testing: add ?debug to the URL
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has('debug')) window.__w = { world, store }
  }, [])

  // pointer parallax
  useEffect(() => {
    const move = (e) => {
      world.pointer.x = (e.clientX / window.innerWidth) * 2 - 1
      world.pointer.y = -((e.clientY / window.innerHeight) * 2 - 1)
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [])

  const degrade = () => {
    if (forced) return // the visitor (or a test) chose a tier: respect it
    const q = store.get().quality
    if (q === 'high') store.set({ quality: 'medium' })
    else if (q === 'medium') store.set({ quality: 'low' })
  }

  return (
    <div className="world-canvas" aria-hidden="true">
      <Canvas
        dpr={[tier.dpr[0], Math.max(tier.dpr[0], tier.dpr[1] * (0.55 + 0.45 * dprFactor))]}
        frameloop={paused ? 'demand' : 'always'}
        gl={{ antialias: quality === 'low', powerPreference: 'high-performance', stencil: false, alpha: false }}
        camera={{ fov: 42, near: 0.1, far: 2400, position: [0, 3, 14] }}
      >
        <color attach="background" args={[C.ink]} />
        <fog attach="fog" args={[C.fog, 80, 520]} />
        {armed && <PerformanceMonitor flipflops={3} onChange={({ factor }) => !forced && setDprFactor(factor)} onFallback={degrade} />}
        {showFps && <FpsHud quality={quality} dprFactor={dprFactor} />}
        <ToneSetter composer={tier.composer} />
        <Suspense fallback={null}>
          <FirstFrames />
          <Lights />
          <Space quality={quality} />
          <Ground />
          <Route />
          <CameraRig />
          {STATION_SCENES.map((S, i) => (
            <S key={i} index={i} quality={quality} />
          ))}
          {/* own Suspense: the rest of the world shows while the avatar model streams in */}
          <Suspense fallback={null}>
            <Guide />
          </Suspense>
        </Suspense>
        <Effects quality={quality} />
      </Canvas>
    </div>
  )
}
