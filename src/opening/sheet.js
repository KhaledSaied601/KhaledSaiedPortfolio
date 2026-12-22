import { BoxGeometry, CanvasTexture, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from 'three'
import { SIDES, STOREYS, at } from './tower'

// ── The drawing sheet ────────────────────────────────────────────────────────
// Drawn once into a canvas: red channel = ink, green channel = the lines that light up. World units, 1 : 1 with the scene.
export const SHEET = 64

const rnd = (i) => { const s = Math.sin(i * 78.233 + 4.1) * 12543.123; return s - Math.floor(s) }

// Neighbouring blocks on a street grid. Kept clear of the tower and of the name printed on the sheet.
export function contextBlocks(portrait) {
  const out = []
  let i = 0
  for (let gx = -4; gx <= 4; gx++) for (let gz = -4; gz <= 4; gz++) {
    const cx = gx * 7, cz = gz * 7
    for (const [ox, oz] of [[-1.35, -1.35], [1.35, -1.35], [-1.35, 1.35], [1.35, 1.35]]) {
      i++
      const x = cx + ox, z = cz + oz
      if (Math.hypot(x, z) < 11.5 || rnd(i) < 0.16) continue
      const named = portrait ? Math.abs(x) < 11.5 && z > 8 && z < 24 : x < -8 && x > -29 && Math.abs(z) < 9
      if (named || Math.max(Math.abs(x), Math.abs(z)) > 29) continue
      const back = Math.max(0, -z + x * -0.3) / 30 // taller away from the final camera
      out.push({ x, z, w: 1.7 + rnd(i + 50) * 0.8, d: 1.7 + rnd(i + 90) * 0.8, h: 0.7 + rnd(i + 20) * (1.6 + 7 * back) })
    }
  }
  return out
}

export function drawSheet(px, portrait, name, role) {
  const c = document.createElement('canvas')
  c.width = c.height = px
  const g = c.getContext('2d')
  const S = px / SHEET
  g.fillStyle = '#000'
  g.fillRect(0, 0, px, px)
  g.scale(S, S)
  g.translate(SHEET / 2, SHEET / 2)
  g.globalCompositeOperation = 'lighter'
  const ink = (a = 1) => `rgba(255,0,0,${a})`, hot = (a = 1) => `rgba(255,255,0,${a})`
  const line = (x1, y1, x2, y2, w, col) => { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke() }
  const text = (t, x, y, size, col, { font = '"Instrument Sans"', w = 500, align = 'left' } = {}) => { g.font = `${w} ${size}px ${font}, sans-serif`; g.textAlign = align; g.fillStyle = col; g.fillText(t, x, y) }

  // frame
  g.strokeStyle = ink(0.9); g.lineWidth = 0.14; g.strokeRect(-30.6, -30.6, 61.2, 61.2)
  g.lineWidth = 0.04; g.strokeRect(-31.1, -31.1, 62.2, 62.2)
  // faint 1 unit grid
  for (let i = -30; i <= 30; i++) { line(i, -30.6, i, 30.6, 0.015, ink(0.16)); line(-30.6, i, 30.6, i, 0.015, ink(0.16)) }

  // neighbours, hatched
  for (const b of contextBlocks(portrait)) {
    g.save()
    g.beginPath(); g.rect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d)
    g.lineWidth = 0.05; g.strokeStyle = ink(0.75); g.stroke(); g.clip()
    for (let k = -4; k < 4; k += 0.32) line(b.x + k, b.z - 2, b.x + k + 3, b.z + 2, 0.018, ink(0.45))
    g.restore()
  }
  // trees around the plaza
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2, x = Math.cos(a) * 10, z = Math.sin(a) * 10
    g.lineWidth = 0.03; g.strokeStyle = ink(0.6)
    g.beginPath(); g.arc(x, z, 0.42, 0, 7); g.stroke()
    for (let k = 0; k < 6; k++) line(x, z, x + Math.cos(k + i) * 0.4, z + Math.sin(k + i) * 0.4, 0.02, ink(0.5))
  }
  // setting-out grid with bubbles
  const G = [-6, -3, 0, 3, 6]
  G.forEach((v, i) => {
    g.setLineDash([0.7, 0.18, 0.12, 0.18])
    line(v, -11.2, v, 9, 0.035, hot(0.55)); line(-9, v, 11.2, v, 0.035, hot(0.55))
    g.setLineDash([])
    for (const [x, z, t] of [[v, -11.8, i + 1], [11.8, v, 'ABCDE'[i]]]) {
      g.lineWidth = 0.06; g.strokeStyle = hot(0.9); g.beginPath(); g.arc(x, z, 0.6, 0, 7); g.stroke()
      text(String(t), x, z + 0.27, 0.76, ink(1), { w: 700, align: 'center' })
    }
  })
  // dimension string: 4 bays at 6 000 mm (3 units on the sheet = 6 m)
  line(-6, -10, 6, -10, 0.03, ink(0.9))
  G.forEach((v, i) => {
    line(v - 0.18, -9.82, v + 0.18, -10.18, 0.06, ink(1))
    if (i < 4) text('6000', v + 1.5, -10.14, 0.46, ink(0.95), { align: 'center' })
  })
  // every floor plate on top of each other: the twist of the tower, seen from above
  for (let l = 0; l <= STOREYS; l += 1) {
    g.beginPath()
    for (let j = 0; j <= SIDES; j++) { const p = at(j, l); j ? g.lineTo(p[0], p[2]) : g.moveTo(p[0], p[2]) }
    g.lineWidth = l === 0 ? 0.13 : 0.03
    g.strokeStyle = l === 0 ? hot(1) : hot(0.5)
    g.stroke()
  }
  for (let j = 0; j < SIDES; j++) { const p = at(j, 0, 0.93); g.fillStyle = hot(1); g.fillRect(p[0] - 0.2, p[2] - 0.2, 0.4, 0.4) }
  g.lineWidth = 0.1; g.strokeStyle = ink(0.9); g.strokeRect(-1.25, -1.25, 2.5, 2.5)
  line(-1.25, -1.25, 1.25, 1.25, 0.03, ink(0.7)); line(-1.25, 1.25, 1.25, -1.25, 0.03, ink(0.7))

  // the name, printed on the sheet
  const [first, last] = name.toUpperCase().split(' ')
  const big = { font: '"Big Shoulders Display"', w: 900 }
  if (portrait) {
    text(first, -9.2, 16.1, 6.4, ink(1), big)
    text(last, -9.2, 21.4, 6.4, ink(1), big)
    text(role, -9.1, 23, 0.86, ink(1), { w: 600 })
  } else {
    text(first, -27, -0.6, 6.7, ink(1), big)
    text(last, -27, 5, 6.7, ink(1), big)
    text(role, -26.8, 6.7, 0.84, ink(1), { w: 600 })
  }
  const t = new CanvasTexture(c)
  t.anisotropy = 16
  return t
}

// The neighbours stand up as paper blocks. setHeight(k), k = 0..1
export function buildContext(portrait) {
  const blocks = contextBlocks(portrait)
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  g.fillStyle = '#f3ecff'; g.fillRect(0, 0, 128, 128)
  g.strokeStyle = '#4b3a86'; g.lineWidth = 4; g.strokeRect(0, 0, 128, 128)
  const mesh = new InstancedMesh(new BoxGeometry(), new MeshStandardMaterial({ map: new CanvasTexture(c), roughness: 0.9 }), blocks.length)
  mesh.castShadow = mesh.receiveShadow = true
  mesh.frustumCulled = false
  const m = new Matrix4(), p = new Vector3(), q = new Quaternion(), s = new Vector3()
  let prev = -1
  mesh.userData.setHeight = (k) => {
    if (k === prev) return
    prev = k
    mesh.visible = k > 0.001
    blocks.forEach((b, i) => {
      const e = Math.min(1, Math.max(0, k * 1.8 - (Math.hypot(b.x, b.z) / 40) * 0.8)) // a wave going out from the tower
      const h = Math.max(b.h * (1 - Math.pow(1 - e, 3)), 0.001)
      mesh.setMatrixAt(i, m.compose(p.set(b.x, h / 2, b.z), q, s.set(b.w, h, b.d)))
    })
    mesh.instanceMatrix.needsUpdate = true
  }
  return mesh
}
