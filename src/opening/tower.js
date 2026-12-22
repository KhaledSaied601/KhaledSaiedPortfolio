import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, InstancedMesh, LineSegments,
  Mesh, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, ShaderMaterial, Shape, SphereGeometry, Vector3, Matrix4, Quaternion,
} from 'three'
import { iSection, member } from '../dioramas/kit'

// ── The tower ────────────────────────────────────────────────────────────────
// One geometry rule, two buildings: the finished one (glass, lit rooms, fins) and the BIM model inside it (steel, slabs,
// ducts, pipes, clashes). Every material shares the same uniforms, so the scroll and the lens only move a few numbers:
//   uSteel / uSkin  height (world y) the steel / the façade has reached
//   uBox / uDir     the open project floor: a section plane that slides into the tower (see Ride.jsx)
//   uLens           circle in buffer pixels (x, y, radius): inside it the façade is cut away and the model shows
export const STOREYS = 34
export const STOREY = 1.05
export const TOP = STOREYS * STOREY

// radius (half width of the plan) at height ratio t: flared base, slightly open crown
const radius = (t) => 4.5 + 2.3 * Math.pow(1 - t, 3) + 0.55 * Math.pow(t, 4)
const twist = (t) => t * 0.95 // rad, base to top

// plan: a square with chamfered corners, long sides split in 3 → 16 points
const PLAN = (() => {
  const c = 0.6, v = [[1, -c], [1, c], [c, 1], [-c, 1], [-1, c], [-1, -c], [-c, -1], [c, -1]]
  const out = []
  v.forEach((a, i) => {
    const b = v[(i + 1) % 8], n = i % 2 ? 1 : 3
    for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n])
  })
  return out
})()
export const SIDES = PLAN.length

// point j of the plan at level l, scaled in or out by k
export function at(j, l, k = 1) {
  const t = l / STOREYS, r = radius(t) * k, a = twist(t)
  const [x, z] = PLAN[((j % SIDES) + SIDES) % SIDES]
  return [r * (x * Math.cos(a) - z * Math.sin(a)), l * STOREY, r * (x * Math.sin(a) + z * Math.cos(a))]
}

const rnd = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s) }

export const SKY = /* glsl */ `
uniform float uDusk, uNight; uniform vec3 uSun;
vec3 sky(vec3 d) {
  float h = max(d.y, 0.0);
  float side = 0.5 + 0.5 * dot(normalize(d.xz + 1e-4), normalize(uSun.xz));
  vec3 low = mix(vec3(0.30, 0.10, 0.34), vec3(1.25, 0.42, 0.13), side * side);
  vec3 c = mix(low, vec3(0.42, 0.11, 0.36), smoothstep(0.0, 0.2, h));
  c = mix(c, vec3(0.10, 0.055, 0.27), smoothstep(0.1, 0.42, h));
  c = mix(c, vec3(0.012, 0.012, 0.055), smoothstep(0.35, 0.95, h));
  float s = max(dot(d, uSun), 0.0);
  c += vec3(1.4, 0.55, 0.18) * (pow(s, 24.0) * 0.45 + pow(s, 900.0) * 5.0);
  c *= mix(vec3(1.0), vec3(0.42, 0.36, 0.62), uNight);
  return mix(vec3(0.020, 0.012, 0.034), c, uDusk);
}`
const HEAD = /* glsl */ `
uniform vec3 uLens; uniform float uSteel, uSkin; varying vec3 vW;
uniform vec4 uBox; uniform vec2 uDir; // uBox = hall bottom, hall top, façade section plane, steel section plane (distances along uDir)
float along() { return (vW.y > uBox.x && vW.y < uBox.y) ? dot(vW.xz, uDir) : -99.0; }
bool inLens() { return distance(gl_FragCoord.xy, uLens.xy) < uLens.z; }`

// adds the build-up / lens rules to a standard three material
function patch(mat, U, role) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 w_ = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        w_ = instanceMatrix * w_;
      #endif
      vW = (modelMatrix * w_).xyz;`)
    const cut = role === 'depth' ? 'if (vW.y > uSteel) discard;'
      : role === 'skin' ? 'if (vW.y > uSkin || inLens() || along() > uBox.z) discard;'
        : 'float a_ = along(); bool cut_ = a_ > uBox.z && a_ < uBox.w; if (vW.y > uSteel || a_ > uBox.w || (vW.y < uSkin && !inLens() && !cut_)) discard;'
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <clipping_planes_fragment>', cut + '\n#include <clipping_planes_fragment>')
    if (role !== 'depth') s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += ${role === 'skin' ? 'vec3(1.6, 0.75, 0.3) * exp(-(uSkin - vW.y) * 3.5)' : 'vec3(1.7, 0.42, 0.07) * exp(-(uSteel - vW.y) * 1.8)'};
      ${role === 'bim' ? 'if (inLens() || cut_) totalEmissiveRadiance += diffuseColor.rgb * 0.42; totalEmissiveRadiance += vec3(1.7, 0.42, 0.07) * exp((a_ - uBox.w) * 5.0);' : ''}`)
  }
  mat.customProgramCacheKey = () => 'opening-' + role
  return mat
}

const _m = new Matrix4(), _p = new Vector3(), _q = new Quaternion(), _s = new Vector3()
function instanced(geo, mat, items, shadow, U) {
  const mesh = new InstancedMesh(geo, mat, items.length)
  items.forEach((it, i) => mesh.setMatrixAt(i, _m.compose(_p.set(...it.p), it.q || _q.identity(), _s.set(...(it.s || [1, 1, 1])))))
  mesh.frustumCulled = false
  mesh.receiveShadow = shadow
  mesh.castShadow = shadow
  if (shadow) mesh.customDepthMaterial = patch(new MeshDepthMaterial({ depthPacking: RGBADepthPacking }), U, 'depth')
  return mesh
}
// member with a rectangular section b × h (local +Z is the axis)
const bar = (a, b, w, h) => { const m = member(a, b); m.s = [w, h, m.s[2] ?? 1]; return m }

function glass(U) {
  const n = SIDES * STOREYS
  const pos = new Float32Array(n * 18), uv = new Float32Array(n * 12), tan = new Float32Array(n * 18), info = new Float32Array(n * 24), nor = new Float32Array(n * 18)
  const A = new Vector3(), B = new Vector3(), D = new Vector3(), T = new Vector3(), Up = new Vector3(), N = new Vector3()
  let v = 0
  for (let l = 0; l < STOREYS; l++) for (let j = 0; j < SIDES; j++) {
    const q = [at(j, l), at(j + 1, l), at(j + 1, l + 1), at(j, l + 1)]
    A.set(...q[0]); B.set(...q[1]); D.set(...q[3])
    const w = A.distanceTo(B)
    T.subVectors(B, A).normalize()
    Up.subVectors(D, A)
    N.crossVectors(Up, T).normalize()
    const id = l * SIDES + j
    const UV = [[0, 0], [1, 0], [1, 1], [0, 1]]
    for (const k of [0, 2, 1, 0, 3, 2]) {
      pos.set(q[k], v * 3); uv.set(UV[k], v * 2); tan.set([T.x, T.y, T.z], v * 3); nor.set([N.x, N.y, N.z], v * 3)
      info.set([w, STOREY, rnd(id), l], v * 4)
      v++
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(pos, 3))
  g.setAttribute('normal', new BufferAttribute(nor, 3))
  g.setAttribute('uv', new BufferAttribute(uv, 2))
  g.setAttribute('aT', new BufferAttribute(tan, 3))
  g.setAttribute('aInfo', new BufferAttribute(info, 4))
  const mat = new ShaderMaterial({
    side: DoubleSide, uniforms: U,
    vertexShader: /* glsl */ `
      attribute vec3 aT; attribute vec4 aInfo; varying vec3 vW, vN, vT; varying vec2 vUv; varying vec4 vI;
      void main() { vUv = uv; vI = aInfo; vN = normal; vT = aT; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: HEAD + SKY + /* glsl */ `
      uniform vec2 uWave; // the ending: storey the lights have reached, strength
      uniform float uLit, uTime; varying vec3 vN, vT; varying vec2 vUv; varying vec4 vI;
      float seed; // the panel's random number, rounded: interpolation noise would give speckles
      float h1(float n) { return fract(sin(n * 91.7) * 4375.5); }
      void main() {
        float a_ = along();
        if (vW.y > uSkin || inLens() || a_ > uBox.z) discard;
        seed = floor(vI.z * 512.0 + 0.5) / 512.0;
        vec3 V = normalize(vW - cameraPosition), N = normalize(vN), T = normalize(vT), B = normalize(cross(T, N));
        if (dot(cross(T, N), vec3(0.0, 1.0, 0.0)) < 0.0) B = -B;
        // interior mapping: trace the view ray into a w × h × 2.4 room behind the pane, so rooms have depth without geometry
        vec3 size = vec3(vI.x, vI.y, 2.4);
        vec3 p = vec3(vUv * size.xy, 0.0);
        vec3 d = vec3(dot(V, T), dot(V, B), max(dot(V, -N), 0.02));
        vec3 far = vec3(d.x > 0.0 ? size.x : 0.0, d.y > 0.0 ? size.y : 0.0, size.z);
        vec3 t3 = (far - p) / (d + (1.0 - step(vec3(1e-4), abs(d))) * 1e-4);
        float t = min(t3.x, min(t3.y, t3.z));
        vec3 q = (p + d * t) / size;
        float w_ = uWave.x - floor(vI.w + 0.5), up_ = smoothstep(0.0, 0.6, w_ - 0.8 * h1(seed * 3.0)) * uWave.y;
        float on = max(smoothstep(seed - 0.03, seed + 0.03, uLit * 0.66), up_ * step(seed, 0.93));
        vec3 lamp = mix(vec3(1.0, 0.36, 0.09), vec3(1.0, 0.62, 0.3), h1(seed * 7.0 + 1.0));
        float shade = t > t3.y - 1e-3 ? (d.y > 0.0 ? 1.7 : 0.45) : (t > t3.z - 1e-3 ? 0.85 : 0.65);
        shade *= mix(1.15, 0.5, q.z) * (0.75 + 0.5 * h1(floor(q.x * 5.0) + seed * 50.0) * step(q.y, 0.45));
        vec3 room = lamp * shade * mix(0.035, 0.7 + 0.5 * h1(seed * 31.0), on);
        float blind = step(1.0 - 0.6 * h1(seed * 17.0) * step(0.55, h1(seed * 5.0)), vUv.y);
        room = mix(room, lamp * (0.03 + 0.34 * on), blind);
        // the crown is a lantern
        float crown = step(${(STOREYS - 3.5).toFixed(1)}, vI.w);
        room = mix(room, vec3(1.0, 0.6, 0.27) * (0.06 + 1.15 * max(uLit, up_)) * (0.7 + 0.3 * step(0.5, fract(vUv.x * 6.0))), crown);
        float f = pow(1.0 - clamp(-dot(V, N), 0.0, 1.0), 4.0);
        vec3 c = mix(room, min(sky(reflect(V, N)), vec3(1.6)), (0.13 + 0.8 * f) * (1.0 - 0.6 * crown));
        // a coloured flash runs up with the lights: orange at the base, pink, then blue at the top
        float h_ = vI.w / 33.0;
        vec3 fl_ = h_ < 0.5 ? mix(vec3(1.7, 0.5, 0.1), vec3(1.6, 0.22, 0.6), h_ * 2.0) : mix(vec3(1.6, 0.22, 0.6), vec3(0.3, 0.7, 1.7), h_ * 2.0 - 1.0);
        c += fl_ * up_ * exp(-max(w_, 0.0) * 0.45);
        c += vec3(1.8, 0.7, 0.25) * exp(-(uSkin - vW.y) * 3.0);
        c += vec3(1.7, 0.42, 0.07) * exp((a_ - uBox.z) * 5.0); // glowing cut edge
        gl_FragColor = vec4(c, 1.0);
      }`,
  })
  const mesh = new Mesh(g, mat)
  mesh.frustumCulled = false
  return mesh
}

// Floor outlines and column lines that lift off the paper. y = level height · lift, delayed by level.
function ghost(U) {
  const p = [], lv = []
  const add = (a, b) => { p.push(...a, ...b); lv.push(a[1], b[1]) }
  for (let l = 0; l <= STOREYS; l++) for (let j = 0; j < SIDES; j++) {
    add(at(j, l), at(j + 1, l))
    if (l < STOREYS && j % 2 === 0) add(at(j, l), at(j, l + 1))
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3))
  g.setAttribute('aY', new BufferAttribute(new Float32Array(lv), 1))
  const mesh = new LineSegments(g, new ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uLift; attribute float aY; varying vec3 vW;
      void main() {
        float k = clamp(uLift * 1.7 - (1.0 - aY / ${TOP.toFixed(2)}) * 0.7, 0.0, 1.0);
        vec3 q = position; q.y = aY * k * k * (3.0 - 2.0 * k) + 0.06; vW = q;
        gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.0);
      }`,
    fragmentShader: HEAD + /* glsl */ `
      uniform float uLift;
      void main() { if (vW.y < uSteel) discard; gl_FragColor = vec4(1.35, 0.27, 0.035, smoothstep(0.0, 0.08, uLift)); }`,
  }))
  mesh.frustumCulled = false
  return mesh
}

function crane() {
  const g = new Group(), items = []
  const lattice = (a, b, w, n, axis) => {
    const L = b - a
    const P = (s, t, o) => (axis === 'y' ? [s * w, a + L * o, t * w] : [a + L * o, s * w, t * w])
    for (const s of [-1, 1]) for (const t of [-1, 1]) items.push(bar(P(s, t, 0), P(s, t, 1), 0.09, 0.09))
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
      items.push(bar(P(s, i % 2 ? -1 : 1, i / n), P(s, i % 2 ? 1 : -1, (i + 1) / n), 0.05, 0.05))
      items.push(bar(P(i % 2 ? -1 : 1, s, i / n), P(i % 2 ? 1 : -1, s, (i + 1) / n), 0.05, 0.05))
    }
  }
  lattice(-3, 4, 0.28, 9, 'y')
  const mat = new MeshStandardMaterial({ color: '#ffc02e', roughness: 0.5, emissive: '#ff9a1a', emissiveIntensity: 0.12 })
  const mast = items.splice(0)
  lattice(-3.4, 11, 0.22, 20, 'x')
  const jib = items.splice(0)
  const box = new BoxGeometry()
  const top = new Group()
  top.position.y = 4.2
  top.add(instanced(box, mat, jib))
  const tip = [0, 2.2, 0]
  top.add(instanced(box, mat, [bar([0, 0, 0], tip, 0.16, 0.16), bar(tip, [8.5, 0.2, 0], 0.04, 0.04), bar(tip, [-3.1, 0.2, 0], 0.04, 0.04)]))
  const dark = new MeshStandardMaterial({ color: '#2b2150', roughness: 0.8 })
  const cw = new Mesh(box, dark)
  cw.scale.set(1.1, 1.1, 0.8); cw.position.set(-3, -0.4, 0)
  const cable = new Mesh(box, dark)
  cable.scale.set(0.03, 5, 0.03); cable.position.set(7.6, -2.6, 0)
  const load = new Mesh(iSection(0.42, 0.3, 0.06, 0.06), new MeshStandardMaterial({ color: '#ff8038', roughness: 0.5, emissive: '#ff5a10', emissiveIntensity: 0.35 }))
  load.scale.z = 3.4; load.position.set(7.6, -5.2, 0)
  top.add(cw, cable, load)
  g.add(instanced(box, mat, mast), top)
  g.userData.top = top
  return g
}

export function buildTower(U) {
  const group = new Group()
  const box = new BoxGeometry()
  const std = (color, o = {}, role = 'bim') => patch(new MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.1, ...o }), U, role)

  const cols = [], ring = [], radial = [], braces = [], ducts = [], pipes = [], core = [], slabs = [], edges = [], fins = []
  for (let l = 0; l < STOREYS; l++) {
    const t = (l + 1) / STOREYS
    slabs.push({ p: [0, (l + 1) * STOREY - 0.12, 0], q: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -twist(t)), s: [radius(t) * 0.955, 0.1, radius(t) * 0.955] })
    for (let j = 0; j < SIDES; j++) {
      const K = 0.93
      cols.push(member(at(j, l, K), at(j, l + 1, K)))
      const a = at(j, l + 1, K), b = at(j + 1, l + 1, K)
      a[1] -= 0.26; b[1] -= 0.26
      ring.push(member(a, b))
      if (j % 2 === 0) { const c = [a[0] * 0.26, a[1], a[2] * 0.26]; radial.push(member(c, a)) }
      // one braced bay on each chamfer, every storey, zig-zag
      if (j % 4 === 3) braces.push(bar(at(j + (l % 2), l, K), at(j + 1 - (l % 2), l + 1, K), 0.13, 0.13))
      const da = at(j, l + 1, 0.62), db = at(j + 1, l + 1, 0.62)
      da[1] -= 0.45; db[1] -= 0.45
      ducts.push(bar(da, db, 0.34, 0.2))
      if (j % 3 === 0) { const pa = at(j, l + 1, 0.46), pb = at(j + 2, l + 1, 0.8); pa[1] -= 0.5; pb[1] -= 0.5; pipes.push(bar(pa, pb, 0.09, 0.09)) }
      // finished building: slab edge band and three fins per bay
      edges.push(bar(at(j, l + 1, 1.012), at(j + 1, l + 1, 1.012), 0.12, 0.13))
      for (let f = 0; f < 3; f++) {
        const A = at(j, l, 1.035), B = at(j + 1, l, 1.035), C = at(j, l + 1, 1.035), D = at(j + 1, l + 1, 1.035), k = f / 3
        const mix = (u, v) => u.map((x, i) => x + (v[i] - x) * k)
        fins.push(bar(mix(A, B), mix(C, D), f ? 0.05 : 0.09, f ? 0.05 : 0.16))
      }
    }
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      core.push({ p: [x * 0.78, (l + 0.5) * STOREY, z * 0.78], s: [0.95, STOREY, 0.95] })
      pipes.push({ p: [x * 1.55, (l + 0.5) * STOREY, 0], s: [0.13, STOREY, 0.13] })
    }
  }
  const shape = new Shape()
  PLAN.forEach(([x, z], i) => (i ? shape.lineTo(x, -z) : shape.moveTo(x, -z)))
  shape.closePath()
  const slabGeo = new ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false })
  slabGeo.rotateX(-Math.PI / 2)

  const bim = new Group()
  bim.add(
    instanced(iSection(0.34, 0.34, 0.07, 0.07), std('#ff7a2e'), cols, true, U),
    instanced(iSection(0.3, 0.17, 0.05, 0.05), std('#ff8f4d'), ring, false),
    instanced(iSection(0.26, 0.14, 0.04, 0.04), std('#ffae7c'), radial, false),
    instanced(box, std('#ff4f93'), braces, false),
    instanced(slabGeo, std('#8f78e8', { roughness: 0.85 }), slabs, true, U),
    instanced(box, std('#5a3fd0', { roughness: 0.8 }), core, false),
    instanced(box, std('#2fb4ff'), ducts, false),
    instanced(box, std('#35e0a1'), pipes, false),
  )
  // clash markers where a duct meets a radial beam
  const clash = [], reds = 26
  for (let i = 0; i < reds; i++) {
    const l = 2 + Math.floor(rnd(i + 3) * (STOREYS - 4)), p = at(2 * Math.floor(rnd(i + 40) * 8), l, 0.62)
    p[1] -= 0.36
    const s = 0.24 + rnd(i) * 0.16
    clash.push({ p, s: [s, s, s] })
  }
  bim.add(instanced(new SphereGeometry(1, 20, 14), std('#ff2747', { emissive: '#ff1030', emissiveIntensity: 1.6 }), clash, false))

  const skin = new Group()
  skin.add(
    glass(U),
    instanced(box, std('#e8d9d0', { roughness: 0.45, metalness: 0.35 }, 'skin'), edges, false),
    instanced(box, std('#d8b594', { roughness: 0.32, metalness: 0.55 }, 'skin'), fins, false),
  )
  const cr = crane()
  const base = new Mesh(new CylinderGeometry(9.2, 9.4, 0.12, 64), new MeshStandardMaterial({ color: new Color('#cfc4e6'), roughness: 0.8 }))
  base.position.y = -0.2
  base.receiveShadow = true
  group.add(bim, skin, ghost(U), cr, base)
  return { group, crane: cr, base }
}
