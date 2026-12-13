import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { Environment, Lightformer, OrbitControls } from '@react-three/drei'
import { Box3, DoubleSide, Matrix4, Vector3 } from 'three'
import { Serializer } from '@thatopen/fragments'
import { store } from '../lib/store'
import { getInline } from '../lib/assets'
import { IconClose } from './icons'

// Loads a .frag file (the That Open Company fragments format used for your Revit families).
async function fetchBytes(file, url, onProgress) {
  const inline = getInline('frag:' + file)
  if (inline) return inline
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const total = Number(res.headers.get('content-length')) || 0
  if (!res.body || !total) return new Uint8Array(await res.arrayBuffer())
  const reader = res.body.getReader()
  const chunks = []
  let got = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    got += value.length
    onProgress(Math.min(0.99, got / total))
  }
  const out = new Uint8Array(got)
  let o = 0
  for (const c of chunks) {
    out.set(c, o)
    o += c.length
  }
  return out
}

// Box3.setFromObject ignores instances, and fragments are instanced meshes
function boundsOf(group) {
  const box = new Box3()
  const m = new Matrix4()
  const tmp = new Box3()
  group.updateWorldMatrix(true, true)
  group.traverse((o) => {
    if (!o.isMesh || !o.geometry) return
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox()
    if (o.isInstancedMesh) {
      const n = Math.min(o.count, 4000)
      for (let i = 0; i < n; i++) {
        o.getMatrixAt(i, m)
        tmp.copy(o.geometry.boundingBox).applyMatrix4(m).applyMatrix4(o.matrixWorld)
        box.union(tmp)
      }
    } else {
      tmp.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)
      box.union(tmp)
    }
  })
  return box
}

function Model({ group, wire, spin, fitKey }) {
  const controls = useRef()
  const { camera } = useThree()
  const box = useMemo(() => boundsOf(group), [group])
  useEffect(() => {
    group.traverse((o) => {
      if (!o.material) return
      ;(Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
        m.side = DoubleSide
        m.wireframe = wire
        m.needsUpdate = true
      })
    })
  }, [group, wire])
  useEffect(() => {
    const c = box.getCenter(new Vector3())
    const size = box.getSize(new Vector3())
    const r = Math.max(size.x, size.y, size.z, 0.001)
    const dist = (r / 2 / Math.tan((camera.fov * Math.PI) / 360)) * 1.55
    camera.position.copy(c).add(new Vector3(0.9, 0.62, 1).normalize().multiplyScalar(dist))
    camera.near = Math.max(r / 500, 0.001)
    camera.far = r * 60
    camera.updateProjectionMatrix()
    if (controls.current) {
      controls.current.target.copy(c)
      controls.current.minDistance = r * 0.15
      controls.current.maxDistance = r * 8
      controls.current.update()
    }
  }, [box, camera, fitKey])
  return (
    <>
      <primitive object={group} />
      <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={0.09} autoRotate={spin} autoRotateSpeed={1.4} />
    </>
  )
}

export default function FragmentViewer({ viewer }) {
  const [group, setGroup] = useState(null)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const [wire, setWire] = useState(false)
  const [spin, setSpin] = useState(false)
  const [fitKey, setFitKey] = useState(0)
  const close = () => store.set({ viewer: null })

  useEffect(() => {
    let alive = true
    let loaded = null
    setGroup(null)
    setError('')
    setProgress(0)
    ;(async () => {
      try {
        const bytes = await fetchBytes(viewer.file, viewer.url, (p) => alive && setProgress(p))
        if (!alive) return
        loaded = new Serializer().import(bytes)
        setGroup(loaded)
      } catch (e) {
        if (alive) setError(window.__INLINE__ ? 'This model is too large to embed in the online preview. It opens in the full project folder.' : 'This model could not be loaded. Check that public/frag/Fam is deployed with the site.')
        console.warn('3D viewer:', e)
      }
    })()
    return () => {
      alive = false
      if (loaded)
        loaded.traverse((o) => {
          if (o.geometry) o.geometry.dispose()
          if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose())
        })
    }
  }, [viewer.url, viewer.file])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="viewer" role="dialog" aria-modal="true" aria-label={`3D model: ${viewer.title}`}>
      <div className="viewer-bar">
        <div>
          <div className="viewer-title">{viewer.title}</div>
          <div className="viewer-hint">
            {window.matchMedia && window.matchMedia('(pointer: coarse)').matches
              ? 'Drag to orbit, pinch to zoom, two-finger drag to pan'
              : 'Drag to orbit, scroll to zoom, right-drag to pan'}
          </div>
        </div>
        <div className="hdr-actions">
          <button className="btn" onClick={() => setFitKey((k) => k + 1)}>Fit view</button>
          <button className="btn" aria-pressed={spin} onClick={() => setSpin((s) => !s)} style={spin ? { background: 'var(--paper)', color: 'var(--ink)' } : undefined}>Auto-rotate</button>
          <button className="btn" aria-pressed={wire} onClick={() => setWire((s) => !s)} style={wire ? { background: 'var(--paper)', color: 'var(--ink)' } : undefined}>Wireframe</button>
          <button className="btn btn-icon" onClick={close} aria-label="Close 3D viewer"><IconClose /></button>
        </div>
      </div>
      <div className="viewer-stage">
        <Canvas dpr={[1, 2]} camera={{ fov: 40, position: [3, 2, 3] }} gl={{ antialias: true }}>
          <hemisphereLight args={['#bcd0ff', '#2a2350', 0.9]} />
          <directionalLight position={[5, 8, 6]} intensity={2.2} color="#fff1dd" />
          <directionalLight position={[-6, 3, -4]} intensity={0.9} color="#7f96ff" />
          <Environment resolution={128}>
            <Lightformer form="rect" intensity={2.4} color="#ffd9b0" position={[4, 3, 4]} scale={[6, 3, 1]} />
            <Lightformer form="rect" intensity={1.4} color="#9fb4ff" position={[-5, 2, -3]} scale={[6, 3, 1]} />
          </Environment>
          {group && <Model group={group} wire={wire} spin={spin} fitKey={fitKey} />}
        </Canvas>
        {!group && (
          <div className="viewer-status" role="status">
            {error || `Loading model ${Math.round(progress * 100)}%`}
          </div>
        )}
      </div>
    </div>
  )
}
