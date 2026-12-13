import { useRef } from 'react'
import { IconBuilding, IconChevron, IconCode, IconNodes, IconSpark } from './icons'

export const iconFor = (kind) =>
  kind.startsWith('BIM') ? IconBuilding : kind.startsWith('Freelance') ? IconSpark : kind.startsWith('Computational') ? IconNodes : IconCode

// A card that tilts toward the pointer and follows it with a soft spotlight.
export function Tilt({ as: Tag = 'div', className = '', children, ...props }) {
  const ref = useRef()
  const move = (e) => {
    const el = ref.current
    const r = el.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width
    const y = (e.clientY - r.top) / r.height
    el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`)
    el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`)
    el.style.setProperty('--rx', `${((0.5 - y) * 7).toFixed(2)}deg`)
    el.style.setProperty('--ry', `${((x - 0.5) * 9).toFixed(2)}deg`)
  }
  const leave = () => {
    const el = ref.current
    el.style.setProperty('--rx', '0deg')
    el.style.setProperty('--ry', '0deg')
  }
  return (
    <Tag ref={ref} className={`tilt ${className}`} onPointerMove={move} onPointerLeave={leave} {...props}>
      {children}
    </Tag>
  )
}

// iOS-style card: nested rounded media, floating pill badge, notch tab and an icon squircle with the title.
export function AppCard({ as, i = 0, reveal = true, media, badge, icon: Icon, title, sub, ...props }) {
  return (
    <Tilt as={as} className={`cl-card ios${reveal ? ' rv' : ''}`} style={{ '--d': `${i * 80}ms` }} {...props}>
      <span className="ic-media">
        <img src={media} alt="" loading="lazy" decoding="async" />
        <span className="ic-badge">{badge}</span>
        <span className="ic-open">Open <IconChevron width={14} height={14} /></span>
        <span className="ic-tab" aria-hidden="true" />
      </span>
      <span className="ic-head">
        <span className="ic-icon"><Icon width={22} height={22} /></span>
        <span className="ic-titles">
          <strong>{title}</strong>
          <small>{sub}</small>
        </span>
        <IconChevron className="ic-chev" width={20} height={20} />
      </span>
    </Tilt>
  )
}
