import { useEffect } from 'react'
import { store, useStore } from '../lib/store'
import { IconClose, IconNext, IconPrev } from './icons'

export function Lightbox() {
  const lb = useStore((s) => s.lightbox)
  useEffect(() => {
    if (!lb) return
    const go = (d) => {
      const n = lb.items.length
      store.set({ lightbox: { ...lb, index: (lb.index + d + n) % n } })
    }
    const onKey = (e) => {
      if (e.key === 'Escape') store.set({ lightbox: null })
      else if (e.key === 'ArrowRight') go(1)
      else if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [lb])
  if (!lb) return null
  const it = lb.items[lb.index]
  const multi = lb.items.length > 1
  const go = (d) => store.set({ lightbox: { ...lb, index: (lb.index + d + lb.items.length) % lb.items.length } })
  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label={it.caption}>
      <div className="lightbox-bar">
        <span>{lb.index + 1} of {lb.items.length}</span>
        <button className="btn btn-icon" onClick={() => store.set({ lightbox: null })} aria-label="Close image"><IconClose /></button>
      </div>
      <div className="lightbox-stage" onClick={() => store.set({ lightbox: null })}>
        <img src={it.src} alt={it.caption} onClick={(e) => e.stopPropagation()} />
        {multi && (
          <>
            <button className="btn btn-icon nav prev" onClick={(e) => (e.stopPropagation(), go(-1))} aria-label="Previous image"><IconPrev /></button>
            <button className="btn btn-icon nav next" onClick={(e) => (e.stopPropagation(), go(1))} aria-label="Next image"><IconNext /></button>
          </>
        )}
      </div>
      <div className="lightbox-cap"><span>{it.caption}</span></div>
    </div>
  )
}
