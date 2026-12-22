import {
  BoxGeometry, CanvasTexture, Color, CylinderGeometry, Euler, Group, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PlaneGeometry, Quaternion, SphereGeometry, SRGBColorSpace, Vector3,
} from 'three'
import { iSection, member } from '../dioramas/kit'
import { drawDetail } from '../dioramas/covers'
import { IMG } from '../data/images'

// ── One small model per project ──────────────────────────────────────────────
// Each stands on its floor of the tower, about 3.4 wide × 2.5 high × 2.4 deep, base at y = 0, front towards +Z.
// They are illustrations of the work, not the project models themselves.

const O = '#ff7a2e', P = '#ff5f9e', B = '#2fb4ff', G = '#35d69a', Y = '#ffd23f', R = '#ff2747', W = '#fff3e6', D = '#2a1c66', L = '#c9b8ff'
const rnd = (i) => { const s = Math.sin(i * 91.17 + 3.3) * 7543.31; return s - Math.floor(s) }
const TAU = Math.PI * 2

const cylZ = new CylinderGeometry(1, 1, 1, 14)
cylZ.rotateX(Math.PI / 2)
const GEO = { box: new BoxGeometry(), ball: new SphereGeometry(1, 20, 14), cyl: cylZ, beam: iSection(1, 0.62, 0.11, 0.14), pane: new BoxGeometry() }
const MAT = {
  std: new MeshStandardMaterial({ roughness: 0.5, metalness: 0.05 }),
  pane: new MeshStandardMaterial({ roughness: 0.1, transparent: true, opacity: 0.42, depthWrite: false, emissive: '#2a8fd0', emissiveIntensity: 0.15 }),
}

// Collects parts by shape, draws each shape in one call, and grows them in order (o = 0..1) while k goes 0 → 1.
class Model {
  constructor() { this.group = new Group(); this.sets = {}; this.pics = []; this.k = -1 }
  add(kind, p, q, s, c, o = 0) {
    const it = { p: new Vector3(...p), q: q || new Quaternion(), s: new Vector3(...s), c, o }
    ;(this.sets[kind] ||= []).push(it)
    return it
  }
  box(p, s, c, o, r) { return this.add('box', p, r && new Quaternion().setFromEuler(new Euler(...r)), s, c, o) }
  pane(p, s, c, o, r) { return this.add('pane', p, r && new Quaternion().setFromEuler(new Euler(...r)), s, c, o) }
  ball(p, r, c, o) { return this.add('ball', p, null, [r, r, r], c, o) }
  along(kind, a, b, w, h, c, o) { const m = member(a, b); return this.add(kind, m.p, m.q, [w, h, m.s[2]], c, o) }
  bar(a, b, w, c, o, h = w) { return this.along('box', a, b, w, h, c, o) }
  beam(a, b, h, c, o) { return this.along('beam', a, b, h, h, c, o) }
  pipe(a, b, r, c, o) { return this.along('cyl', a, b, r, r, c, o) }
  // a picture on a thin board; `tex` = a texture, or a url loaded when the floor is close
  pic(src, p, w, h, ry = 0, rx = 0) {
    const g = new Group()
    const board = new Mesh(GEO.box, new MeshStandardMaterial({ color: '#efe8ff', roughness: 0.7 }))
    board.scale.set(w + 0.08, h + 0.08, 0.05)
    const face = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: '#8f86b8' }))
    face.position.z = 0.03
    if (src.isTexture) { face.material.map = src; face.material.color.set('#ffffff') }
    g.add(board, face)
    g.position.set(...p)
    g.rotation.set(rx, ry, 0, 'YXZ')
    this.group.add(g)
    this.pics.push({ g, face, src, w, h, s: g.scale })
    return g
  }
  build() {
    const c = new Color()
    this.meshes = Object.entries(this.sets).map(([kind, items]) => {
      const m = new InstancedMesh(GEO[kind], kind === 'pane' ? MAT.pane : MAT.std, items.length)
      items.forEach((it, i) => m.setColorAt(i, c.set(it.c)))
      m.frustumCulled = false
      m.userData.items = items
      this.group.add(m)
      return m
    })
    return this
  }
  update(k, time) {
    if (this.anim && k > 0) this.anim(time, k)
    else if (k === this.k) return
    this.k = k
    for (const m of this.meshes) {
      m.userData.items.forEach((it, i) => {
        const e = MathUtils.clamp(k * 1.7 - it.o * 0.7, 0, 1), g = Math.max(1 - Math.pow(1 - e, 3), 1e-4)
        _p.copy(it.p); _p.y += (1 - g) * 0.5
        m.setMatrixAt(i, _m.compose(_p, it.q, _s.copy(it.s).multiplyScalar(g)))
      })
      m.instanceMatrix.needsUpdate = true
      if (this.recolor && m.instanceColor) m.instanceColor.needsUpdate = true
    }
    for (const x of this.pics) x.s.setScalar(Math.max(1 - Math.pow(1 - MathUtils.clamp(k * 1.5, 0, 1), 3), 1e-4))
  }
}
const _m = new Matrix4(), _p = new Vector3(), _s = new Vector3(), _c = new Color(), UP = new Vector3(0, 1, 0)

function sheet(o) {
  const c = document.createElement('canvas')
  c.width = 1180; c.height = 900
  drawDetail(c.getContext('2d'), 1180, 900, o)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}

const MAKE = {
  // LOD 500 sheets for the skylight, bridges and cinema
  exit10(m) {
    m.box([-0.5, 0.05, 0], [2.6, 0.1, 2.2], L)
    for (let i = 0; i < 7; i++) {
      const x = -1.65 + i * 0.38, o = i / 8
      let a = null
      for (let k = 0; k <= 10; k++) { // skylight ribs: half circles, r = 0.95 m on posts
        const t = Math.PI * (k / 10), b = [x, 0.75 + Math.sin(t) * 0.95, Math.cos(t) * 0.95]
        if (a) { m.bar(a, b, 0.06, O, o); if (i < 6 && k > 2 && k < 10) m.pane([x + 0.19, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [0.34, 0.02, 0.28], '#9fe3ff', o + 0.15, [t - Math.PI / 20 - Math.PI / 2, 0, 0]) }
        a = b
      }
      for (const z of [-0.95, 0.95]) m.bar([x, 0.1, z], [x, 0.75, z], 0.07, O, o)
    }
    for (const z of [0.35, 0.65]) for (const y of [0.55, 0.95]) m.bar([0.65, y, z], [2.1, y, z], 0.05, P, 0.5) // the footbridge
    for (let i = 0; i < 6; i++) for (const z of [0.35, 0.65]) m.bar([0.65 + i * 0.242, i % 2 ? 0.95 : 0.55, z], [0.89 + i * 0.242, i % 2 ? 0.55 : 0.95, z], 0.035, P, 0.6)
    m.box([1.37, 0.53, 0.5], [1.5, 0.04, 0.34], W, 0.6)
    ;[IMG.exFP, IMG.exCD, IMG.exABP].forEach((s, i) => m.pic(s, [0.85 + i * 0.42, 1.3 + i * 0.12, -0.7 + i * 0.22], 1.15, 0.8, -0.3))
  },
  // a marina under coordination: quay, jetties, boats, steel canopy
  marina(m) {
    m.box([0, 0.03, 0.1], [3.7, 0.06, 2.6], '#1d8fd8')
    m.box([0, 0.12, -0.85], [3.7, 0.18, 0.75], '#f1dcc0', 0.1)
    for (let i = 0; i < 4; i++) {
      const x = -1.35 + i * 0.9
      m.box([x, 0.12, 0.35], [0.14, 0.07, 1.7], '#e9c79a', 0.2 + i * 0.05)
      for (let k = 0; k < 3; k++) {
        const z = -0.15 + k * 0.52, s = k % 2 ? 1 : 0.8, c = [W, P, Y][(i + k) % 3]
        if (rnd(i * 5 + k) < 0.15) continue
        m.box([x + 0.27, 0.13, z], [0.34 * s, 0.12, 0.16], c, 0.5 + k * 0.1)
        m.box([x + 0.27, 0.22, z], [0.14 * s, 0.09, 0.11], W, 0.55 + k * 0.1)
        m.bar([x + 0.3, 0.2, z], [x + 0.3, 0.2 + 0.65 * s, z], 0.018, W, 0.6 + k * 0.1)
      }
    }
    for (let i = 0; i < 6; i++) {
      const x = -1.6 + i * 0.64, o = 0.3 + i * 0.06
      for (const z of [-1.12, -0.6]) m.beam([x, 0.2, z], [x, 1.25, z], 0.1, O, o)
      m.beam([x, 1.3, -1.3], [x, 1.52, -0.25], 0.12, O, o)
      if (i < 5) { m.box([x + 0.32, 1.44, -0.78], [0.6, 0.03, 1.02], L, o + 0.2, [-0.207, 0, 0]); m.beam([x, 1.24, -1.12], [x + 0.64, 1.24, -1.12], 0.09, '#ffa566', o) }
    }
    m.box([0, 0.72, -0.98], [3.3, 0.16, 0.2], B, 0.8)
    for (const x of [-0.95, 0.35, 1.2]) m.ball([x, 0.85, -0.95], 0.13, R, 0.95)
  },
  // petal-shaped shells around a central garden, and a plane at the gate
  airport(m) {
    m.box([0, 0.04, 0], [3.7, 0.08, 2.6], '#ecd2ad')
    const petals = 8
    for (let i = 0; i < petals; i++) {
      const a0 = Math.PI * 0.02 + (i / petals) * TAU
      for (let r = -4; r <= 4; r++) {
        const w = 1 - (r / 4.6) ** 2, a = a0 + r * 0.075
        let p = null
        for (let k = 0; k <= 6; k++) { // rib: rises to 0.85 m then folds down to a point
          const t = k / 6, d = 0.34 + t * 1.0, h = 0.14 + Math.sin(Math.pow(t, 0.75) * Math.PI) * 0.8 * w
          const q = [Math.cos(a) * d * 1.18, h, Math.sin(a) * d * 0.92 - 0.1]
          if (p) m.bar(p, q, 0.075, r % 2 ? '#f7e3c6' : '#e2b98a', 0.15 + i * 0.06 + t * 0.15, 0.03)
          p = q
        }
      }
    }
    for (let i = 0; i < 14; i++) m.ball([Math.cos(i * 2.4) * 0.22 * rnd(i + 2), 0.2 + rnd(i) * 0.25, Math.sin(i * 2.4) * 0.22 - 0.1], 0.1, i % 2 ? G : '#1fa877', 0.6)
    for (const [x, z, s] of [[1.35, 1.0, 1], [-1.3, 1.05, 0.8]]) {
      m.pipe([x - 0.32 * s, 0.24, z], [x + 0.32 * s, 0.24, z], 0.055 * s, W, 0.85)
      m.box([x, 0.23, z], [0.14 * s, 0.02, 0.66 * s], W, 0.9)
      m.box([x - 0.28 * s, 0.33, z], [0.1 * s, 0.17 * s, 0.02], O, 0.9)
    }
  },
  // the wavy screen of beams wrapped round the hub
  qiddiya(m) {
    m.box([0, 0.04, 0], [3.6, 0.08, 2.5], '#d9b98c')
    m.box([0, 0.5, 0], [2.7, 0.9, 1.5], D, 0.05)
    m.box([0, 0.98, 0], [2.75, 0.06, 1.55], L, 0.1)
    const n = 150
    const at = (t, k) => { // rounded rectangle (superellipse) that swells with height
      const a = t * TAU, c = Math.cos(a), s = Math.sin(a), w = 1 + 0.07 * k * Math.sin(a * 5)
      return [Math.sign(c) * Math.abs(c) ** 0.45 * 1.55 * w, Math.sign(s) * Math.abs(s) ** 0.45 * 0.98 * w]
    }
    let prev = null
    for (let i = 0; i <= n; i++) {
      const t = i / n, h = 1.25 + 0.34 * Math.sin(t * TAU * 3 + 0.8), a = at(t, 0), b = at(t, 1)
      if (i < n) m.bar([a[0], 0.08, a[1]], [b[0], h, b[1]], 0.035, i % 3 ? '#ffb25e' : O, t * 0.8, 0.06)
      const top = [b[0], h, b[1]], mid = [(a[0] + b[0]) / 2, h * 0.55, (a[1] + b[1]) / 2]
      if (prev) { m.bar(prev[0], top, 0.03, O, t * 0.8 + 0.1); m.bar(prev[1], mid, 0.025, O, t * 0.8 + 0.1) }
      prev = [top, mid]
    }
    for (let i = 0; i < 5; i++) m.box([-0.9 + i * 0.45, 1.08, -0.1], [0.28, 0.14, 0.5], W, 0.7)
  },
  // four towers: slabs, glass and timber balconies
  zood(m) {
    m.box([0, 0.05, 0], [3.6, 0.1, 2.4], L)
    ;[[-1.25, -0.35, 11], [-0.35, 0.35, 8], [0.55, -0.4, 13], [1.35, 0.3, 9]].forEach(([x, z, n], t) => {
      m.pane([x, 0.1 + n * 0.085, z], [0.56, n * 0.17, 0.56], '#8fd8ff', t * 0.1)
      m.box([x, 0.1 + n * 0.085, z], [0.24, n * 0.17, 0.24], '#ffca8a', t * 0.1)
      for (let l = 0; l <= n; l++) {
        const o = t * 0.1 + (l / 14) * 0.6
        m.box([x, 0.1 + l * 0.17, z], [0.7, 0.03, 0.7], W, o)
        if (l < n) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let k = -1; k <= 1; k++) if (rnd(t * 99 + l * 7 + k + dx * 3) > 0.35)
          m.box([x + dx * 0.33 + (dz ? k * 0.21 : 0), 0.19 + l * 0.17, z + dz * 0.33 + (dx ? k * 0.21 : 0)], [dx ? 0.03 : 0.15, 0.15, dz ? 0.03 : 0.15], '#d08a4c', o + 0.1)
      }
    })
    for (let i = 0; i < 9; i++) m.ball([-1.6 + i * 0.4, 0.2, 1.0 - rnd(i) * 0.15], 0.1, i % 2 ? G : '#1fa877', 0.8)
  },
  // the ladder frames that hold the façade of the tapering octagonal tower
  cma(m) {
    m.box([0, 0.05, 0], [3.2, 0.1, 2.4], L)
    const N = 13, H = 2.45
    const at = (j, l, k) => { // octagon, flared at the base: r = 0.42 + 0.6 (1 - t)^3
      const t = l / N, r = (0.42 + 0.6 * (1 - t) ** 3) * k, a = (j / 8) * TAU + Math.PI / 8
      return [Math.cos(a) * r, 0.1 + t * (H - 0.1), Math.sin(a) * r]
    }
    for (let l = 0; l <= N; l++) {
      const o = (l / N) * 0.7, r = 0.42 + 0.6 * (1 - l / N) ** 3
      m.add('cyl', [0, 0.1 + (l / N) * (H - 0.1), 0], new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2), [r * 0.72, r * 0.72, 0.025], '#8f78e8', o)
      for (let j = 0; j < 8; j++) {
        m.bar(at(j, l, 1), at(j + 1, l, 1), 0.028, O, o)
        m.bar(at(j, l, 0.7), at(j, l, 1), 0.03, Y, o + 0.05) // bracket back to the slab
        if (l < N) for (const f of [0, 0.5]) {
          const mix = (u, v) => u.map((x, i) => x + (v[i] - x) * f)
          m.bar(mix(at(j, l, 1), at(j + 1, l, 1)), mix(at(j, l + 1, 1), at(j + 1, l + 1, 1)), f ? 0.024 : 0.042, f ? '#ffa566' : O, o + 0.05)
        }
      }
    }
    // one bracket enlarged beside it: plate, slotted bolts, tube
    m.box([1.45, 1.15, 0.2], [0.09, 1.0, 0.62], L, 0.8)
    m.box([1.32, 1.15, 0.2], [0.07, 0.62, 0.46], Y, 0.85)
    m.bar([1.3, 1.15, 0.2], [0.98, 1.15, 0.2], 0.17, O, 0.9)
    for (const y of [-0.2, 0.2]) for (const z of [-0.14, 0.14]) m.pipe([1.24, 1.15 + y, 0.2 + z], [1.32, 1.15 + y, 0.2 + z], 0.045, W, 0.95)
  },
  // the Tekla drawing on the left becomes the Revit sheet on the right
  drawings(m) {
    m.pic(sheet({ paper: '#191340', line: '#ffb27a', accent: '#ff7a2e', soft: '#2a2060', title: 'TEKLA' }), [-2.55, 1.42, -0.1], 2.5, 1.9, 0.38)
    m.pic(sheet({ paper: '#ffffff', line: '#1a1240', accent: '#1487e8', soft: '#e6f0ff', title: 'REVIT' }), [1.1, 1.42, -0.1], 2.5, 1.9, -0.38)
    m.box([-0.72, 0.05, 0.5], [0.8, 0.1, 0.8], '#ffb27a')
    m.beam([-0.72, 0.1, 0.5], [-0.72, 1.35, 0.5], 0.36, O, 0.1)
    m.beam([-0.5, 0.85, 0.5], [0.3, 0.85, 0.5], 0.32, '#ff9a5c', 0.25) // same way round as in the drawings
    m.box([-0.52, 0.85, 0.5], [0.05, 0.48, 0.3], Y, 0.3)
    for (const z of [-0.09, 0.09]) for (const y of [-0.17, 0, 0.17]) m.ball([-0.48, 0.85 + y, 0.5 + z], 0.03, W, 0.4)
    const chips = Array.from({ length: 16 }, (_, i) => m.box([0, 0, 0], [0.12, 0.12, 0.03], i % 3 ? O : B, 0.2))
    m.anim = (time) => chips.forEach((c, i) => { // annotation flying from one sheet to the other
      const t = (time * 0.16 + i / 16) % 1
      c.p.set(MathUtils.lerp(-2.3, 0.85, t), 1.7 + Math.sin(t * Math.PI) * 0.75, 0.35 + Math.sin(t * Math.PI) * 0.35 + Math.sin(i * 9) * 0.1)
      c.q.setFromAxisAngle(UP, time * 1.4 + i)
      c.s.setScalar(0.12 * Math.sin(t * Math.PI) ** 0.5 + 0.001)
    })
  },
  // Grasshopper components wired to a native Revit steel connection
  titan(m) {
    m.box([0.75, 0.05, 0], [1.9, 0.1, 1.6], L)
    m.beam([0.75, 0.1, 0], [0.75, 2.4, 0], 0.36, O, 0.4)
    m.beam([0.95, 1.55, 0], [2.0, 1.55, 0], 0.34, '#ff9a5c', 0.5)
    m.beam([0.75, 1.55, 0.2], [0.75, 1.55, 1.1], 0.34, '#ff9a5c', 0.55)
    m.box([0.95, 1.55, 0], [0.05, 0.52, 0.3], Y, 0.6)
    m.box([0.75, 1.55, 0.21], [0.3, 0.52, 0.05], Y, 0.6)
    for (const y of [-0.17, 0, 0.17]) for (const z of [-0.09, 0.09]) { m.ball([1.0, 1.55 + y, z], 0.032, W, 0.75); m.ball([0.75 + z, 1.55 + y, 0.26], 0.032, W, 0.75) }
    m.bar([0.98, 0.75, 0], [1.6, 1.38, 0], 0.09, P, 0.65)
    const nodes = [[-1.35, 2.05, G], [-1.35, 1.45, B], [-1.35, 0.85, P], [-0.45, 1.75, O], [-0.45, 1.1, Y]]
    nodes.forEach(([x, y, c], i) => { m.box([x, y, 0.2], [0.56, 0.34, 0.12], D, i * 0.06); m.box([x, y + 0.12, 0.27], [0.5, 0.07, 0.02], c, i * 0.06 + 0.05); for (const d of [-0.28, 0.28]) m.ball([x + d, y - 0.03, 0.2], 0.045, W, i * 0.06) })
    const wire = (a, b, o) => { let p = null; for (let k = 0; k <= 10; k++) { const t = k / 10, e = t * t * (3 - 2 * t), q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * e, 0.2]; if (p) m.bar(p, q, 0.022, W, o); p = q } }
    wire([-1.07, 2.02], [-0.73, 1.72], 0.3); wire([-1.07, 1.42], [-0.73, 1.72], 0.3); wire([-1.07, 1.42], [-0.73, 1.07], 0.3); wire([-1.07, 0.82], [-0.73, 1.07], 0.3)
    wire([-0.17, 1.72], [0.55, 1.95], 0.4); wire([-0.17, 1.07], [0.55, 1.2], 0.4)
  },
  // attractor façade: each fin turns and changes colour with its distance to a moving point
  grasshopper(m) {
    m.box([0, 0.05, 0], [3.7, 0.1, 1.0], L)
    const fins = []
    for (let x = 0; x < 24; x++) for (let y = 0; y < 9; y++) fins.push(m.box([-1.72 + x * 0.15, 0.25 + y * 0.255, 0], [0.135, 0.24, 0.02], P, x / 30))
    const dot = m.ball([0, 1, 0.5], 0.09, W, 0.9)
    const c1 = new Color('#6a4dff'), c2 = new Color(P), c3 = new Color(Y)
    m.recolor = true
    m.anim = (time) => {
      const ax = Math.sin(time * 0.7) * 1.4, ay = 1.3 + Math.sin(time * 1.1) * 0.8
      dot.p.set(ax, ay, 0.45)
      const mesh = m.meshes[0]
      fins.forEach((f, i) => { // angle = 80° · exp(-d² / 2σ²), σ = 0.62 m
        const d2 = (f.p.x - ax) ** 2 + (f.p.y - ay) ** 2, w = Math.exp(-d2 / (2 * 0.62 * 0.62))
        f.q.setFromAxisAngle(UP, (80 * Math.PI / 180) * w)
        w < 0.5 ? _c.lerpColors(c1, c2, w * 2) : _c.lerpColors(c2, c3, w * 2 - 1)
        mesh.setColorAt(i + 1, _c)
      })
    }
  },
  // loose clashes gather into groups by cause, then scatter again
  navis(m) {
    m.box([0, 0.05, 0], [3.6, 0.1, 2.3], L)
    for (const x of [-1.6, 1.6]) for (const z of [-0.9, 0.9]) m.beam([x, 0.1, z], [x, 2.35, z], 0.24, O, 0.1)
    for (const z of [-0.9, 0.9]) m.beam([-1.5, 2.2, z], [1.5, 2.2, z], 0.28, O, 0.2)
    m.beam([0.1, 2.2, -0.8], [0.1, 2.2, 0.8], 0.28, '#ff9a5c', 0.25)
    m.box([0.1, 1.98, 0.1], [3.4, 0.32, 0.5], B, 0.35)
    m.pipe([-1.8, 1.15, 0.5], [1.8, 1.15, 0.5], 0.085, G, 0.45)
    m.pipe([-0.95, 0.1, 0.5], [-0.95, 2.1, 0.5], 0.085, P, 0.5)
    m.pipe([1.0, 0.7, -1.1], [1.0, 0.7, 1.1], 0.085, P, 0.5)
    m.pipe([1.0, 0.7, 0.3], [1.8, 0.7, 0.3], 0.07, W, 0.55)
    const C = [[0.1, 2.05, 0.35, R], [-0.95, 1.15, 0.62, Y], [1.02, 0.78, 0.42, '#5dffc0']]
    const balls = Array.from({ length: 33 }, (_, i) => {
      const g = C[i % 3], y = 1 - (2 * (((i / 3) | 0) + 0.5)) / 11, r = Math.sqrt(1 - y * y), a = i * 2.4
      const b = m.ball([0, 0, 0], 0.06 + rnd(i) * 0.035, g[3], 0.5)
      b.near = new Vector3(g[0] + Math.cos(a) * r * 0.3, g[1] + y * 0.3, g[2] + Math.sin(a) * r * 0.3)
      b.far = new Vector3(-1.5 + rnd(i + 7) * 3, 0.45 + rnd(i + 19) * 1.7, -0.7 + rnd(i + 31) * 1.7)
      return b
    })
    m.anim = (time) => {
      const k = MathUtils.smoothstep(Math.sin(time * 0.75), -0.45, 0.45)
      balls.forEach((b, i) => { b.p.lerpVectors(b.far, b.near, k); b.p.y += Math.sin(time * 2 + i) * 0.02 * (1 - k) })
    }
  },
}

export function makeModel(id) {
  const m = new Model()
  MAKE[id](m)
  return m.build()
}
