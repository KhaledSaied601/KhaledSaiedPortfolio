import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { useCursor } from '@react-three/drei'
import { AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, ShaderMaterial } from 'three'
import { Station, Pad, Blob, Label3D, rand } from '../parts'
import { world } from '../../lib/store'
import { WEB_PROJECTS } from '../../data/content'
import { C, glow } from '../theme'

const rim = (hex) =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { c: { value: new Color(hex) } },
    vertexShader: `
      varying vec3 n;
      varying vec3 v;
      void main() {
        n = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        v = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec3 n;
      varying vec3 v;
      uniform vec3 c;
      void main() {
        float f = pow(1.0 - abs(dot(n, v)), 2.4);
        gl_FragColor = vec4(c * f * 1.7, f);
        #include <colorspace_fragment>
      }`,
  })

function Galaxy({ count }) {
  const geo = useMemo(() => {
    const r = rand(3)
    const pos = new Float32Array(count * 3)
    const colr = new Float32Array(count * 3)
    const inner = new Color(C.steel).multiplyScalar(2.4)
    const outer = new Color(C.mep).multiplyScalar(2.2)
    const c = new Color()
    for (let i = 0; i < count; i++) {
      const rad = Math.pow(r(), 1.6) * 2.5
      const arm = ((i % 3) / 3) * Math.PI * 2
      const a = arm + rad * 1.9
      const spread = (0.12 + rad * 0.1) * (r() - 0.5) * 2
      pos.set([Math.cos(a) * rad + spread, (r() - 0.5) * 0.18 * (3 - rad), Math.sin(a) * rad + spread], i * 3)
      c.copy(inner).lerp(outer, rad / 2.5)
      colr.set([c.r, c.g, c.b], i * 3)
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new Float32BufferAttribute(colr, 3))
    return g
  }, [count])
  const ref = useRef()
  useFrame(() => (ref.current.rotation.y = world.time * 0.25))
  return (
    <points ref={ref} geometry={geo} rotation-x={0.5}>
      <pointsMaterial size={0.07} vertexColors transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
    </points>
  )
}

function House() {
  const ghost = useRef()
  useFrame(() => {
    const t = world.time
    ghost.current.position.set(Math.sin(t * 0.6) * 1.2, 0.9 + Math.sin(t * 1.4) * 0.15, 1.2 + Math.cos(t * 0.6) * 0.6)
  })
  return (
    <group position-y={-0.5}>
      <mesh position-y={0}>
        <boxGeometry args={[1.9, 1.3, 1.5]} />
        <meshStandardMaterial color="#2a2f70" roughness={0.8} />
      </mesh>
      <mesh position-y={1.2} rotation-y={Math.PI / 4}>
        <coneGeometry args={[1.55, 1.1, 4]} />
        <meshStandardMaterial color="#3b2e78" roughness={0.7} />
      </mesh>
      {[-0.5, 0.5].map((x) => (
        <mesh key={x} position={[x, 0.05, 0.76]}>
          <planeGeometry args={[0.38, 0.5]} />
          <meshBasicMaterial color={glow('#ffb86b', 2.6)} toneMapped={false} />
        </mesh>
      ))}
      <mesh ref={ghost}>
        <capsuleGeometry args={[0.24, 0.5, 6, 12]} />
        <meshBasicMaterial color={glow('#cfe8ff', 1.8)} transparent opacity={0.8} toneMapped={false} />
      </mesh>
      <mesh position={[1.4, 1.7, -0.6]}>
        <sphereGeometry args={[0.28, 16, 16]} />
        <meshBasicMaterial color={glow('#fff2cf', 2.4)} toneMapped={false} />
      </mesh>
    </group>
  )
}

function Shop() {
  const ref = useRef()
  useFrame(() => {
    ref.current.children.forEach((m, i) => {
      const a = world.time * 0.7 + (i / 6) * Math.PI * 2
      m.position.set(Math.cos(a) * 1.9, Math.sin(a * 1.3) * 0.5, Math.sin(a) * 1.9)
      m.rotation.set(a, a * 0.7, 0)
    })
  })
  const cols = [C.steel, C.mep, C.green, C.elec, C.violet, '#ffffff']
  return (
    <group>
      <mesh>
        <boxGeometry args={[1.5, 1.5, 1.5]} />
        <meshStandardMaterial color="#cfa46b" roughness={0.7} />
      </mesh>
      <mesh>
        <boxGeometry args={[1.56, 0.28, 1.56]} />
        <meshStandardMaterial color={C.green} emissive={C.green} emissiveIntensity={0.4} />
      </mesh>
      <group ref={ref}>
        {cols.map((c, i) => (
          <mesh key={i}>
            <boxGeometry args={[0.36, 0.36, 0.36]} />
            <meshBasicMaterial color={glow(c, 1.8)} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

function Portal({ x, project, tint, children }) {
  const g = useRef()
  const [hover, setHover] = useState(false)
  useCursor(hover)
  const rimMat = useMemo(() => rim(tint), [tint])
  useFrame((_, dt) => {
    const k = hover ? 1.08 : 1
    g.current.scale.setScalar(g.current.scale.x + (k - g.current.scale.x) * Math.min(1, dt * 8))
    g.current.position.y = 4.4 + Math.sin(world.time * 0.8 + x) * 0.25
  })
  return (
    <group
      ref={g}
      position={[x, 4.4, 0]}
      onPointerOver={(e) => (e.stopPropagation(), setHover(true))}
      onPointerOut={() => setHover(false)}
      onClick={(e) => (e.stopPropagation(), window.open(project.url, '_blank', 'noopener,noreferrer'))}
    >
      <mesh material={rimMat}>
        <sphereGeometry args={[3.2, 40, 28]} />
      </mesh>
      <mesh>
        <sphereGeometry args={[3.18, 32, 24]} />
        <meshBasicMaterial color="#0a0f36" transparent opacity={0.45} depthWrite={false} />
      </mesh>
      {children}
    </group>
  )
}

export function Web({ index, quality }) {
  const count = quality === 'low' ? 900 : 2200
  const [a, b, c] = WEB_PROJECTS
  return (
    <Station index={index} interactive={false}>
      <Pad r={19} color={C.mep} rings={1} />
      <Blob w={34} d={14} opacity={0.5} />
      <Portal x={-8} project={a} tint={C.steel}><Galaxy count={count} /></Portal>
      <Portal x={0} project={b} tint={C.violet}><House /></Portal>
      <Portal x={8} project={c} tint={C.green}><Shop /></Portal>
      <Label3D text="Web galaxy" sub="Three.js" width={6.4} position={[-8, 0.2, 3.8]} />
      <Label3D text="Haunted house" sub="Three.js" width={6.4} position={[0, 0.2, 3.8]} />
      <Label3D text="E-commerce app" sub="React" width={6.4} position={[8, 0.2, 3.8]} />
    </Station>
  )
}
