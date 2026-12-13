import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import { Color, QuadraticBezierCurve3, Vector3 } from 'three'
import { Station, Pad, Blob, Label3D, smooth, useArrival } from '../parts'
import { world } from '../../lib/store'
import { C, glow } from '../theme'

// Sheet size in world units (landscape, roughly A-series proportions 1 : 0.71)
const SW = 9
const SH = 6.4

const rect = (x0, y0, x1, y1) => [[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0], [x0, y0, 0]]
const circle = (cx, cy, r, n = 20) => Array.from({ length: n + 1 }, (_, k) => [cx + r * Math.cos((k / n) * Math.PI * 2), cy + r * Math.sin((k / n) * Math.PI * 2), 0])

// The drawing content, in the order it is rebuilt on the Revit side: view → geometry → dimensions → text/tags
const DRAWING = [
  { group: 0, pts: rect(-SW / 2 + 0.3, -SH / 2 + 0.3, SW / 2 - 0.3, SH / 2 - 0.3), w: 1 }, // border
  { group: 0, pts: rect(SW / 2 - 2.9, -SH / 2 + 0.3, SW / 2 - 0.3, -SH / 2 + 1.1), w: 1 }, // title block
  { group: 1, pts: [[-2.6, -2.0, 0], [-2.6, 1.0, 0]], w: 3 }, // column C1
  { group: 1, pts: [[2.6, -2.0, 0], [2.6, 1.0, 0]], w: 3 }, // column C2
  { group: 1, pts: [[-2.6, 1.0, 0], [0, 2.0, 0], [2.6, 1.0, 0]], w: 3 }, // rafters R1
  { group: 1, pts: [[-2.6, -0.4, 0], [2.6, -0.4, 0]], w: 2 }, // tie beam
  { group: 1, pts: [[-3.0, -2.05, 0], [-2.2, -2.05, 0]], w: 4 }, // base plates
  { group: 1, pts: [[2.2, -2.05, 0], [3.0, -2.05, 0]], w: 4 },
  { group: 2, pts: [[-2.6, -2.55, 0], [2.6, -2.55, 0]], w: 1 }, // horizontal dimension
  { group: 2, pts: [[-2.6, -2.4, 0], [-2.6, -2.7, 0]], w: 1 },
  { group: 2, pts: [[2.6, -2.4, 0], [2.6, -2.7, 0]], w: 1 },
  { group: 2, pts: [[-3.5, -2.0, 0], [-3.5, 1.0, 0]], w: 1 }, // vertical dimension
  { group: 2, pts: [[-3.65, -2.0, 0], [-3.35, -2.0, 0]], w: 1 },
  { group: 2, pts: [[-3.65, 1.0, 0], [-3.35, 1.0, 0]], w: 1 },
  { group: 3, pts: circle(-2.0, 0.3, 0.28), w: 1 }, // tags
  { group: 3, pts: circle(2.0, 0.3, 0.28), w: 1 },
  { group: 3, pts: circle(0, 2.55, 0.28), w: 1 },
  // weld mark at the right column base: arrow line, reference line and fillet-weld triangle (below the line = arrow side)
  { group: 3, pts: [[2.65, -1.8, 0], [3.35, -1.1, 0], [4.0, -1.1, 0]], w: 1.4 },
  { group: 3, pts: [[2.65, -1.8, 0], [2.85, -1.75, 0], [2.7, -1.6, 0], [2.65, -1.8, 0]], w: 1.4 }, // arrow head
  { group: 3, pts: [[3.5, -1.1, 0], [3.5, -1.38, 0], [3.78, -1.1, 0]], w: 1.4 }, // fillet triangle
  { group: 3, pts: [[1.6, -2.35, 0], [3.6, -2.35, 0]], w: 1 }, // note lines in the title block
  { group: 3, pts: [[1.6, -2.62, 0], [3.0, -2.62, 0]], w: 1 },
]

function Sheet({ position, rotationY, color, build }) {
  const refs = useRef([])
  useFrame(() => {
    const b = build ? build() : 4
    DRAWING.forEach((el, k) => {
      const ln = refs.current[k]
      if (!ln) return
      // inside a group, elements appear one after another
      const inGroup = DRAWING.filter((e) => e.group === el.group)
      const order = inGroup.indexOf(el) / inGroup.length
      ln.visible = b > el.group + order
    })
  })
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* the paper */}
      <mesh>
        <planeGeometry args={[SW, SH]} />
        <meshStandardMaterial color="#0e1430" roughness={0.8} emissive="#141c48" emissiveIntensity={0.6} />
      </mesh>
      <Line points={rect(-SW / 2, -SH / 2, SW / 2, SH / 2)} color={glow(color, 1.8)} lineWidth={2} toneMapped={false} position={[0, 0, 0.01]} />
      <group position={[0, 0, 0.03]}>
        {DRAWING.map((el, k) => (
          <Line key={k} ref={(r) => (refs.current[k] = r)} points={el.pts} color={glow(color, el.w > 2 ? 2.2 : 1.5)} lineWidth={el.w} toneMapped={false} />
        ))}
      </group>
      {/* stand */}
      <mesh position={[0, -SH / 2 - 1.1, -0.15]}>
        <boxGeometry args={[0.25, 2.2, 0.25]} />
        <meshStandardMaterial color="#2a3270" metalness={0.5} roughness={0.4} />
      </mesh>
    </group>
  )
}

// Data packets that carry the drawing information from Tekla (orange) to Revit (blue)
function Packets({ index, from, to, count = 14 }) {
  const refs = useRef([])
  const curve = useMemo(() => {
    const a = new Vector3(...from), b = new Vector3(...to)
    const mid = a.clone().add(b).multiplyScalar(0.5).add(new Vector3(0, 3.2, 2.5))
    return new QuadraticBezierCurve3(a, mid, b)
  }, [from, to])
  const cA = useMemo(() => new Color(C.steel), [])
  const cB = useMemo(() => new Color(C.mep), [])
  const tmp = useMemo(() => new Color(), [])
  const P = useMemo(() => new Vector3(), [])
  useFrame(() => {
    const gate = smooth(0.3, 0.7, world.prox[index])
    for (let k = 0; k < count; k++) {
      const m = refs.current[k]
      if (!m) continue
      const t = (world.time * 0.28 + k / count) % 1 // each packet loops along the curve
      curve.getPoint(t, P)
      m.position.copy(P)
      const s = 0.22 * gate * Math.sin(t * Math.PI) // grow and shrink along the way
      m.scale.setScalar(Math.max(s, 0.0001))
      m.rotation.set(t * 6, t * 4, 0)
      m.material.color.copy(tmp.copy(cA).lerp(cB, t).multiplyScalar(2.2))
    }
  })
  return (
    <>
      {Array.from({ length: count }, (_, k) => (
        <mesh key={k} ref={(r) => (refs.current[k] = r)}>
          <boxGeometry />
          <meshBasicMaterial toneMapped={false} />
        </mesh>
      ))}
    </>
  )
}

export function Drawings({ index }) {
  const arrival = useArrival(index)
  // Revit side rebuild progress: 0..4 groups (view, geometry, dimensions, tags), then hold and repeat
  const build = () => {
    if (world.prox[index] < 0.3) return 0
    const t = arrival() % 9 // 6 s to build, 3 s to admire
    return Math.min(4.01, t * 0.75)
  }
  const Y = 5.2
  return (
    <Station index={index}>
      <Pad r={22} color={C.mep} rings={2} />
      <Blob w={32} d={14} opacity={0.5} />
      <Sheet position={[-6, Y, 0]} rotationY={0.22} color={C.steel} />
      <Sheet position={[6.2, Y, 0]} rotationY={-0.22} color={C.mep} build={build} />
      <Packets index={index} from={[-3.2, Y + 1, 0.6]} to={[3.4, Y + 1, 0.6]} />
      <Label3D text="Tekla drawing" sub="read with Live Link Drawing" width={7.5} position={[-6, Y + SH / 2 + 1.4, 0]} />
      <Label3D text="Revit sheet" sub="rebuilt automatically" width={7.5} position={[6.2, Y + SH / 2 + 1.4, 0]} />
    </Station>
  )
}
