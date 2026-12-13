import { useSyncExternalStore } from 'react'

// A tiny global store (no extra dependency). React components read it with useStore(selector);
// the 3D loop reads the plain `world` object below, which changes every frame without re-rendering React.
const state = {
  ready: false, // loader finished, intro can play
  sceneReady: false, // the 3D scene has drawn its first frames (shaders compiled)
  classic: false, // classic (non-3D) view
  webgl: true,
  reduced: false, // prefers-reduced-motion
  quality: 'high', // 'high' | 'medium' | 'low'
  station: 0, // nearest station index
  project: null, // open case study id
  lightbox: null, // { items, index }
  viewer: null, // { url, title } for the 3D family viewer
  tour: false, // quick tour sheet open
  map: false, // site plan (zones) open
  navGrouped: null, // Navisworks demo: null = auto cycle, true/false = visitor's choice
}
const subs = new Set()

export const store = {
  get: () => state,
  set(patch) {
    let changed = false
    for (const k in patch) {
      if (state[k] !== patch[k]) {
        state[k] = patch[k]
        changed = true
      }
    }
    if (changed) subs.forEach((fn) => fn())
  },
  subscribe(fn) {
    subs.add(fn)
    return () => subs.delete(fn)
  },
}

export function useStore(selector) {
  return useSyncExternalStore(store.subscribe, () => selector(state), () => selector(state))
}

// Mutable per-frame values shared by the 3D scene and the HTML overlay.
export const world = {
  t: 0, // scroll position as a station coordinate (0 .. N-1), raw
  tCam: 0, // eased camera coordinate (dwells on each station)
  prox: new Float32Array(32), // 0..1 how "present" each station is (drives assemble animations)
  hot: new Float32Array(32), // 0..1 hover amount per station
  pointer: { x: 0, y: 0 },
  intro: 0, // 0..1 intro animation progress
  time: 0,
  velRaw: 0,
  vel: 0, // smoothed scroll speed (drives warp/aberration)
  noShift: false, // testing only
  snap: false, // testing only: jump instead of easing
}
