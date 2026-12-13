import { Color } from 'three'

// Palette. Colours carry meaning (BIM discipline colours): clash red is used ONLY for clashes.
export const C = {
  ink: '#04050f',
  fog: '#07051a',
  paper: '#eef0f8',
  steel: '#ff8a3d', // structure
  mep: '#4cc3ff', // mechanical
  green: '#3ddc97', // plumbing
  elec: '#ffd23f', // electrical
  clash: '#ff4d5e',
  violet: '#a78bfa',
  arch: '#cfd6ea',
  concrete: '#8a92b8',
  deck: '#232a5c',
  glass: '#79d6ff',
  crane: '#ffb21e',
}

// Colours above 1.0 survive tone mapping as "HDR" and make the bloom pass glow.
export const glow = (hex, k = 2.2) => new Color(hex).multiplyScalar(k)
