# Khaled Saied: 3D portfolio (space edition)

A continuous 3D "site walk" through an orbital construction site. Scrolling flies the camera through twelve stations
(hero, about, three BIM projects, two freelance projects, Grasshopper, TitanTurtle, Navisworks, web projects, contact).
Every clickable project is marked with a **"Click here"** pill in 3D. Project stations open a case study with swipeable media sliders.
A dark, iOS-style **Classic view** has the same content.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # outputs ./dist (works on any static host and any sub-path)
npm run preview    # serve the built site locally
npm run deploy     # build and publish ./dist to GitHub Pages
```

## Change the text, links, images

Everything you read lives in **`src/data/content.js`**: intro, About, every case study (role, sections, captions, videos),
station titles and your links. Images are registered in `src/data/images.js`.

## Change the 3D world

| What | Where |
| --- | --- |
| Order and camera angle of each station | `src/world/layout.js` |
| "Click here" marker positions (per station) | `HINTS` in `src/world/layout.js` |
| One scene per station | `src/world/stations/*.jsx` |
| Space: nebula, stars, planets, asteroids, fire comets | `src/world/Space.jsx` |
| Colours (BIM discipline palette) | `src/world/theme.js` |
| Camera flight (arcs around sets, view offset) | `src/world/CameraRig.jsx` |
| Bloom, chromatic aberration (reacts to scroll speed), grain | `src/world/Effects.jsx` |
| Styling: sheets, panel, slider, Classic view (the iOS layer is at the end of the file) | `src/index.css` |

To add a station: add it to `STATIONS` in `content.js`, add a line in `layout.js`, and add its scene to
`src/world/stations/index.js` (all three lists share the same order).

## Shaders

All effects are hand-written GLSL on WebGL2: a domain-warped fbm nebula baked once into a cube map, twinkling point stars,
a procedural gas giant with atmosphere and rings, and GPU-animated fire comets. The project is pinned to three 0.160, where WebGPU is
experimental and unsupported by React Three Fiber 8; moving to WebGPU/TSL would go together with upgrading to React 19 / R3F 9.

## Fast path, demos, sharing

- **Quick tour** (header button): a 30-second sheet with your three best projects plus contact. Choose them in `QUICK_TOUR` in `src/data/content.js`.
- **CV button:** put your PDF at `public/cv.pdf` and set `cv: 'cv.pdf'` in `PROFILE` (`content.js`). It appears in the quick tour, the 3D contact sheet and Classic view. Empty = hidden.
- **Interactive demos:** the Grasshopper façade follows the visitor's cursor; the Navisworks station has a "Group the clashes" button.
- **Share links:** `npm run build` also writes `dist/p/<project>/index.html` for each case study, with its own title, description and preview image (`public/og/<project>.jpg`). Share `https://khaledsaied601.github.io/KhaledSaiedPortfolio/p/airport/` instead of the `#p-airport` form: link previews cannot read the part after `#`. The "Copy share link" button in each case study copies that address. Texts live in `src/data/share.json`; keep them in step with `content.js` if you edit wording.
- **Visit tracking** is off. To switch it on, set `ANALYTICS` in `content.js` (Plausible or GoatCounter, both cookie-free). Events: case-study opens, quick tour, contact clicks, CV downloads, demo use.
- **Performance readout:** add `?fps` to the address to see frame rate, resolution, GPU name and draw load. Resolution adapts automatically to the frame rate.

## Performance and accessibility

- Quality tier is picked from the device (`?quality=high|medium|low` forces one) and steps down automatically if the frame rate drops.
- **Classic view** is used automatically when WebGL is unavailable or the visitor prefers reduced motion.
- Keyboard: arrow keys, Page Up/Down, Space, Home, End move between stations; Esc closes panels; arrows drive the sliders.
- Videos load only after the visitor presses play. 3D family models load only when opened.

## Notes

- Case-study links look like `#p-airport`, so they can be shared and never 404 on refresh.
- `public/models/avatar.glb` was made from your original avatar with `node scripts/pack-glb.mjs`.
- Set the real `og:image` and `og:url` in `index.html` after deploying.
