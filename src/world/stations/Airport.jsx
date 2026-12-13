import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import { Color, DoubleSide, MeshStandardMaterial, Object3D, PlaneGeometry, CylinderGeometry } from 'three'
import { Station, Pad, Blob, Inst, ClashMarker, Wire, smooth } from '../parts'
import { world } from '../../lib/store'
import { C, glow } from '../theme'

// the sweeping terminal roof surface
const roofY = (x, z) => 9.2 + 1.7 * Math.sin(x * 0.19) + 0.9 * Math.sin(x * 0.09 + z * 0.25) + Math.pow(Math.abs(z) / 13, 2.2) * 2.4

function Plane({ z = -50 }) {
  const g = useRef()
  useFrame(() => {
    const u = (world.time * 0.045) % 1
    const x = -52 + 104 * u
    const climb = x > 4 ? Math.pow((x - 4) / 48, 1.7) * 26 : 0
    g.current.position.set(x, 0.75 + climb, z)
    g.current.rotation.z = x > 4 ? 0.17 + Math.min(0.12, climb * 0.004) : 0
  })
  return (
    <group ref={g}>
      <mesh rotation-z={Math.PI / 2}>
        <capsuleGeometry args={[0.75, 6.4, 6, 14]} />
        <meshStandardMaterial color="#f2f4ff" metalness={0.3} roughness={0.3} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[0.2, -0.1, s * 3.6]} rotation-y={s * -0.5}>
            <boxGeometry args={[1.7, 0.12, 7.6]} />
            <meshStandardMaterial color="#dfe3f8" metalness={0.3} roughness={0.4} />
          </mesh>
          <mesh position={[-3.7, 0.2, s * 1.4]}>
            <boxGeometry args={[1.1, 0.1, 2.8]} />
            <meshStandardMaterial color="#dfe3f8" />
          </mesh>
          <mesh position={[0.4, -0.6, s * 2.2]} rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.42, 0.5, 1.8, 12]} />
            <meshStandardMaterial color="#8f98c4" metalness={0.7} roughness={0.3} />
          </mesh>
        </group>
      ))}
      <mesh position={[-3.7, 1.15, 0]}>
        <boxGeometry args={[1.4, 2.0, 0.12]} />
        <meshStandardMaterial color={C.steel} emissive={C.steel} emissiveIntensity={0.3} />
      </mesh>
      <mesh position={[-4.3, 0.1, 0]}>
        <sphereGeometry args={[0.16, 8, 8]} />
        <meshBasicMaterial color={glow(C.clash, 4)} toneMapped={false} />
      </mesh>
    </group>
  )
}

export function Airport({ index, quality }) {
  const detail = quality === 'low' ? 0.55 : 1
  const roofGeo = useMemo(() => {
    const g = new PlaneGeometry(62, 26, Math.round(62 * detail), Math.round(26 * detail))
    g.rotateX(-Math.PI / 2)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) p.setY(i, roofY(p.getX(i), p.getZ(i)))
    g.computeVertexNormals()
    return g
  }, [detail])
  const roofMat = useMemo(
    () => new MeshStandardMaterial({ color: '#c9cfee', roughness: 0.34, metalness: 0.15, side: DoubleSide, emissive: new Color('#3b4590'), emissiveIntensity: 0.12, envMapIntensity: 1.1, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, transparent: true }),
    [],
  )
  const roof = useRef()
  const runway = useRef()
  const lights = useRef()
  const cols = useMemo(() => {
    const a = []
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) a.push([-24 + i * 12, -9 + j * 9])
    return a
  }, [])
  const lightColor = useMemo(() => new Color(), [])

  useFrame(() => {
    const p = world.prox[index]
    runway.current.visible = world.tCam < index + 0.7 // hide the runway once you've moved on
    roof.current.position.y = (1 - smooth(0.2, 0.95, p)) * 16
    roofMat.opacity = 0.35 + 0.65 * smooth(0.1, 0.8, p)
    if (p > 0.02) {
      const t = world.time
      for (let i = 0; i < 92; i++) {
        const k = i % 46
        const v = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(k * 0.5 - t * 4.2), 6)
        lightColor.setRGB(2.4 * v, 1.9 * v, 1.0 * v)
        lights.current.setColorAt(i, lightColor)
      }
      lights.current.instanceColor.needsUpdate = true
    }
  })

  return (
    <Station index={index}>
      <Pad r={36} color={C.mep} rings={1} />
      <Blob w={80} d={50} opacity={0.4} />

      {/* terminal floor + glass */}
      <mesh position-y={0.25}>
        <boxGeometry args={[62, 0.5, 26]} />
        <meshStandardMaterial color="#232b66" metalness={0.3} roughness={0.5} emissive="#4558c8" emissiveIntensity={0.18} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0, 4.4, s * 13]}>
          <boxGeometry args={[62, 8.2, 0.14]} />
          <meshStandardMaterial color={C.glass} transparent opacity={0.12} metalness={0.8} roughness={0.15} depthWrite={false} />
        </mesh>
      ))}
      <Wire size={[62, 8.4, 26]} position={[0, 4.3, 0]} color={C.mep} opacity={0.55} />

      {/* roof + wire */}
      <group ref={roof}>
        <mesh geometry={roofGeo} material={roofMat} />
        <mesh geometry={roofGeo}>
          <meshBasicMaterial wireframe color={glow(C.arch, 1.1)} transparent opacity={0.11} toneMapped={false} />
        </mesh>
      </group>

      {/* tree columns */}
      <Inst count={cols.length} setup={(i, d) => {
        const [x, z] = cols[i]
        d.position.set(x, 0.3, z)
        d.scale.set(1, roofY(x, z) - 0.3, 1)
      }}>
        <primitive object={(() => { const g = new CylinderGeometry(0.62, 0.24, 1, 16); g.translate(0, 0.5, 0); return g })()} attach="geometry" />
        <meshStandardMaterial color="#e6e9fa" roughness={0.45} metalness={0.2} emissive="#3b4590" emissiveIntensity={0.15} />
      </Inst>

      {/* airside piers */}
      {[-18, 0, 18].map((x, i) => (
        <group key={i} position={[x, 0, -25]}>
          <mesh position-y={1.8}>
            <boxGeometry args={[6, 3.4, 24]} />
            <meshStandardMaterial color="#2a3278" metalness={0.3} roughness={0.5} />
          </mesh>
          <mesh position={[0, 2.2, 12.05]}>
            <planeGeometry args={[5.2, 1.0]} />
            <meshBasicMaterial color={glow('#ffd9a0', 1.8)} toneMapped={false} />
          </mesh>
          <Wire size={[6, 3.4, 24]} position={[0, 1.8, 0]} color={C.arch} opacity={0.5} />
        </group>
      ))}

      {/* control tower */}
      <group position={[-35, 0, -6]}>
        <mesh position-y={11}>
          <cylinderGeometry args={[1.1, 1.8, 22, 16]} />
          <meshStandardMaterial color="#e6e9fa" roughness={0.5} />
        </mesh>
        <mesh position-y={23.4}>
          <cylinderGeometry args={[3.3, 2.4, 3, 20]} />
          <meshStandardMaterial color={C.glass} emissive="#ffd9a0" emissiveIntensity={0.55} metalness={0.7} roughness={0.2} />
        </mesh>
        <mesh position-y={25.4}>
          <cylinderGeometry args={[3.6, 3.6, 0.35, 20]} />
          <meshStandardMaterial color="#59608c" />
        </mesh>
        <Line points={[[0, 25.6, 0], [0, 30, 0], [0, 27, 0], [1.6, 28, 0], [0, 27, 0], [-1.6, 28, 0]]} color={glow(C.paper, 1.4)} lineWidth={1.4} toneMapped={false} />
        <mesh position-y={30.2}>
          <sphereGeometry args={[0.22, 10, 10]} />
          <meshBasicMaterial color={glow(C.clash, 4)} toneMapped={false} />
        </mesh>
      </group>

      {/* runway */}
      <group ref={runway}>
      <mesh position={[0, 0.07, -50]}>
        <boxGeometry args={[110, 0.12, 10]} />
        <meshStandardMaterial color="#171d4d" roughness={0.9} />
      </mesh>
      <Inst count={14} setup={(i, d) => { d.position.set(-48 + i * 7.4, 0.15, -50); d.scale.set(3.2, 0.04, 0.35) }}>
        <boxGeometry />
        <meshBasicMaterial color="#e6e9fa" toneMapped={false} />
      </Inst>
      <instancedMesh ref={lights} args={[null, null, 92]} frustumCulled={false}>
        <boxGeometry args={[0.28, 0.2, 0.28]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <RunwayLightsInit target={lights} />
      <Plane z={-50} />
      </group>

      <ClashMarker position={[-12, roofY(-12, 0) - 0.6, 0]} delay={0.2} />
      <ClashMarker position={[12, 5.2, 13]} delay={0.9} />
      <ClashMarker position={[0, 3.6, -13]} delay={1.6} />
    </Station>
  )
}

// positions for the runway edge lights (set once)
function RunwayLightsInit({ target }) {
  useLayoutEffect(() => {
    const d = new Object3D()
    for (let i = 0; i < 92; i++) {
      const k = i % 46
      d.position.set(-50 + k * 2.18, 0.2, i < 46 ? -44.6 : -55.4)
      d.updateMatrix()
      target.current.setMatrixAt(i, d.matrix)
    }
    target.current.instanceMatrix.needsUpdate = true
  }, [target])
  return null
}
