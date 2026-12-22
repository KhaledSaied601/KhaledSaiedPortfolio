import { useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import { INK, Parts, iSection, member, useCanvasTexture } from './kit'

// Cover-image scenes. Rendered to still images from studio.html (development only); not part of the site's bundle.

const T = 0.35 // wall / floor thickness (m)
// Open corner room: floor, left wall (faces +X), right/back wall (faces +Z)
function Room({ a = INK.wallA, b = INK.wallB, floor = '#5f3fe0', h = 7 }) {
  return (
    <>
      <RoundedBox args={[10, T, 10]} radius={0.08} position={[0, -T / 2, 0]} receiveShadow castShadow><meshStandardMaterial color={floor} roughness={0.85} /></RoundedBox>
      <RoundedBox args={[T, h + T, 10]} radius={0.08} position={[-5 - T / 2, h / 2 - T / 2, 0]} receiveShadow castShadow><meshStandardMaterial color={a} roughness={0.85} /></RoundedBox>
      <RoundedBox args={[10 + T, h + T, T]} radius={0.08} position={[-T / 2, h / 2 - T / 2, -5 - T / 2]} receiveShadow castShadow><meshStandardMaterial color={b} roughness={0.85} /></RoundedBox>
    </>
  )
}

// The same detail drawn twice: a beam-to-column connection with bolts, dimensions, tag, section mark and weld mark.
export function drawDetail(g, w, h, { paper, line, accent, soft, title }) {
  g.fillStyle = paper
  g.fillRect(0, 0, w, h)
  g.lineJoin = g.lineCap = 'round'
  const L = (pts, lw = 6, c = line, dash = []) => {
    g.strokeStyle = c
    g.lineWidth = lw
    g.setLineDash(dash)
    g.beginPath()
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
    g.stroke()
    g.setLineDash([])
  }
  const text = (s, x, y, px = 44, c = line, al = 'center') => {
    g.fillStyle = c
    g.font = `700 ${px}px "Instrument Sans", system-ui, sans-serif`
    g.textAlign = al
    g.textBaseline = 'middle'
    g.fillText(s, x, y)
  }
  const box = (x, y, bw, bh, fill, lw = 7) => {
    g.fillStyle = fill
    g.fillRect(x, y, bw, bh)
    L([[x, y], [x + bw, y], [x + bw, y + bh], [x, y + bh], [x, y]], lw)
  }
  // border and title block
  L([[36, 36], [w - 36, 36], [w - 36, h - 36], [36, h - 36], [36, 36]], 7)
  L([[36, h - 150], [w - 36, h - 150]], 6)
  L([[w - 330, h - 150], [w - 330, h - 36]], 6)
  text(title, 74, h - 91, 70, line, 'left')
  text('1 : 10', w - 183, h - 91, 50, accent)
  // column (two flanges + web edge lines)
  box(300, 110, 200, h - 330, soft)
  L([[332, 110], [332, h - 220]], 5)
  L([[468, 110], [468, h - 220]], 5)
  // beam
  box(536, 330, 520, 230, soft)
  L([[536, 362], [1056, 362]], 5)
  L([[536, 528], [1056, 528]], 5)
  L([[1056, 310], [1072, 400], [1040, 480], [1056, 580]], 7) // break line
  // end plate and bolts
  box(502, 290, 34, 310, accent)
  for (const y of [335, 405, 485, 555]) {
    L([[455, y], [585, y]], 5, accent)
    g.fillStyle = accent
    g.fillRect(560, y - 15, 24, 30)
    g.fillRect(442, y - 15, 24, 30)
  }
  // stiffeners
  L([[332, 345], [468, 345]], 9)
  L([[332, 545], [468, 545]], 9)
  // vertical dimension with ticks
  L([[180, 330], [180, 560]], 5, accent)
  for (const y of [330, 560]) {
    L([[150, y], [270, y]], 4, accent)
    L([[162, y + 18], [198, y - 18]], 8, accent)
  }
  g.save()
  g.translate(118, 445)
  g.rotate(-Math.PI / 2)
  text('300', 0, 0, 54, accent)
  g.restore()
  // horizontal dimension
  L([[536, 690], [1056, 690]], 5, accent)
  for (const x of [536, 1056]) {
    L([[x, 625], [x, 715]], 4, accent)
    L([[x - 18, 708], [x + 18, 672]], 8, accent)
  }
  text('1500', 796, 652, 54, accent)
  // weld mark: arrow, reference line, fillet triangle, size
  L([[545, 325], [690, 190], [960, 190]], 6)
  g.fillStyle = line
  g.beginPath()
  g.moveTo(541, 330); g.lineTo(585, 310); g.lineTo(562, 284)
  g.fill()
  L([[770, 190], [770, 246], [826, 190]], 6)
  text('6', 738, 226, 48)
  // member tag
  g.beginPath()
  g.arc(1000, 445, 58, 0, 7)
  g.fillStyle = paper
  g.fill()
  g.strokeStyle = accent
  g.lineWidth = 7
  g.stroke()
  text('B1', 1000, 449, 52, accent)
}

const steelMat = <meshStandardMaterial color={INK.steel} roughness={0.42} metalness={0.2} />
const plateMat = <meshStandardMaterial color="#ffc79e" roughness={0.4} metalness={0.2} />

// Tekla drawing on the left wall, Revit sheet on the right wall, and the real connection between them.
export function DrawingsScene() {
  const W = 1180, HH = 900
  const tekla = useCanvasTexture(W, HH, (g) => drawDetail(g, W, HH, { paper: '#191340', line: '#ffb27a', accent: '#ff7a2e', soft: '#2a2060', title: 'TEKLA' }))
  const revit = useCanvasTexture(W, HH, (g) => drawDetail(g, W, HH, { paper: '#ffffff', line: '#1a1240', accent: '#1487e8', soft: '#e6f0ff', title: 'REVIT' }))
  const geo = useMemo(() => ({ col: iSection(1.15, 1.15, 0.14, 0.16), beam: iSection(1.0, 0.72, 0.12, 0.14) }), [])
  const col = useMemo(() => [member([-0.6, 0.2, -0.4], [-0.6, 4.1, -0.4])], [])
  const beam = useMemo(() => [member([-0.6, 2.6, 0.32], [-0.6, 2.6, 3.4])], [])
  const plates = useMemo(() => [
    { p: [-0.6, 0.1, -0.4], s: [2, 0.2, 2] },
    { p: [-0.6, 2.6, 0.24], s: [0.95, 1.45, 0.14] },
  ], [])
  const bolts = useMemo(() => {
    const b = []
    for (const x of [-0.3, 0.3]) for (const y of [-0.58, -0.22, 0.22, 0.58]) b.push({ p: [-0.6 + x * 1.15, 2.6 + y, 0.36], r: [Math.PI / 2, 0, 0] })
    for (const x of [-0.8, 0.8]) for (const z of [-0.8, 0.8]) b.push({ p: [-0.6 + x, 0.28, -0.4 + z], s: [1.4, 1.4, 1.4] })
    return b
  }, [])
  // annotation travelling from the Tekla wall to the Revit wall, in an arc over the steel
  const chips = useMemo(() => Array.from({ length: 9 }, (_, i) => {
    const t = (i + 0.5) / 9, a = Math.PI / 2 * t
    const k = Math.round(t * 255)
    return { p: [-4.2 + 4.6 * Math.sin(a), 6.75 + Math.sin(t * Math.PI) * 0.75, 0.8 - 4.7 * (1 - Math.cos(a))], r: [0.5 + i, i, 0.3], s: [0.26, 0.26, 0.26], c: `rgb(${255 - k * 0.9 | 0},${122 + k * 0.25 | 0},${46 + k * 0.8 | 0})` }
  }), [])
  return (
    <group>
      <Room />
      <mesh position={[-4.96, 3.45, 0.1]} rotation={[0, Math.PI / 2, 0]} castShadow><boxGeometry args={[7.5, 5.72, 0.08]} /><meshStandardMaterial color="#fff" /></mesh>
      <mesh position={[-4.9, 3.45, 0.1]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[7.3, 5.57]} /><meshBasicMaterial map={tekla} toneMapped={false} /></mesh>
      <mesh position={[0.1, 3.45, -4.96]} castShadow><boxGeometry args={[7.5, 5.72, 0.08]} /><meshStandardMaterial color="#1a1240" /></mesh>
      <mesh position={[0.1, 3.45, -4.9]}><planeGeometry args={[7.3, 5.57]} /><meshBasicMaterial map={revit} toneMapped={false} /></mesh>
      <group position={[2.1, 0, 2.3]} scale={0.92}>
        <Parts items={col}><primitive object={geo.col} attach="geometry" />{steelMat}</Parts>
        <Parts items={beam}><primitive object={geo.beam} attach="geometry" />{steelMat}</Parts>
        <Parts items={plates}><boxGeometry />{plateMat}</Parts>
        <Parts items={bolts}><cylinderGeometry args={[0.1, 0.1, 0.16, 6]} /><meshStandardMaterial color="#fff" roughness={0.3} metalness={0.3} /></Parts>
      </group>
      <Parts items={chips}><boxGeometry /><meshBasicMaterial toneMapped={false} /></Parts>
    </group>
  )
}

// A plant-room corner: steel, ducts and pipes that clash, with the clashes gathered into three coloured groups.
export function ClashScene() {
  const geo = useMemo(() => ({ col: iSection(0.62, 0.62, 0.1, 0.1), beam: iSection(0.8, 0.46, 0.09, 0.11) }), [])
  const cols = useMemo(() => [member([-3.6, 0, -3.6], [-3.6, 6.2, -3.6]), member([3.9, 0, -3.6], [3.9, 6.2, -3.6]), member([-3.6, 0, 3.9], [-3.6, 6.2, 3.9])], [])
  const beams = useMemo(() => [
    member([-3.3, 5.6, -3.6], [3.6, 5.6, -3.6]), member([-3.6, 5.6, -3.3], [-3.6, 5.6, 3.6]),
    member([0.3, 5.6, -3.3], [0.3, 5.6, 3.9]),
  ], [])
  // clash groups: centre, colour, radius
  const groups = [
    { c: [0.3, 5.9, 1.2], col: INK.red, r: 1.45 },
    { c: [-2.9, 3.1, 1.9], col: INK.yellow, r: 1.3 },
    { c: [3.1, 2.6, -2.4], col: '#5dffc0', r: 1.3 },
  ]
  const nodes = useMemo(() => {
    const out = []
    groups.forEach((g) => {
      for (let i = 0; i < 9; i++) {
        // even spread on a sphere (golden-angle spiral)
        const y = 1 - (2 * (i + 0.5)) / 9, rr = Math.sqrt(1 - y * y), a = i * 2.39996
        out.push({ p: [g.c[0] + Math.cos(a) * rr * g.r * 0.62, g.c[1] + y * g.r * 0.62, g.c[2] + Math.sin(a) * rr * g.r * 0.62], s: Array(3).fill(0.2 + (i % 3) * 0.07), c: g.col })
      }
    })
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const pipe = (a, b, r, color) => {
    const m = member(a, b)
    return (
      <mesh position={m.p} quaternion={m.q} castShadow receiveShadow>
        <cylinderGeometry args={[r, r, m.s[2], 28]} onUpdate={(g) => { if (!g.userData.z) { g.rotateX(Math.PI / 2); g.userData.z = 1 } }} />
        <meshStandardMaterial color={color} roughness={0.35} metalness={0.1} />
      </mesh>
    )
  }
  const elbow = (p, r, color) => <mesh position={p} castShadow><sphereGeometry args={[r, 28, 20]} /><meshStandardMaterial color={color} roughness={0.35} metalness={0.1} /></mesh>
  return (
    <group>
      <Room a="#9b7bff" b="#6d4bf2" floor="#5535d8" />
      <Parts items={cols}><primitive object={geo.col} attach="geometry" />{steelMat}</Parts>
      <Parts items={beams}><primitive object={geo.beam} attach="geometry" />{steelMat}</Parts>
      {/* supply duct through the middle beam, with flanges */}
      <mesh position={[0.5, 5.15, 0.4]} castShadow receiveShadow><boxGeometry args={[8.4, 0.95, 1.35]} /><meshStandardMaterial color="#48b9ff" roughness={0.45} /></mesh>
      {[-2.2, 2.4, 4.6].map((x) => <mesh key={x} position={[x, 5.15, 0.4]} castShadow><boxGeometry args={[0.12, 1.12, 1.52]} /><meshStandardMaterial color="#d8f3ff" roughness={0.5} /></mesh>)}
      {/* pipes */}
      {pipe([-3.35, 3.2, -4.4], [-3.35, 3.2, 4.6], 0.24, INK.pink)}
      {pipe([-3.0, 2.5, -4.4], [-3.0, 2.5, 4.6], 0.18, '#ffd9e8')}
      {pipe([2.9, 0, -3.1], [2.9, 4.4, -3.1], 0.3, INK.green)}
      {elbow([2.9, 4.4, -3.1], 0.3, INK.green)}
      {pipe([2.9, 4.4, -3.1], [-4.6, 4.4, -3.1], 0.3, INK.green)}
      {pipe([4.7, 2.6, -3.1], [-1.6, 2.6, -3.1], 0.2, '#fff')}
      {elbow([-1.6, 2.6, -3.1], 0.2, '#fff')}
      {pipe([-1.6, 2.6, -3.1], [-1.6, 0, -3.1], 0.2, '#fff')}
      {/* air handling unit on the floor */}
      <RoundedBox args={[3.2, 1.7, 2]} radius={0.1} position={[1.2, 0.86, 1.6]} castShadow receiveShadow><meshStandardMaterial color="#efe8ff" roughness={0.6} /></RoundedBox>
      {[0.45, 1.95].map((x) => <group key={x} position={[x, 0.9, 2.62]}><mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.55, 0.55, 0.06, 32]} /><meshStandardMaterial color="#2b1b78" /></mesh><mesh position={[0, 0, 0.05]}><torusGeometry args={[0.55, 0.05, 10, 40]} /><meshStandardMaterial color={INK.steel} /></mesh></group>)}
      {/* the clashes and the group each belongs to */}
      <Parts items={nodes}><sphereGeometry args={[1, 20, 16]} /><meshStandardMaterial roughness={0.35} emissive="#ffffff" emissiveIntensity={0.05} /></Parts>
      {groups.map((g, i) => (
        <group key={i} position={g.c}>
          <mesh renderOrder={3}><sphereGeometry args={[g.r, 40, 30]} /><meshStandardMaterial color={g.col} transparent opacity={0.32} roughness={0.1} depthWrite={false} emissive={g.col} emissiveIntensity={0.35} /></mesh>
          <mesh rotation={[Math.PI / 2.4, 0.3, 0]}><torusGeometry args={[g.r * 1.12, 0.045, 10, 64]} /><meshBasicMaterial color={g.col} toneMapped={false} /></mesh>
        </group>
      ))}
    </group>
  )
}
