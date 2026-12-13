import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import { Color, Object3D, Quaternion, Vector3 } from 'three'
import { Station, Pad, Blob, Label3D, Wire, smooth, useArrival } from '../parts'
import { world } from '../../lib/store'
import { C, glow } from '../theme'

// The façade surface that the diagrid beams follow
const surf = (u, v) => {
  const w = Math.sin(u * Math.PI * 2.4 + 0.6)
  return new Vector3(
    (u - 0.5) * 36,
    0.7 + v * (10 + 2.4 * w * (0.4 + 0.6 * v)),
    Math.sin(u * Math.PI * 1.3) * 3.4 - v * 2.4 + w * 0.9 * v,
  )
}

// A diagrid of structural members that "generates" across the façade like a Grasshopper definition running.
export function Qiddiya({ index, quality }) {
  const detail = quality === 'low' ? 0.55 : 1
  const NU = Math.round(46 * detail)
  const NV = Math.round(12 * detail) + 2
  const mesh = useRef()
  const front = useRef()
  const arrival = useArrival(index)
  const d = useMemo(() => new Object3D(), [])
  const members = useMemo(() => {
    const a = []
    const c1 = new Color(C.steel)
    const c2 = new Color('#ffd49a')
    for (let i = 0; i < NU; i++)
      for (let j = 0; j < NV; j++) {
        const u0 = i / NU, u1 = (i + 1) / NU, v0 = j / NV, v1 = (j + 1) / NV
        const pts = [
          [surf(u0, v0), surf(u1, v1)],
          [surf(u0, v1), surf(u1, v0)],
        ]
        for (const [A, B] of pts) {
          const mid = A.clone().add(B).multiplyScalar(0.5)
          const len = A.distanceTo(B)
          const q = new Quaternion()
          d.position.copy(mid)
          d.lookAt(B)
          q.copy(d.quaternion)
          a.push({ mid, len, q, u: (u0 + u1) / 2, color: c1.clone().lerp(c2, (v0 + v1) / 2) })
        }
      }
    return a
  }, [NU, NV, d])

  useFrame(() => {
    const p = world.prox[index]
    if (!mesh.current) return
    const local = arrival()
    const sweep = ((local * 0.16) % 1.7) - 0.05
    const gate = smooth(0.05, 0.5, p)
    for (let i = 0; i < members.length; i++) {
      const m = members[i]
      const s = smooth(0, 0.06, sweep - m.u) * gate
      d.position.copy(m.mid)
      d.quaternion.copy(m.q)
      const w = 0.17 * s
      d.scale.set(w, w, Math.max(m.len * 1.06 * s, 0.0001))
      d.updateMatrix()
      mesh.current.setMatrixAt(i, d.matrix)
    }
    mesh.current.instanceMatrix.needsUpdate = true
    front.current.position.x = (Math.min(Math.max(sweep, 0), 1) - 0.5) * 36
    front.current.visible = sweep > 0 && sweep < 1
  })

  return (
    <Station index={index}>
      <Pad r={26} color={C.steel} rings={1} />
      <Blob w={50} d={20} opacity={0.5} />
      {/* the building mass behind the façade */}
      <mesh position={[0, 5, -7]}>
        <boxGeometry args={[38, 10, 8]} />
        <meshStandardMaterial color="#141a50" metalness={0.5} roughness={0.4} />
      </mesh>
      <Wire size={[38, 10, 8]} position={[0, 5, -7]} color={C.mep} opacity={0.5} />
      <mesh position={[0, 0.3, -1]}>
        <boxGeometry args={[40, 0.6, 14]} />
        <meshStandardMaterial color="#232b66" roughness={0.7} emissive="#4558c8" emissiveIntensity={0.15} />
      </mesh>

      {/* the diagrid */}
      <instancedMesh ref={mesh} args={[null, null, members.length]} frustumCulled={false}>
        <boxGeometry />
        <meshStandardMaterial color={C.steel} metalness={0.6} roughness={0.35} emissive={C.steel} emissiveIntensity={0.32} />
      </instancedMesh>
      <mesh ref={front}>
        <boxGeometry args={[0.1, 14, 8]} />
        <meshBasicMaterial color={glow(C.mep, 2)} transparent opacity={0.25} toneMapped={false} depthWrite={false} />
      </mesh>

      {/* guide curves, like the Rhino curves in the workflow */}
      {[0.25, 0.55, 0.85].map((v, k) => (
        <Line key={k} points={Array.from({ length: 60 }, (_, i) => surf(i / 59, v))} color={glow(C.mep, 1.6)} lineWidth={1.2} toneMapped={false} transparent opacity={0.55} />
      ))}
      <Label3D text="15,000+ beams" sub="modeled in two days" width={9} position={[-1, 16, 2]} />
    </Station>
  )
}
