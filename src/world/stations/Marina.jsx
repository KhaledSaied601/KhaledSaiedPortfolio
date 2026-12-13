import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import { AdditiveBlending, ConeGeometry, DoubleSide, ExtrudeGeometry, Object3D, PlaneGeometry, Shape, TorusGeometry } from 'three'
import { Station, Pad, Blob, Inst, ClashMarker, clamp, smooth, rand } from '../parts'
import { world } from '../../lib/store'
import { C, glow } from '../theme'

const hull = (() => {
  const s = new Shape()
  s.moveTo(-3, 0.9)
  s.lineTo(3.2, 0.9)
  s.quadraticCurveTo(4.6, 0.9, 4.95, 1.55)
  s.lineTo(3.4, -0.45)
  s.lineTo(-2.6, -0.45)
  s.lineTo(-3, 0.9)
  const g = new ExtrudeGeometry(s, { depth: 1.5, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.12, bevelSegments: 2 })
  g.translate(0, 0, -0.75)
  return g
})()
const sail = (() => {
  const s = new Shape()
  s.moveTo(0.6, 1.5)
  s.lineTo(0.6, 6.7)
  s.lineTo(-2.5, 1.7)
  s.lineTo(0.6, 1.5)
  return s
})()

function Yacht({ position, rotation = 0, scale = 1, phase = 0, tint = '#e9ecf8' }) {
  const g = useRef()
  useFrame(() => {
    const t = world.time
    g.current.position.y = position[1] + Math.sin(t * 1.2 + phase) * 0.09
    g.current.rotation.z = Math.sin(t * 0.9 + phase) * 0.035
    g.current.rotation.x = Math.sin(t * 0.7 + phase) * 0.02
  })
  return (
    <group ref={g} position={position} rotation-y={rotation} scale={scale}>
      <mesh geometry={hull}>
        <meshStandardMaterial color={tint} metalness={0.2} roughness={0.35} />
      </mesh>
      <mesh position={[0.2, 1.45, 0]}>
        <boxGeometry args={[2.3, 0.75, 1.1]} />
        <meshStandardMaterial color="#2a3278" metalness={0.4} roughness={0.3} />
      </mesh>
      <mesh position={[0.6, 4.1, 0]}>
        <cylinderGeometry args={[0.04, 0.07, 6.3, 8]} />
        <meshStandardMaterial color="#cfd6ea" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh>
        <shapeGeometry args={[sail]} />
        <meshStandardMaterial color="#f4f0ff" side={DoubleSide} emissive="#9aa6ff" emissiveIntensity={0.18} roughness={0.8} />
      </mesh>
    </group>
  )
}

export function Marina({ index, quality }) {
  const detail = quality === 'low' ? 0.5 : 1
  const waterGeo = useMemo(() => {
    const g = new PlaneGeometry(84, 52, Math.round(64 * detail + 8), Math.round(44 * detail + 6))
    g.rotateX(-Math.PI / 2)
    return g
  }, [detail])
  const base = useMemo(() => Float32Array.from(waterGeo.attributes.position.array), [waterGeo])
  const ribs = useRef()
  const beam = useRef()
  const ribGeo = useMemo(() => {
    const g = new TorusGeometry(5, 0.13, 8, 40, Math.PI)
    g.rotateY(Math.PI / 2)
    return g
  }, [])
  const o = useRef(new Object3D())
  const RIBS = 11

  useFrame(() => {
    const p = world.prox[index]
    if (p < 0.01 && Math.abs(world.tCam - index) > 1.6) return
    const t = world.time
    const pos = waterGeo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3]
      const z = base[i * 3 + 2]
      pos.setY(i, Math.sin(x * 0.35 + t * 1.1) * 0.08 + Math.sin(z * 0.5 - t * 1.4) * 0.06 + Math.sin((x + z) * 0.2 + t * 0.7) * 0.1)
    }
    pos.needsUpdate = true
    waterGeo.computeVertexNormals()
    const d = o.current
    for (let i = 0; i < RIBS; i++) {
      const e = smooth(0, 1, clamp(p * 1.8 - i * 0.07, 0, 1))
      d.position.set(-18 + i * 1.5, 0.3, 5)
      d.rotation.set(0, 0, 0)
      d.scale.set(1, Math.max(e, 0.001), 1)
      d.updateMatrix()
      ribs.current.setMatrixAt(i, d.matrix)
    }
    ribs.current.instanceMatrix.needsUpdate = true
    beam.current.rotation.y = t * 0.7
  })

  const r = useMemo(() => rand(11), [])
  const boats = useMemo(
    () => [
      ...[-15, -10, -5, 0, 5, 10, 15].map((x, i) => ({ p: [x + (r() - 0.5), 0.3, -2.2], rot: Math.PI / 2 + (r() - 0.5) * 0.12, s: 0.8 + r() * 0.35, ph: i * 1.3, c: i % 3 ? '#e9ecf8' : '#cfd6ea' })),
      ...[-12, -4, 6, 14].map((x, i) => ({ p: [x, 0.3, -13], rot: Math.PI / 2 + (r() - 0.5) * 0.3, s: 1.1 + r() * 0.5, ph: i * 2.1, c: '#e9ecf8' })),
    ],
    [r],
  )

  return (
    <Station index={index}>
      <Blob w={80} d={50} opacity={0.0} />
      <mesh geometry={waterGeo} position-y={0.32}>
        <meshStandardMaterial color="#082f5c" emissive="#06214a" emissiveIntensity={0.45} roughness={0.35} metalness={0.3} envMapIntensity={0.25} />
      </mesh>
      <Pad r={0.01} rings={0} />

      {/* boardwalk, fingers, piles */}
      <mesh position={[0, 0.35, 5]}>
        <boxGeometry args={[40, 0.3, 3.4]} />
        <meshStandardMaterial color="#2c3578" roughness={0.6} metalness={0.2} emissive="#3d4aa8" emissiveIntensity={0.2} />
      </mesh>
      <Inst count={14} setup={(i, d) => d.position.set(-17.5 + i * 2.7, 0.3, 2.9) && d.scale.set(0.7, 0.22, 5.4)}>
        <boxGeometry />
        <meshStandardMaterial color="#2c3578" roughness={0.6} />
      </Inst>
      <Inst count={42} setup={(i, d) => { d.position.set(-19 + (i % 21) * 1.9, -0.6, i < 21 ? 3.45 : 6.55); d.scale.set(0.2, 1.8, 0.2) }}>
        <boxGeometry />
        <meshStandardMaterial color="#59608c" />
      </Inst>

      {/* steel arch pavilion over the walkway */}
      <instancedMesh ref={ribs} args={[ribGeo, null, RIBS]} frustumCulled={false}>
        <meshStandardMaterial color={C.steel} metalness={0.6} roughness={0.35} emissive={C.steel} emissiveIntensity={0.28} />
      </instancedMesh>
      <Line points={[[-18, 5.3, 5], [-3, 5.3, 5], [-18, 0.3, 0], [-3, 0.3, 0], [-18, 0.3, 10], [-3, 0.3, 10], [-18, 3.9, 8.3], [-3, 3.9, 8.3], [-18, 3.9, 1.7], [-3, 3.9, 1.7]]} segments color={glow(C.steel, 1.5)} lineWidth={1.2} toneMapped={false} />
      <mesh position={[-10.5, 0.3, 5]} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[5.05, 5.05, 15.2, 28, 1, true, 0, Math.PI]} />
        <meshStandardMaterial color="#dfe6ff" transparent opacity={0.1} side={DoubleSide} depthWrite={false} />
      </mesh>

      {/* yachts */}
      {boats.map((b, i) => (
        <Yacht key={i} position={b.p} rotation={b.rot} scale={b.s} phase={b.ph} tint={b.c} />
      ))}

      {/* lighthouse */}
      <group position={[26, 0, -9]}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} position-y={1.9 + i * 3.8}>
            <cylinderGeometry args={[1.3 - i * 0.28, 1.55 - i * 0.28, 3.8, 18]} />
            <meshStandardMaterial color={i % 2 ? C.steel : '#eef0f8'} roughness={0.55} emissive={i % 2 ? C.steel : '#444a80'} emissiveIntensity={0.12} />
          </mesh>
        ))}
        <mesh position-y={12.2}>
          <cylinderGeometry args={[0.75, 0.75, 1.1, 14]} />
          <meshBasicMaterial color={glow('#ffe2b0', 3)} toneMapped={false} />
        </mesh>
        <group ref={beam} position-y={12.2}>
          <mesh geometry={(() => { const c = new ConeGeometry(2.2, 13, 24, 1, true); c.translate(0, -6.5, 0); c.rotateX(-Math.PI / 2); return c })()}>
            <meshBasicMaterial color="#ffe2b0" transparent opacity={0.06} depthWrite={false} blending={AdditiveBlending} side={DoubleSide} toneMapped={false} />
          </mesh>
        </group>
      </group>

      <ClashMarker position={[-3, 1.2, 5]} delay={0.4} />
      <ClashMarker position={[-14, 5.4, 5]} delay={1.1} />
    </Station>
  )
}

