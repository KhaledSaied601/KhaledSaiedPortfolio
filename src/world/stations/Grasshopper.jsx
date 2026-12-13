import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CircleGeometry, Color, Object3D } from 'three'
import { Station, Pad, Blob, Node, Wire3, smooth } from '../parts'
import { LAYOUT } from '../layout'
import { world } from '../../lib/store'
import { C, glow } from '../theme'

const NX = 24
const NY = 12
const SP = 1.18

// An attractor-driven façade (the case study from the scripts): panels open and shrink near a moving point.
export function Grasshopper({ index, quality }) {
  const detail = quality === 'low' ? 0.6 : 1
  const nx = Math.round(NX * detail)
  const ny = Math.round(NY * detail)
  const mesh = useRef()
  const att = useRef()
  const user = useRef({ x: 0, y: 7, t: -99 }) // where the visitor is pointing, and when
  const cur = useRef({ x: 0, y: 7 })
  const d = useMemo(() => new Object3D(), [])
  const col = useMemo(() => new Color(), [])
  const cA = useMemo(() => new Color(C.steel), [])
  const cB = useMemo(() => new Color(C.mep), [])
  const geo = useMemo(() => {
    const g = new CircleGeometry(0.56, 4)
    return g
  }, [])
  const W = (nx - 1) * SP * (NX / nx)
  const H = (ny - 1) * SP * (NY / ny)

  useFrame(() => {
    const p = world.prox[index]
    if (p < 0.02) return
    const t = world.time
    // follow the visitor while they are pointing at the façade; otherwise drift on its own
    const pointing = performance.now() - user.current.t < 2600
    const tx = pointing ? user.current.x : Math.sin(t * 0.55) * (W / 2 - 1.5)
    const ty = pointing ? user.current.y : 7 + Math.cos(t * 0.38) * 3.4
    cur.current.x += (tx - cur.current.x) * (pointing ? 0.35 : 0.08)
    cur.current.y += (ty - cur.current.y) * (pointing ? 0.35 : 0.08)
    const ax = cur.current.x
    const ay = cur.current.y
    att.current.position.set(ax, ay, 1.2)
    let n = 0
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const x = -W / 2 + (i / (nx - 1)) * W
        const y = 1.6 + (j / (ny - 1)) * H
        const dist = Math.hypot(x - ax, y - ay)
        const k = smooth(0, 9.5, dist)
        const ease = smooth(0, 1, Math.min(1, p * 1.6 - (i / nx) * 0.5))
        d.position.set(x, y, 0)
        d.rotation.set(0, (1 - k) * 1.3, 0)
        const s = (0.2 + 0.8 * k) * ease * (NX / nx)
        d.scale.set(s, s, s)
        d.updateMatrix()
        mesh.current.setMatrixAt(n, d.matrix)
        col.copy(cA).lerp(cB, k).multiplyScalar(0.5 + 0.7 * (1 - k))
        mesh.current.setColorAt(n, col)
        n++
      }
    mesh.current.instanceMatrix.needsUpdate = true
    mesh.current.instanceColor.needsUpdate = true
  })

  // a small Grasshopper-style definition in front of the façade
  const nodes = [
    { p: [-16.5, 3.4, 5], label: 'Slider', c: C.paper, ports: [0, 1] },
    { p: [-11.5, 6.4, 5], label: 'Attractor', c: C.steel, ports: [1, 1] },
    { p: [-11.5, 2.4, 5], label: 'Distance', c: C.mep, ports: [1, 1] },
    { p: [-6.2, 4.4, 5], label: 'Remap', c: C.green, ports: [1, 1] },
  ]
  const links = [[0, 1], [0, 2], [1, 3], [2, 3]]

  return (
    <Station index={index}>
      <Pad r={28} color={C.steel} rings={1} />
      <Blob w={40} d={16} opacity={0.4} />
      <instancedMesh ref={mesh} args={[geo, null, nx * ny]} frustumCulled={false}>
        <meshBasicMaterial side={2} toneMapped={false} />
      </instancedMesh>
      {/* invisible plane that reads the pointer: this is what makes the façade interactive */}
      <mesh
        position={[0, 7.4, 0.6]}
        onPointerMove={(e) => {
          const a = LAYOUT[index].anchor
          user.current.x = Math.max(-W / 2, Math.min(W / 2, e.point.x - a[0]))
          user.current.y = Math.max(1.5, Math.min(H + 1.6, e.point.y))
          user.current.t = performance.now()
        }}
      >
        <planeGeometry args={[W + 6, H + 6]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <group ref={att}>
        <mesh>
          <sphereGeometry args={[0.45, 20, 20]} />
          <meshBasicMaterial color={glow(C.elec, 4)} toneMapped={false} />
        </mesh>
        <mesh>
          <ringGeometry args={[1.0, 1.08, 48]} />
          <meshBasicMaterial color={glow(C.elec, 2)} toneMapped={false} transparent opacity={0.7} side={2} />
        </mesh>
      </group>
      {nodes.map((n, i) => (
        <Node key={i} position={n.p} size={[2.9, 1.25]} color={n.c} ports={n.ports} label={n.label} />
      ))}
      {links.map(([a, b], i) => (
        <Wire3 key={i} from={[nodes[a].p[0] + 1.45, nodes[a].p[1], 5.1]} to={[nodes[b].p[0] - 1.45, nodes[b].p[1], 5.1]} color={C.mep} offset={i * 0.27} lift={0.3} />
      ))}
      <Wire3 from={[nodes[3].p[0] + 1.45, nodes[3].p[1], 5.1]} to={[-W / 2 + 0.5, 6.5, 0.3]} color={C.steel} offset={0.5} lift={1.2} speed={0.28} />
    </Station>
  )
}
