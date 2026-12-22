import { useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { useInView, useReducedMotion } from 'motion/react'
import { MathUtils, Vector3 } from 'three'
import { StudioLights } from './kit'
import { SteelBuilding } from './SteelBuilding'

// Camera stop per level (position, target). LOD 400 moves in on a bolted corner; the others frame the whole model.
const CAM = [
  { p: [21, 15, 25], t: [0, 2.7, 0] },
  { p: [16, 23, 23], t: [0, 1.8, 0.4] },
  { p: [24, 11, 23], t: [0, 2.9, 0] },
  { p: [12.5, 8.6, 13.5], t: [2.4, 4.1, 1.6] },
  { p: [19, 11, 27], t: [0, 2.9, 0] },
].map((c) => ({ p: new Vector3(...c.p), t: new Vector3(...c.t) }))

function Rig({ target, drag, narrow, reduced }) {
  const lod = useRef(target.current)
  const group = useRef()
  const pos = useRef(new Vector3())
  const look = useRef(new Vector3())
  useFrame(({ camera, pointer, clock, size }, dt) => {
    // frame-rate independent easing towards the scroll position
    lod.current = reduced ? Math.round(target.current) : MathUtils.damp(lod.current, target.current, 5, Math.min(dt, 0.05))
    const i = Math.min(CAM.length - 2, Math.max(0, Math.floor(lod.current)))
    const f = MathUtils.smoothstep(lod.current - i, 0, 1)
    look.current.lerpVectors(CAM[i].t, CAM[i + 1].t, f)
    pos.current.lerpVectors(CAM[i].p, CAM[i + 1].p, f).sub(look.current).multiplyScalar(narrow ? 1.3 : 1.22).add(look.current)
    camera.position.copy(pos.current)
    camera.lookAt(look.current)
    // wide screens: the canvas fills the page and the model sits right of the text (shifted by 19 % of the width)
    if (narrow) camera.clearViewOffset()
    else camera.setViewOffset(size.width, size.height, -0.19 * size.width, 0, size.width, size.height)
    // drag to turn the model; once released it drifts back. Otherwise a slow sway that follows the pointer a little.
    if (!drag.current.on) drag.current.yaw = MathUtils.damp(drag.current.yaw, 0, 0.6, dt)
    const sway = reduced ? 0 : Math.sin(clock.elapsedTime * 0.35) * 0.09 + pointer.x * 0.1
    group.current.rotation.y = drag.current.yaw + sway
  })
  return (
    <group ref={group}>
      <SteelBuilding lod={lod} />
    </group>
  )
}

// `target` is a ref holding the wanted level, 0 (LOD 100) … 4 (LOD 500). Rendering stops when it is off screen.
export function BuildingStage({ target, narrow = false }) {
  const box = useRef()
  const visible = useInView(box, { margin: '80px' })
  const reduced = useReducedMotion()
  const drag = useRef({ on: false, x: 0, yaw: 0 })
  const [grab, setGrab] = useState(false)
  const down = (e) => {
    drag.current.on = true
    drag.current.x = e.clientX
    e.currentTarget.setPointerCapture(e.pointerId)
    setGrab(true)
  }
  const move = (e) => {
    if (!drag.current.on) return
    drag.current.yaw += (e.clientX - drag.current.x) * 0.007 // rad per pixel
    drag.current.x = e.clientX
  }
  const up = () => {
    drag.current.on = false
    setGrab(false)
  }
  return (
    <div
      ref={box} className="cv-stage3d" data-grab={grab} role="img"
      aria-label="A steel building model that gains detail from LOD 100 to LOD 500 as you scroll. Drag to turn it."
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
    >
      <Canvas
        shadows="soft" flat dpr={[1, narrow ? 1.5 : 1.75]} frameloop={visible ? 'always' : 'never'}
        camera={{ fov: 25, position: [21, 15, 25] }} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      >
        <StudioLights size={12} map={narrow ? 1024 : 2048} />
        <Rig target={target} drag={drag} narrow={narrow} reduced={reduced} />
      </Canvas>
    </div>
  )
}
