import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Sparkles } from '@react-three/drei'
import {
  AdditiveBlending, BackSide, BufferGeometry, Color, CubeCamera, DoubleSide, Float32BufferAttribute, HalfFloatType,
  IcosahedronGeometry, InstancedBufferAttribute, LinearFilter, Mesh, UnsignedByteType, MeshStandardMaterial, Object3D, PlaneGeometry,
  RingGeometry, Scene, ShaderMaterial, SphereGeometry, Vector3, WebGLCubeRenderTarget,
} from 'three'
import { world } from '../lib/store'
import { TIERS } from '../lib/quality'
import { rand } from './parts'

const NOISE = /* glsl */ `
float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ float a = 0.5; float s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; } return s; }
`

// ── Nebula: a domain-warped fbm sky + a distant sun, rendered ONCE into a cube map (cheap every frame) ──
const nebulaFrag = /* glsl */ `
varying vec3 vDir;
${NOISE}
void main() {
  vec3 d = normalize(vDir);
  vec3 p = d * 2.1;
  vec3 q = vec3(fbm(p + 1.3), fbm(p + vec3(5.2, 1.3, 2.8)), fbm(p + vec3(1.7, 9.2, 3.4)));
  float n = fbm(p + 1.7 * q);
  float band = exp(-pow(dot(d, normalize(vec3(0.35, 1.0, -0.25))) * 2.3, 2.0));
  float dens = smoothstep(0.36, 0.88, n) * (0.3 + 1.0 * band);
  vec3 cA = vec3(0.20, 0.07, 0.55);   // violet
  vec3 cB = vec3(0.85, 0.12, 0.45);   // magenta
  vec3 cC = vec3(0.05, 0.38, 0.95);   // electric blue
  vec3 col = mix(cA, cB, smoothstep(0.2, 0.9, q.x));
  col = mix(col, cC, smoothstep(0.3, 0.95, q.y) * 0.8);
  vec3 res = vec3(0.006, 0.007, 0.022) + col * dens * 1.05;
  res += cC * pow(band, 3.0) * 0.07 * (0.4 + n);
  // faint dust lanes
  res *= 1.0 - 0.55 * smoothstep(0.55, 0.9, fbm(p * 3.1 + 7.0)) * band;
  // distant sun
  float s = max(dot(d, normalize(vec3(-0.35, 0.45, -0.82))), 0.0); // keep equal to SUN_DIR below (clear of the ringed planet)
  res += vec3(1.0, 0.55, 0.22) * (pow(s, 900.0) * 14.0 + pow(s, 90.0) * 0.55 + pow(s, 12.0) * 0.07);
  gl_FragColor = vec4(res, 1.0);
}`
const domeVert = /* glsl */ `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`

export function Nebula({ quality }) {
  const { gl, scene } = useThree()
  useEffect(() => {
    const size = quality === 'high' ? 1024 : quality === 'medium' ? 768 : 512
    // some phones cannot render into float textures; use 8-bit there instead of failing
    const ext = gl.extensions
    const floatOK = ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float')
    const rt = new WebGLCubeRenderTarget(size, { type: floatOK ? HalfFloatType : UnsignedByteType, generateMipmaps: false, minFilter: LinearFilter, magFilter: LinearFilter })
    const bake = new Scene()
    const mat = new ShaderMaterial({ side: BackSide, depthWrite: false, vertexShader: domeVert, fragmentShader: nebulaFrag })
    bake.add(new Mesh(new SphereGeometry(50, 48, 32), mat))
    const prev = scene.background
    try {
      const cam = new CubeCamera(0.1, 200, rt)
      cam.update(gl, bake)
      scene.background = rt.texture
    } catch (e) {
      console.warn('Nebula bake failed, using a plain background', e)
    }
    return () => {
      scene.background = prev
      rt.dispose()
      mat.dispose()
    }
  }, [gl, scene, quality])
  return null
}

// ── Twinkling coloured stars ──
const starVert = /* glsl */ `
attribute float aSize; attribute vec3 aColor; attribute float aPhase;
uniform float uTime; uniform float uScale;
varying vec3 vC; varying float vT;
void main() {
  vC = aColor;
  vT = 0.62 + 0.38 * sin(uTime * (1.0 + aPhase * 1.6) + aPhase * 60.0);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * uScale * (0.8 + 0.5 * vT);
}`
const starFrag = /* glsl */ `
varying vec3 vC; varying float vT;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = 1.0 - smoothstep(0.0, 0.5, d); a *= a; // soft round star; reversed smoothstep edges are undefined in GLSL
  gl_FragColor = vec4(vC * a * vT * 1.7, a);
}`
export function Stars({ count = 2600 }) {
  const ref = useRef()
  const mat = useRef()
  const geo = useMemo(() => {
    const r = rand(21)
    const pos = new Float32Array(count * 3)
    const col = new Float32Array(count * 3)
    const size = new Float32Array(count)
    const ph = new Float32Array(count)
    const tint = [new Color('#ffffff'), new Color('#a9c4ff'), new Color('#ffd6a6'), new Color('#ffb3d9')]
    for (let i = 0; i < count; i++) {
      const u = r() * 2 - 1
      const a = r() * Math.PI * 2
      const s = Math.sqrt(1 - u * u)
      pos.set([Math.cos(a) * s * 1500, u * 1500, Math.sin(a) * s * 1500], i * 3)
      const c = tint[Math.floor(r() * tint.length)]
      col.set([c.r, c.g, c.b], i * 3)
      size[i] = 1.2 + Math.pow(r(), 5) * 5
      ph[i] = r()
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(pos, 3))
    g.setAttribute('aColor', new Float32BufferAttribute(col, 3))
    g.setAttribute('aSize', new Float32BufferAttribute(size, 1))
    g.setAttribute('aPhase', new Float32BufferAttribute(ph, 1))
    return g
  }, [count])
  useFrame(({ camera, size, gl }) => {
    ref.current.position.copy(camera.position)
    mat.current.uniforms.uTime.value = world.time
    mat.current.uniforms.uScale.value = gl.getPixelRatio() * Math.max(0.7, size.height / 900)
  })
  return (
    <points ref={ref} geometry={geo} frustumCulled={false} renderOrder={-1}>
      <shaderMaterial ref={mat} vertexShader={starVert} fragmentShader={starFrag} transparent depthWrite={false} blending={AdditiveBlending} uniforms={{ uTime: { value: 0 }, uScale: { value: 1 } }} />
    </points>
  )
}

// ── Planets: procedural gas giant with atmosphere glow and rings, lit by the distant sun ──
const planetVert = /* glsl */ `
varying vec3 vN; varying vec3 vP; varying vec3 vV;
void main() {
  vN = normalize(normalMatrix * normal); vP = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`
const planetFrag = /* glsl */ `
varying vec3 vN; varying vec3 vP; varying vec3 vV;
uniform vec3 uSun; uniform float uTime; uniform vec3 uA; uniform vec3 uB; uniform vec3 uAtmo; uniform float uBands;
${NOISE}
void main() {
  vec3 p = normalize(vP);
  float w = noise(p * 3.0 + uTime * 0.02) * 3.0;
  float band = sin(p.y * uBands + w) * 0.5 + 0.5;
  float swirl = noise(vec3(p.x * 6.0, p.y * 26.0, p.z * 6.0) + uTime * 0.03);
  vec3 col = mix(uA, uB, band * 0.7 + swirl * 0.35);
  vec3 n = normalize(vN);
  float lam = clamp(dot(n, normalize(uSun)), 0.0, 1.0);
  float rim = pow(1.0 - max(dot(n, vV), 0.0), 3.0);
  vec3 c = col * (0.03 + lam * 1.25) + uAtmo * rim * (0.18 + lam * 1.4);
  gl_FragColor = vec4(c, 1.0);
}`
const ringFrag = /* glsl */ `
varying vec3 vP;
uniform vec3 uCol;
${NOISE}
void main() {
  float r = length(vP.xy);
  float t = smoothstep(1.35, 1.45, r) * (1.0 - smoothstep(2.05, 2.15, r));
  float bands = 0.55 + 0.45 * sin(r * 55.0 + noise(vec3(r * 9.0, 0.0, 0.0)) * 6.0);
  float gap = 1.0 - smoothstep(0.0, 0.02, abs(r - 1.78)) * 0.0 - 0.7 * (1.0 - smoothstep(0.0, 0.035, abs(r - 1.77)));
  gl_FragColor = vec4(uCol * (0.35 + bands * 0.8), t * bands * gap * 0.75);
}`
const ringVert = /* glsl */ `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`

function Planet({ offset, radius, a, b, atmo, bands = 14, ring = false, tilt = 0.4 }) {
  const g = useRef()
  const mesh = useRef()
  const mat = useRef()
  const sunW = useMemo(() => new Vector3(0.55, 0.42, 0.55).normalize(), []) // lit from the viewer's side so we see the bright face
  const sunV = useMemo(() => new Vector3(), [])
  useFrame(({ camera }) => {
    g.current.position.copy(camera.position).add(offset)
    mesh.current.rotation.y = world.time * 0.01
    sunV.copy(sunW).transformDirection(camera.matrixWorldInverse)
    mat.current.uniforms.uSun.value.copy(sunV)
    mat.current.uniforms.uTime.value = world.time
  })
  return (
    <group ref={g} scale={radius}>
      <mesh ref={mesh}>
        <sphereGeometry args={[1, 64, 48]} />
        <shaderMaterial ref={mat} vertexShader={planetVert} fragmentShader={planetFrag} fog={false}
          uniforms={{ uSun: { value: new Vector3() }, uTime: { value: 0 }, uA: { value: new Color(a) }, uB: { value: new Color(b) }, uAtmo: { value: new Color(atmo) }, uBands: { value: bands } }} />
      </mesh>
      {ring && (
        <mesh rotation={[Math.PI / 2 - tilt, 0.25, 0]}>
          <ringGeometry args={[1.3, 2.2, 160, 1]} />
          <shaderMaterial vertexShader={ringVert} fragmentShader={ringFrag} transparent depthWrite={false} side={DoubleSide} uniforms={{ uCol: { value: new Color('#e8c9a0') } }} />
        </mesh>
      )}
    </group>
  )
}
export function Planets() {
  return (
    <>
      <Planet offset={new Vector3(-780, 430, -950)} radius={150} a="#3a2a9a" b="#e0627c" atmo="#8fb0ff" ring />
      <Planet offset={new Vector3(520, 120, -820)} radius={46} a="#1d4f78" b="#6ee0d0" atmo="#7fffe8" bands={22} />
    </>
  )
}

// ── Asteroid field drifting beside the route ──
export function Asteroids({ detail = 1 }) {
  const ref = useRef()
  const count = Math.round(150 * detail)
  const geo = useMemo(() => {
    const g = new IcosahedronGeometry(1, 1)
    const p = g.attributes.position
    const r = rand(9)
    const seen = new Map()
    for (let i = 0; i < p.count; i++) {
      const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`
      if (!seen.has(k)) seen.set(k, 0.72 + r() * 0.5)
      const s = seen.get(k)
      p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s)
    }
    g.computeVertexNormals()
    return g
  }, [])
  const data = useMemo(() => {
    const r = rand(33)
    return Array.from({ length: count }, () => {
      const side = r() < 0.5 ? -1 : 1
      const high = r() < 0.22
      return {
        p: new Vector3(high ? (r() - 0.5) * 120 : side * (52 + r() * 90), high ? 58 + r() * 40 : -6 + r() * 70, 80 - r() * 1020),
        s: 0.8 + Math.pow(r(), 2.4) * 7,
        rot: new Vector3(r() * 6, r() * 6, r() * 6),
        spin: new Vector3((r() - 0.5) * 0.25, (r() - 0.5) * 0.25, (r() - 0.5) * 0.25),
      }
    })
  }, [count])
  const o = useMemo(() => new Object3D(), [])
  useFrame(() => {
    const t = world.time
    for (let i = 0; i < count; i++) {
      const a = data[i]
      o.position.set(a.p.x, a.p.y + Math.sin(t * 0.2 + i) * 0.6, a.p.z)
      o.rotation.set(a.rot.x + a.spin.x * t, a.rot.y + a.spin.y * t, a.rot.z + a.spin.z * t)
      o.scale.setScalar(a.s)
      o.updateMatrix()
      ref.current.setMatrixAt(i, o.matrix)
    }
    ref.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[geo, null, count]} frustumCulled={false}>
      <meshStandardMaterial color="#6a70b8" roughness={0.8} metalness={0.2} flatShading emissive="#2a2070" emissiveIntensity={0.9} />
    </instancedMesh>
  )
}

// ── Fire comets that streak across the view (animated entirely on the GPU) ──
const cometVert = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime; uniform vec3 uCam;
varying vec2 vUv; varying float vA; varying float vS;
void main() {
  vUv = uv; vS = aSeed.x;
  float period = 4.0 + aSeed.x * 5.0;
  float t = fract(uTime / period + aSeed.y);
  float dirX = aSeed.w > 0.5 ? 1.0 : -1.0;
  float ang = (aSeed.z - 0.5) * 0.9;
  vec3 dir = normalize(vec3(dirX * cos(ang), -0.35 - aSeed.z * 0.35, -0.12 - aSeed.x * 0.2));
  float near = step(0.78, aSeed.x);                       // some pass very close for drama
  vec3 start = uCam + vec3(-dirX * (70.0 + aSeed.y * 60.0), 22.0 + aSeed.z * 50.0, -(70.0 + aSeed.x * 130.0) * (1.0 - near * 0.6));
  float speed = 90.0 + aSeed.y * 80.0;
  vec3 head = start + dir * speed * (t * period);
  float len = (30.0 + aSeed.x * 38.0) * (1.0 + near * 0.5);
  vec3 viewDir = normalize(head - cameraPosition);
  // guard: if the comet points straight at the camera the cross product is zero and normalize() returns NaN
  vec3 sideRaw = cross(dir, viewDir);
  vec3 side = dot(sideRaw, sideRaw) > 1e-8 ? normalize(sideRaw) : vec3(0.0, 1.0, 0.0);
  float width = (1.1 + aSeed.x * 1.6) * (1.0 + near);
  vec3 pos = head - dir * len * (1.0 - uv.x) + side * (uv.y - 0.5) * width;
  // fade in over the first 8 % and out over the last 18 % of the flight.
  // smoothstep(edge0, edge1) is UNDEFINED in GLSL when edge0 >= edge1, so the fade-out is written as 1 - smoothstep(low, high).
  vA = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.82, 1.0, t));
  gl_Position = projectionMatrix * viewMatrix * vec4(pos, 1.0);
}`
const cometFrag = /* glsl */ `
uniform float uTime;
varying vec2 vUv; varying float vA; varying float vS;
void main() {
  float x = vUv.x;
  float y = abs(vUv.y - 0.5) * 2.0;
  float w = mix(0.04, 1.0, pow(max(x, 0.0), 0.8));
  float core = 1.0 - smoothstep(0.0, 1.0, y / w); // was smoothstep(1.0, 0.0, …): reversed edges are undefined in GLSL
  float tail = pow(x, 2.6);
  float head = smoothstep(0.9, 1.0, x);
  vec3 fire = mix(vec3(1.0, 0.18, 0.02), vec3(1.0, 0.7, 0.2), x);
  fire = mix(fire, vec3(1.0, 0.95, 0.85), head);
  float flick = 0.82 + 0.18 * sin(x * 46.0 - uTime * 34.0 + vS * 30.0);
  float a = clamp(core * core * tail * flick * vA, 0.0, 1.0);
  if (!(a >= 0.0)) a = 0.0; // NaN never compares true: one NaN pixel would be smeared over the whole screen by bloom
  gl_FragColor = vec4(fire * a * 3.2, a);
}`
export function Comets({ count = 8 }) {
  const mat = useRef()
  const geo = useMemo(() => {
    const g = new PlaneGeometry(1, 1)
    const r = rand(77)
    const seed = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) seed.set([r(), r(), r(), i % 2 ? 0.8 : 0.2], i * 4)
    g.setAttribute('aSeed', new InstancedBufferAttribute(seed, 4))
    return g
  }, [count])
  useFrame(({ camera }) => {
    mat.current.uniforms.uTime.value = world.time
    mat.current.uniforms.uCam.value.copy(camera.position)
  })
  return (
    <instancedMesh args={[geo, null, count]} frustumCulled={false} renderOrder={4}>
      <shaderMaterial ref={mat} vertexShader={cometVert} fragmentShader={cometFrag} transparent depthWrite={false} blending={AdditiveBlending} side={DoubleSide} uniforms={{ uTime: { value: 0 }, uCam: { value: new Vector3() } }} />
    </instancedMesh>
  )
}

// ── Floating dust that travels with the camera ──
export function CamDust({ count = 200 }) {
  const g = useRef()
  useFrame(({ camera }) => g.current.position.set(camera.position.x, camera.position.y, camera.position.z - 40))
  return (
    <group ref={g}>
      <Sparkles count={count} scale={[110, 60, 140]} size={2.4} speed={0.18} color="#b9a6ff" opacity={0.65} />
    </group>
  )
}

// ── Living sun: the baked sky only has a still glow, so a camera-following billboard adds a breathing corona
//    and slowly turning light rays in the same direction. It stays at "infinite" distance like the sky. ──
// Same direction as the sun in nebulaFrag. Was (−0.62, 0.16, −0.77), right behind the ringed planet (−0.59, 0.33, −0.72),
// so the planet hid it; now ≈ 19° up-right of the planet, clear of its rings (ring ≈ 14.5° wide).
const SUN_DIR = new Vector3(-0.35, 0.45, -0.82).normalize()
const sunFrag = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
void main() {
  vec2 p = vUv - 0.5;
  float r = length(p) * 2.0;                       // 0 at the centre, 1 at the edge of the quad
  float a = atan(p.y, p.x);
  float breathe = 0.75 + 0.25 * sin(uTime * 1.3);  // visible pulse of the corona (about every 5 s)
  float core = exp(-r * r * 90.0) * 2.4;
  float corona = exp(-r * 5.0) * 0.7 * breathe;
  // two sets of rays turning in opposite directions (a full turn every ~25 s and ~40 s), faded towards the edge
  float rays = pow(abs(sin(a * 6.0 + uTime * 0.25)), 14.0) * 0.75 + pow(abs(sin(a * 11.0 - uTime * 0.16)), 24.0) * 0.45;
  rays *= (1.0 - smoothstep(0.08, 1.0, r)) * breathe;
  float flicker = 0.96 + 0.04 * sin(uTime * 7.3) * sin(uTime * 3.1);
  vec3 col = vec3(1.0, 0.62, 0.28) * (corona + rays) + vec3(1.0, 0.9, 0.75) * core;
  float alpha = clamp((core + corona + rays) * flicker, 0.0, 1.0) * (1.0 - smoothstep(0.85, 1.0, r));
  gl_FragColor = vec4(col * flicker, alpha);
}`
function Sun() {
  const m = useRef()
  const mat = useRef()
  useFrame(({ camera }) => {
    if (!m.current) return
    m.current.position.copy(camera.position).addScaledVector(SUN_DIR, 900) // far away, always in the same direction
    m.current.quaternion.copy(camera.quaternion) // face the camera
    mat.current.uniforms.uTime.value = world.time
  })
  return (
    <mesh ref={m} renderOrder={-1} frustumCulled={false}>
      <planeGeometry args={[220, 220]} />
      <shaderMaterial ref={mat} vertexShader={`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`} fragmentShader={sunFrag} uniforms={{ uTime: { value: 0 } }} transparent depthWrite={false} depthTest={false} blending={AdditiveBlending} fog={false} />
    </mesh>
  )
}

export function Space({ quality }) {
  const t = TIERS[quality]
  return (
    <>
      <Nebula quality={quality} />
      <Sun />
      <Stars count={Math.round(2800 * t.detail)} />
      <Planets />
      <Asteroids detail={t.detail} />
      <Comets count={quality === 'high' ? 9 : quality === 'medium' ? 6 : 4} />
      <CamDust count={Math.round(220 * t.particles)} />
    </>
  )
}
