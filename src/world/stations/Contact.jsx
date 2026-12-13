import { Sparkles } from '@react-three/drei'
import { AdditiveBlending, DoubleSide } from 'three'
import { Station, Pad, Blob, TowerFrame, smooth } from '../parts'
import { Crane } from '../Crane'
import { world } from '../../lib/store'
import { TIERS } from '../../lib/quality'
import { C, glow } from '../theme'

// The finished building, lit up: topping out.
export function Contact({ index, quality }) {
  const tier = TIERS[quality]
  const built = () => 11 * smooth(0.02, 0.85, world.prox[index])
  return (
    <Station index={index} interactive={false}>
      <Pad r={22} color={C.steel} />
      <Blob w={30} d={30} opacity={0.6} />
      <TowerFrame nx={3} nz={3} bx={4.2} bz={4.2} floors={11} floorH={3.1} built={built} lit={1.1} glassLag={1.3} />
      {/* beacon */}
      <mesh position={[0, 62, 0]}>
        <cylinderGeometry args={[0.25, 1.3, 58, 20, 1, true]} />
        <meshBasicMaterial color={glow('#ffd9a0', 1.6)} transparent opacity={0.16} depthWrite={false} blending={AdditiveBlending} side={DoubleSide} toneMapped={false} />
      </mesh>
      <mesh position={[0, 34.6, 0]}>
        <sphereGeometry args={[0.5, 14, 14]} />
        <meshBasicMaterial color={glow('#ffe2b0', 4)} toneMapped={false} />
      </mesh>
      <Sparkles count={Math.round(120 * tier.particles)} scale={[16, 30, 16]} position={[0, 18, 0]} size={4.4} speed={0.5} color="#ffd6a0" opacity={0.85} />
      <Crane position={[-15, 0, -6]} height={20} jib={13} counter={5} scale={0.9} />
    </Station>
  )
}
