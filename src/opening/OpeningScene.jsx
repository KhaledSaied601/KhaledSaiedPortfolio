import { Suspense, useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { BackSide, CatmullRomCurve3, Color, MathUtils, MeshStandardMaterial, Plane, Raycaster, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three'
import { PROFILE } from '../data/content'
import { store } from '../lib/store'
import { SKY, STOREY, STOREYS, TOP, buildTower } from './tower'
import { Ride, rideCamera } from './Ride'
import { DONE, buildRoof, knock, night, pullBack, roofCamera, stepGame, waveLevel } from './roof'
import { SHEET, buildContext, drawSheet } from './sheet'

const FOV = 32
const HALF = Math.tan(((FOV / 2) * Math.PI) / 180)
const span = (p, a, b) => { const x = MathUtils.clamp((p - a) / (b - a), 0, 1); return x * x * (3 - 2 * x) }
const SUN = new Vector3(-0.92, 0.1, -0.36).normalize()

// Camera stops for this screen shape. dist = (view height / 2) / tan(fov / 2)
function cameraPath(aspect) {
  const portrait = aspect < 0.95
  const P = [], T = []
  const stop = (p, t) => { P.push(new Vector3(...p)); T.push(new Vector3(...t)) }
  const far = portrait ? 1.45 : Math.max(1, 1.5 / aspect)
  // straight down on the sheet: tower plan and name both in view
  if (portrait) { const V = Math.max(36, 21.5 / aspect); stop([0, V / 2 / HALF, 6.2], [0, 0, 6]) }
  else { const V = Math.max(25, 41 / aspect); stop([-8, V / 2 / HALF, 0.2], [-8, 0, 0]) }
  const from = (t, dir, d) => stop(new Vector3(...dir).normalize().multiplyScalar(d * far).add(new Vector3(...t)).toArray(), t)
  from([-2, 4, 1], [-0.42, 0.72, 0.8], 50)
  from([0, 13, 0], [-0.62, 0.3, 0.8], 58)
  from([0, 22, 0], [0.1, 0.02, 1], 54)
  // the finished tower, whole, beside the text (or above it on a phone)
  const dir = new Vector3(0.42, 0, 0.91).normalize(), right = new Vector3(dir.z, 0, -dir.x)
  const V = portrait ? 70 : 49
  const t = right.clone().multiplyScalar(portrait ? 0 : -V * aspect * 0.17).setY(portrait ? 13 : 18.5) // phones: the rooftop sign stays below the header
  const d = V / 2 / HALF
  for (let i = 0; i < 2; i++) stop(dir.clone().multiplyScalar(d).add(t).setY(portrait ? 7 : 5).toArray(), t.toArray())
  return { pos: new CatmullRomCurve3(P, false, 'centripetal'), tgt: T, portrait, n: P.length }
}

function Dome({ U }) {
  const mat = useMemo(() => new ShaderMaterial({
    side: BackSide, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }',
    fragmentShader: SKY + /* glsl */ `
      uniform vec3 uLens; uniform float uTime; varying vec3 vD;
      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.0), f.x), f.y); }
      float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * n2(p); p = p * 2.03 + 7.0; a *= 0.5; } return s; }
      void main() {
        vec3 d = normalize(vD); vec3 c = sky(d);
        // thin evening clouds, lit from below by the sun
        vec2 q = d.xz / (max(d.y, 0.0) + 0.12) * vec2(0.8, 1.5) + uTime * 0.006;
        float cl = smoothstep(0.5, 0.85, fbm(q)) * smoothstep(0.0, 0.1, d.y) * smoothstep(0.75, 0.2, d.y);
        float s = 0.5 + 0.5 * dot(normalize(d.xz), normalize(uSun.xz));
        c = mix(c, mix(vec3(0.20, 0.08, 0.30), vec3(1.3, 0.42, 0.26), s * s), cl * 0.6 * uDusk);
        vec2 g = floor(d.xz / (abs(d.y) + 0.2) * 130.0);
        c += step(0.9975, h2(g)) * smoothstep(0.25, 0.7, d.y) * uDusk * 0.7;
        if (distance(gl_FragCoord.xy, uLens.xy) < uLens.z) c = c * 0.16 + vec3(0.016, 0.01, 0.05);
        gl_FragColor = vec4(c, 1.0);
      }`,
  }), [U])
  return <mesh material={mat} frustumCulled={false} renderOrder={-10}><sphereGeometry args={[400, 48, 24]} /></mesh>
}

// Paper and desk are one plane: a sheet lying on a dark table that melts into the horizon.
function useGround(U, portrait) {
  return useMemo(() => {
    const small = portrait || window.innerWidth < 900
    const map = drawSheet(small ? 2048 : 4096, portrait, PROFILE.name, PROFILE.role)
    const mat = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 })
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, { uInk: { value: map } })
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;')
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\n' + SKY + /* glsl */ `
          uniform sampler2D uInk; uniform vec3 uLens; uniform float uDraw, uHot, uTime; varying vec3 vW; vec4 ink_; float sheet_, front_, lens_;
          float hN(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`)
        .replace('#include <map_fragment>', /* glsl */ `
          vec2 u_ = vec2(vW.x, -vW.z) / ${SHEET.toFixed(1)} + 0.5;
          vec2 e_ = min(u_, 1.0 - u_);
          sheet_ = smoothstep(0.0, 0.0006, min(e_.x, e_.y));
          float r_ = length(vW.xz) + sin(atan(vW.z, vW.x) * 9.0) * 0.6;
          float f_ = uDraw * 42.0; // the ink spreads out from the tower
          ink_ = texture2D(uInk, u_) * smoothstep(f_, f_ - 3.0, r_) * sheet_;
          front_ = smoothstep(f_ - 5.0, f_, r_) * step(r_, f_) * step(uDraw, 0.999);
          lens_ = step(distance(gl_FragCoord.xy, uLens.xy), uLens.z);
          vec3 paper_ = vec3(0.86, 0.82, 0.76) * (0.985 + 0.03 * hN(floor(vW.xz * 24.0)));
          vec3 desk_ = vec3(0.06, 0.035, 0.1);
          diffuseColor.rgb = mix(desk_, mix(paper_, vec3(0.075, 0.045, 0.2), ink_.r), sheet_);
          diffuseColor.rgb *= 1.0 - ink_.g * min(1.0, 0.35 + uHot + front_); // glowing lines keep their colour on white paper
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02, 0.012, 0.06), lens_);`)
        .replace('#include <emissivemap_fragment>', /* glsl */ `
          totalEmissiveRadiance += vec3(1.6, 0.32, 0.04) * ink_.g * (0.25 + uHot * 0.9 + front_ * 1.2);
          totalEmissiveRadiance += vec3(0.16, 0.42, 0.75) * ink_.r * lens_;`)
        .replace('#include <opaque_fragment>', /* glsl */ `
          vec3 v_ = normalize(vW - cameraPosition);
          outgoingLight = mix(outgoingLight, sky(normalize(vec3(v_.x, 0.004, v_.z))) * (1.0 - 0.85 * lens_), smoothstep(20.0, 62.0, length(vW.xz)) * (1.0 - sheet_) * uDusk);
          #include <opaque_fragment>`)
    }
    return mat
  }, [U, portrait])
}

// Compiles every material (halls and roof included) into the buffer they will be drawn to, so no floor stutters when it
// first opens; then tells the loader the scene is ready.
function Ready({ composer }) {
  const n = useRef(0)
  useFrame(({ gl, scene, camera }) => {
    if (n.current >= 6 || !composer.current) return
    if (++n.current === 2) {
      gl.setRenderTarget(composer.current.inputBuffer)
      gl.compile(scene, camera)
      gl.setRenderTarget(null)
    }
    if (n.current === 6) store.set({ sceneReady: true })
  })
  return null
}

// progress: ref { p: opening 0..1, l: lobby 0..1, f: floors 0..N, e: end 0..1, snap: skip the easing once } from the scroll · pointer: ref { x, y, used } in CSS px · ring: the DOM lens frame
export function OpeningScene({ progress, pointer, ring, onLevel, onFloor, game, onRoof, reduced, msaa = 4 }) {
  const { size, gl, viewport } = useThree()
  const composer = useRef()
  const aspect = size.width / size.height
  const path = useMemo(() => cameraPath(aspect), [aspect])
  const U = useMemo(() => Object.fromEntries(Object.entries({
    uLens: new Vector3(-9999, -9999, 0), uSteel: -1, uSkin: -1, uLift: 0, uLit: 0, uDusk: 0, uDraw: 0, uHot: 0, uTime: 0, uSun: SUN, uNight: 0, uWave: new Vector2(-1, 0), uBox: new Vector4(0, 0, 99, 99), uDir: new Vector2(0, 1),
  }).map(([k, value]) => [k, { value }])), [])
  const tower = useMemo(() => buildTower(U), [U])
  const city = useMemo(() => buildContext(path.portrait), [path.portrait])
  const roof = useMemo(() => buildRoof(PROFILE.name), [])
  const ground = useGround(U, path.portrait)
  const key = useRef(), hemi = useRef(), hall = useRef()
  const ride = useRef({ l: progress.current.l, f: progress.current.f, e: progress.current.e })
  const S = useRef({ p: progress.current.p, t0: null, lx: 0, ly: 0, level: 0, roof: '' })
  const K = useMemo(() => ({
    v: new Vector3(), t: new Vector3(), rp: new Vector3(), rt: new Vector3(), qp: new Vector3(), qt: new Vector3(), ndc: new Vector2(), ray: new Raycaster(), plane: new Plane(),
    lamp: new Vector3(14, 46, 10), sun: SUN.clone().multiplyScalar(90).setY(24),
    lampC: new Color('#ffe3c2'), sunC: new Color('#ff8a4a'), h0: new Color('#cdbfff'), h1: new Color('#b79aff'),
  }), [])
  // the composer keeps its own buffers: resize them when the resolution adapts
  useEffect(() => composer.current?.setSize(size.width, size.height), [viewport.dpr, size])
  useEffect(() => () => { city.geometry.dispose(); city.material.map.dispose() }, [city])

  useFrame(({ camera, clock }, dt) => {
    const s = S.current
    const time = clock.elapsedTime
    if (s.t0 === null || !store.get().ready) s.t0 = time // the ink starts when the loader is gone
    const snap = progress.current.snap
    progress.current.snap = false
    const ease = (a, b, k) => (reduced || snap ? b : MathUtils.damp(a, b, k, Math.min(dt, 0.05)))
    s.p = ease(s.p, progress.current.p, 4.5)
    const r = ride.current
    r.l = ease(r.l, progress.current.l, 5)
    r.f = ease(r.f, progress.current.f, 5)
    if (Math.abs(r.f - progress.current.f) < 1e-4) r.f = progress.current.f
    r.e = ease(r.e, progress.current.e, 5)
    const p = s.p
    // the rooftop: the crane, then the lights
    const G = game.current, kept = span(r.e, 0.05, 0.25)
    stepGame(G, r.e, Math.min(dt, 0.05), reduced)
    roof.group.visible = r.f > 7
    if (roof.group.visible) roof.update(G, reduced ? 0 : time)
    const say = r.e < 0.22 ? '' : G.t < 0 ? 'swing' : G.t < DONE ? 'placing' : 'done'
    if (say !== s.roof) onRoof((s.roof = say))
    U.uWave.value.set(waveLevel(G.t), kept)
    U.uNight.value = night(G.t) * kept
    // nothing casts a new shadow once the crane has left: stop redrawing the shadow map
    if (gl.shadowMap.autoUpdate !== p < 0.8) { gl.shadowMap.autoUpdate = p < 0.8; gl.shadowMap.needsUpdate = true }
    const done = p > 0.76
    U.uTime.value = reduced ? 0 : time
    U.uDraw.value = reduced ? 1 : Math.max(MathUtils.clamp((time - s.t0 - 0.2) / 2.6, 0, 1), span(p, 0, 0.05))
    U.uHot.value = 0.12 + 0.9 * span(p, 0.03, 0.14) * (1 - 0.9 * span(p, 0.5, 0.72))
    U.uLift.value = span(p, 0.09, 0.32)
    U.uSteel.value = done ? 999 : MathUtils.lerp(-1, TOP + 2, MathUtils.clamp((p - 0.25) / 0.36, 0, 1))
    U.uSkin.value = done ? 999 : MathUtils.lerp(-1.5, TOP + 2, MathUtils.clamp((p - 0.4) / 0.35, 0, 1))
    U.uDusk.value = span(p, 0.12, 0.5)
    U.uLit.value = span(p, 0.62, 0.86) * (1 - 0.94 * span(r.e, 0.12, 0.3)) // the rooms go dark while the visitor is on the roof
    city.userData.setHeight(span(p, 0.16, 0.46))
    tower.base.position.y = -0.2 + 0.2 * span(p, 0.2, 0.3)

    // the crane climbs with the steel, then leaves
    const cs = span(p, 0.25, 0.3) * (1 - span(p, 0.7, 0.76))
    tower.crane.visible = cs > 0.01
    tower.crane.scale.setScalar(Math.max(cs, 0.01))
    tower.crane.position.set(0.8, Math.max(3, Math.min(U.uSteel.value, TOP) + 2.4), 0.6)
    tower.crane.userData.top.rotation.y = reduced ? 0.6 : time * 0.16 + p * 9

    // light: a lamp over the desk turns into a low sun
    const d = U.uDusk.value
    key.current.position.lerpVectors(K.lamp, K.sun, d)
    key.current.color.lerpColors(K.lampC, K.sunC, d)
    const dim = 1 - 0.6 * U.uNight.value
    key.current.intensity = MathUtils.lerp(2.5, 3.4, d) * dim
    hemi.current.color.lerpColors(K.h0, K.h1, d)
    hemi.current.intensity = MathUtils.lerp(0.65, 1.9, d) * dim

    // camera: rest at the start and at the end, travel in between
    const q = MathUtils.clamp((p - 0.03) / 0.8, 0, 1) * (path.n - 2)
    const i = Math.min(path.n - 2, Math.floor(q)), f = q - i
    path.pos.getPoint(q / (path.n - 1), K.v)
    K.t.lerpVectors(path.tgt[i], path.tgt[i + 1], f * f * (3 - 2 * f))
    if (!reduced) {
      const w = 0.4 + 2.4 * span(p, 0.1, 0.4)
      K.v.x += Math.sin(time * 0.2) * w * 0.6 + (pointer.current.nx || 0) * w
      K.v.y += (pointer.current.ny || 0) * w * 0.35
    }
    // the ride: move in from the whole tower to the hoist, up to the roof, and back out once the beam is in
    const inn = span(r.l, 0, 0.7) * (1 - pullBack(G.t) * span(r.e, 0.22, 0.4))
    if (inn > 0) {
      rideCamera(r.f, aspect, HALF, K.rp, K.rt)
      if (r.e > 0) {
        roofCamera(aspect, HALF, K.qp, K.qt)
        const k = span(r.e, 0.02, 0.24)
        K.rp.lerp(K.qp, k)
        K.rt.lerp(K.qt, k)
        if (!reduced) K.rp.y += knock(G.t)
      }
      if (!reduced) { K.rp.x += (pointer.current.nx || 0) * 0.5; K.rp.y += (pointer.current.ny || 0) * 0.25 }
      K.v.lerp(K.rp, inn)
      K.t.lerp(K.rt, inn)
    }
    K.v.y = Math.max(K.v.y, 1.6)
    camera.position.copy(K.v)
    // looking straight down, 'up' is the top of the sheet; it turns to world up as the camera tilts
    const tilt = span(p, 0.03, 0.2)
    camera.up.set(0, tilt, -1 + tilt).normalize()
    camera.lookAt(K.t)

    // the lens: follows the pointer; drifts over the tower by itself until someone takes it
    const open = span(p, 0.84, 0.93) * (1 - span(r.l, 0, 0.2))
    const R = Math.min(size.width, size.height) * (path.portrait ? 0.27 : 0.2) * open
    let tx = pointer.current.x, ty = pointer.current.y
    if (!pointer.current.used) {
      const a = reduced ? 0.8 : time * 0.45
      K.a3 = (K.a3 || new Vector3()).set(Math.sin(a * 1.3) * 2.5, TOP * (0.52 + 0.3 * Math.sin(a)), 0).project(camera)
      tx = ((K.a3.x + 1) / 2) * size.width
      ty = ((1 - K.a3.y) / 2) * size.height
    }
    s.lx = MathUtils.damp(s.lx || tx, tx, 11, dt)
    s.ly = MathUtils.damp(s.ly || ty, ty, 11, dt)
    // the scene is drawn into the composer's buffer, so the lens is measured in its pixels
    const dpr = composer.current ? composer.current.inputBuffer.width / size.width : gl.getPixelRatio()
    U.uLens.value.set(s.lx * dpr, (size.height - s.ly) * dpr, R * dpr)
    if (ring.current) {
      ring.current.style.transform = `translate(${s.lx - R}px, ${s.ly - R}px)`
      ring.current.style.width = ring.current.style.height = `${R * 2}px`
      ring.current.style.opacity = open
    }
    // which storey is under the lens: hit the vertical plane through the tower axis that faces the camera
    if (open > 0.5) {
      K.ndc.set((s.lx / size.width) * 2 - 1, 1 - (s.ly / size.height) * 2)
      K.ray.setFromCamera(K.ndc, camera)
      K.plane.setFromNormalAndCoplanarPoint(K.v.set(camera.position.x, 0, camera.position.z).normalize(), K.t.set(0, 0, 0))
      const hit = K.ray.ray.intersectPlane(K.plane, K.v)
      const level = hit ? MathUtils.clamp(Math.floor(hit.y / STOREY) + 1, 1, STOREYS) : 0
      if (level !== s.level) onLevel((s.level = level))
    }
  })

  const phone = path.portrait
  return (
    <>
      <Dome U={U} />
      <hemisphereLight ref={hemi} args={['#cdbfff', '#8a4a72', 0.8]} />
      <directionalLight
        ref={key} castShadow shadow-mapSize={phone ? [1024, 1024] : [2048, 2048]} shadow-bias={-0.0006} shadow-normalBias={0.06}
        shadow-camera-left={-42} shadow-camera-right={42} shadow-camera-top={44} shadow-camera-bottom={-42} shadow-camera-near={1} shadow-camera-far={190}
      />
      <mesh rotation-x={-Math.PI / 2} material={ground} receiveShadow><planeGeometry args={[900, 900]} /></mesh>
      <primitive object={tower.group} />
      <primitive object={city} />
      <primitive object={roof.group} />
      <pointLight ref={hall} color="#fff0dc" intensity={0} distance={16} decay={1.6} />
      <Suspense fallback={null}>
        <Ride ride={ride} tower={U} onFloor={onFloor} light={hall} game={game} reduced={reduced} portrait={path.portrait} />
        <Ready composer={composer} />
      </Suspense>
      <EffectComposer ref={composer} multisampling={Math.min(msaa, phone ? 2 : 4)}>
        <Bloom mipmapBlur intensity={0.75} luminanceThreshold={0.85} luminanceSmoothing={0.3} radius={0.72} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <Vignette offset={0.25} darkness={0.55} />
      </EffectComposer>
    </>
  )
}
