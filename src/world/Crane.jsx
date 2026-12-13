import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import { world } from '../lib/store'
import { C, glow } from './theme'
import { Blob } from './parts'

// Lattice truss along +X (triangular section) — returns point pairs for drei <Line segments>
function jibTruss(length, w, h, step) {
  const P = []
  const n = Math.max(2, Math.round(length / step))
  const dx = length / n
  const A = (x) => [x, 0, 0]
  const B = (x) => [x, h, -w / 2]
  const D = (x) => [x, h, w / 2]
  for (let i = 0; i <= n; i++) {
    const x = i * dx
    P.push(A(x), B(x), B(x), D(x), D(x), A(x))
    if (i < n) {
      const x1 = x + dx
      P.push(A(x), A(x1), B(x), B(x1), D(x), D(x1))
      P.push(i % 2 ? A(x) : B(x), i % 2 ? B(x1) : A(x1))
      P.push(i % 2 ? A(x) : D(x), i % 2 ? D(x1) : A(x1))
    }
  }
  return P
}
// Square lattice mast along +Y
function mastTruss(height, w, step) {
  const P = []
  const n = Math.round(height / step)
  const dy = height / n
  const c = (y, i) => [(i === 0 || i === 3 ? -1 : 1) * (w / 2), y, (i < 2 ? -1 : 1) * (w / 2)]
  for (let i = 0; i <= n; i++) {
    const y = i * dy
    P.push(c(y, 0), c(y, 1), c(y, 1), c(y, 2), c(y, 2), c(y, 3), c(y, 3), c(y, 0))
    if (i < n) {
      const y1 = y + dy
      for (let k = 0; k < 4; k++) {
        const k2 = (k + 1) % 4
        P.push(c(y, k), c(y1, k))
        P.push(i % 2 ? c(y, k) : c(y, k2), i % 2 ? c(y1, k2) : c(y1, k))
      }
    }
  }
  return P
}

// A tower crane whose jib slowly swings while a steel beam hangs from the hook.
export function Crane({ height = 26, jib = 19, counter = 7, ...props }) {
  const jibRef = useRef()
  const trolley = useRef()
  const cable = useRef()
  const hook = useRef()
  const light = useRef()
  const mast = useMemo(() => mastTruss(height, 1.5, 1.6), [height])
  const jibPts = useMemo(() => jibTruss(jib, 1.3, 1.5, 1.7), [jib])
  const cwPts = useMemo(() => jibTruss(counter, 1.3, 1.5, 1.7).map(([x, y, z]) => [-x, y, z]), [counter])
  const col = glow(C.crane, 1.5)

  useFrame(() => {
    const t = world.time
    jibRef.current.rotation.y = 0.55 + Math.sin(t * 0.11) * 0.75
    const tx = 11 + Math.sin(t * 0.17) * 3.2
    trolley.current.position.x = tx
    const drop = 9 + Math.sin(t * 0.23 + 1) * 2.5
    cable.current.scale.y = drop
    cable.current.position.y = -drop / 2 - 0.5
    hook.current.position.y = -drop - 0.6
    hook.current.rotation.z = Math.sin(t * 0.9) * 0.05
    hook.current.rotation.x = Math.cos(t * 0.7) * 0.04
    light.current.visible = Math.floor(t * 1.2) % 2 === 0
  })

  return (
    <group {...props}>
      <Blob w={9} d={9} opacity={0.6} />
      {/* base */}
      <mesh position-y={0.4}>
        <boxGeometry args={[3.2, 0.8, 3.2]} />
        <meshStandardMaterial color="#6d739a" roughness={0.8} />
      </mesh>
      <Line points={mast} segments color={col} lineWidth={1.8} toneMapped={false} />
      <mesh position={[0, height + 0.5, 0]}>
        <boxGeometry args={[1.9, 1, 1.9]} />
        <meshStandardMaterial color={C.crane} metalness={0.3} roughness={0.5} emissive={C.crane} emissiveIntensity={0.12} />
      </mesh>
      {/* tower head + warning light */}
      <mesh position={[0, height + 2.6, 0]}>
        <boxGeometry args={[0.35, 3.4, 0.35]} />
        <meshStandardMaterial color={C.crane} />
      </mesh>
      <mesh ref={light} position={[0, height + 4.5, 0]}>
        <sphereGeometry args={[0.22, 12, 12]} />
        <meshBasicMaterial color={glow(C.clash, 4)} toneMapped={false} />
      </mesh>

      <group ref={jibRef} position-y={height + 1.2}>
        <group position-y={0}>
          <Line points={jibPts} segments color={col} lineWidth={1.8} toneMapped={false} />
          <Line points={cwPts} segments color={col} lineWidth={1.8} toneMapped={false} />
          {/* counterweights + cab */}
          {[0, 1, 2].map((i) => (
            <mesh key={i} position={[-counter + 0.8 + i * 1.1, 0.7, 0]}>
              <boxGeometry args={[1, 1.4, 1.5]} />
              <meshStandardMaterial color="#59608c" roughness={0.9} />
            </mesh>
          ))}
          <mesh position={[1.6, 1.0, 1.35]}>
            <boxGeometry args={[1.5, 1.4, 1.2]} />
            <meshStandardMaterial color={C.crane} metalness={0.3} emissive={C.crane} emissiveIntensity={0.1} />
          </mesh>
          {/* pendant lines to the tower head */}
          <Line points={[[0, 3.4, 0], [jib * 0.95, 0.4, 0], [0, 3.4, 0], [-counter * 0.95, 0.4, 0]]} color={col} lineWidth={1.2} toneMapped={false} opacity={0.7} transparent />
          {/* trolley, cable, hook, load */}
          <group ref={trolley} position={[11, -0.15, 0]}>
            <mesh>
              <boxGeometry args={[1, 0.4, 1.2]} />
              <meshStandardMaterial color="#59608c" />
            </mesh>
            <mesh ref={cable}>
              <boxGeometry args={[0.05, 1, 0.05]} />
              <meshBasicMaterial color={glow('#cfd6ea', 1.2)} toneMapped={false} />
            </mesh>
            <group ref={hook}>
              <mesh>
                <boxGeometry args={[0.5, 0.6, 0.5]} />
                <meshStandardMaterial color={C.crane} />
              </mesh>
              <Line points={[[-1.4, -0.9, 0], [0, 0.3, 0], [1.4, -0.9, 0]]} color="#cfd6ea" lineWidth={1} />
              <mesh position-y={-1.0}>
                <boxGeometry args={[3.2, 0.2, 0.7]} />
                <meshStandardMaterial color={C.steel} metalness={0.5} roughness={0.35} emissive={C.steel} emissiveIntensity={0.35} />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    </group>
  )
}
