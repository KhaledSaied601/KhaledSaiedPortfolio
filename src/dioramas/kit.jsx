import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, Color, ExtrudeGeometry, Matrix4, Quaternion, Euler, SRGBColorSpace, Shape, Vector3 } from 'three'

// ── Diorama kit ──────────────────────────────────────────────────────────────
// Shared pieces for the small studio-lit models: the LOD building on the Classic page, and the scenes that the
// Drawings and Navisworks cover images are rendered from (studio.html). Units are metres.

export const INK = {
  steel: '#ff8038', steelDark: '#d95a1c', plate: '#ffb27a', bolt: '#fff1e2',
  deck: '#c9b8ff', slab: '#6c4be0', base: '#4a2fc4', baseTop: '#7f5cf5',
  wallA: '#b79bff', wallB: '#ff5f9e', glass: '#6fd6ff', mep: '#35b8ff', green: '#38dca0', pink: '#ff5f9e',
  yellow: '#ffd23f', red: '#ff3d55', paper: '#fbf7ff', ink: '#1a1240', mass: '#a78bfa',
}

const clamp01 = (x) => Math.min(1, Math.max(0, x))
const ease = (x) => 1 - Math.pow(1 - x, 3)

// I / H section, extruded 1 m along +Z and centred, so scaling z by L gives a member of length L.
// h = depth, b = flange width, tw / tf = web / flange thickness (m).
export function iSection(h, b, tw, tf) {
  const s = new Shape()
  const x = b / 2, y = h / 2, w = tw / 2
  const pts = [[-x, -y], [x, -y], [x, -y + tf], [w, -y + tf], [w, y - tf], [x, y - tf], [x, y], [-x, y], [-x, y - tf], [-w, y - tf], [-w, -y + tf], [-x, -y + tf]]
  pts.forEach(([a, c], i) => (i ? s.lineTo(a, c) : s.moveTo(a, c)))
  s.closePath()
  const g = new ExtrudeGeometry(s, { depth: 1, bevelEnabled: false })
  g.translate(0, 0, -0.5)
  return g
}

// Rotation that lays a member (local +Z = its axis) from a to b with its web vertical.
const _m = new Matrix4(), _up = new Vector3(0, 1, 0), _alt = new Vector3(1, 0, 0)
export function member(a, b, extra = {}) {
  const A = new Vector3(...a), B = new Vector3(...b)
  const d = B.clone().sub(A)
  const L = d.length()
  d.normalize()
  _m.lookAt(d, new Vector3(), Math.abs(d.y) > 0.99 ? _alt : _up) // +Z towards d
  return { p: A.add(B).multiplyScalar(0.5).toArray(), q: new Quaternion().setFromRotationMatrix(_m), s: [1, 1, L], ...extra }
}

// A set of identical parts drawn in one call, appearing with the LOD.
//   items: { p, r | q, s, o, c }   o = 0..1 order of appearance inside its stage, c = colour
//   from:  the stage at which the parts are complete; they build up while lod goes from (from - 1) to from
//   to:    (optional) the stage at which they are gone again
//   lod:   a ref { current: number }, 0 = LOD 100 … 4 = LOD 500
export function Parts({ items, from = 0, to = Infinity, lod, drop = 1.4, children, shadow = true }) {
  const ref = useRef()
  const last = useRef(-1)
  const data = useMemo(
    () => items.map((it) => ({
      p: new Vector3(...it.p),
      q: it.q || new Quaternion().setFromEuler(new Euler(...(it.r || [0, 0, 0]))),
      s: new Vector3(...(it.s || [1, 1, 1])),
      o: it.o ?? 0,
    })),
    [items],
  )
  useLayoutEffect(() => {
    last.current = -1
    if (items[0] && items[0].c) {
      const c = new Color()
      items.forEach((it, i) => ref.current.setColorAt(i, c.set(it.c)))
      ref.current.instanceColor.needsUpdate = true
    }
  }, [items])
  const t = useMemo(() => ({ m: new Matrix4(), p: new Vector3(), s: new Vector3() }), [])
  useFrame(() => {
    const L = lod ? lod.current : 99
    if (Math.abs(L - last.current) < 1e-4) return
    last.current = L
    let any = false
    data.forEach((d, i) => {
      // each part takes 40 % of the stage to arrive; the start is spread over the first 60 % by its order
      const inn = ease(clamp01((L - (from - 1) - d.o * 0.6) / 0.4))
      const out = 1 - clamp01((L - (to - 1) - d.o * 0.5) / 0.3)
      const k = Math.max(inn * out, 1e-5)
      if (k > 0.001) any = true
      t.p.copy(d.p)
      t.p.y += (1 - inn) * drop
      t.s.copy(d.s).multiplyScalar(k)
      ref.current.setMatrixAt(i, t.m.compose(t.p, d.q, t.s))
    })
    ref.current.visible = any
    ref.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]} castShadow={shadow} receiveShadow={shadow} frustumCulled={false}>
      {children}
    </instancedMesh>
  )
}

// Draw into a canvas once and use it as a texture.
export function useCanvasTexture(w, h, draw) {
  return useMemo(() => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    draw(c.getContext('2d'), w, h)
    const t = new CanvasTexture(c)
    t.colorSpace = SRGBColorSpace
    t.anisotropy = 8
    return t
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w, h])
}

export function StudioLights({ size = 14, map = 2048 }) {
  return (
    <>
      <hemisphereLight args={['#f4ecff', '#8a62e8', 1.55]} />
      <directionalLight
        position={[9, 16, 11]} intensity={2.15} color="#fff3e6" castShadow
        shadow-mapSize={[map, map]} shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-radius={5}
        shadow-camera-left={-size} shadow-camera-right={size} shadow-camera-top={size} shadow-camera-bottom={-size} shadow-camera-far={60}
      />
      <directionalLight position={[-12, 6, 4]} intensity={0.5} color="#ff7ab8" />
      <directionalLight position={[6, 4, -12]} intensity={0.45} color="#5cc8ff" />
    </>
  )
}
