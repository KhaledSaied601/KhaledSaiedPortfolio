import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Object3D } from 'three'
import { Station, Pad, Blob, Wire, clamp, smooth, getWindowTexture } from '../parts'
import { world } from '../../lib/store'
import { C, glow } from '../theme'

function Tower({ index, x, z, floors, floorH = 3, w = 6.4, twist = 0.07, delay = 0, tint = C.glass }) {
  const slabs = useRef()
  const glass = useRef()
  const cap = useRef()
  const d = useMemo(() => new Object3D(), [])
  useFrame(() => {
    const p = world.prox[index]
    const t = world.time
    let top = 0
    for (let k = 0; k < floors; k++) {
      const e = smooth(0, 1, clamp(p * 1.9 - k * 0.04 - delay, 0, 1))
      const a = k * (twist + 0.012 * Math.sin(t * 0.35 + x * 0.1))
      const taper = 1 - (k / floors) * 0.16
      d.position.set(0, k * floorH + 0.14, 0)
      d.rotation.set(0, a, 0)
      d.scale.set(w * 1.05 * taper * Math.max(e, 0.001), 0.28, w * 1.05 * taper * Math.max(e, 0.001))
      d.updateMatrix()
      slabs.current.setMatrixAt(k, d.matrix)
      d.position.set(0, k * floorH + floorH / 2 + 0.14, 0)
      d.scale.set(w * taper, Math.max((floorH - 0.28) * e, 0.001), w * taper)
      d.updateMatrix()
      glass.current.setMatrixAt(k, d.matrix)
      if (e > 0.5) top = k
    }
    slabs.current.instanceMatrix.needsUpdate = true
    glass.current.instanceMatrix.needsUpdate = true
    cap.current.position.y = (top + 1) * floorH + 0.6
    cap.current.rotation.y = top * (twist + 0.012 * Math.sin(t * 0.35 + x * 0.1))
  })
  return (
    <group position={[x, 0.6, z]}>
      <instancedMesh ref={slabs} args={[null, null, floors]} frustumCulled={false}>
        <boxGeometry />
        <meshStandardMaterial color="#d9def5" metalness={0.3} roughness={0.4} emissive="#4a56a6" emissiveIntensity={0.3} />
      </instancedMesh>
      <instancedMesh ref={glass} args={[null, null, floors]} frustumCulled={false} renderOrder={2}>
        <boxGeometry />
        <meshStandardMaterial color={tint} transparent opacity={0.42} metalness={0.85} roughness={0.12} envMapIntensity={1.6} depthWrite={false} emissive="#ffc98a" emissiveMap={getWindowTexture()} emissiveIntensity={1.1} />
      </instancedMesh>
      <mesh ref={cap}>
        <boxGeometry args={[w * 0.5, 0.3, w * 0.5]} />
        <meshBasicMaterial color={glow('#ffd9a0', 2.6)} toneMapped={false} />
      </mesh>
    </group>
  )
}

// Four twisting towers, like the four towers whose interiors were modeled to LOD 300.
export function Zood({ index }) {
  return (
    <Station index={index}>
      <Pad r={30} color={C.glass} rings={1} />
      <Blob w={56} d={30} opacity={0.5} />
      <mesh position={[0, 0.3, 0]}>
        <boxGeometry args={[46, 0.6, 18]} />
        <meshStandardMaterial color="#1a2160" roughness={0.6} emissive="#4558c8" emissiveIntensity={0.14} />
      </mesh>
      <Wire size={[46, 0.6, 18]} position={[0, 0.3, 0]} color={C.mep} opacity={0.5} />
      <Tower index={index} x={-15} z={-2} floors={9} delay={0.0} twist={0.075} />
      <Tower index={index} x={-5} z={3} floors={12} delay={0.08} twist={-0.07} tint="#9fb4ff" />
      <Tower index={index} x={5.5} z={-3} floors={14} delay={0.16} twist={0.065} />
      <Tower index={index} x={16} z={2} floors={10} delay={0.24} twist={-0.08} tint="#9fb4ff" />
    </Station>
  )
}
