import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import { BufferGeometry, Float32BufferAttribute, Object3D, Vector3 } from 'three'
import { Station, Pad, Blob, Label3D, clamp, smooth, getWindowTexture } from '../parts'
import { world } from '../../lib/store'
import { C, glow } from '../theme'

// ── Tower form (world units ≈ metres / 4) ───────────────────────────────────
// A rounded-square plan that twists slightly with height, tapers towards the top,
// and flares out into four legs at the base, like the CMA tower renders.
const H = 40 // total height
const HB = 10 // height of the flared base
const R = 3.4 // plan "radius" of the shaft
const TWIST = 0.012 // plan rotation per unit height (rad)
const N_SQ = 4 // superellipse exponent: 2 = circle, higher = squarer plan

// corner weight: 1 at the four corners (45°, 135°…), 0 mid-face
const cornerW = (th) => Math.pow(Math.abs(Math.sin(2 * th)), 4)

// superellipse radius at angle th: r = R / (|cos|^n + |sin|^n)^(1/n)
const planR = (th) => R / Math.pow(Math.pow(Math.abs(Math.cos(th)), N_SQ) + Math.pow(Math.abs(Math.sin(th)), N_SQ), 1 / N_SQ)

// scale of the plan at height y: base flare (quadratic, strongest at the corners) and a gentle top taper
function scaleAt(y, c) {
  const f = Math.max(0, 1 - y / HB)
  const flare = 1 + 1.25 * f * f * (0.3 + 0.7 * c) // quadratic flare towards the ground
  const taper = 1 - 0.16 * clamp((y - HB) / (H - HB), 0, 1) // 16 % narrower at the top
  return flare * taper
}

// point on the façade: u = around (0..1), v = up (0..1)
// mid-faces start higher than the corners, so the base reads as four legs with arches between them
function surf(u, v, out = new Vector3()) {
  const th = u * Math.PI * 2
  const c = cornerW(th)
  const y0 = 7.5 * (1 - c) // arch height between the legs
  const y = y0 + v * (H - y0)
  const a = th + y * TWIST
  const r = planR(th) * scaleAt(y, c)
  return out.set(Math.cos(a) * r, y, Math.sin(a) * r)
}

// ── The diagrid: two families of helices, ordered bottom-up so it can "grow" ──
function useDiagrid(nu, nv) {
  return useMemo(() => {
    const pos = []
    const A = new Vector3(), B = new Vector3()
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const u0 = i / nu, u1 = (i + 1) / nu, v0 = j / nv, v1 = (j + 1) / nv
        surf(u0, v0, A); surf(u1, v1, B); pos.push(A.x, A.y, A.z, B.x, B.y, B.z)
        surf(u1, v0, A); surf(u0, v1, B); pos.push(A.x, A.y, A.z, B.x, B.y, B.z)
      }
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(pos, 3))
    return { geo: g, perRow: nu * 4 } // 2 segments × 2 vertices per cell
  }, [nu, nv])
}

// the four lit corner ribs
const RIB_U = [0.125, 0.375, 0.625, 0.875]
const RIBS = RIB_U.map((u) => Array.from({ length: 48 }, (_, k) => surf(u, k / 47)))

// ── Façade support steel: ladder frames along each corner, set back inside the glass ──
// Two rails per frame (either side of the rib), rungs every few metres, and a bracket at each rung
// pointing back towards the core. Returned as one list of members sorted bottom-up, so it can "erect" floor by floor.
function buildSupportMembers(samples) {
  const RAIL_DU = 0.022 // half-spacing of the two rails, in "around" units (0..1)
  const SET_BACK = 0.93 // frames sit 7 % inside the glass surface
  const inward = (p) => new Vector3(p.x * SET_BACK, p.y, p.z * SET_BACK)
  const m = []
  const add = (a, b, w, kind) => m.push({ a, b, w, kind, y: Math.min(a.y, b.y) })
  for (const u of RIB_U) {
    const railA = [], railB = []
    for (let k = 0; k <= samples; k++) {
      railA.push(inward(surf(u - RAIL_DU, k / samples)))
      railB.push(inward(surf(u + RAIL_DU, k / samples)))
    }
    for (let k = 0; k < samples; k++) {
      add(railA[k], railA[k + 1], 0.16, 0) // rail segment
      add(railB[k], railB[k + 1], 0.16, 0)
      if (k % 3 === 0) {
        add(railA[k], railB[k], 0.12, 1) // rung
        const mid = railA[k].clone().add(railB[k]).multiplyScalar(0.5)
        const toCore = new Vector3(-mid.x, 0, -mid.z).normalize().multiplyScalar(0.9)
        add(mid, mid.clone().add(toCore), 0.2, 2) // bracket back to the structure
      }
    }
  }
  return m.sort((p, q) => p.y - q.y)
}

// ── A parametric steel connection, like the ones driven from Grasshopper + TitanTurtle ──
function Connection({ index, position }) {
  const g = useRef()
  useFrame((_, dt) => {
    if (!g.current) return
    g.current.rotation.y += dt * 0.35
    const p = smooth(0.25, 0.75, world.prox[index])
    g.current.scale.setScalar(Math.max(p * 1.6, 0.001))
  })
  const steel = <meshStandardMaterial color={C.steel} metalness={0.6} roughness={0.35} emissive={C.steel} emissiveIntensity={0.35} />
  const bolt = <meshStandardMaterial color="#e8ecff" metalness={0.8} roughness={0.25} emissive="#9aa8ff" emissiveIntensity={0.3} />
  // I-beam: two flanges + web (sizes in world units)
  const IBeam = ({ x, len }) => (
    <group position={[x, 0, 0]}>
      <mesh position={[0, 0.55, 0]}><boxGeometry args={[len, 0.1, 0.8]} />{steel}</mesh>
      <mesh position={[0, -0.55, 0]}><boxGeometry args={[len, 0.1, 0.8]} />{steel}</mesh>
      <mesh><boxGeometry args={[len, 1.0, 0.08]} />{steel}</mesh>
    </group>
  )
  return (
    <group position={position}>
      <group ref={g} rotation={[0.25, 0, 0.12]}>
        <IBeam x={-1.6} len={3} />
        <IBeam x={1.75} len={3} />
        {/* end plates */}
        <mesh position={[0.02, 0, 0]}><boxGeometry args={[0.1, 1.5, 1.0]} />{steel}</mesh>
        <mesh position={[0.14, 0, 0]}><boxGeometry args={[0.1, 1.5, 1.0]} />{steel}</mesh>
        {/* 2 × 2 bolts through both plates */}
        {[[-0.42, -0.3], [-0.42, 0.3], [0.42, -0.3], [0.42, 0.3]].map(([y, z], k) => (
          <mesh key={k} position={[0.08, y, z]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.07, 0.07, 0.5, 10]} />
            {bolt}
          </mesh>
        ))}
      </group>
    </group>
  )
}

export function CMA({ index, quality }) {
  const low = quality === 'low'
  const { geo, perRow } = useDiagrid(low ? 20 : 28, low ? 22 : 34)
  const rows = low ? 22 : 34
  const floorsRef = useRef()
  const crown = useRef()
  const lines = useRef()
  const support = useRef()
  const d = useMemo(() => new Object3D(), [])

  // façade support members: transforms are fixed, only how many are shown changes (erection sequence)
  const members = useMemo(() => buildSupportMembers(low ? 30 : 46), [low])
  const supportReady = useRef(false)

  // floor bands of the glass shaft (above the flared base)
  const FLOOR_H = 1.5
  const floors = useMemo(() => {
    const a = []
    for (let y = HB - 1.5; y < H - 1; y += FLOOR_H) a.push(y)
    return a
  }, [])

  useFrame(() => {
    const p = world.prox[index]
    // the diagrid grows bottom-up as the visitor arrives
    const grow = smooth(0.05, 0.85, p)
    geo.setDrawRange(0, Math.floor(rows * grow) * perRow)
    if (lines.current) lines.current.material.opacity = 0.18 + 0.22 * grow // kept soft so the orange support steel reads first
    // floors fill in just behind the diagrid
    for (let k = 0; k < floors.length; k++) {
      const y = floors[k]
      const e = smooth(0, 1, clamp(grow * 1.25 - (y / H) * 1.05, 0, 1))
      const s = R * 0.9 * scaleAt(y, 0.5)
      d.position.set(0, y + FLOOR_H / 2, 0)
      d.rotation.set(0, Math.PI / 4 + y * TWIST, 0)
      d.scale.set(s * Math.max(e, 0.001), FLOOR_H * 0.92 * Math.max(e, 0.001), s * Math.max(e, 0.001))
      d.updateMatrix()
      floorsRef.current.setMatrixAt(k, d.matrix)
    }
    floorsRef.current.instanceMatrix.needsUpdate = true

    // façade support steel: write the member transforms once, then reveal them bottom-up behind the glass grid
    const sm = support.current
    if (sm) {
      if (!supportReady.current) {
        members.forEach((mb, k) => {
          d.position.copy(mb.a).add(mb.b).multiplyScalar(0.5)
          d.rotation.set(0, 0, 0)
          d.lookAt(mb.b) // box local Z axis along the member
          d.scale.set(mb.w, mb.w, Math.max(mb.a.distanceTo(mb.b), 0.001))
          d.updateMatrix()
          sm.setMatrixAt(k, d.matrix)
        })
        sm.instanceMatrix.needsUpdate = true
        supportReady.current = true
      }
      const erect = smooth(0.25, 1, grow) // starts a little after the glass grid
      sm.count = Math.floor(members.length * erect)
    }
    // lit crown appears last, breathing slightly
    const cr = smooth(0.7, 1, grow)
    crown.current.scale.setScalar(Math.max(cr, 0.001))
    crown.current.material.color.copy(glow('#fff1d6', 2 + 0.5 * Math.sin(world.time * 1.6)))
  })

  return (
    <Station index={index}>
      <Pad r={22} color={C.glass} rings={2} />
      <Blob w={30} d={30} opacity={0.55} />
      {/* plaza */}
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[11, 11.4, 0.5, 48]} />
        <meshStandardMaterial color="#1a2160" roughness={0.6} emissive="#4558c8" emissiveIntensity={0.14} />
      </mesh>

      <group position={[0, 0.5, 0]}>
        {/* glass shaft */}
        <instancedMesh ref={floorsRef} args={[null, null, floors.length]} frustumCulled={false} renderOrder={2}>
          <cylinderGeometry args={[1, 1, 1, 4, 1, true]} />
          <meshStandardMaterial color={C.glass} transparent opacity={0.4} metalness={0.85} roughness={0.12} envMapIntensity={1.6} depthWrite={false} emissive="#ffc98a" emissiveMap={getWindowTexture()} emissiveIntensity={1.0} side={2} />
        </instancedMesh>

        {/* diagrid façade */}
        <lineSegments ref={lines} geometry={geo} frustumCulled={false}>
          <lineBasicMaterial color={glow('#cfe6ff', 1.1)} transparent opacity={0.4} toneMapped={false} depthWrite={false} />
        </lineSegments>

        {/* façade support steel (the part of the project I modeled) */}
        <instancedMesh ref={support} args={[null, null, members.length]} frustumCulled={false}>
          <boxGeometry />
          <meshStandardMaterial color={C.steel} metalness={0.5} roughness={0.35} emissive={C.steel} emissiveIntensity={1.1} />
        </instancedMesh>

        {/* lit corner ribs, like the glowing edges in the renders */}
        {RIBS.map((pts, k) => (
          <Line key={k} points={pts} color={glow(C.mep, 2.4)} lineWidth={2.4} toneMapped={false} />
        ))}

        {/* crown */}
        <mesh ref={crown} position={[0, H + 0.6, 0]} rotation={[0, Math.PI / 4 + H * TWIST, 0]}>
          <cylinderGeometry args={[R * 0.78, R * 0.84, 2.2, 4]} />
          <meshBasicMaterial color={glow('#fff1d6', 2.2)} toneMapped={false} transparent opacity={0.85} />
        </mesh>
      </group>

      <Connection index={index} position={[13, 8, 8]} />
      <Label3D text="Façade support steel" sub="frames · brackets · plates · bolts" width={10} position={[13, 13.5, 8]} />
      <Label3D text="CMA Tower" sub="Kuwait · façade support steel" width={8} position={[0, H + 5, 0]} />
    </Station>
  )
}
