import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CatmullRomCurve3, MathUtils, Vector3 } from 'three'
import { LAYOUT } from './layout'
import { STATIONS } from '../data/content'
import { store, world } from '../lib/store'
import { scroll } from '../lib/scroll'

const N = STATIONS.length
const sm = (a, b, x) => {
  const t = MathUtils.clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
const smoother = (x) => x * x * x * (x * (x * 6 - 15) + 10)
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt))

// Moves the camera along a spline through every station, dwelling on each one,
// and slides the subject sideways (view offset) so it never sits behind the text sheet.
export function CameraRig() {
  const { camera, size } = useThree()
  const curves = useMemo(() => {
    const P = LAYOUT.map((l) => new Vector3(l.anchor[0] + l.cam[0], l.anchor[1] + l.cam[1], l.anchor[2] + l.cam[2]))
    const T = LAYOUT.map((l) => new Vector3(l.anchor[0] + l.look[0], l.anchor[1] + l.look[1], l.anchor[2] + l.look[2]))
    return {
      pos: new CatmullRomCurve3(P, false, 'centripetal'),
      look: new CatmullRomCurve3(T, false, 'centripetal'),
    }
  }, [])
  const s = useRef({ pos: new Vector3(), look: new Vector3(), tCam: 0, side: 1, init: false, tmpP: new Vector3(), tmpL: new Vector3(), dir: new Vector3() })

  useFrame((state, dt) => {
    dt = Math.min(dt, 0.05)
    const c = s.current
    world.time += dt
    const reduced = store.get().reduced

    // scroll coordinate -> eased coordinate that dwells near each station
    const t = world.t
    const i = Math.min(Math.floor(t), N - 2)
    const f = t - i
    const e = smoother(MathUtils.clamp((f - 0.1) / 0.8, 0, 1))
    const target = i + e
    c.tCam = c.init && !world.snap ? damp(c.tCam, target, reduced ? 10 : 5, dt) : target
    world.tCam = c.tCam

    // how present each station is (drives assemble animations)
    for (let k = 0; k < N; k++) {
      const d = Math.abs(c.tCam - k)
      const want = 1 - sm(0.3, 1.15, d)
      world.prox[k] = world.snap ? want : damp(world.prox[k], want, 2.4, dt)
      world.hot[k] = world.hot[k] * Math.exp(-dt * 6)
    }

    const u = MathUtils.clamp(c.tCam / (N - 1), 0, 1)
    curves.pos.getPoint(u, c.tmpP)
    curves.look.getPoint(u, c.tmpL)

    // Between stations the straight path would pass THROUGH the previous set piece.
    // Instead swing out to the side and rise over it, then settle in front of the next one.
    const seg = Math.min(Math.floor(c.tCam), N - 2)
    const arc = Math.sin(Math.PI * MathUtils.clamp(c.tCam - seg, 0, 1))
    const swing = (seg % 2 === 0 ? 1 : -1) * (reduced ? 0 : 64) * arc
    c.tmpP.x += swing
    c.tmpP.y += (reduced ? 6 : 17) * arc
    c.tmpL.x += swing * 0.2
    world.velRaw *= Math.exp(-dt * 5) // scroll events stop when you stop, so decay it here
    world.vel = damp(world.vel, Math.abs(world.velRaw), 6, dt)

    const aspect = size.width / size.height
    const portrait = aspect < 0.85
    // pull back on narrow screens so the subject still fits
    if (portrait) {
      const pull = MathUtils.lerp(LAYOUT[i].pull ?? 0.55, LAYOUT[Math.min(i + 1, N - 1)].pull ?? 0.55, e)
      c.dir.copy(c.tmpP).sub(c.tmpL).multiplyScalar(pull)
      c.tmpP.add(c.dir)
    }

    // intro: swoop in from above/behind
    world.intro = MathUtils.clamp(world.intro + (store.get().ready ? dt / 3.4 : 0), 0, 1)
    const iv = 1 - smoother(world.intro)
    c.tmpP.y += iv * 11
    c.tmpP.z += iv * 24

    if (!c.init) {
      c.pos.copy(c.tmpP)
      c.look.copy(c.tmpL)
      c.init = true
    }
    const k = reduced || world.snap ? 200 : 7
    c.pos.x = damp(c.pos.x, c.tmpP.x, k, dt)
    c.pos.y = damp(c.pos.y, c.tmpP.y, k, dt)
    c.pos.z = damp(c.pos.z, c.tmpP.z, k, dt)
    c.look.x = damp(c.look.x, c.tmpL.x, k, dt)
    c.look.y = damp(c.look.y, c.tmpL.y, k, dt)
    c.look.z = damp(c.look.z, c.tmpL.z, k, dt)

    camera.position.copy(c.pos)
    if (!reduced) camera.position.y += Math.sin(world.time * 0.35) * 0.12
    camera.lookAt(c.look)
    if (!reduced && !portrait) {
      camera.translateX(world.pointer.x * 0.9)
      camera.translateY(world.pointer.y * 0.45)
    }

    // sheet side: -1 => text on the left, subject appears to the right
    const sideA = STATIONS[i].side === 'left' ? 1 : -1
    const sideB = STATIONS[Math.min(i + 1, N - 1)].side === 'left' ? 1 : -1
    const sideT = MathUtils.lerp(sideA, sideB, e)
    c.side = world.snap ? sideT : damp(c.side, sideT, 6, dt)
    const fovNow = MathUtils.lerp(LAYOUT[i].fov, LAYOUT[Math.min(i + 1, N - 1)].fov, e)
    camera.fov = portrait ? fovNow + 14 : fovNow
    if (world.noShift) camera.clearViewOffset()
    else if (portrait) {
      // phones: the sheet docks at the bottom, so lift the subject
      camera.setViewOffset(size.width, size.height, 0, size.height * 0.1, size.width, size.height)
    } else {
      const wide = size.width > 1100 ? 0.2 : 0.1
      camera.setViewOffset(size.width, size.height, -c.side * size.width * wide, 0, size.width, size.height)
    }
    camera.updateProjectionMatrix()
  }, -10)

  return null
}
