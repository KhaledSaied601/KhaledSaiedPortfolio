import { PROJECTS, stationIndex, STATIONS } from '../data/content'
import { store } from './store'
import { track } from './analytics'

// Case studies live in the URL hash (#p-airport) so they can be linked, bookmarked and
// closed with the browser's back button. Hash routing also means refreshing never 404s on static hosting.
const PREFIX = 'p-'
let pushed = false // true when we created the history entry ourselves

export function projectFromHash() {
  try {
    const h = decodeURIComponent(window.location.hash.replace(/^#/, ''))
    if (h.startsWith(PREFIX)) {
      const id = h.slice(PREFIX.length)
      if (PROJECTS[id]) return id
    }
  } catch (e) {
    /* ignore */
  }
  return null
}

export function openProject(id) {
  if (!PROJECTS[id]) return
  try {
    if (window.location.hash !== '#' + PREFIX + id) {
      window.location.hash = PREFIX + id
      pushed = true
    }
  } catch (e) {
    /* ignore */
  }
  store.set({ project: id, tour: false })
  track('case-study', { project: id })
}

export function closeProject() {
  try {
    if (window.location.hash.startsWith('#' + PREFIX)) {
      // go back if we pushed the entry ourselves, otherwise just clear the hash
      if (pushed) {
        pushed = false
        window.history.back()
      } else {
        window.history.replaceState(null, '', window.location.pathname + window.location.search)
      }
    }
  } catch (e) {
    /* ignore */
  }
  store.set({ project: null })
}

export function initHashSync() {
  const sync = () => store.set({ project: projectFromHash() })
  window.addEventListener('hashchange', sync)
  sync()
  return () => window.removeEventListener('hashchange', sync)
}

export function stationForProject(id) {
  const s = STATIONS.find((x) => x.project === id)
  return s ? stationIndex(s.id) : 0
}
