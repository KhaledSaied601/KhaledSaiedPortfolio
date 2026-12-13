import Lenis from 'lenis'
import { STATION_COUNT } from '../data/content'
import { store, world } from './store'

export const scroll = { y: 0, limit: 1, p: 0 }
let lenis = null
let raf = 0

const clamp01 = (v) => Math.min(1, Math.max(0, v))

export function startScroll({ smooth = true } = {}) {
  lenis = new Lenis({
    lerp: smooth ? 0.075 : 1,
    smoothWheel: smooth,
    wheelMultiplier: 0.9,
    touchMultiplier: 1.5,
  })
  lenis.on('scroll', (e) => {
    scroll.y = e.scroll
    world.velRaw = e.velocity || 0
    scroll.limit = Math.max(1, e.limit)
    scroll.p = clamp01(e.scroll / scroll.limit)
    world.t = scroll.p * (STATION_COUNT - 1)
    const a = Math.round(world.t)
    if (a !== store.get().station) store.set({ station: a })
  })
  const loop = (time) => {
    lenis && lenis.raf(time)
    raf = requestAnimationFrame(loop)
  }
  raf = requestAnimationFrame(loop)
  // initial values
  scroll.limit = Math.max(1, lenis.limit)
  return () => {
    cancelAnimationFrame(raf)
    lenis && lenis.destroy()
    lenis = null
  }
}

export function scrollToStation(i, { immediate = false } = {}) {
  if (!lenis) return
  const target = (i / (STATION_COUNT - 1)) * Math.max(1, lenis.limit)
  lenis.scrollTo(target, {
    immediate,
    duration: Math.min(2.6, 1.1 + Math.abs(i - world.t) * 0.28),
    easing: (t) => 1 - Math.pow(1 - t, 4),
  })
}

export const pauseScroll = () => lenis && lenis.stop()
export const resumeScroll = () => lenis && lenis.start()
