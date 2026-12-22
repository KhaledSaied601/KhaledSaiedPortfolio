import {
  BoxGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PlaneGeometry, Quaternion, SRGBColorSpace, Vector3,
} from 'three'
import { iSection, member } from '../dioramas/kit'
import { DIR, RIGHT, YAW, outline, slab } from './floors'
import { STOREYS, TOP } from './tower'

// ── The rooftop ending ───────────────────────────────────────────────────────
// A steel frame with one beam missing, and a crane holding that beam. Roof space = hall space (see floors.js):
// origin on the roof at the tower axis, +Z towards the visitor, +X = right on screen.
const ss = MathUtils.smoothstep
const X = 3.3, Z0 = -2.2, Z1 = 0.9, H = 2.4 // frame: half width, back line, front line, height
const MAST = -3.7, REACH = Z1 - MAST // the crane stands behind the frame; jib radius to the gap
const JIB = 6.2, BEAM = H - 0.17, HANG = 1.1 // jib height, beam axis when placed, how far above that it hangs
export const START = 0.8 // rad, crane angle on arrival (0 = over the gap)
export const ROOF_SPOT = new Vector3(3.7, 0, 2.6) // where the guide stands
// seconds after the beam is caught over the gap
const LAND = 1.5, FREE = 2, WAVE = [2.9, 6.6]
export const DONE = 4.2 // contact details appear

export const newGame = () => ({ want: START, th: START, ph: 0, v: 0, t: -1 })

// One step of the crane. g.want = angle asked for by the visitor, g.th = real angle, g.ph = swing of the load, g.t = time since the catch.
export function stepGame(g, e, dt, reduced) {
  if (e < 0.02) { Object.assign(g, newGame()); return }
  if (g.t >= 0) { g.t = reduced ? 99 : g.t + dt; g.want = 0 }
  if (e > 0.82) g.want = 0 // scrolling on places the beam as well
  const before = g.th
  // the crane turns towards the wanted angle at 1.1 rad/s at most
  g.th = reduced ? g.want : g.th + MathUtils.clamp((g.want - g.th) * 5, -1.1, 1.1) * dt
  const w = dt > 0 ? (g.th - before) / dt : 0
  // damped pendulum, pushed back by the crane's speed: ph'' = -k (ph + 0.16 w) - c ph'
  g.v += (-14 * (g.ph + 0.16 * w) - 2.6 * g.v) * dt
  g.ph = reduced ? 0 : g.ph + g.v * dt
  if (g.t < 0 && e > 0.24 && Math.abs(g.th) < 0.05) g.t = 0
}

const wave = (t) => MathUtils.clamp((t - WAVE[0]) / (WAVE[1] - WAVE[0]), 0, 1)
export const waveLevel = (t) => MathUtils.lerp(-1, STOREYS + 3, wave(t)) // storey the lights have reached
export const pullBack = (t) => ss(t, 2.2, 6)
export const night = (t) => ss(t, 1.8, 4.5)
export const knock = (t) => (t > LAND && t < LAND + 0.7 ? Math.sin((t - LAND) * 42) * Math.exp((LAND - t) * 7) * 0.09 : 0)

export function roofCamera(aspect, half, pos, tgt) {
  const portrait = aspect < 0.95
  const V = portrait ? Math.max(19, 9.4 / aspect) : Math.max(10.6, 17 / aspect), d = V / 2 / half, up = 0.17, turn = -0.14
  tgt.copy(RIGHT).multiplyScalar(portrait ? 0.9 : -1.5).setY(TOP + 3 - (portrait ? V * 0.15 : 0))
  const c = Math.cos(turn), n = Math.sin(turn)
  pos.set(DIR.x * c + DIR.z * n, 0, DIR.z * c - DIR.x * n).multiplyScalar(d * Math.cos(up)).add(tgt)
  pos.y = tgt.y + d * Math.sin(up)
}

const box = new BoxGeometry()
const bar = (a, b, w, h = w) => { const m = member(a, b); return { ...m, s: [w, h, m.s[2]] } }
function inst(geo, mat, items) {
  const m = new InstancedMesh(geo, mat, items.length), M = new Matrix4()
  items.forEach((it, i) => m.setMatrixAt(i, M.compose(new Vector3(...it.p), it.q || new Quaternion(), new Vector3(...it.s))))
  m.frustumCulled = false
  return m
}
function signTexture(name) {
  const c = document.createElement('canvas')
  c.width = 1536; c.height = 264
  const g = c.getContext('2d')
  g.font = '900 290px "Big Shoulders Display", sans-serif'
  g.textAlign = 'center'
  g.fillStyle = '#fff'
  const text = name.toUpperCase(), w = g.measureText(text).width
  g.setTransform(Math.min(1.35, 1500 / w), 0, 0, 1, 768, 0) // stretch the letters to fill the beam
  g.fillText(text, 0, 236)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}

export function buildRoof(name) {
  const g = new Group()
  g.position.y = TOP
  g.rotation.y = YAW
  const std = (color, o) => new MeshStandardMaterial({ color, roughness: 0.55, ...o })
  const deck = new Mesh(slab(STOREYS, 1.03, 0.14), std('#8f78dc', { roughness: 0.85 }))
  deck.position.y = -0.1

  // parapet with a light line
  const o = outline(STOREYS, 1.02), wall = [], line = []
  o.forEach((a, i) => {
    const b = o[(i + 1) % o.length]
    wall.push(bar([a[0], 0.2, a[1]], [b[0], 0.2, b[1]], 0.1, 0.4))
    line.push(bar([a[0], 0.42, a[1]], [b[0], 0.42, b[1]], 0.05))
  })
  const lineMat = new MeshBasicMaterial({ color: '#ff8a3d' })
  // plant on the left: air handling units, ducts, a tank
  const grey = [{ p: [-3.6, 0.4, -1.4], s: [1, 0.7, 1.7] }, { p: [-3.75, 0.32, 0.9], s: [0.9, 0.55, 1] }, { p: [3.2, 0.35, -3], s: [1.1, 0.6, 0.8] }]
  const blue = [bar([-3.6, 0.6, -0.5], [-3.6, 0.6, 0.6], 0.36, 0.28), bar([2.7, 0.4, -3.3], [0.6, 0.4, -3.9], 0.3, 0.24)]
  const pipe = [bar([-2.7, 0.12, 2.4], [-2.7, 0.12, -3], 0.09), bar([-2.5, 0.12, 2.4], [-2.5, 0.12, -3], 0.09)]
  g.add(deck, inst(box, std('#7a63cf'), wall), inst(box, lineMat, line), inst(box, std('#d9cdf5'), grey), inst(box, std('#2fb4ff'), blue), inst(box, std('#35d69a'), pipe))
  const fans = new CylinderGeometry(0.3, 0.3, 0.05, 24), fan = inst(fans, std('#2a1c66'), [{ p: [-3.6, 0.77, -1.8], s: [1, 1, 1] }, { p: [-3.6, 0.77, -1.05], s: [1, 1, 1] }, { p: [-3.75, 0.62, 0.9], s: [1, 1, 1] }])
  g.add(fan)

  // ── the frame, complete except for its front beam ──
  const steel = std('#ff7a2e', { emissive: '#ff5a10', emissiveIntensity: 0.08 })
  const plate = std('#ffd23f', { emissive: '#ffb020', emissiveIntensity: 0.2 })
  const I = iSection(1, 0.62, 0.12, 0.14)
  const xs = [-X, X], cols = [], beams = [], thin = [], plates = []
  for (const x of xs) for (const z of [Z0, Z1]) {
    cols.push(bar([x, 0, z], [x, H, z], 0.32))
    plates.push({ p: [x, 0.05, z], s: [0.55, 0.07, 0.55] })
  }
  for (const x of xs) beams.push(bar([x, BEAM, Z0 + 0.12], [x, BEAM, Z1 - 0.12], 0.34))
  beams.push(bar([-X + 0.12, BEAM, Z0], [X - 0.12, BEAM, Z0], 0.34))
  for (const x of xs) { thin.push(bar([x, 0.15, Z0], [x, BEAM - 0.2, Z1], 0.08), bar([x, 0.15, Z1], [x, BEAM - 0.2, Z0], 0.08)) }
  thin.push(bar([-X, 0.15, Z0], [0, BEAM - 0.2, Z0], 0.08), bar([X, 0.15, Z0], [0, BEAM - 0.2, Z0], 0.08))
  for (const x of xs) plates.push({ p: [x - Math.sign(x) * 0.17, BEAM, Z1], s: [0.05, 0.42, 0.3] }) // cleats waiting for the beam
  g.add(inst(I, steel, cols), inst(I, steel, beams), inst(box, std('#ff5f9e'), thin), inst(box, plate, plates))

  // the gap, marked in light
  const gapMat = new MeshBasicMaterial({ color: new Color(1.6, 0.5, 0.12), transparent: true, depthWrite: false })
  const gap = new Mesh(box, gapMat)
  gap.scale.set(2 * X - 0.42, 0.34, 0.22)
  gap.position.set(0, BEAM, Z1)
  g.add(gap)

  // ── the last beam, with the sign on it ──
  const last = new Group()
  last.rotation.order = 'YXZ'
  const lastMat = std('#ff8038', { emissive: '#ff5a10', emissiveIntensity: 0.3 })
  const signMat = new MeshBasicMaterial({ map: signTexture(name), transparent: true, side: DoubleSide, depthWrite: false })
  const sign = new Mesh(new PlaneGeometry(6, 1.03), signMat)
  sign.position.set(0, 0.74, 0.06)
  last.add(inst(I, lastMat, [bar([-X + 0.22, 0, 0], [X - 0.22, 0, 0], 0.34)]), sign)
  last.add(inst(box, std('#3a2c70'), [-2.7, -1.35, 0, 1.35, 2.7].map((x) => ({ p: [x, 0.62, -0.02], s: [0.04, 0.95, 0.04] })))) // sign posts
  // lifting gear: hook, spreader bar, two slings
  const rig = new Group()
  rig.rotation.order = 'YXZ'
  const dark = std('#241a48')
  rig.add(
    inst(box, std('#ffc02e', { emissive: '#ff9a1a', emissiveIntensity: 0.15 }), [{ p: [0, 1.62, 0], s: [5.4, 0.1, 0.1] }, { p: [0, 2.08, 0], s: [0.2, 0.26, 0.2] }]),
    inst(box, dark, [bar([-2.5, 1.62, 0], [0, 2.05, 0], 0.035), bar([2.5, 1.62, 0], [0, 2.05, 0], 0.035)]),
  )
  const slings = inst(box, dark, [{ p: [-2.5, 0.88, 0], s: [0.035, 1.5, 0.035] }, { p: [2.5, 0.88, 0], s: [0.035, 1.5, 0.035] }])
  rig.add(slings)
  g.add(last, rig)

  // ── crane ──
  const yellow = std('#ffc02e', { emissive: '#ff9a1a', emissiveIntensity: 0.12 })
  const lattice = (a, b, w, n, P) => {
    const out = []
    for (const s of [-w, w]) for (const t of [-w, w]) out.push(bar(P(s, a, t), P(s, b, t), 0.07))
    for (let i = 0; i < n; i++) {
      const u = a + ((b - a) * i) / n, v = a + ((b - a) * (i + 1)) / n, k = i % 2 ? w : -w
      for (const s of [-w, w]) out.push(bar(P(s, u, k), P(s, v, -k), 0.035), bar(P(k, u, s), P(-k, v, s), 0.035))
    }
    return out
  }
  const mast = inst(box, yellow, lattice(0, JIB - 0.2, 0.22, 13, (x, y, z) => [x, y, z]))
  mast.position.z = MAST
  const top = new Group()
  top.position.set(0, JIB, MAST)
  top.add(
    inst(box, yellow, lattice(-2.3, 6.3, 0.16, 20, (x, z, y) => [x, y, z])),
    inst(box, yellow, [bar([0, 0, 0], [0, 0.95, 0], 0.12), bar([0, 0.95, 0], [0, 0.18, 5.2], 0.03), bar([0, 0.95, 0], [0, 0.18, -2.1], 0.03)]),
    inst(box, dark, [{ p: [0, -0.3, -2], s: [0.7, 0.7, 0.6] }, { p: [0, -0.2, REACH], s: [0.34, 0.1, 0.4] }]),
  )
  const cable = new Mesh(box, dark)
  g.add(mast, top, cable)
  const beacon = new Mesh(new CylinderGeometry(0.09, 0.09, 0.16, 12), new MeshBasicMaterial())
  beacon.position.set(0, 1.05, 0)
  top.add(beacon)

  // sparks from both ends when the beam lands
  const n = 70, sparks = new InstancedMesh(box, new MeshBasicMaterial({ color: new Color(3, 1.5, 0.45) }), n)
  sparks.frustumCulled = false
  const rnd = (i) => { const s = Math.sin(i * 78.233 + 4.1) * 43758.5453; return s - Math.floor(s) }
  g.add(sparks)

  const K = { m: new Matrix4(), p: new Vector3(), q: new Quaternion(), s: new Vector3(), off: new Color('#6f5fa8'), on: new Color(2.3, 1.35, 0.7) }
  const hang = (obj, th, ph, y) => { // where a load hangs below the jib: L = rope length, sideways offset = L sin(ph)
    const s = (JIB - y) * Math.sin(ph)
    obj.position.set(REACH * Math.sin(th) + s * Math.cos(th), y, MAST + REACH * Math.cos(th) - s * Math.sin(th))
    obj.rotation.set(0, th, ph)
  }
  return {
    group: g,
    update(game, time) {
      const t = game.t
      const down = t < 0 ? 0 : ss(t, 0.25, LAND)
      const y = BEAM + HANG * (1 - down)
      const free = ss(t, FREE, FREE + 1.6) // the crane lets go, lifts its hook and turns away
      const ph = game.ph * (1 - ss(t, 0, 0.8))
      const th = game.th * (1 - down)
      hang(last, th, ph, y)
      const turn = th + free * 0.9
      const ry = y + free * 1.5
      hang(rig, turn, ph, ry)
      slings.visible = t < FREE
      top.rotation.y = turn
      const a = rig.position
      cable.position.set(a.x, (ry + 2.1 + JIB) / 2, a.z)
      cable.scale.set(0.035, Math.max(JIB - ry - 2.1, 0.01), 0.035)
      gap.visible = t < LAND
      gapMat.opacity = (0.28 + 0.22 * Math.sin(time * 4)) * (1 - down)
      // the sign flickers on like a neon tube
      const lit = t < FREE + 0.2 ? 0 : t < FREE + 1 ? (Math.sin(t * 47) + Math.sin(t * 31) > 0.2 ? 0.9 : 0.15) : 1
      signMat.color.lerpColors(K.off, K.on, lit)
      steel.emissiveIntensity = 0.08 + 0.35 * lit
      lineMat.color.setRGB(1, 0.42, 0.16).multiplyScalar(0.8 + 1.2 * lit)
      beacon.material.color.setRGB(3, 0.25, 0.2).multiplyScalar(0.25 + 0.75 * Math.max(0, Math.sin(time * 2.4)))
      const u = t - LAND
      sparks.visible = u > 0 && u < 1.3
      if (sparks.visible) {
        for (let i = 0; i < n; i++) { // free fall: y = v t - g t² / 2, with g = 7 at this scale
          const k = i % 2 ? 1 : -1, a1 = rnd(i) * 6.28, v = 0.8 + rnd(i + 90) * 2.6, z = Math.max(0, 1 - u / (0.6 + 0.7 * rnd(i + 200)))
          K.p.set(k * (X - 0.2) + Math.cos(a1) * v * u, Math.max(0.03, BEAM + (1 + rnd(i + 50) * 2.6) * u - 3.5 * u * u), Z1 + 0.15 + Math.sin(a1) * v * u)
          sparks.setMatrixAt(i, K.m.compose(K.p, K.q, K.s.setScalar(0.055 * z + 1e-5)))
        }
        sparks.instanceMatrix.needsUpdate = true
      }
    },
  }
}
