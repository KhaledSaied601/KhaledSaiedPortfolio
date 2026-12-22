import { useEffect, useMemo, useRef, useState } from 'react'
import { Html, useAnimations } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { BoxGeometry, Group, InstancedMesh, MathUtils, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3 } from 'three'
import { member } from '../dioramas/kit'
import { dressForSite } from '../world/Guide'
import { createMotion } from '../world/guideMotion'
import { publicUrl, useGLB } from '../lib/assets'
import { STATIONS } from '../data/content'
import { CAR, DIR, FLOORS, HALL, N, RIGHT, SPOT, YAW, buildHall, floorY, slabEdge } from './floors'
import { ROOF_SPOT } from './roof'
import { STOREYS, TOP } from './tower'

const ss = MathUtils.smoothstep
export const TRAVEL = 0.36 // share of each floor's scroll spent riding up to it

// f = position on the ride: 0 = ground, i + 1 = done with floor i. Everything below is a function of f,
// so scrolling back plays the ride backwards.
export function rideState(f) {
  const x = MathUtils.clamp(f, 0, N - 1e-4), i = Math.floor(x), u = f >= N ? 1 : x - i
  const from = i ? floorY(i - 1) : 0.1
  const y = MathUtils.lerp(from, floorY(i), ss(u, 0.04, TRAVEL)) // hoist height
  // only one hall is open at a time: the last one closes while the hoist leaves, then the next one opens
  const leaving = i > 0 && u < 0.16
  const open = leaving ? 1 - ss(u, 0, 0.15) : ss(u, 0.3, 0.52)
  const out = ss(u, TRAVEL, 0.54) * (1 - ss(u, 0.88, 0.99)) // 0 = in the hoist, 1 = at his spot
  return { i, u, y, open, hall: leaving ? i - 1 : i, out }
}

const HMAST = TOP + 2.6

function useHoist() {
  return useMemo(() => {
    const group = new Group(), car = new Group(), box = new BoxGeometry()
    const yellow = new MeshStandardMaterial({ color: '#ffc02e', roughness: 0.5, emissive: '#ff9a1a', emissiveIntensity: 0.15 })
    const dark = new MeshStandardMaterial({ color: '#3a2c70', roughness: 0.7 })
    // mast: 4 chords and zig-zag bracing, 0.34 × 0.34
    const bars = [], bar = (a, b, w) => { const m = member(a, b); bars.push({ ...m, s: [w, w, m.s[2]] }) }
    for (const x of [-0.17, 0.17]) for (const z of [-0.17, 0.17]) bar([x, 0, z], [x, HMAST, z], 0.055)
    const n = Math.round(HMAST / 0.42)
    for (let i = 0; i < n; i++) {
      const y = (i * HMAST) / n, h = HMAST / n, s = i % 2 ? 1 : -1
      for (const k of [-0.17, 0.17]) { bar([k, y, s * 0.17], [k, y + h, -s * 0.17], 0.03); bar([s * 0.17, y, k], [-s * 0.17, y + h, k], 0.03) }
    }
    const inst = (items, mat) => {
      const m = new InstancedMesh(box, mat, items.length), M = new Matrix4()
      items.forEach((it, i) => m.setMatrixAt(i, M.compose(new Vector3(...it.p), it.q || new Quaternion(), new Vector3(...it.s))))
      m.frustumCulled = false
      return m
    }
    const mast = inst(bars, yellow)
    mast.position.set(CAR.x + 0.95, 0, CAR.z)
    // car: open cage, 1.5 × 1.9 × 1.4
    const cage = [{ p: [0, -0.05, 0], s: [1.5, 0.1, 1.4] }, { p: [0, 1.9, 0], s: [1.5, 0.08, 1.4] }]
    for (const x of [-0.71, 0.71]) for (const z of [-0.66, 0.66]) cage.push({ p: [x, 0.95, z], s: [0.06, 1.9, 0.06] })
    for (const y of [0.35, 0.65]) cage.push({ p: [0, y, -0.66], s: [1.45, 0.045, 0.045] }, { p: [0.71, y, 0], s: [0.045, 0.045, 1.3] }, { p: [0, y, 0.66], s: [1.45, 0.045, 0.045] })
    car.add(inst(cage, yellow))
    const plank = new Mesh(box, dark)
    car.add(plank)
    group.add(mast, car)
    group.rotation.y = YAW
    car.position.copy(CAR)
    return { group, car, plank }
  }, [])
}

export function Ride({ ride, tower: U, onFloor, light, game, reduced, portrait }) {
  const hoist = useHoist()
  const halls = useMemo(() => FLOORS.map((_, i) => buildHall(i)), [])
  const edges = useMemo(() => [...FLOORS.map((_, i) => slabEdge(i)), slabEdge(0, ROOF_SPOT, STOREYS)], []) // last = the roof
  const gltf = useGLB(publicUrl('models/avatar.glb'), 'avatar')
  const man = useRef()
  const { actions } = useAnimations(gltf.animations, man)
  const last = useRef({ floor: null })
  const [line, setLine] = useState('')
  const bubble = useRef()

  useEffect(() => {
    gltf.scene.traverse((o) => { if (o.isMesh) o.frustumCulled = false })
    dressForSite(gltf.scene)
    actions.NeutralIdle?.reset().play()
  }, [gltf, actions])
  const motion = useMemo(() => createMotion(gltf.scene), [gltf])
  const K = useMemo(() => ({ p: new Vector3(), d: new Vector3(), tgt: new Vector3(), look: new Vector3(), floor: new Vector3().subVectors(SPOT, CAR), roof: new Vector3().subVectors(ROOF_SPOT, CAR), dir: new Vector3() }), [])
  const world = (local, y, out) => out.copy(RIGHT).multiplyScalar(local.x).addScaledVector(DIR, local.z).setY(y)

  useFrame(({ camera, clock }) => {
    const f = ride.current.f, on = f > 0.001, here = ride.current.l > 0.01, lobby = ride.current.l > 0.45 && f < 0.03, time = reduced ? 0 : clock.elapsedTime
    const s = rideState(f)
    // past the last floor (re > 0) the hoist goes on to the roof
    const re = ride.current.e, up = re > 0, t = game.current.t
    const path = up ? K.roof : K.floor
    if (up) {
      s.open *= 1 - ss(re, 0, 0.09)
      s.y = MathUtils.lerp(s.y, TOP + 0.05, ss(re, 0.02, 0.14))
      s.out = ss(re, 0.14, 0.26)
    }
    halls.forEach((h, i) => {
      h.update(on && i === s.hall ? s.open : 0, time + i * 7)
      if (on && Math.abs(i - s.i) <= 1) h.load()
    })
    // section planes, as distances along DIR: the façade is cut first, the steel follows
    const o = on ? s.open : 0, b = U.uBox.value, y0 = floorY(s.hall)
    b.set(y0, y0 + HALL - 0.02, o > 0 ? MathUtils.lerp(8.2, -1.72, ss(o, 0, 0.62)) : 99, o > 0 ? MathUtils.lerp(8.2, -1.72, ss(o, 0.3, 0.92)) : 99)
    U.uDir.value.set(DIR.x, DIR.z)
    if (up && o === 0) { // the same lamp lights the roof
      light.current.intensity = 34 * ss(re, 0.1, 0.2) * (1 + 0.6 * ss(t, 2, 3))
      world(K.p.set(1.5, 0, 5.2), TOP + 4.6, light.current.position)
    } else {
      light.current.intensity = 30 * o
      world(K.p.set(0.4, 0, 4.6), y0 + 2.3, light.current.position)
    }

    hoist.group.visible = here
    hoist.group.scale.y = 1
    hoist.car.position.y = s.y
    // gangway from the hoist to the slab edge
    const e = edges[up ? N : s.i], L = path.length() * e, g = up ? ss(re, 0.13, 0.15) : ss(s.u, TRAVEL - 0.04, TRAVEL + 0.04) * (1 - ss(s.u, 0.97, 1))
    hoist.plank.visible = g > 0.01 && (up || f < N)
    hoist.plank.scale.set(0.62, 0.06, Math.max(L * g, 0.01))
    hoist.plank.rotation.y = Math.atan2(path.x, path.z)
    hoist.plank.position.set(0, -0.02, 0).addScaledVector(path, (e * g) / 2)

    // ── the guide ──
    const G = man.current
    G.visible = here
    if (G.visible) {
      const walking = ss(s.out, 0, 0.06) * (1 - ss(s.out, 0.94, 1))
      world(K.d.lerpVectors(CAR, up ? ROOF_SPOT : SPOT, s.out), s.y, G.position)
      const toCam = Math.atan2(camera.position.x - G.position.x, camera.position.z - G.position.z)
      const back = !up && s.u > 0.8 ? -1 : 1
      const way = YAW + Math.atan2(path.x * back, path.z * back)
      const rest = toCam - 0.3 * s.out // turned a little towards the model (screen-left)
      const diff = Math.atan2(Math.sin(way - rest), Math.cos(way - rest))
      G.rotation.y = rest + diff * walking
      motion.frame(G)
      motion.walk((s.out * path.length() * Math.PI * 2) / 1.15, walking) // one full cycle every 1.15 units
      const w = up ? ss(re, 0.26, 0.31) * (1 - ss(t, 0.6, 1.2)) : ss(s.u, 0.55, 0.62) * (1 - ss(s.u, 0.82, 0.87))
      world(K.d.set(0.6, 0, 0.8), s.y + (up ? 3 : 1.7), K.tgt)
      K.dir.copy(RIGHT).multiplyScalar(-0.95).addScaledVector(DIR, 0.3).normalize()
      const tabs = gltf.scene.userData.tablets
      if (tabs?.left && tabs.right) { tabs.left.visible = true; tabs.right.visible = false }
      motion.gesture(up ? 'point' : 'present', K.tgt, w, time, 'right', K.dir)
      motion.look(K.look.copy(camera.position).lerp(K.tgt, w * 0.4), 0.9 * (1 - walking * 0.7))
    }
    if (bubble.current) bubble.current.style.opacity = lobby || (s.out > 0.95 && t < 0.6) ? 1 : 0
    // he waves in the lobby, and when the beam lands
    const cheer = t > 1.4 || lobby
    if (cheer !== last.current.cheer) {
      last.current.cheer = cheer
      const a = actions.NeutralIdle, b = actions.Waving
      if (a && b && !reduced) {
        const [from, to] = cheer ? [a, b] : [b, a]
        to.reset().play()
        if (from.isRunning()) from.crossFadeTo(to, 0.35, false)
      }
    }

    const floor = up && re > 0.1 ? N : on && f < N && s.u > 0.3 ? s.i : lobby ? -2 : -1 // N = the roof, -2 = the lobby
    if (floor !== last.current.floor) {
      last.current.floor = floor
      onFloor(floor)
      if (floor >= 0) setLine(floor === N ? 'Swing it over the gap. I will bolt it.' : FLOORS[floor].guide || '')
      if (floor === -2) setLine(STATIONS.find((x) => x.id === 'about').guide)
    }
  })

  return (
    <>
      <primitive object={hoist.group} />
      {halls.map((h, i) => <primitive key={i} object={h.group} visible={false} />)}
      <group ref={man} scale={0.66} visible={false}>
        <primitive object={gltf.scene} />
        {line && !portrait && (
          <Html position={[0, 2.12, 0]} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
            <div ref={bubble} className="avatar-bubble op-say">{line}</div>
          </Html>
        )}
      </group>
    </>
  )
}

// Camera for the ride: position and target for this f, written into `pos` and `tgt`.
export function rideCamera(f, aspect, half, pos, tgt) {
  const portrait = aspect < 0.95, s = rideState(f)
  const near = ss(s.u, 0.2, 0.46) * (1 - ss(s.u, 0.92, 1)) // 1 = in front of the open hall, 0 = pulled back for the ride
  const lob = 1 - ss(f, 0, 0.14) // 1 = in the lobby: close to the hoist and the guide
  let V = MathUtils.lerp(portrait ? 19 : Math.max(13, 17 / aspect), portrait ? 11.8 : Math.max(8.6, 13.6 / aspect), near) // view height at the hall
  // phones: the hall is wider than the screen, so the camera slides along it from the picture to the guide
  let x = portrait ? MathUtils.lerp(3.2, MathUtils.lerp(-1.5, 2.1, ss(s.u, 0.55, 0.86)), near) : MathUtils.lerp(1.2, -1.35, near)
  V = MathUtils.lerp(V, portrait ? 7.4 : Math.max(4.4, 7 / aspect), lob)
  x = MathUtils.lerp(x, CAR.x - (portrait ? 0 : V * aspect * 0.12), lob) // the hoist right of the middle, clear of the text
  const y = MathUtils.lerp(s.y + HALL * 0.5, 1.45, lob) - (portrait ? V * MathUtils.lerp(0.13, 0.29, lob) : 0.15)
  const turn = (s.i % 2 ? -1 : 1) * 0.13 * near + MathUtils.lerp(0.3, 0, near) // each floor from a slightly different side
  const up = MathUtils.lerp(0.2, 0.11, near) + (portrait ? 0.16 * lob : 0), d = V / 2 / half + 0.8
  tgt.copy(RIGHT).multiplyScalar(x).addScaledVector(DIR, CAR.z * lob).setY(y) // the hoist stands in front of the tower: aim at its plane
  const c = Math.cos(turn), n = Math.sin(turn)
  pos.set(DIR.x * c + DIR.z * n, 0, DIR.z * c - DIR.x * n).multiplyScalar(d * Math.cos(up)).add(tgt)
  pos.y = y + d * Math.sin(up)
}
