import {
  BoxGeometry, CanvasTexture, Color, ConeGeometry, ExtrudeGeometry, Group, InstancedMesh, MathUtils, Matrix4, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, Shape, SRGBColorSpace, TextureLoader, Vector3,
} from 'three'
import { PROJECTS, STATIONS, zoneOf } from '../data/content'
import { IMG } from '../data/images'
import { SIDES, STOREY, at } from './tower'
import { makeModel } from './models'

// ── Project floors ───────────────────────────────────────────────────────────
// Ten halls inside the tower, three storeys high each, in the order of the walk (data/content.js).
// Hall space: origin on the floor at the tower axis, +Z = out of the opening, +X = right on screen.
const LINES = { navis: 'Watch the clashes gather by cause.' } // this floor has no button, unlike the current walk
export const FLOORS = STATIONS.filter((s) => s.project).map((s, i) => ({
  i, id: s.project, title: s.title, text: s.text, guide: LINES[s.id] ?? s.guide, group: s.chapter, facts: PROJECTS[s.project].facts || [], color: zoneOf(s).color,
}))
export const N = FLOORS.length
const FIRST = 2, PER = 3 // first storey used, storeys per hall
export const HALL = PER * STOREY
export const floorY = (i) => (FIRST + PER * i) * STOREY
export const DIR = new Vector3(0.42, 0, 0.91).normalize() // the way every hall opens
export const RIGHT = new Vector3(DIR.z, 0, -DIR.x)
export const YAW = Math.atan2(DIR.x, DIR.z)
export const WALL = -1.7 // depth of the section plane when the hall is open
export const CAR = new Vector3(6.1, 0, 6.1) // hoist, in hall space: outside the flared base
export const SPOT = new Vector3(3.3, 0, 2.3) // where the guide stands

// real project picture on the back wall (none where the model already is a drawing)
const MURAL = { exit10: IMG.exit10Mall, marina: IMG.marina, airport: IMG.apHead, qiddiya: IMG.qiddiya, zood: IMG.zood, cma: IMG.cmaCover, titan: IMG.titan, grasshopper: IMG.grasshopper, navis: IMG.maGroups }

// plan outline of storey l in hall space
export function outline(l, k = 1) {
  const v = new Vector3()
  return Array.from({ length: SIDES }, (_, j) => { v.set(...at(j, l, k)).setY(0); return [v.dot(RIGHT), v.dot(DIR)] })
}
export function slab(l, k, t) {
  const s = new Shape()
  outline(l, k).forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z)))
  s.closePath()
  const g = new ExtrudeGeometry(s, { depth: t, bevelEnabled: false })
  g.rotateX(-Math.PI / 2)
  return g
}
// where the section plane z = d crosses the outline: [left, right]
function chord(l, d) {
  const o = outline(l, 0.985), xs = []
  o.forEach((a, i) => {
    const b = o[(i + 1) % SIDES]
    if ((a[1] - d) * (b[1] - d) < 0) xs.push(a[0] + ((b[0] - a[0]) * (d - a[1])) / (b[1] - a[1]))
  })
  return [Math.min(...xs), Math.max(...xs)]
}

const CONE = new ConeGeometry(0.11, 0.22, 4)
let blob
function shadowBlob() {
  if (blob) return blob
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 4, 64, 64, 64)
  r.addColorStop(0, 'rgba(20,8,50,0.7)'); r.addColorStop(0.55, 'rgba(20,8,50,0.38)'); r.addColorStop(1, 'rgba(20,8,50,0)')
  g.fillStyle = r; g.fillRect(0, 0, 128, 128)
  return (blob = new CanvasTexture(c))
}

// how each model stands in its hall: [scale, turn (rad)]. Tall ones stay under the 3 m ceiling.
const POSE = { exit10: [1.4, -0.55], marina: [1.4, -0.4], airport: [1.45, -0.3], qiddiya: [1.45, -0.35], zood: [1.2, -0.35], cma: [1.18, -0.2], drawings: [1.14, 0], titan: [1.18, -0.25], grasshopper: [1.2, -0.12], navis: [1.18, -0.4] }

// The orange wire box with its grips, like a section box in Revit
function sectionBox(x0, x1, z1) {
  const g = new Group(), y0 = 0.02, y1 = HALL - 0.14, p = []
  const c = [[x0, WALL], [x1, WALL], [x1, z1], [x0, z1]]
  c.forEach((a, i) => {
    const b = c[(i + 1) % 4]
    p.push(a[0], y0, a[1], b[0], y0, b[1], a[0], y1, a[1], b[0], y1, b[1], a[0], y0, a[1], a[0], y1, a[1])
  })
  const mat = new MeshBasicMaterial({ color: new Color(1.5, 0.4, 0.08), transparent: true })
  const geo = new BoxGeometry(), t = 0.035, bars = new InstancedMesh(geo, mat, p.length / 6), m = new Matrix4(), q = new Quaternion()
  for (let i = 0; i < p.length; i += 6) { // every edge runs along one axis: centre, then size
    const a = new Vector3(p[i], p[i + 1], p[i + 2]), b = new Vector3(p[i + 3], p[i + 4], p[i + 5])
    const s = b.clone().sub(a)
    s.set(Math.abs(s.x) + t, Math.abs(s.y) + t, Math.abs(s.z) + t)
    bars.setMatrixAt(i / 6, m.compose(a.add(b).multiplyScalar(0.5), q, s))
  }
  bars.frustumCulled = false
  g.add(bars)
  // grips on the faces, like the arrows of the real tool
  const zm = (WALL + z1) / 2, ym = (y0 + y1) / 2
  for (const [x, y, z, rx, rz] of [[x0, ym, zm, 0, Math.PI / 2], [x1, ym, zm, 0, -Math.PI / 2], [(x0 + x1) / 2, y0, z1, Math.PI / 2, 0]]) {
    for (const s of [1, -1]) {
      const c = new Mesh(CONE, mat)
      c.position.set(x + (rz ? s * 0.16 : 0), y, z + (rx ? s * 0.16 : 0))
      c.rotation.set(rx * s, 0, rz ? (s * Math.PI) / -2 : 0)
      g.add(c)
    }
  }
  return { g, mat }
}

export function buildHall(i) {
  const f = FLOORS[i], l0 = FIRST + PER * i, l1 = l0 + PER
  const g = new Group()
  const y0 = floorY(i)
  g.position.y = y0
  g.rotation.y = YAW
  const tint = new Color(f.color)
  const deep = new Color('#3a2790').lerp(tint, 0.16)

  const floor = new Mesh(slab(l0, 1.02, 0.14), new MeshStandardMaterial({ color: '#8f78dc', roughness: 0.75 }))
  floor.position.y = -0.14
  const ceil = new Mesh(slab(l1, 1.02, 0.14), new MeshStandardMaterial({ color: '#8772dd', roughness: 0.9 }))
  ceil.position.y = HALL - 0.14
  const a = chord(l0, WALL), b = chord(l1, WALL)
  const x0 = Math.max(a[0], b[0]), x1 = Math.min(a[1], b[1])
  const box = new BoxGeometry()
  const wall = new Mesh(box, new MeshStandardMaterial({ color: deep, roughness: 0.9, emissive: deep, emissiveIntensity: 0.22 }))
  wall.scale.set(x1 - x0, HALL - 0.14, 0.12)
  wall.position.set((x0 + x1) / 2, (HALL - 0.14) / 2, WALL - 0.02)
  // a light line where the ceiling meets the wall, in the colour of the zone
  const strip = new Mesh(box, new MeshBasicMaterial({ color: tint.clone().multiplyScalar(1.5) }))
  strip.scale.set(x1 - x0 - 0.2, 0.05, 0.05)
  strip.position.set((x0 + x1) / 2, HALL - 0.2, WALL + 0.08)
  g.add(floor, ceil, wall, strip)

  const model = makeModel(f.id)
  const [scale, turn] = POSE[f.id]
  model.group.position.set(0.45, 0, 0.75)
  model.group.scale.setScalar(scale)
  model.group.rotation.y = turn
  const sh = new Mesh(new PlaneGeometry(6.6, 5), new MeshBasicMaterial({ map: shadowBlob(), transparent: true, depthWrite: false }))
  sh.rotation.x = -Math.PI / 2
  sh.position.set(0.45, 0.008, 0.8)
  g.add(model.group, sh)
  if (MURAL[f.id]) {
    const w = 2.75, m = model.pic(MURAL[f.id], [0, 0, 0], w, w * 0.68)
    m.removeFromParent()
    m.position.set(x0 + 0.25 + w / 2, 1.72, WALL + 0.12)
    g.add(m)
  }
  const frame = sectionBox(x0 - 0.1, x1 + 0.1, Math.max(...outline(l0).map((q) => q[1])) + 0.15)
  g.add(frame.g)

  let asked = false
  return {
    group: g,
    // pictures load when the hoist is one floor away
    load() {
      if (asked) return
      asked = true
      model.pics.forEach((x) => {
        if (typeof x.src !== 'string') return
        new TextureLoader().load(x.src, (t) => {
          t.colorSpace = SRGBColorSpace
          t.anisotropy = 4
          // crop to the frame without stretching (like object-fit: cover)
          const r = t.image.width / t.image.height / (x.w / x.h)
          if (r > 1) { t.repeat.x = 1 / r; t.offset.x = (1 - 1 / r) / 2 } else { t.repeat.y = r; t.offset.y = (1 - r) / 2 }
          x.face.material.map = t
          x.face.material.color.set('#f2eee8')
          x.face.material.needsUpdate = true
        })
      })
    },
    update(open, time) {
      g.visible = open > 0.01
      if (!g.visible) return
      model.update(MathUtils.smoothstep(open, 0.55, 1), time)
      frame.mat.opacity = MathUtils.smoothstep(open, 0.05, 0.3)
      strip.visible = open > 0.4
    },
  }
}

// how far along the line hoist → guide spot the floor slab starts (0..1), for the gangway
export function slabEdge(i, spot = SPOT, l = FIRST + PER * i) {
  const o = outline(l, 1.02), p = new Vector3()
  const inside = (x, z) => { let c = false; for (let a = 0, b = SIDES - 1; a < SIDES; b = a++) if ((o[a][1] > z) !== (o[b][1] > z) && x < ((o[b][0] - o[a][0]) * (z - o[a][1])) / (o[b][1] - o[a][1]) + o[a][0]) c = !c; return c }
  for (let t = 0; t <= 1; t += 0.02) { p.lerpVectors(CAR, spot, t); if (inside(p.x, p.z)) return t + 0.04 }
  return 0.5
}
