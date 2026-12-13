import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Station, TowerFrame, Pad, Blob, DisciplineLayers, Label3D, smooth } from '../parts'
import { world } from '../../lib/store'
import { PROFILE } from '../../data/content'
import { C } from '../theme'

// Your career as a building: four floors, one per chapter, that stack up as you arrive.
export function About({ index }) {
  const floors = PROFILE.timeline.length
  const floorH = 3.6
  const labels = useRef()
  useFrame(() => {
    labels.current.visible = world.prox[index] > 0.35
  })
  const built = () => floors * smooth(0.02, 0.92, world.prox[index])
  return (
    <Station index={index} interactive={false}>
      <Pad r={14} color={C.mep} />
      <Blob w={22} d={22} opacity={0.6} />
      <TowerFrame nx={3} nz={3} bx={4.4} bz={4.4} floors={floors} floorH={floorH} built={built} lit={0.7} glassLag={1.2} />
      <DisciplineLayers index={index} w={9.8} d={9.8} h={floors * floorH + 0.4} />
      <group ref={labels}>
        {PROFILE.timeline.map((t, k) => (
          <Label3D key={k} text={t.title} sub={`${t.when}: ${t.detail}`} width={7.4} position={[0, k * floorH + floorH * 0.55, 8.4]} />
        ))}
      </group>
    </Station>
  )
}
