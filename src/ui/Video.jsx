import { useState } from 'react'
import { linkedinEmbedSrc, linkedinUrl, youtubeUrl } from '../data/content'
import { IconPlay } from './icons'

// Click-to-load embed: nothing from YouTube/LinkedIn loads (or tracks) until the visitor presses play.
export function Video({ v }) {
  const [on, setOn] = useState(false)
  const isYT = v.type === 'youtube'
  const src = isYT
    ? `https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&rel=0`
    : linkedinEmbedSrc(v.urn)
  const href = isYT ? youtubeUrl(v.id) : linkedinUrl(v.urn)
  return (
    <div className="video">
      <div className="video-frame" style={isYT ? undefined : { aspectRatio: '4 / 5', maxHeight: 640 }}>
        {on ? (
          <iframe src={src} title={v.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin" />
        ) : (
          <button className="video-poster" onClick={() => setOn(true)} aria-label={`Play: ${v.title}`}>
            <span className="play"><IconPlay width={26} height={26} /></span>
          </button>
        )}
      </div>
      <div className="video-meta">
        <span>{v.title}</span>
        <a href={href} target="_blank" rel="noopener noreferrer">{isYT ? 'Watch on YouTube' : 'Open on LinkedIn'}</a>
      </div>
    </div>
  )
}

// Player area for the slider: the centred slide shows the REAL embed (its own thumbnail and play button);
// side slides show the YouTube thumbnail, or a plain card for LinkedIn (which has no public thumbnail).
export function VideoFrame({ v, live = true }) {
  const isYT = v.type === 'youtube'
  if (live) {
    const src = isYT ? `https://www.youtube-nocookie.com/embed/${v.id}?rel=0` : linkedinEmbedSrc(v.urn)
    return (
      <iframe
        className="vf-iframe"
        src={src}
        title={v.title || (isYT ? 'YouTube video' : 'LinkedIn video')}
        loading="lazy"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
      />
    )
  }
  return (
    <span className="vf-poster" aria-hidden="true">
      {isYT && <img src={`https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`} alt="" loading="lazy" referrerPolicy="no-referrer" />}
      <span className="play"><IconPlay width={26} height={26} /></span>
    </span>
  )
}
