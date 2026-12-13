// After `vite build`, writes one tiny page per case study at dist/p/<id>/index.html.
// Each page carries that project's own title, description and preview image (for LinkedIn, WhatsApp, X, Slack...)
// and then sends the visitor straight to the case study (#p-<id>).
// Share the link  <site>/p/<id>/  instead of  <site>/#p-<id>  (link previews cannot read the part after #).
// Usage: node scripts/make-share-pages.mjs [distDir]    (runs automatically after `npm run build`)
import fs from 'node:fs'
import path from 'node:path'

const dist = path.resolve(process.argv[2] || 'dist')
const cfg = JSON.parse(fs.readFileSync(new URL('../src/data/share.json', import.meta.url), 'utf8'))
const site = (process.env.SITE_URL || cfg.siteUrl).replace(/\/?$/, '/')
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

if (!fs.existsSync(dist)) {
  console.error(`No dist folder at ${dist}. Run "npm run build" first.`)
  process.exit(1)
}
let n = 0
for (const [id, p] of Object.entries(cfg.projects)) {
  const url = `${site}p/${id}/`
  const img = `${site}og/${id}.jpg`
  const title = `${p.title} | Khaled Saied`
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(p.text)}" />
<link rel="canonical" href="${url}" />
<meta property="og:type" content="article" />
<meta property="og:site_name" content="Khaled Saied" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(p.text)}" />
<meta property="og:image" content="${img}" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:url" content="${url}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="theme-color" content="#04050f" />
<meta http-equiv="refresh" content="0; url=../../#p-${id}" />
<script>location.replace('../../#p-${id}')</script>
</head>
<body style="background:#04050f;color:#eef0f8;font-family:system-ui,sans-serif">
<p style="padding:2rem"><a style="color:#4cc3ff" href="../../#p-${id}">Open the case study: ${esc(p.title)}</a></p>
</body>
</html>
`
  const dir = path.join(dist, 'p', id)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'index.html'), html)
  n++
}
console.log(`Wrote ${n} share pages to ${path.join(dist, 'p')} (site ${site})`)
