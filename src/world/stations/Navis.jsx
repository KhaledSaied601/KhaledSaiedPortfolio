import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, Object3D, TorusGeometry } from 'three'
import { Station, Pad, Blob, TowerFrame, Wire, rand, smooth, useArrival } from '../parts'
import { world, store } from '../../lib/store'
import { C, glow } from '../theme'

const N = 64
const GROUP_COLORS = [C.steel, C.mep, C.green, C.elec, C.violet]
const CENTERS = [[-9, 2.6, -3], [-3.2, 6.2, 2.5], [3, 2.8, -2], [8.6, 6.4, 2], [0.4, 4.5, -4.5]]

// Clash results scattered through a building, then grouped by condition — what the add-in does.
export function Navis({ index }) {
  const mesh = useRef()
  const scan = useRef()
  const arrival = useArrival(index)
  const mCur = useRef(0)
  const ringRefs = useRef([])
  const d = useMemo(() => new Object3D(), [])
  const col = useMemo(() => new Color(), [])
  const red = useMemo(() => new Color(C.clash), [])
  const data = useMemo(() => {
    const r = rand(5)
    return Array.from({ length: N }, (_, i) => ({
      s: [(r() - 0.5) * 20, 0.8 + r() * 7.6, (r() - 0.5) * 12],
      g: i % 5,
      o: [(r() - 0.5) * 2.2, (r() - 0.5) * 1.8, (r() - 0.5) * 2.2],
    }))
  }, [])
  const ringGeo = useMemo(() => new TorusGeometry(1.9, 0.04, 8, 48), [])
  const built = () => 2 * smooth(0.02, 0.9, world.prox[index])

  useFrame((_, dt) => {
    const p = world.prox[index]
    if (p < 0.02) return
    const t = world.time
    const ph = arrival() % 11
    // 0 scattered -> 1 grouped -> 0. Automatic cycle until the visitor presses the button.
    const choice = store.get().navGrouped
    if (choice === null) mCur.current = smooth(2.2, 4.6, ph) * (1 - smooth(8, 10.4, ph))
    else mCur.current += ((choice ? 1 : 0) - mCur.current) * (1 - Math.exp(-Math.min(dt, 0.05) * 3.2))
    const m = mCur.current
    for (let i = 0; i < N; i++) {
      const a = data[i]
      const c = CENTERS[a.g]
      d.position.set(a.s[0] + (c[0] + a.o[0] - a.s[0]) * m, a.s[1] + (c[1] + a.o[1] - a.s[1]) * m, a.s[2] + (c[2] + a.o[2] - a.s[2]) * m)
      d.rotation.set(t * 0.8 + i, t * 0.6, 0)
      const sc = (0.34 - 0.08 * m) * smooth(0, 0.6, p) * (1 + 0.15 * Math.sin(t * 6 + i))
      d.scale.setScalar(sc)
      d.updateMatrix()
      mesh.current.setMatrixAt(i, d.matrix)
      col.copy(red).lerp(new Color(GROUP_COLORS[a.g]), m).multiplyScalar(2.6)
      mesh.current.setColorAt(i, col)
    }
    mesh.current.instanceMatrix.needsUpdate = true
    mesh.current.instanceColor.needsUpdate = true
    ringRefs.current.forEach((r, k) => {
      if (!r) return
      r.position.set(...CENTERS[k])
      r.scale.setScalar(Math.max(m, 0.001))
      r.rotation.x = Math.PI / 2
      r.rotation.z = t * 0.5
    })
    scan.current.position.y = ((t * 0.35) % 1) * 9
    scan.current.material.opacity = 0.2 * (1 - ((t * 0.35) % 1) * 0.6)
  })

  return (
    <Station index={index}>
      <Pad r={22} color={C.clash} rings={1} />
      <Blob w={30} d={20} opacity={0.5} />
      <group position={[0, 0.2, 0]}>
        <TowerFrame nx={4} nz={3} bx={6.2} bz={5.6} floors={2} floorH={4.6} built={built} withGlass={false} slab="#6f79a8" frame="#59608c" />
      </group>
      <Wire size={[20, 9.4, 12]} position={[0, 4.7, 0]} color={C.mep} opacity={0.6} />
      <mesh ref={scan} position={[0, 0, 0]}>
        <boxGeometry args={[20, 0.06, 12]} />
        <meshBasicMaterial color={glow(C.mep, 2)} transparent opacity={0.2} toneMapped={false} depthWrite={false} />
      </mesh>
      <instancedMesh ref={mesh} args={[null, null, N]} frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      {CENTERS.map((c, k) => (
        <mesh key={k} ref={(el) => (ringRefs.current[k] = el)} geometry={ringGeo}>
          <meshBasicMaterial color={glow(GROUP_COLORS[k], 2)} toneMapped={false} transparent opacity={0.9} />
        </mesh>
      ))}
    </Station>
  )
}
