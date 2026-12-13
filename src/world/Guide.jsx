import { useEffect, useMemo, useRef, useState } from 'react'
import { Html, useAnimations, useCursor } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { BoxGeometry, BufferAttribute, CylinderGeometry, Group, LoopOnce, LoopRepeat, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry, Vector3 } from 'three'
import { createMotion, ramp } from './guideMotion'
import { glow } from './theme'
import { useGLB, publicUrl } from '../lib/assets'
import { store, world } from '../lib/store'
import { STATIONS } from '../data/content'
import { LAYOUT } from './layout'
import { smooth, clamp, Blob } from './parts'

// ── The site guide ────────────────────────────────────────────────────────────
// One avatar for the whole walk. At every station that has a `guide` line (data/content.js) it appears
// beside the subject, facing the camera, waves and says that line. Wearing a hard hat and hi-vis vest.

const HERO_LINES = ['Hello 👋', 'Welcome to my portfolio.', 'Scroll to walk the site.']

// Hand-placed spots (station-local x, z; rotation; scale). Stations not listed get a computed spot.
const OVERRIDE = {
  hero: { local: [0.4, 9.6], rot: -0.2, scale: 1.22, target: [6.5, 8, -13] }, // target = the rising tower
}
// Fine-tuning for computed spots: f = how far from the subject towards the camera (0..1),
// k = sideways shift as a share of the camera distance (+ = towards the screen edge away from the text sheet).
const TUNE = {
  drawings: { f: 0.3, k: -0.03 }, // nearer the middle so the speech bubble clears the station rail
}

// portrait = phone held upright: the text sheet covers the lower half of the screen, so the guide stands
// right next to the subject (higher up the screen) instead of out in front of it.
function spotFor(i, portrait = false) {
  const s = STATIONS[i]
  const L = LAYOUT[i]
  const a = L.anchor
  const o = OVERRIDE[s.id]
  if (o) return { pos: [a[0] + o.local[0], 0.04, a[2] + o.local[1]], rot: o.rot, scale: o.scale, target: [a[0] + o.target[0], o.target[1], a[2] + o.target[2]] }
  const t = portrait ? { f: 0.04, k: 0.0 } : TUNE[s.id] || {}
  const T = new Vector3(a[0] + L.look[0], 0, a[2] + L.look[2]) // what the camera looks at (on the ground)
  const P = new Vector3(a[0] + L.cam[0], 0, a[2] + L.cam[2]) // where the camera stands (on the ground)
  const toCam = P.clone().sub(T)
  const dist = toCam.length()
  toCam.normalize()
  // screen-right direction for a camera looking from P towards T: (toCam.z, 0, -toCam.x)
  const right = new Vector3(toCam.z, 0, -toCam.x)
  const away = s.side === 'left' ? 1 : -1 // text on the left → subject (and guide) on the right
  const Q = T.clone()
    .addScaledVector(toCam, dist * (t.f ?? 0.3))
    .addScaledVector(right, away * dist * (t.k ?? 0.08))
  return {
    pos: [Q.x, 0.04, Q.z],
    rot: Math.atan2(P.x - Q.x, P.z - Q.z) + away * -0.35, // face the camera, turned slightly towards the subject
    scale: t.scale ?? clamp(dist / 22, 1.3, 2.6), // bigger when the camera is further away, so it stays readable
    target: [T.x, a[1] + L.look[1], T.z], // what he presents / points at: the point the camera looks at
  }
}

// ── Personal protective equipment, sized from the avatar's own skeleton ──
function dressForSite(scene) {
  if (scene.userData.ppe) return
  scene.updateMatrixWorld(true)
  // GLTFLoader sanitises node names (drops ':'), so "mixamorig:Head" arrives as "mixamorigHead"
  const bone = (n) => scene.getObjectByName(`mixamorig${n}`) || scene.getObjectByName(`mixamorig:${n}`)
  const head = bone('Head'), top = bone('HeadTop_End')
  if (!head || !top) return
  // positions in the avatar's own (scene-local) units, so sizes are right whatever the file's scale is
  const p = (o) => scene.worldToLocal(o.getWorldPosition(new Vector3()))
  const pHead = p(head), pTop = p(top)
  const h = pTop.distanceTo(pHead) // head height (neck joint to crown), ≈ 0.24 m on this avatar

  // hard hat: a dome slightly larger than the head, a brim and a front peak
  const yellow = new MeshStandardMaterial({ color: '#ffc21a', roughness: 0.45, metalness: 0.1, emissive: '#ff9a00', emissiveIntensity: 0.25 })
  // sized from the head WIDTH, not its height: the head mesh is ≈ 0.19 m wide (±0.096 m) and the hair adds ≈ 1 cm,
  // so a 0.118 m dome radius sits just over the hair. h ≈ 0.24 m → r = 0.49 h.
  const r = h * 0.49
  const baseY = pTop.y - h * 0.28 // dome rim at brow height; the crown (≈ 1.86 m with hair) stays covered
  const dome = new Mesh(new SphereGeometry(r, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), yellow)
  dome.position.set(pTop.x, baseY, pTop.z + h * 0.04)
  const brim = new Mesh(new CylinderGeometry(r * 1.08, r * 1.08, h * 0.05, 28), yellow)
  brim.position.set(pTop.x, baseY, pTop.z + h * 0.04)
  const peak = new Mesh(new CylinderGeometry(r * 0.75, r * 0.75, h * 0.04, 28, 1, false, -Math.PI / 2, Math.PI), yellow)
  peak.position.set(pTop.x, baseY - h * 0.01, pTop.z + h * 0.04 + r * 0.45)

  // build in scene space, then re-parent to the head bone (attach keeps the world transform) so it follows the animation
  for (const m of [dome, brim, peak]) { scene.add(m); head.attach(m) }

  // site tablet carried in the left hand: 220 × 300 × 12 mm case with a glowing screen
  const lHand = bone('LeftHand')
  if (lHand) {
    const tablet = new Group()
    const body = new Mesh(new BoxGeometry(0.22, 0.3, 0.012), new MeshStandardMaterial({ color: '#1b1f2e', roughness: 0.5, metalness: 0.4 }))
    const screen = new Mesh(new PlaneGeometry(0.195, 0.27), new MeshBasicMaterial({ color: glow('#4cc3ff', 1.4), toneMapped: false }))
    screen.position.z = 0.0065
    const screenBack = screen.clone()
    screenBack.rotation.y = Math.PI
    screenBack.position.z = -0.0065
    tablet.add(body, screen, screenBack)
    const ph = p(lHand)
    tablet.position.set(ph.x + 0.02, ph.y - 0.12, ph.z + 0.03) // just below the palm, a little in front
    tablet.rotation.set(0, Math.PI / 2, 0) // edge-on to the leg, like carrying it at your side
    scene.add(tablet)
    lHand.attach(tablet)
  }

  // Workwear, painted onto his own clothes (no extra geometry, so nothing can clip through):
  //   hoodie → navy work shirt with a hi-vis vest, hood removed · cargo trousers → work trousers · trainers → safety boots
  scene.traverse((o) => {
    if (!o.isSkinnedMesh) return
    if (/Outfit_(Top|Bottom|Footwear)/.test(o.name)) addBindPositions(o, scene)
    if (/Outfit_Top/.test(o.name)) o.material = workwear(o.material, 'shirt', SHIRT)
    else if (/Outfit_Bottom/.test(o.name)) o.material = workwear(o.material, 'trousers', TROUSERS)
    else if (/Outfit_Footwear/.test(o.name)) o.material = workwear(o.material, 'boots', BOOTS, 0.007)
  })
  scene.userData.ppe = true
}

// ── Workwear shaders ──────────────────────────────────────────────────────────
// Each mask uses the mesh's BIND-POSE position `vBindPos` (metres; x across the body, y up, z forward),
// so the colours stay on the body whatever the animation does. Values were measured on this avatar:
//   top: torso |x| < 0.19 below the armpits, sleeves beyond, hood above y 1.56 (mostly behind the head)
//   trousers: y 0.04–1.12, knee ≈ 0.5 · shoes: y 0–0.20, heel z −0.13 → toe z +0.21
// Each snippet reads `fabric` (brightness of the original texture, kept so the cloth still shows its weave)
// and writes `col` (new colour) and `glow` (emissive, used for hi-vis and reflective parts).

// a 36 mm reflective band centred at height y (m); edges ascend because smoothstep(e0, e1) needs e0 < e1
const BAND = (y) => `(1.0 - smoothstep(0.012, 0.018, abs(vBindPos.y - ${y.toFixed(3)})))`

const SHIRT = /* glsl */ `
  if (vBindPos.y > 1.585) discard; // remove the hood; what stays below reads as a shirt collar
  // hi-vis vest over the torso: half-width 0.185 m, narrowing to 0.11 m straps over the shoulders
  float vw = mix(0.185, 0.11, smoothstep(1.36, 1.50, vBindPos.y));
  float vest = (1.0 - smoothstep(vw - 0.012, vw, abs(vBindPos.x))) * (1.0 - smoothstep(1.53, 1.56, vBindPos.y));
  float band = max(${BAND(1.1)}, ${BAND(1.24)}); // reflective bands, 36 mm wide
  vec3 navy = vec3(0.10, 0.14, 0.27) * (0.7 + 0.6 * fabric);
  vec3 hiVis = mix(vec3(0.72, 0.93, 0.16), vec3(0.92, 0.94, 0.97), band) * (0.75 + 0.5 * fabric);
  col = mix(navy, hiVis, vest);
  glow = vest * mix(vec3(0.16, 0.24, 0.02), vec3(0.35, 0.37, 0.42), band);
`

const TROUSERS = /* glsl */ `
  // charcoal-navy work trousers with two reflective bands below the knee (0.33 m and 0.41 m)
  float band = max(${BAND(0.33)}, ${BAND(0.41)});
  vec3 cloth = vec3(0.13, 0.15, 0.21) * (0.7 + 0.6 * fabric);
  col = mix(cloth, vec3(0.90, 0.92, 0.96), band);
  glow = band * vec3(0.32, 0.34, 0.40);
`

const BOOTS = /* glsl */ `
  // safety boots: dark leather upper, graphite steel-toe cap, amber rubber sole, tan padded collar
  float toe = smoothstep(0.125, 0.14, vBindPos.z);            // front of the boot
  float sole = 1.0 - smoothstep(0.024, 0.032, vBindPos.y);     // bottom 3 cm
  float collar = smoothstep(0.16, 0.175, vBindPos.y);          // top edge of the boot
  vec3 leather = vec3(0.12, 0.09, 0.07) * (0.75 + 0.5 * fabric);
  col = mix(leather, vec3(0.24, 0.26, 0.30), toe);
  col = mix(col, vec3(0.50, 0.33, 0.17), collar);
  col = mix(col, vec3(0.85, 0.52, 0.10), sole);
  glow = sole * vec3(0.10, 0.05, 0.0);
`

// Stores each vertex's bind-pose position in the avatar's own space, in METRES, as attribute `aBind`.
// Needed because the compressed model packs positions as quantised integers (KHR_mesh_quantization), so the raw
// `position` is no longer in metres. Letting three.js apply the skeleton (rest pose, before any animation plays)
// gives true metres whatever the encoding, so the workwear masks below stay correct for both files.
function addBindPositions(mesh, scene) {
  const g = mesh.geometry
  if (g.getAttribute('aBind')) return
  const n = g.attributes.position.count
  const out = new Float32Array(n * 3)
  const v = new Vector3()
  for (let i = 0; i < n; i++) {
    mesh.getVertexPosition(i, v) // skinned position in the mesh's own frame
    v.applyMatrix4(mesh.matrixWorld)
    scene.worldToLocal(v) // → avatar space, metres
    out[i * 3] = v.x
    out[i * 3 + 1] = v.y
    out[i * 3 + 2] = v.z
  }
  g.setAttribute('aBind', new BufferAttribute(out, 3))
}

// Clone the clothing material and swap its colour for the workwear version.
// inflate (m): push the surface out along its normal, e.g. to make trainers look like chunkier boots.
function workwear(src, key, snippet, inflate = 0) {
  const m = src.clone()
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aBind;\nvarying vec3 vBindPos;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vBindPos = aBind; // bind-pose position in metres (see addBindPositions)
        ${inflate ? `transformed += normal * ${inflate.toFixed(4)};` : ''}`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBindPos;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float fabric = dot(diffuseColor.rgb, vec3(0.333));
        vec3 col = diffuseColor.rgb;
        vec3 glow = vec3(0.0);
        ${snippet}
        diffuseColor.rgb = col;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += glow;`,
      )
  }
  m.customProgramCacheKey = () => `workwear-${key}`
  return m
}

export function Guide() {
  const gltf = useGLB(publicUrl('models/avatar.glb'), 'avatar')
  const group = useRef()
  const bubble = useRef()
  const { actions } = useAnimations(gltf.animations, group)
  const size = useThree((st) => st.size)
  const portrait = size.width / size.height < 0.85 // same test as the camera rig
  const spots = useMemo(() => STATIONS.map((s, i) => (i === 0 || s.guide ? spotFor(i, portrait) : null)), [portrait])
  useEffect(() => {
    cur.current.g = -1 // re-place the guide when the screen flips between portrait and landscape
  }, [portrait])
  const cur = useRef({ g: -1, timers: [] })
  const [line, setLine] = useState('')
  const [typed, setTyped] = useState(0) // how many characters of `line` are shown (typewriter)
  const [hover, setHover] = useState(false)
  useCursor(hover)

  useEffect(() => {
    gltf.scene.traverse((o) => {
      if (o.isMesh) {
        o.frustumCulled = false
        if (o.material) o.material.envMapIntensity = 1.2
      }
    })
    dressForSite(gltf.scene)
  }, [gltf])
  const motion = useMemo(() => createMotion(gltf.scene), [gltf])

  // typewriter: 28 ms per character
  useEffect(() => {
    setTyped(0)
    if (!line) return
    const id = setInterval(() => setTyped((n) => (n >= line.length ? (clearInterval(id), n) : n + 1)), 28)
    return () => clearInterval(id)
  }, [line])

  // react when the visitor groups the clashes at the Navisworks stop
  useEffect(
    () =>
      store.subscribe(() => {
        const s = STATIONS[cur.current.g]
        const grouped = store.get().navGrouped
        if (s && s.id === 'navis' && grouped && grouped !== cur.current.lastGrouped) {
          perform('React', 1800)
          setLine('Clean model! Every clash grouped by its cause.')
        }
        cur.current.lastGrouped = grouped
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [actions],
  )

  const TIPS = [
    'Press M for the site plan.',
    'Open a case study for the full story.',
    'I build tools so the model does the repetitive work.',
    'Every sheet here is a real project.',
    'Hard hat on. Always.',
  ]
  const onClick = (e) => {
    e.stopPropagation() // don't also open the station's case study
    perform('React', 1800)
    cur.current.tip = ((cur.current.tip ?? -1) + 1) % TIPS.length
    setLine(TIPS[cur.current.tip])
  }

  // play `name` (once or looping), then settle back into the idle pose
  const perform = (name, ms) => {
    const a = actions[name]
    const idle = actions.NeutralIdle
    if (!a || !idle) return
    a.reset().setLoop(name === 'Waving' ? LoopRepeat : LoopOnce, Infinity)
    a.clampWhenFinished = true
    a.play()
    idle.crossFadeTo(a, 0.35, false)
    const t = setTimeout(() => {
      idle.reset().play()
      a.crossFadeTo(idle, 0.7, false)
    }, ms)
    cur.current.timers.push(t)
  }

  // Arrival timeline (seconds after arriving): 0–WALK walk in · WALK wave + start talking · GESTURE present/point
  const WALK = 1.3
  const arrive = (g) => {
    cur.current.timers.forEach(clearTimeout)
    cur.current.timers = []
    cur.current.t0 = world.time
    setLine('')
    const s = STATIONS[g]
    const later = (ms, fn) => cur.current.timers.push(setTimeout(fn, ms))
    if (g === 0) {
      // first visit: the original hello sequence; afterwards just the last line
      if (!cur.current.heroDone) {
        cur.current.heroDone = true
        later(WALK * 1000, () => { setLine(HERO_LINES[0]); perform('Waving', 3000) })
        later(WALK * 1000 + 3000, () => setLine(HERO_LINES[1]))
        later(WALK * 1000 + 8000, () => setLine(HERO_LINES[2]))
      } else later(WALK * 1000, () => setLine(HERO_LINES[2]))
      return
    }
    later(WALK * 1000, () => {
      setLine(s.guide)
      if (s.id === 'contact') perform('StandingGreeting', 3200)
      else perform('Waving', 1500)
    })
  }

  // where each stop's gesture goes: point at the work on these, open-hand "present" elsewhere, none at contact
  const POINT = { qiddiya: 1, cma: 1, drawings: 1 }
  const tmp = useMemo(() => ({ start: new Vector3(), end: new Vector3(), dir: new Vector3(), look: new Vector3(), tgt: new Vector3() }), [])

  // idle from the start; the hello waits for the loader to finish
  useEffect(() => {
    if (actions.NeutralIdle) actions.NeutralIdle.reset().play()
    const c = cur.current
    return () => c.timers.forEach(clearTimeout)
  }, [actions])

  // runs after the animation mixer (useAnimations registered its frame callback first), so the procedural
  // layer below adds on top of the clip pose
  useFrame(({ camera }) => {
    const G = group.current
    if (!G) return
    const ready = store.get().ready
    const n = Math.round(world.tCam)
    const spot = spots[n]
    const c = cur.current
    // at a stop without a guide line, forget the last stop, so coming back to it replays the arrival
    if (!spot) c.g = -1
    if (spot && ready && c.g !== n) {
      c.g = n
      // walk in from the side that is further from the subject, 2.4 m (× his scale) away
      const perp = tmp.dir.set(Math.cos(spot.rot), 0, -Math.sin(spot.rot))
      const pA = tmp.start.set(...spot.pos).addScaledVector(perp, 2.4 * spot.scale)
      const pB = tmp.end.set(...spot.pos).addScaledVector(perp, -2.4 * spot.scale)
      tmp.tgt.set(...spot.target)
      c.from = (pA.distanceToSquared(tmp.tgt) > pB.distanceToSquared(tmp.tgt) ? pA : pB).clone()
      arrive(n)
    }
    const g = c.g
    const k = spot && g === n ? (n === 0 ? 1 : smooth(0.86, 0.985, world.prox[n])) : 0
    G.visible = k > 0.01
    if (bubble.current) bubble.current.style.opacity = k > 0.6 && line ? '1' : '0'
    if (!G.visible || !spot) return
    G.scale.setScalar(spot.scale * Math.max(k, 0.0001))

    const t = world.time - (c.t0 ?? 0)
    const reduced = store.get().reduced
    // ── walk in: position along the path, facing the way he walks, then turn to the camera ──
    const walking = !reduced && t < WALK
    const end = tmp.end.set(...spot.pos)
    // ?debug only: window.__w.guideAt = [x, y, z] parks him there (used to inspect poses close to the camera)
    const dbgAt = window.__w && window.__w.guideAt
    if (dbgAt) end.set(...dbgAt)
    if (walking && c.from) {
      const u = t / WALK
      G.position.lerpVectors(c.from, end, u * u * (3 - 2 * u))
      const d = tmp.dir.subVectors(end, c.from)
      G.rotation.set(0, Math.atan2(d.x, d.z), 0)
    } else {
      G.position.copy(end)
      const turn = reduced || !c.from ? 1 : ramp(t, WALK, WALK + 0.45)
      const d = c.from ? tmp.dir.subVectors(end, c.from) : null
      const walkRot = d ? Math.atan2(d.x, d.z) : spot.rot
      // shortest way round from the walking direction to the resting direction
      let diff = spot.rot - walkRot
      diff = Math.atan2(Math.sin(diff), Math.cos(diff))
      G.rotation.set(0, walkRot + diff * turn, 0)
    }

    // ── gesture timing ──
    const s = STATIONS[n]
    // no gesture on the hero (the tower is behind him) or at contact (he does the greeting there)
    const kind = s.id === 'contact' || n === 0 ? null : POINT[s.id] ? 'point' : 'present'
    const gStart = WALK + 1.6 // right after the (shortened) wave
    const gestureW = kind && !reduced ? ramp(t, gStart, gStart + 0.45) * (1 - ramp(t, gStart + 5, gStart + 5.7)) : 0
    tmp.tgt.set(...spot.target)

    // Which arm: the one on the subject's side of the SCREEN, so the gesture reaches out sideways where you see it.
    // He faces the camera, so his right arm is on screen-left. Compare where the work and his chest land on screen
    // (projected, so perspective and the camera's sideways view offset are taken into account).
    const sx = tmp.look.copy(tmp.tgt).project(camera).x
    const gx = tmp.dir.copy(G.position).setY(G.position.y + 1.3 * spot.scale).project(camera).x
    const arm = sx < gx ? 'right' : 'left'
    // and turn a quarter of the way towards the work (still mostly facing the visitor)
    if (gestureW > 0) {
      const toT = Math.atan2(tmp.tgt.x - G.position.x, tmp.tgt.z - G.position.z)
      let d = toT - G.rotation.y
      d = Math.atan2(Math.sin(d), Math.cos(d))
      G.rotation.y += d * 0.25 * gestureW
    }

    // ── procedural layer on top of the clip ──
    motion.frame(G)
    const walkW = walking ? 1 - ramp(t, WALK - 0.25, WALK) : 0
    motion.walk(t * 2 * Math.PI * 1.6, walkW) // 1.6 steps per second
    // horizontal direction towards the subject's side of the screen (camera right axis, flipped for screen-left)
    tmp.dir.setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize().multiplyScalar(arm === 'right' ? -1 : 1)
    motion.gesture(kind, tmp.tgt, gestureW, t, arm, tmp.dir)
    if (window.__w) window.__w.guideState = { station: s.id, t: +t.toFixed(2), kind, arm, gestureW: +gestureW.toFixed(2), walking } // ?debug only
    // look at the visitor (camera nudged by the cursor), glancing at the subject while gesturing
    tmp.look.copy(camera.position)
    tmp.look.x += world.pointer.x * 6
    tmp.look.y += world.pointer.y * 4
    tmp.look.lerp(tmp.tgt, gestureW * 0.7)
    motion.look(tmp.look, walking ? 0.25 : 0.9)
    motion.talk(world.time, line && typed < line.length ? 1 : 0)
  })

  return (
    <group
      ref={group}
      visible={false}
      onClick={onClick}
      onPointerOver={(e) => (e.stopPropagation(), setHover(true))}
      onPointerOut={() => setHover(false)}
    >
      <primitive object={gltf.scene} />
      <Blob w={2.9} d={2.9} opacity={0.7} position={[0, 0.02, 0]} />
      <Html position={[0.62, 1.78, 0.1]} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
        <div ref={bubble} className="avatar-bubble" style={{ transition: 'opacity 0.25s' }} aria-live="polite">
          {line.slice(0, typed)}
        </div>
      </Html>
    </group>
  )
}
