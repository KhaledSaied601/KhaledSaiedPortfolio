import { createRoot } from 'react-dom/client'
import { Canvas, useThree } from '@react-three/fiber'
import { StudioLights } from './kit'
import { SteelBuilding } from './SteelBuilding'
import { ClashScene, DrawingsScene } from './covers'

// Development-only page (studio.html, not in the build) that renders cover images from the diorama scenes.
//   /studio.html?s=drawings | clash | building&lod=0..4   then in the console: await window.shot(1200, 900)  → webp data URL
const q = new URLSearchParams(location.search)
const s = q.get('s') || 'building'
const lod = { current: Number(q.get('lod') ?? 4) }

function Expose() {
  const { gl, scene, camera } = useThree()
  window.shot = (w, h, type = 'image/webp', quality = 0.9) => {
    gl.setPixelRatio(1)
    gl.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    gl.render(scene, camera)
    return gl.domElement.toDataURL(type, quality)
  }
  return null
}
const view = s === 'building' ? { p: [22, 17, 27], t: [0, 2.6, 0], fov: 24 } : { p: [21, 14, 21], t: [-0.7, 3.05, -0.7], fov: 19 }

document.fonts.load('700 40px "Instrument Sans"').then(() =>
  createRoot(document.getElementById('root')).render(
    <Canvas shadows="soft" flat dpr={2} camera={{ position: view.p, fov: view.fov }} onCreated={({ camera }) => camera.lookAt(...view.t)} style={{ position: 'fixed', inset: 0 }}>
      <color attach="background" args={[s === 'clash' ? '#24106b' : '#2c1670']} />
      <StudioLights size={12} map={4096} />
      {s === 'building' ? <SteelBuilding lod={lod} /> : s === 'clash' ? <ClashScene /> : <DrawingsScene />}
      <Expose />
    </Canvas>,
  ),
)
