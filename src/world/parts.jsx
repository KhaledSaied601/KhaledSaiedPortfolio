import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Line, useCursor } from '@react-three/drei'
import {
  CanvasTexture,
  Color,
  DoubleSide,
  MathUtils,
  Object3D,
  SRGBColorSpace,
  EdgesGeometry,
  BoxGeometry,
  QuadraticBezierCurve3,
  Vector3,
} from 'three'
import { world } from '../lib/store'
import { openProject } from '../lib/nav'
import { STATIONS } from '../data/content'
import { LAYOUT } from './layout'
import { C, glow } from './theme'

// ── shared tiny helpers ──────────────────────────────────────────────────────
export const clamp = MathUtils.clamp
export const lerp = MathUtils.lerp
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
export const rand = (seed) => {
  // deterministic pseudo-random so scenes look the same on every load
  let s = seed >>> 0 || 1
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}
const unitBox = new BoxGeometry(1, 1, 1)
export const boxEdges = new EdgesGeometry(unitBox)

// seconds since this station was last arrived at (so "generate" animations always start from the beginning)
export function useArrival(index) {
  const s = useRef({ t0: 0, was: false })
  return () => {
    const p = world.prox[index]
    if (p > 0.25 && !s.current.was) {
      s.current.was = true
      s.current.t0 = world.time
    } else if (p < 0.08) s.current.was = false
    return world.time - s.current.t0
  }
}

// ── a station: positions its children, culls itself when far, handles hover/click ──
export function Station({ index, children, interactive = true }) {
  const g = useRef()
  const [hover, setHover] = useState(false)
  const st = STATIONS[index]
  const canOpen = interactive && !!st.project
  useCursor(hover && canOpen)
  useFrame(() => {
    const far = Math.abs(world.tCam - index) > 2.2
    if (g.current.visible === far) g.current.visible = !far
    if (hover && canOpen) world.hot[index] = Math.min(1, world.hot[index] + 0.1)
  })
  return (
    <group
      ref={g}
      position={LAYOUT[index].anchor}
      onPointerOver={canOpen ? (e) => (e.stopPropagation(), setHover(true)) : undefined}
      onPointerOut={canOpen ? () => setHover(false) : undefined}
      onClick={canOpen ? (e) => (e.stopPropagation(), openProject(st.project)) : undefined}
    >
      {children}
    </group>
  )
}

// ── soft fake shadow under objects ───────────────────────────────────────────
let blobTex
function getBlobTex() {
  if (blobTex) return blobTex
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62)
  gr.addColorStop(0, 'rgba(0,0,0,0.85)')
  gr.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = gr
  g.fillRect(0, 0, 128, 128)
  blobTex = new CanvasTexture(c)
  return blobTex
}
export function Blob({ w = 6, d = 6, opacity = 0.7, position = [0, 0.03, 0] }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position={position} renderOrder={1}>
      <planeGeometry args={[w, d]} />
      <meshBasicMaterial map={getBlobTex()} transparent opacity={opacity} depthWrite={false} toneMapped={false} />
    </mesh>
  )
}

// ── glowing ground pad ───────────────────────────────────────────────────────
export function Pad({ r = 8, color = C.violet, rings = 2, y = 0.04 }) {
  return (
    <group position-y={y}>
      <mesh rotation-x={-Math.PI / 2}>
        <circleGeometry args={[r, 72]} />
        <meshStandardMaterial color="#12183f" roughness={0.9} transparent opacity={0.9} />
      </mesh>
      {Array.from({ length: rings }).map((_, i) => (
        <mesh key={i} rotation-x={-Math.PI / 2} position-y={0.01 * (i + 1)}>
          <ringGeometry args={[r - 0.12 - i * 0.9, r - i * 0.9, 96]} />
          <meshBasicMaterial color={glow(color, i === 0 ? 2.6 : 1.2)} toneMapped={false} transparent opacity={i === 0 ? 1 : 0.55} side={DoubleSide} />
        </mesh>
      ))}
    </group>
  )
}

// ── wire outline of a box ────────────────────────────────────────────────────
export function Wire({ size = [1, 1, 1], position, rotation, color = C.paper, k = 1.6, opacity = 1 }) {
  return (
    <lineSegments geometry={boxEdges} scale={size} position={position} rotation={rotation}>
      <lineBasicMaterial color={glow(color, k)} toneMapped={false} transparent={opacity < 1} opacity={opacity} />
    </lineSegments>
  )
}

// ── a pulsing clash marker (red is reserved for clashes) ─────────────────────
export function ClashMarker({ position = [0, 0, 0], size = 0.32, delay = 0 }) {
  const core = useRef()
  const ring = useRef()
  useFrame(() => {
    const t = world.time * 1.3 + delay
    const k = (t % 1.5) / 1.5
    ring.current.scale.setScalar(0.5 + k * 3)
    ring.current.material.opacity = (1 - k) * 0.85
    core.current.scale.setScalar(1 + Math.sin(t * 7) * 0.14)
  })
  return (
    <group position={position}>
      <mesh ref={core}>
        <octahedronGeometry args={[size, 0]} />
        <meshBasicMaterial color={glow(C.clash, 3.2)} toneMapped={false} />
      </mesh>
      <mesh ref={ring} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[size * 1.1, size * 1.3, 40]} />
        <meshBasicMaterial color={glow(C.clash, 2.4)} transparent depthWrite={false} toneMapped={false} side={DoubleSide} />
      </mesh>
    </group>
  )
}

// ── text in 3D (canvas sprite) ───────────────────────────────────────────────
function drawLabel(cv, text, sub, color, align) {
  const g = cv.getContext('2d')
  g.clearRect(0, 0, cv.width, cv.height)
  g.textBaseline = 'alphabetic'
  g.textAlign = align
  const x = align === 'left' ? 16 : align === 'right' ? cv.width - 16 : cv.width / 2
  g.shadowColor = 'rgba(5,8,30,0.9)'
  g.shadowBlur = 12
  g.fillStyle = color
  g.font = '800 92px "Big Shoulders Display","Barlow Condensed","Arial Narrow",sans-serif'
  g.fillText(text, x, sub ? 96 : 120)
  if (sub) {
    g.shadowBlur = 8
    g.fillStyle = 'rgba(238,240,248,0.78)'
    g.font = '500 38px "Instrument Sans",system-ui,sans-serif'
    g.fillText(sub, x, 154)
  }
}
export function Label3D({ text, sub, position, width = 6, color = C.paper, align = 'center' }) {
  const cv = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 768
    c.height = 192
    return c
  }, [])
  const tex = useMemo(() => {
    const t = new CanvasTexture(cv)
    t.colorSpace = SRGBColorSpace
    t.anisotropy = 4
    return t
  }, [cv])
  useEffect(() => {
    drawLabel(cv, text, sub, color, align)
    tex.needsUpdate = true
    const redraw = () => {
      drawLabel(cv, text, sub, color, align)
      tex.needsUpdate = true
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(redraw)
  }, [cv, tex, text, sub, color, align])
  return (
    <sprite position={position} scale={[width, width / 4, 1]} renderOrder={5}>
      <spriteMaterial map={tex} transparent depthWrite={false} toneMapped={false} />
    </sprite>
  )
}

// ── lit-window texture for towers ────────────────────────────────────────────
let winTex
export function getWindowTexture() {
  if (winTex) return winTex
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 32
  const g = c.getContext('2d')
  g.fillStyle = '#000'
  g.fillRect(0, 0, 128, 32)
  const r = rand(7)
  for (let x = 0; x < 16; x++) {
    if (r() < 0.78) {
      g.fillStyle = r() < 0.85 ? '#ffd9a0' : '#bfe6ff'
      g.fillRect(x * 8 + 1, 6, 6, 20)
    }
  }
  winTex = new CanvasTexture(c)
  winTex.colorSpace = SRGBColorSpace
  return winTex
}

// ── a steel/concrete frame that "builds itself" ──────────────────────────────
// `built` is a number or function returning floors built (0..floors, fractional while growing).
export function TowerFrame({
  nx = 3, nz = 3, bx = 3, bz = 3, floors = 10, floorH = 3.2, built = floors,
  frame = '#8f98c4', slab = '#b9c0e0', glass = C.glass, lit = 0, glassLag = 1.6, withGlass = true,
}) {
  const cols = useRef()
  const slabs = useRef()
  const panes = useRef()
  const glassMat = useRef()
  const last = useRef(-1)
  const dummy = useMemo(() => new Object3D(), [])
  const W = (nx - 1) * bx
  const D = (nz - 1) * bz
  const grid = useMemo(() => {
    const a = []
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) a.push([-W / 2 + i * bx, -D / 2 + j * bz])
    return a
  }, [nx, nz, bx, bz, W, D])
  const colCount = grid.length * floors

  const apply = (b) => {
    let n = 0
    for (let k = 0; k < floors; k++) {
      const f = clamp(b - k, 0, 1)
      for (const [x, z] of grid) {
        dummy.position.set(x, k * floorH + (f * floorH) / 2, z)
        dummy.scale.set(0.46, Math.max(f * floorH, 0.0001), 0.46)
        dummy.updateMatrix()
        cols.current.setMatrixAt(n++, dummy.matrix)
      }
    }
    cols.current.instanceMatrix.needsUpdate = true
    for (let k = 0; k <= floors; k++) {
      const f = clamp(b - k + 0.35, 0, 1)
      dummy.position.set(0, k * floorH + 0.12, 0)
      dummy.scale.set((W + 1.1) * Math.max(f, 0.0001), 0.24, (D + 1.1) * Math.max(f, 0.0001))
      dummy.updateMatrix()
      slabs.current.setMatrixAt(k, dummy.matrix)
    }
    slabs.current.instanceMatrix.needsUpdate = true
    if (withGlass) {
      for (let k = 0; k < floors; k++) {
        const f = clamp(b - k - glassLag, 0, 1)
        dummy.position.set(0, k * floorH + floorH / 2 + 0.12, 0)
        dummy.scale.set(W + 0.9, Math.max(f * (floorH - 0.25), 0.0001), D + 0.9)
        dummy.updateMatrix()
        panes.current.setMatrixAt(k, dummy.matrix)
      }
      panes.current.instanceMatrix.needsUpdate = true
    }
  }

  useFrame(() => {
    const b = typeof built === 'function' ? built() : built
    if (Math.abs(b - last.current) > 0.0008) {
      apply(b)
      last.current = b
    }
    if (glassMat.current) glassMat.current.emissiveIntensity = lerp(glassMat.current.emissiveIntensity, lit * 1.5, 0.05)
  })

  return (
    <group>
      <instancedMesh ref={cols} args={[null, null, colCount]} frustumCulled={false}>
        <boxGeometry />
        <meshStandardMaterial color={frame} metalness={0.45} roughness={0.5} />
      </instancedMesh>
      <instancedMesh ref={slabs} args={[null, null, floors + 1]} frustumCulled={false}>
        <boxGeometry />
        <meshStandardMaterial color={slab} metalness={0.2} roughness={0.7} emissive="#4a56a6" emissiveIntensity={0.25} />
      </instancedMesh>
      {withGlass && (
        <instancedMesh ref={panes} args={[null, null, floors]} frustumCulled={false} renderOrder={2}>
          <boxGeometry />
          <meshStandardMaterial
            ref={glassMat}
            color={glass}
            transparent
            opacity={0.3}
            metalness={0.85}
            roughness={0.12}
            envMapIntensity={1.6}
            depthWrite={false}
            emissive="#ffc98a"
            emissiveMap={getWindowTexture()}
            emissiveIntensity={0}
          />
        </instancedMesh>
      )}
    </group>
  )
}

// ── static instanced set ─────────────────────────────────────────────────────
// <Inst count={n} setup={(i, obj) => { obj.position.set(...) }}><boxGeometry/><meshStandardMaterial/></Inst>
export function Inst({ count, setup, children, ...props }) {
  const ref = useRef()
  useLayoutEffect(() => {
    const o = new Object3D()
    for (let i = 0; i < count; i++) {
      o.position.set(0, 0, 0)
      o.rotation.set(0, 0, 0)
      o.scale.set(1, 1, 1)
      o.quaternion.identity()
      setup(i, o)
      o.updateMatrix()
      ref.current.setMatrixAt(i, o.matrix)
    }
    ref.current.instanceMatrix.needsUpdate = true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count])
  return (
    <instancedMesh ref={ref} args={[null, null, count]} frustumCulled={false} {...props}>
      {children}
    </instancedMesh>
  )
}

// ── three discipline layers that converge onto a building as you arrive (the "federated model") ──
export function DisciplineLayers({ index, w, d, h, y0 = 0, colors = [C.steel, C.mep, C.green] }) {
  const g = useRef([])
  useFrame(() => {
    const p = world.prox[index]
    g.current.forEach((m, k) => {
      if (!m) return
      const open = (1 - p) * (1 - p)
      m.position.y = y0 + h / 2 + (k - 1) * open * h * 1.15
      m.scale.set(w + (k - 1) * open * 1.4, h * 0.98, d + (k - 1) * open * 1.4)
      m.material.opacity = 0.25 + 0.75 * p
    })
  })
  return (
    <group>
      {colors.map((c, k) => (
        <lineSegments key={k} ref={(el) => (g.current[k] = el)} geometry={boxEdges}>
          <lineBasicMaterial color={glow(c, 1.7)} toneMapped={false} transparent />
        </lineSegments>
      ))}
    </group>
  )
}

// A rounded "Grasshopper style" node with ports, used by the node graphs
export function Node({ position, size = [2.6, 1.3], color = C.paper, ports = [1, 1], label }) {
  const [w, h] = size
  return (
    <group position={position}>
      <mesh>
        <boxGeometry args={[w, h, 0.18]} />
        <meshStandardMaterial color="#1a2260" metalness={0.2} roughness={0.5} emissive={color} emissiveIntensity={0.12} />
      </mesh>
      <lineSegments geometry={boxEdges} scale={[w + 0.04, h + 0.04, 0.2]}>
        <lineBasicMaterial color={glow(color, 1.8)} toneMapped={false} />
      </lineSegments>
      {Array.from({ length: ports[0] }).map((_, i) => (
        <mesh key={'i' + i} position={[-w / 2, h / 2 - ((i + 0.5) * h) / ports[0], 0.1]}>
          <sphereGeometry args={[0.1, 10, 10]} />
          <meshBasicMaterial color={glow(color, 2.4)} toneMapped={false} />
        </mesh>
      ))}
      {Array.from({ length: ports[1] }).map((_, i) => (
        <mesh key={'o' + i} position={[w / 2, h / 2 - ((i + 0.5) * h) / ports[1], 0.1]}>
          <sphereGeometry args={[0.1, 10, 10]} />
          <meshBasicMaterial color={glow(color, 2.4)} toneMapped={false} />
        </mesh>
      ))}
      {label && <Label3D text={label} position={[0, 0, 0.3]} width={w * 0.92} color="#eef0f8" />}
    </group>
  )
}

// A wire between two points with a light pulse travelling along it
export function Wire3({ from, to, color = C.mep, speed = 0.35, offset = 0, lift = 0 }) {
  const pulse = useRef()
  const curve = useMemo(() => {
    const a = new Vector3(...from)
    const b = new Vector3(...to)
    const mid = a.clone().lerp(b, 0.5)
    mid.y += lift
    return new QuadraticBezierCurve3(a, mid, b)
  }, [from, to, lift])
  const pts = useMemo(() => curve.getPoints(28), [curve])
  useFrame(() => {
    const t = (world.time * speed + offset) % 1
    pulse.current.position.copy(curve.getPoint(t))
  })
  return (
    <group>
      <Line points={pts} color={glow(color, 1.6)} lineWidth={1.4} toneMapped={false} transparent opacity={0.8} />
      <mesh ref={pulse}>
        <sphereGeometry args={[0.13, 10, 10]} />
        <meshBasicMaterial color={glow(color, 4)} toneMapped={false} />
      </mesh>
    </group>
  )
}

