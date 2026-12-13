import { ANALYTICS } from '../data/content'

// Optional, cookie-free visit tracking. Does nothing until ANALYTICS.provider is set in data/content.js.
export function initAnalytics() {
  const { provider, site } = ANALYTICS
  if (!site || provider === 'none' || typeof document === 'undefined') return
  const s = document.createElement('script')
  s.async = true
  if (provider === 'plausible') {
    s.defer = true
    s.dataset.domain = site
    s.src = 'https://plausible.io/js/script.js'
  } else if (provider === 'goatcounter') {
    s.dataset.goatcounter = `https://${site}.goatcounter.com/count`
    s.src = 'https://gc.zgo.at/count.js'
  } else return
  document.head.appendChild(s)
}

// track('case-study', { project: 'airport' })
export function track(name, props) {
  try {
    const { provider } = ANALYTICS
    if (provider === 'plausible' && window.plausible) window.plausible(name, props ? { props } : undefined)
    else if (provider === 'goatcounter' && window.goatcounter && window.goatcounter.count)
      window.goatcounter.count({ path: `event/${name}${props && props.project ? '/' + props.project : ''}`, title: name, event: true })
  } catch (e) {
    /* never break the site for analytics */
  }
}
