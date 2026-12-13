import { useEffect, useRef, useState } from 'react'
import { Html, useAnimations } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { LoopOnce, LoopRepeat } from 'three'
import { useGLB, publicUrl } from '../lib/assets'
import { store } from '../lib/store'

// Your avatar: waves hello, then settles into the idle pose. A speech bubble follows his head.
export function Avatar(props) {
  const gltf = useGLB(publicUrl('models/avatar.glb'), 'avatar')
  const group = useRef()
  const { actions } = useAnimations(gltf.animations, group)
  const [line, setLine] = useState(0)

  useEffect(() => {
    gltf.scene.traverse((o) => {
      if (o.isMesh) {
        o.frustumCulled = false
        if (o.material) o.material.envMapIntensity = 1.2
      }
    })
  }, [gltf])

  useEffect(() => {
    const wave = actions.Waving
    const idle = actions.NeutralIdle
    if (!wave || !idle) return
    const started = store.get().ready
    let t1, t2, t3
    const run = () => {
      wave.reset().setLoop(LoopRepeat, Infinity).play()
      t1 = setTimeout(() => {
        idle.reset().play()
        idle.crossFadeFrom(wave, 0.8, false)
        setLine(1)
      }, 3600)
      t2 = setTimeout(() => setLine(2), 9000)
    }
    if (started) run()
    else {
      const unsub = store.subscribe(() => {
        if (store.get().ready) {
          unsub()
          t3 = setTimeout(run, 400)
        }
      })
      idle.reset().play()
      return () => {
        unsub()
        clearTimeout(t3)
      }
    }
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
    }
  }, [actions])

  const text = ['Hello 👋', 'Welcome to my portfolio.', 'Scroll to walk the site.'][Math.min(line, 2)]
  return (
    <group ref={group} {...props}>
      <primitive object={gltf.scene} />
      <Html position={[0.62, 1.78, 0.1]} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
        <div key={line} className="avatar-bubble">
          {text}
        </div>
      </Html>
    </group>
  )
}
