// Picks a starting quality tier from the device, and exposes what each tier means for the 3D scene.
export function detectWebGL() {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch (e) {
    return false
  }
}

export function detectQuality() {
  const mem = navigator.deviceMemory || 8
  const cores = navigator.hardwareConcurrency || 8
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches
  const small = Math.min(window.innerWidth, window.innerHeight) < 560
  const params = new URLSearchParams(window.location.search)
  const forced = params.get('quality')
  if (['high', 'medium', 'low'].includes(forced)) return forced
  if (mem <= 2 || (coarse && (mem <= 4 || cores <= 4))) return 'low'
  if (coarse || small || cores <= 4) return 'medium'
  return 'high'
}

export const TIERS = {
  high: { dpr: [1, 1.75], composer: true, msaa: 4, smaa: false, bloom: 1, particles: 1, detail: 1 },
  medium: { dpr: [1, 1.25], composer: true, msaa: 0, smaa: true, bloom: 0.8, particles: 0.6, detail: 0.7 },
  low: { dpr: [1, 1], composer: false, msaa: 0, smaa: false, bloom: 0, particles: 0.3, detail: 0.5 },
}
