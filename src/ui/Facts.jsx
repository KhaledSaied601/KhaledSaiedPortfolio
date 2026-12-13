// Key-number chips for a project (data: PROJECTS[id].facts in content.js).
export function Facts({ items, compact = false }) {
  if (!items || !items.length) return null
  return (
    <ul className={compact ? 'facts facts-compact' : 'facts'} aria-label="Key facts">
      {items.map((f, i) => (
        <li key={i} className="fact">
          <strong>{f.v}</strong>
          <span>{f.l}</span>
        </li>
      ))}
    </ul>
  )
}
