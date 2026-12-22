import { useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import { INK, Parts, iSection, member, useCanvasTexture } from './kit'

// ── The LOD building ─────────────────────────────────────────────────────────
// One small steel frame shown at five levels of development. `lod` (ref) runs 0 → 4:
//   0 LOD 100 the mass · 1 LOD 200 grid + generic members · 2 LOD 300 real sections, decks, bracing
//   3 LOD 400 plates, bolts, façade rails · 4 LOD 500 glass, façade fins, the finished building in use
const X = [-4.5, -1.5, 1.5, 4.5] // grid 1–4
const Z = [-3, 0, 3] // grid A–C
const H = 2.4 // storey height
// the top storey stops at grid 3, leaving a roof terrace
const lastX = (level) => (level === 3 ? 2 : 3)

function useModel() {
  return useMemo(() => {
    const m = { cols: [], beams: [], secs: [], decks: [], plates: [], bolts: [], base: [], rails: [], glass: [], fins: [], braces: [], gussets: [] }
    const order = (x, y, z) => (y / (3 * H)) * 0.7 + ((x + 4.5) / 9) * 0.2 + ((z + 3) / 6) * 0.1 // bottom-up, left to right
    // end plate + 2 × 2 bolts at a beam end. dir = axis of the beam ('x' or 'z'), sgn = which end
    const joint = (x, y, z, dir, sgn) => {
      const o = order(x, y, z)
      const off = 0.17 * sgn // face of the column
      m.plates.push(dir === 'x' ? { p: [x - off, y, z], s: [0.05, 0.44, 0.24], o } : { p: [x, y, z - off], s: [0.24, 0.44, 0.05], o })
      for (const a of [-0.07, 0.07]) for (const b of [-0.13, 0.13])
        m.bolts.push(dir === 'x' ? { p: [x - off - 0.04 * sgn, y + b, z + a], r: [0, 0, Math.PI / 2], o } : { p: [x + a, y + b, z - off - 0.04 * sgn], r: [Math.PI / 2, 0, 0], o })
    }
    for (let l = 1; l <= 3; l++) {
      const y = l * H, nx = lastX(l)
      for (let i = 0; i <= nx; i++) for (let k = 0; k < 3; k++) {
        m.cols.push(member([X[i], y - H, Z[k]], [X[i], y, Z[k]], { o: order(X[i], y - H, Z[k]) }))
        if (l === 1) {
          m.base.push({ p: [X[i], 0.03, Z[k]], s: [0.6, 0.06, 0.6], o: order(X[i], 0, Z[k]) })
          for (const a of [-0.22, 0.22]) for (const b of [-0.22, 0.22]) m.bolts.push({ p: [X[i] + a, 0.1, Z[k] + b], o: 0 })
        }
        if (i < nx) {
          m.beams.push(member([X[i] + 0.17, y - 0.17, Z[k]], [X[i + 1] - 0.17, y - 0.17, Z[k]], { o: order(X[i], y, Z[k]) }))
          joint(X[i], y - 0.17, Z[k], 'x', -1)
          joint(X[i + 1], y - 0.17, Z[k], 'x', 1)
        }
        if (k < 2) {
          m.beams.push(member([X[i], y - 0.17, Z[k] + 0.17], [X[i], y - 0.17, Z[k + 1] - 0.17], { o: order(X[i], y, Z[k]) }))
          joint(X[i], y - 0.17, Z[k], 'z', -1)
          joint(X[i], y - 0.17, Z[k + 1], 'z', 1)
        }
        if (i < nx && k < 2) {
          for (const f of [1 / 3, 2 / 3]) m.secs.push(member([X[i] + 3 * f, y - 0.13, Z[k] + 0.1], [X[i] + 3 * f, y - 0.13, Z[k + 1] - 0.1], { o: order(X[i], y, Z[k]) }))
          m.decks.push({ p: [X[i] + 1.5, y + 0.06, Z[k] + 1.5], s: [2.98, 0.12, 2.98], o: order(X[i], y, Z[k]) })
        }
      }
      // X-bracing in the left end bay, front half
      m.braces.push(member([-4.5, y - H + 0.15, 0.15], [-4.5, y - 0.3, 2.85], { o: l / 4 }), member([-4.5, y - H + 0.15, 2.85], [-4.5, y - 0.3, 0.15], { o: l / 4 }))
      m.gussets.push({ p: [-4.5, y - H / 2 - 0.07, 1.5], s: [0.05, 0.5, 0.5], r: [Math.PI / 4, 0, 0], o: l / 4 })
      for (const z of [0.3, 2.7]) m.gussets.push({ p: [-4.5, y - H + 0.3, z], s: [0.05, 0.42, 0.42], o: l / 4 })

      // façade on the front (+z) and right (+x) faces
      const xEnd = X[nx]
      const n = Math.round((xEnd + 4.5) / 0.5)
      for (const dy of [0.12, H - 0.2]) {
        m.rails.push({ p: [(xEnd - 4.5) / 2, y - H + dy, 3.42], s: [xEnd + 4.5 + 0.5, 0.05, 0.05], o: l / 4 })
        m.rails.push({ p: [xEnd + 0.42, y - H + dy, 0], s: [0.05, 0.05, 6.84], o: l / 4 })
      }
      for (let a = 0; a < n; a++) {
        const x = -4.25 + a * 0.5
        fin(m, x, y - H / 2, 3.56, 0, x)
      }
      for (let a = 0; a < 13; a++) {
        const z = -3 + a * 0.5
        fin(m, xEnd + 0.56, y - H / 2, z, Math.PI / 2, 4.5 + (3 - z))
      }
      for (let i = 0; i < nx; i++) m.glass.push({ p: [X[i] + 1.5, y - H / 2, 3.32], s: [2.9, H - 0.2, 0.05], o: l / 4 })
      for (let k = 0; k < 2; k++) m.glass.push({ p: [xEnd + 0.32, y - H / 2, Z[k] + 1.5], s: [0.05, H - 0.2, 2.9], o: l / 4 })
    }
    return m
  }, [])
}

// Attractor façade, like the Grasshopper study: each fin turns and changes colour with its distance d (m, measured
// along the façade) from an attractor point near the front-right corner. angle = 75° · exp(-d² / 2σ²), σ = 3.2 m
function fin(m, x, y, z, face, along) {
  const d = Math.hypot(along - 3.4, (y - 3.4) * 1.3)
  const w = Math.exp(-(d * d) / (2 * 3.2 * 3.2))
  // violet → pink → yellow as w goes 0 → 0.5 → 1
  const stops = [[122, 92, 255], [255, 95, 158], [255, 210, 63]]
  const seg = w < 0.5 ? 0 : 1, f = (w - seg * 0.5) * 2
  const rgb = stops[seg].map((a, i) => Math.round(a + (stops[seg + 1][i] - a) * f))
  m.fins.push({ p: [x, y, z], r: [0, face + (75 * Math.PI) / 180 * w, 0], s: [0.3, 2.2, 0.035], o: Math.min(1, d / 11), c: `rgb(${rgb.join()})` })
}

function GridBubble({ x, z, text, lod }) {
  const tex = useCanvasTexture(128, 128, (g) => {
    g.beginPath()
    g.arc(64, 64, 56, 0, 7)
    g.fillStyle = '#fbf7ff'
    g.fill()
    g.lineWidth = 7
    g.strokeStyle = '#ff8038'
    g.stroke()
    g.fillStyle = '#1a1240'
    g.font = '700 64px "Instrument Sans", system-ui, sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(text, 64, 69)
  })
  const items = useMemo(() => [{ p: [x, 0.03, z], r: [-Math.PI / 2, 0, 0] }], [x, z])
  return (
    <Parts items={items} from={1} lod={lod} drop={0} shadow={false}>
      <circleGeometry args={[0.42, 32]} />
      <meshBasicMaterial map={tex} toneMapped={false} />
    </Parts>
  )
}

export function SteelBuilding({ lod }) {
  const m = useModel()
  const geo = useMemo(() => ({
    col: iSection(0.3, 0.3, 0.05, 0.05),
    beam: iSection(0.34, 0.18, 0.04, 0.045),
    sec: iSection(0.24, 0.12, 0.03, 0.035),
  }), [])
  const mass = useMemo(() => [
    { p: [0, H, 0], s: [9.4, 2 * H, 6.4] },
    { p: [-1.5, 2.5 * H, 0], s: [6.4, H, 6.4], o: 0.15 },
  ], [])
  const grid = useMemo(() => [
    ...X.map((x, i) => ({ p: [x, 0.02, 0.6], s: [0.035, 0.01, 9.4], o: i / 8 })),
    ...Z.map((z, i) => ({ p: [-0.6, 0.02, z], s: [11.6, 0.01, 0.035], o: 0.4 + i / 8 })),
  ], [])
  const generic = useMemo(() => [
    ...m.cols.map((c) => ({ ...c, s: [0.26, 0.26, c.s[2]] })),
    ...m.beams.map((c) => ({ ...c, s: [0.16, 0.26, c.s[2]] })),
  ], [m])
  const trees = useMemo(() => [[5.9, 4.6, 1], [6.5, -2.6, 1.25], [-6.4, 4.7, 0.85], [6.7, 1.4, 0.8], [-6.6, -3.6, 1.1]], [])
  const trunk = useMemo(() => trees.map(([x, z, s], i) => ({ p: [x, 0.35 * s, z], s: [s, s, s], o: i / 6 })), [trees])
  const crown = useMemo(() => trees.map(([x, z, s], i) => ({ p: [x, 1.25 * s, z], s: [s, s * 1.15, s], o: i / 6, c: i % 2 ? '#38dca0' : '#23b98a' })), [trees])
  const roof = useMemo(() => [{ p: [-3, 3 * H + 0.4, -1.2], s: [1.6, 0.6, 1.1] }, { p: [-0.6, 3 * H + 0.35, -1.4], s: [1, 0.5, 1], o: 0.2 }], [])
  const terrace = useMemo(() => [{ p: [3, 2 * H + 0.3, -1.8], s: [1.8, 0.35, 0.7] }, { p: [3, 2 * H + 0.3, 1.9], s: [1.8, 0.35, 0.5], o: 0.2 }], [])

  return (
    <group>
      <RoundedBox args={[15.6, 0.9, 12]} radius={0.35} smoothness={5} position={[0, -0.47, 0]} receiveShadow castShadow>
        <meshStandardMaterial color={INK.baseTop} roughness={0.75} />
      </RoundedBox>
      <RoundedBox args={[10.6, 0.2, 7.6]} radius={0.09} position={[0, -0.08, 0]} receiveShadow>
        <meshStandardMaterial color="#9a7dff" roughness={0.8} />
      </RoundedBox>

      {/* LOD 100 */}
      <Parts items={mass} from={-1} to={1} lod={lod} drop={0}>
        <boxGeometry />
        <meshStandardMaterial color={INK.mass} roughness={0.55} />
      </Parts>

      {/* LOD 200 */}
      <Parts items={grid} from={1} lod={lod} drop={0} shadow={false}>
        <boxGeometry />
        <meshBasicMaterial color="#ffd9bf" toneMapped={false} />
      </Parts>
      {X.map((x, i) => <GridBubble key={i} x={x} z={5.45} text={String(i + 1)} lod={lod} />)}
      {Z.map((z, i) => <GridBubble key={i} x={-6.6} z={z} text={'ABC'[i]} lod={lod} />)}
      <Parts items={generic} from={1} to={2} lod={lod}>
        <boxGeometry />
        <meshStandardMaterial color="#d9ccff" roughness={0.7} />
      </Parts>

      {/* LOD 300 */}
      <Parts items={m.cols} from={2} lod={lod}><primitive object={geo.col} attach="geometry" /><meshStandardMaterial color={INK.steel} roughness={0.45} metalness={0.15} /></Parts>
      <Parts items={m.beams} from={2} lod={lod}><primitive object={geo.beam} attach="geometry" /><meshStandardMaterial color={INK.steel} roughness={0.45} metalness={0.15} /></Parts>
      <Parts items={m.secs} from={2} lod={lod}><primitive object={geo.sec} attach="geometry" /><meshStandardMaterial color="#ff9a5c" roughness={0.5} metalness={0.1} /></Parts>
      <Parts items={m.braces} from={2} lod={lod}><cylinderGeometry args={[0.05, 0.05, 1, 10]} onUpdate={(g) => { if (!g.userData.z) { g.rotateX(Math.PI / 2); g.userData.z = 1 } }} /><meshStandardMaterial color={INK.pink} roughness={0.5} /></Parts>
      <Parts items={m.decks} from={2} lod={lod}><boxGeometry /><meshStandardMaterial color={INK.deck} roughness={0.8} /></Parts>

      {/* LOD 400 */}
      <Parts items={m.base} from={3} lod={lod} drop={0.5}><boxGeometry /><meshStandardMaterial color={INK.plate} roughness={0.4} metalness={0.2} /></Parts>
      <Parts items={m.plates} from={3} lod={lod} drop={0.5}><boxGeometry /><meshStandardMaterial color={INK.plate} roughness={0.4} metalness={0.2} /></Parts>
      <Parts items={m.gussets} from={3} lod={lod} drop={0.5}><boxGeometry /><meshStandardMaterial color={INK.plate} roughness={0.4} metalness={0.2} /></Parts>
      <Parts items={m.bolts} from={3} lod={lod} drop={0.6}><cylinderGeometry args={[0.035, 0.035, 0.07, 6]} /><meshStandardMaterial color={INK.bolt} roughness={0.3} metalness={0.4} /></Parts>
      <Parts items={m.rails} from={3} lod={lod} drop={0.8}><boxGeometry /><meshStandardMaterial color="#fff1e2" roughness={0.5} /></Parts>

      {/* LOD 500 */}
      <Parts items={m.glass} from={4} lod={lod} drop={0.6} shadow={false}><boxGeometry /><meshStandardMaterial color={INK.glass} roughness={0.12} metalness={0.1} transparent opacity={0.34} emissive="#2a8fd0" emissiveIntensity={0.25} /></Parts>
      <Parts items={m.fins} from={4} lod={lod} drop={0.8}><boxGeometry /><meshStandardMaterial roughness={0.5} /></Parts>
      <Parts items={roof} from={4} lod={lod}><boxGeometry /><meshStandardMaterial color="#efe8ff" roughness={0.7} /></Parts>
      <Parts items={terrace} from={4} lod={lod}><boxGeometry /><meshStandardMaterial color={INK.green} roughness={0.9} /></Parts>
      <Parts items={trunk} from={4} lod={lod} drop={0}><cylinderGeometry args={[0.07, 0.09, 0.7, 8]} /><meshStandardMaterial color="#7a4a3a" roughness={0.9} /></Parts>
      <Parts items={crown} from={4} lod={lod} drop={0}><icosahedronGeometry args={[0.72, 1]} /><meshStandardMaterial roughness={0.9} flatShading /></Parts>
    </group>
  )
}
