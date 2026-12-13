import { Sparkles } from '@react-three/drei'
import { AdditiveBlending, DoubleSide } from 'three'
import { world } from '../../lib/store'
import { Station, TowerFrame, Pad, Blob, smooth, clamp } from '../parts'
import { Crane } from '../Crane'
import { C, glow } from '../theme'
import { TIERS } from '../../lib/quality'

// Cones, barriers and floodlights that make it feel like a live site
function SiteProps() {
  const cones = [[-3.6, 0, 12.4], [-3.0, 0, 13.2], [4.6, 0, 12.0], [5.4, 0, 12.8], [-7.5, 0, 5.8], [8.5, 0, 6.2]]
  return (
    <group>
      {cones.map((p, i) => (
        <group key={i} position={p}>
          <mesh position-y={0.32}>
            <coneGeometry args={[0.2, 0.64, 14]} />
            <meshStandardMaterial color={C.steel} emissive={C.steel} emissiveIntensity={0.35} roughness={0.6} />
          </mesh>
          <mesh position-y={0.03}>
            <boxGeometry args={[0.5, 0.06, 0.5]} />
            <meshStandardMaterial color="#303560" />
          </mesh>
        </group>
      ))}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 11, 0, 5]}>
          <mesh position-y={3}>
            <cylinderGeometry args={[0.07, 0.1, 6, 8]} />
            <meshStandardMaterial color="#59608c" />
          </mesh>
          <mesh position={[-s * 0.3, 6.1, 0]} rotation-z={s * 0.5}>
            <boxGeometry args={[1.0, 0.5, 0.35]} />
            <meshBasicMaterial color={glow('#ffe2b0', 3)} toneMapped={false} />
          </mesh>
          <mesh position={[-s * 2.2, 3.2, 1.2]} rotation={[0.2, 0, s * 0.62]}>
            <coneGeometry args={[2.0, 6, 24, 1, true]} />
            <meshBasicMaterial color="#ffd9a0" transparent opacity={0.014} depthWrite={false} toneMapped={false} blending={AdditiveBlending} side={DoubleSide} />
          </mesh>
        </group>
      ))}
      {/* low concrete barriers */}
      {[-4, -3, 3, 4].map((i) => (
        <mesh key={i} position={[i * 1.4, 0.28, 14.2]}>
          <boxGeometry args={[1.25, 0.56, 0.4]} />
          <meshStandardMaterial color="#6c739c" roughness={0.9} />
        </mesh>
      ))}
    </group>
  )
}

export function Hero({ index = 0, quality = 'high' }) {
  const tier = TIERS[quality]
  // the tower rises floor by floor while the camera swoops in, then stays built
  const getBuilt = () => 8 * smooth(0.1, 0.96, world.intro)
  return (
    <Station index={index} interactive={false}>
      <Pad r={13} color={C.violet} />
      <SiteProps />
      <group position={[6.5, 0, -13]} rotation-y={-0.25}>
        <Blob w={20} d={20} opacity={0.55} />
        <TowerFrame nx={3} nz={3} bx={3.6} bz={3.6} floors={8} floorH={2.8} built={getBuilt} lit={0.5} />
      </group>
      <Crane position={[-7.5, 0, -15]} height={22} jib={15} counter={6} />
      {/* the avatar now lives in world/Guide.jsx and walks the whole site; its hero spot is set there */}
      <Sparkles count={Math.round(90 * tier.particles)} scale={[26, 14, 22]} position={[0, 7, -2]} size={3.2} speed={0.18} color="#ffd6a0" opacity={0.7} />
    </Station>
  )
}
