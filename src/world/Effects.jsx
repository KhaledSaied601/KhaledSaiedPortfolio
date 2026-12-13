import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Vector2 } from 'three'
import { EffectComposer, Bloom, Vignette, ToneMapping, SMAA, ChromaticAberration, Noise } from '@react-three/postprocessing'
import { BlendFunction, ToneMappingMode } from 'postprocessing'
import { TIERS } from '../lib/quality'
import { world } from '../lib/store'

// Colour fringing that grows with scroll speed, like a ship accelerating.
function Aberration() {
  const ref = useRef()
  const offset = useRef(new Vector2(0.0005, 0.0005))
  useFrame(() => {
    const v = Math.min(0.0026, 0.0004 + world.vel * 0.00007)
    offset.current.set(v, v * 0.7)
    if (ref.current) ref.current.offset.copy(offset.current)
  })
  return <ChromaticAberration ref={ref} offset={offset.current} radialModulation modulationOffset={0.25} />
}

export function Effects({ quality }) {
  const t = TIERS[quality]
  if (!t.composer) return null
  return (
    <EffectComposer multisampling={t.msaa} disableNormalPass>
      <Bloom intensity={1.05 * t.bloom} luminanceThreshold={0.85} luminanceSmoothing={0.3} mipmapBlur radius={0.78} />
      <Aberration />
      <Noise opacity={0.045} blendFunction={BlendFunction.SOFT_LIGHT} />
      <Vignette offset={0.22} darkness={0.85} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      {t.smaa && <SMAA />}
    </EffectComposer>
  )
}
