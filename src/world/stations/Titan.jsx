import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { EdgesGeometry, IcosahedronGeometry, Object3D, TorusGeometry } from 'three'
import { Station, Pad, Blob, Node, Wire3, clamp, smooth } from '../parts'
import { world } from '../../lib/store'
import { C, glow } from '../theme'

// steel frame members: [from, to] pairs of a 3 x 2 bay frame, two storeys
function frameMembers() {
  const m = []
  const bx = 5.6, bz = 5.6, h = 4.2
  const xs = [-bx * 1.5, -bx * 0.5, bx * 0.5, bx * 1.5]
  const zs = [-bz / 2, bz / 2]
  for (let s = 0; s < 2; s++) {
    for (const x of xs) for (const z of zs) m.push({ a: [x, s * h, z], b: [x, (s + 1) * h, z], w: 0.42 })
    for (const z of zs) for (let i = 0; i < 3; i++) m.push({ a: [xs[i], (s + 1) * h, z], b: [xs[i + 1], (s + 1) * h, z], w: 0.34 })
    for (const x of xs) m.push({ a: [x, (s + 1) * h, zs[0]], b: [x, (s + 1) * h, zs[1]], w: 0.3 })
  }
  return m
}

// The TitanTurtle package: a node graph that feeds a Revit steel frame assembling member by member.
export function Titan({ index }) {
  const members = useMemo(() => frameMembers().map((m, i) => ({ ...m, order: i })), [])
  const mesh = useRef()
  const shell = useRef()
  const rings = useRef()
  const d = useMemo(() => new Object3D(), [])
  const shellEdges = useMemo(() => new EdgesGeometry(new IcosahedronGeometry(2.6, 1)), [])
  const ringGeo = useMemo(() => new TorusGeometry(4, 0.035, 8, 80), [])

  useFrame(() => {
    const p = world.prox[index]
    const t = world.time
    for (let i = 0; i < members.length; i++) {
      const m = members[i]
      const e = smooth(0, 1, clamp(p * 2.1 - (m.order / members.length) * 0.95, 0, 1))
      const A = m.a, B = m.b
      const dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2]
      const len = Math.hypot(dx, dy, dz)
      // slides in from above while it appears
      d.position.set((A[0] + B[0]) / 2, (A[1] + B[1]) / 2 + (1 - e) * 7, (A[2] + B[2]) / 2)
      d.lookAt(d.position.x + dx, d.position.y + dy, d.position.z + dz)
      d.scale.set(m.w, m.w, Math.max(len * e, 0.001))
      d.updateMatrix()
      mesh.current.setMatrixAt(i, d.matrix)
    }
    mesh.current.instanceMatrix.needsUpdate = true
    shell.current.rotation.y = t * 0.35
    shell.current.rotation.x = Math.sin(t * 0.3) * 0.2
    shell.current.position.y = 15.5 + Math.sin(t * 0.8) * 0.3
    shell.current.scale.setScalar(0.4 + 0.6 * smooth(0, 0.8, p))
    rings.current.rotation.z = t * 0.25
    rings.current.rotation.x = Math.PI / 2.4 + Math.sin(t * 0.2) * 0.1
  })

  const nodes = [
    { p: [-18, 6.6, 3], label: 'Parameters', c: C.paper, ports: [0, 2] },
    { p: [-18, 2.8, 3], label: 'Profiles', c: C.mep, ports: [0, 1] },
    { p: [-12.4, 4.7, 3], label: 'C# components', c: C.violet, ports: [2, 1], w: 3.6 },
    { p: [-6.4, 4.7, 3], label: 'Revit steel', c: C.steel, ports: [1, 1] },
  ]
  const links = [[0, 2, 0], [1, 2, 1], [2, 3, 2]]

  return (
    <Station index={index}>
      <Pad r={28} color={C.violet} rings={1} />
      <Blob w={36} d={20} opacity={0.5} />
      <group position={[7, 0, 0]}>
        <instancedMesh ref={mesh} args={[null, null, members.length]} frustumCulled={false}>
          <boxGeometry />
          <meshStandardMaterial color={C.steel} metalness={0.6} roughness={0.35} emissive={C.steel} emissiveIntensity={0.3} />
        </instancedMesh>
        <group ref={shell}>
          <mesh>
            <icosahedronGeometry args={[2.6, 1]} />
            <meshStandardMaterial color="#2c2670" flatShading metalness={0.7} roughness={0.28} emissive={C.violet} emissiveIntensity={0.3} />
          </mesh>
          <lineSegments geometry={shellEdges}>
            <lineBasicMaterial color={glow(C.violet, 2.2)} toneMapped={false} />
          </lineSegments>
        </group>
        <mesh ref={rings} position={[0, 15.5, 0]} geometry={ringGeo}>
          <meshBasicMaterial color={glow(C.violet, 1.8)} toneMapped={false} transparent opacity={0.8} />
        </mesh>
      </group>
      {nodes.map((n, i) => (
        <Node key={i} position={n.p} size={[n.w || 3.0, 1.3]} color={n.c} ports={n.ports} label={n.label} />
      ))}
      {links.map(([a, b, k], i) => (
        <Wire3 key={i} from={[nodes[a].p[0] + (nodes[a].w || 3) / 2, nodes[a].p[1], 3.1]} to={[nodes[b].p[0] - (nodes[b].w || 3) / 2, nodes[b].p[1], 3.1]} color={C.mep} offset={k * 0.3} lift={0.2} />
      ))}
      <Wire3 from={[nodes[3].p[0] + 1.5, nodes[3].p[1], 3.1]} to={[2, 4.2, 0]} color={C.steel} offset={0.4} lift={1.5} speed={0.3} />
    </Station>
  )
}
