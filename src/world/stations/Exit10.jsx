import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import { DoubleSide, MeshStandardMaterial, Object3D } from 'three'
import { Station, Pad, Blob, Inst, ClashMarker, Wire, clamp, smooth } from '../parts'
import { world } from '../../lib/store'
import { C, glow } from '../theme'

const FRAMES = 9
const LEN = 36
const SPAN = 8 // half span
const EAVE = 7
const RIDGE = 10

// A steel portal-frame venue (columns, rafters, purlins, base plates and anchor bolts)
// that assembles frame by frame, with a bridge to the cinema block.
export function Exit10({ index, quality }) {
  const cols = useRef()
  const rafters = useRef()
  const roof = useRef()
  const o = useRef(new Object3D())
  const roofMat = useMemo(() => new MeshStandardMaterial({ color: C.glass, transparent: true, opacity: 0.3, side: DoubleSide, depthWrite: false, metalness: 0.7, roughness: 0.2 }), [])
  const spacing = LEN / (FRAMES - 1)
  const rLen = Math.hypot(SPAN, RIDGE - EAVE)
  const rAng = Math.atan2(RIDGE - EAVE, SPAN)

  useFrame(() => {
    const p = world.prox[index]
    if (!cols.current.parent.visible && p < 0.01) return
    const d = o.current
    let n = 0
    let m = 0
    for (let f = 0; f < FRAMES; f++) {
      const k = clamp(p * 1.9 - f * 0.1, 0, 1)
      const e = smooth(0, 1, k)
      const x = -LEN / 2 + f * spacing
      for (const s of [-1, 1]) {
        d.position.set(x, (EAVE * e) / 2, s * SPAN)
        d.rotation.set(0, 0, 0)
        d.scale.set(0.5, Math.max(EAVE * e, 0.001), 0.5)
        d.updateMatrix()
        cols.current.setMatrixAt(n++, d.matrix)
        d.position.set(x, EAVE + ((RIDGE - EAVE) * e) / 2 + 0.15, s * SPAN * 0.5)
        d.rotation.set(0, 0, 0)
        d.rotation.x = s * rAng
        d.scale.set(0.42, 0.55, Math.max(rLen * e, 0.001))
        d.updateMatrix()
        rafters.current.setMatrixAt(m++, d.matrix)
      }
    }
    cols.current.instanceMatrix.needsUpdate = true
    rafters.current.instanceMatrix.needsUpdate = true
    roof.current.position.y = (1 - smooth(0.35, 1, p)) * 9
    roofMat.opacity = 0.34 * smooth(0.3, 1, p)
  })

  return (
    <Station index={index}>
      <Pad r={26} color={C.steel} />
      <Blob w={50} d={30} opacity={0.5} />

      {/* columns + rafters */}
      <instancedMesh ref={cols} args={[null, null, FRAMES * 2]} frustumCulled={false}>
        <boxGeometry />
        <meshStandardMaterial color={C.steel} metalness={0.55} roughness={0.38} emissive={C.steel} emissiveIntensity={0.18} />
      </instancedMesh>
      <instancedMesh ref={rafters} args={[null, null, FRAMES * 2]} frustumCulled={false}>
        <boxGeometry />
        <meshStandardMaterial color={C.steel} metalness={0.55} roughness={0.38} emissive={C.steel} emissiveIntensity={0.18} />
      </instancedMesh>

      {/* purlins */}
      <Inst count={10} setup={(i, d) => {
        const s = i < 5 ? -1 : 1
        const t = (i % 5) / 4
        d.position.set(0, EAVE + (RIDGE - EAVE) * t + 0.45, s * SPAN * (1 - t) )
        d.scale.set(LEN + 0.6, 0.12, 0.12)
      }}>
        <boxGeometry />
        <meshStandardMaterial color="#cfd6ea" metalness={0.5} roughness={0.4} />
      </Inst>

      {/* base plates and anchor bolts */}
      <Inst count={FRAMES * 2} setup={(i, d) => {
        d.position.set(-LEN / 2 + Math.floor(i / 2) * spacing, 0.05, (i % 2 ? 1 : -1) * SPAN)
        d.scale.set(1.2, 0.1, 1.2)
      }}>
        <boxGeometry />
        <meshStandardMaterial color="#8f98c4" metalness={0.6} roughness={0.4} />
      </Inst>
      <Inst count={FRAMES * 8} setup={(i, d) => {
        const col = Math.floor(i / 4)
        const q = i % 4
        d.position.set(-LEN / 2 + Math.floor(col / 2) * spacing + (q % 2 ? 0.42 : -0.42), 0.24, (col % 2 ? 1 : -1) * SPAN + (q < 2 ? 0.42 : -0.42))
        d.scale.set(0.07, 0.4, 0.07)
      }}>
        <boxGeometry />
        <meshBasicMaterial color={glow(C.elec, 2.4)} toneMapped={false} />
      </Inst>

      {/* cladding (drops in last) */}
      <group ref={roof}>
        {[-1, 1].map((s) => (
          <group key={s} position={[0, (EAVE + RIDGE) / 2 + 0.7, (s * SPAN) / 2]} rotation-x={s * rAng}>
            <mesh rotation-x={-Math.PI / 2}>
              <planeGeometry args={[LEN + 1, rLen]} />
              <primitive object={roofMat} attach="material" />
            </mesh>
          </group>
        ))}
        <mesh position={[0, RIDGE + 0.75, 0]}>
          <boxGeometry args={[LEN - 2, 0.12, 1.6]} />
          <meshBasicMaterial color={glow('#ffd9a0', 1.5)} toneMapped={false} />
        </mesh>
      </group>

      {/* cinema block + bridge */}
      <mesh position={[LEN / 2 + 9, 5.2, 1]}>
        <boxGeometry args={[11, 10.4, 15]} />
        <meshStandardMaterial color="#2a3278" metalness={0.5} roughness={0.35} />
      </mesh>
      <mesh position={[LEN / 2 + 9, 5.2, 8.55]}>
        <planeGeometry args={[8.8, 5]} />
        <meshBasicMaterial color={glow('#6fb6ff', 1.7)} toneMapped={false} />
      </mesh>
      <Wire size={[11, 10.4, 15]} position={[LEN / 2 + 9, 5.2, 1]} color={C.mep} />
      <mesh position={[LEN / 2 + 1.6, 6.2, 0]}>
        <boxGeometry args={[4.4, 0.4, 2.2]} />
        <meshStandardMaterial color="#cfd6ea" metalness={0.5} roughness={0.35} />
      </mesh>
      <Line points={[[LEN / 2 - 0.6, 7.2, -1.1], [LEN / 2 + 3.8, 7.2, -1.1], [LEN / 2 - 0.6, 7.2, 1.1], [LEN / 2 + 3.8, 7.2, 1.1]]} segments color={glow(C.mep, 1.8)} lineWidth={1.4} toneMapped={false} />
      {[0, 1].map((i) => (
        <mesh key={i} position={[LEN / 2 + 1 + i * 2.6, 3, 0]}>
          <cylinderGeometry args={[0.18, 0.22, 6, 10]} />
          <meshStandardMaterial color="#8f98c4" />
        </mesh>
      ))}

      {/* clashes where the layers meet */}
      <ClashMarker position={[LEN / 2 - 0.2, 6.6, 0]} delay={0.2} />
      <ClashMarker position={[-6, RIDGE + 0.3, 0]} delay={0.9} />
      <ClashMarker position={[12, 0.6, SPAN + 0.5]} delay={1.5} />
    </Station>
  )
}
