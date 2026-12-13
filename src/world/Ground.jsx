import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Grid, Line } from '@react-three/drei'
import { CatmullRomCurve3, Color, Vector3 } from 'three'
import { LAYOUT } from './layout'
import { C } from './theme'

// A faint holographic grid that follows the camera, so set pieces seem to stand on a deck floating in space.
export function Ground() {
  return (
    <Grid
      position={[0, 0.01, 0]}
      args={[10, 10]}
      infiniteGrid
      followCamera
      cellSize={1.5}
      cellThickness={0.5}
      cellColor="#1c2470"
      sectionSize={9}
      sectionThickness={1.0}
      sectionColor="#4a56d0"
      fadeDistance={150}
      fadeStrength={1.8}
    />
  )
}

// The walking route, drawn on the ground as a dashed ribbon of light.
export function Route() {
  const ref = useRef()
  const points = useMemo(() => {
    const P = LAYOUT.map((l) => new Vector3(l.anchor[0] + l.cam[0] * 0.15, 0.06, l.anchor[2] + l.cam[2] * 0.62))
    const curve = new CatmullRomCurve3(P, false, 'centripetal')
    return curve.getPoints(520)
  }, [])
  useFrame((_, dt) => {
    const m = ref.current && ref.current.material
    if (m) m.dashOffset -= dt * 0.9
  })
  return <Line ref={ref} points={points} color={new Color(C.steel).multiplyScalar(2.2)} lineWidth={1.6} dashed dashSize={1.1} gapSize={1.3} transparent opacity={0.55} toneMapped={false} />
}

