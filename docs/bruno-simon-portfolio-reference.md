# Reference: Bruno Simon's portfolio (bruno-simon.com)

> Study notes for upgrading **Khaled Saied's 3D portfolio**.
> Observed in the browser on 2026-12-13. Descriptions are my own summary, not copied text.
> Goal: learn the *principles* that make it memorable. **Not** a plan to clone it —
> his world, car, art style and mechanics are his own work.

---

## 1. One-line summary

A portfolio that is a **small open-world driving game**: you steer a toy-like off-road car
around a stylised island, and the CV, projects and experiments are *places you drive to*.

---

## 2. First impression (the first 10 seconds)

| Step | What the visitor sees | Why it works |
|---|---|---|
| Loading | Dark grid floor with a glowing ring that fills as assets load | The loader is already part of the world, not a spinner on a blank page |
| Ready | The ring reveals a tiny diorama: the car, a lamp post, trees, a bench + hand-written "Click to start" with a sound icon | A clear single action; also asks for the click that browsers need before audio can play |
| Start | Camera opens onto the world, his name is spelled in big 3D letters on the ground right next to the car | Name + personality before any text panel |

**Lesson:** the loading screen, the start button and the first frame are one continuous scene.

---

## 3. Core concept and navigation

- **Movement = navigation.** WASD / arrows drive; the camera follows. No scroll.
- **Areas instead of pages.** The map (key `M`) shows an island with ~13 areas: landing
  area, a projects area, a "lab" of experiments, a race circuit, water, etc. Diamond markers
  show points of interest.
- **Interact to read.** Drive into a spot and press `Enter` to open its content panel.
- **Fallback menu.** A hamburger button opens a classic panel with tabs:
  home intro, options, controls, achievements, circuit leaderboard, whispers, credits.
  → Visitors who don't want to drive can still read everything.

---

## 4. Input on every device

| Device | Controls (summarised) |
|---|---|
| Keyboard | Move, boost, brake, jump, interact, map, mute, honk, respawn, suspension tricks |
| Mouse | Drag to orbit the camera |
| Touch | One finger drives, two fingers move/zoom the camera, tap the car to jump |
| Gamepad | Triggers accelerate, sticks steer and look, buttons for tricks and pause |

A **controls sheet** in the menu lists all of them per device.
**"I'm stuck → Respawn"** and **"Reset"** buttons protect against physics accidents.

---

## 5. Engagement systems (why people stay)

1. **Achievements (38)** — grouped roughly as:
   - *Exploration*: leave the start area, visit every area, open every project / lab item.
   - *Skill*: flips, height records, finish a race, fast lap.
   - *Physics fun*: knock things over, blow up crates, bowling strike.
   - *Time / distance*: drive 1 / 10 / 100 km, stay a full day–night cycle.
   - *Secrets*: easter eggs, a cheat code, debug-mode discovery, one "impossible" joke.
   The exploration ones quietly force visitors to **see every project**.
2. **Race circuit with a daily leaderboard** — a reason to come back.
3. **"Whispers"** — visitors leave a short (≤30 chars) message with a flag that appears in the
   world for others; capped at 30, one per user, moderated by rules. Social proof + liveliness.
4. **Living world** — day/night cycle and weather (rain, snow, lightning) change the mood.
5. **Humour everywhere** — achievement names and copy are jokes; tone = personality.

---

## 6. Content and tone

- Very short intro: who he is (creative web developer), "drive around to learn more",
  and a playful warning. **Three sentences, then the world does the talking.**
- Personality comes from interactions and jokes, not from long text.
- A **"Behind the scene"** page credits the stack, music composer, fonts and libraries,
  links his course, devlogs and the open-source code. This builds trust and authority.

---

## 7. Tech stack (as credited on the site)

| Part | Choice |
|---|---|
| 3D rendering | Three.js with **TSL** (node materials) → runs on **WebGPU**, WebGL fallback |
| Physics | Rapier |
| Audio | Howler.js + custom music (released CC0) |
| Fonts | A hand-written display font + a rounded sans for body text |
| Backend | A small realtime server for whispers / leaderboard; site works without it |
| Source | Public on GitHub (MIT), including Blender files |
| Options | Quality toggle (High/…), renderer readout, audio toggle |

---

## 8. Visual style

- Low-poly, toy-scale objects, soft purple/blue night palette, warm orange lights.
- Strong **emissive accents** (lamps, car lights, glowing rings) with bloom.
- Stylised foliage made of many small cards → painterly look at low cost.
- UI panels are dark, rectangular, with a hand-written title font: feels like a game menu.

---

## 9. Strengths vs. weaknesses (for a *hiring* audience)

| Strength | Weakness |
|---|---|
| Unforgettable; people share it | Takes time and skill before you reach the actual work |
| Shows mastery of the exact skill he sells (creative WebGL) | Heavy download; slow on weak phones |
| Rewards curiosity, long visit time | Recruiters in a hurry may leave before seeing projects |
| Has a classic-menu escape hatch | Fun > information density |

**Key insight:** it works for Bruno because *the site itself is his product* (creative 3D web).
For a BIM / computational engineer, the 3D world must **serve the engineering story**, not replace it.

---

## 10. What to adapt for Khaled's portfolio (BIM version, not a copy)

Khaled's site already has: a scroll-driven construction-site walk, 12 "sheets", a Quick tour,
a Classic view, project case studies, fact chips. Ideas ranked by value / effort:

| # | Idea from Bruno | BIM-flavoured adaptation | Effort |
|---|---|---|---|
| 1 | Loader is part of the scene | Loading ring = **site setting-out**: grid lines and a column grid draw themselves while assets load, then the crane appears | Low–Med |
| 2 | Name built in 3D | Name extruded as **steel sections** (I-beams) or erected by the crane on first load | Med |
| 3 | Map of areas | **Site plan / key plan** overlay (`M`): each station as a gridline-referenced zone (A1, B3…), click to jump. Looks like a drawing title block | Med |
| 4 | Achievements | Lightweight **"Inspection checklist"**: ✓ for each project opened, demo used, CV downloaded. "Handover complete" when all done. Keeps people seeing every project | Low |
| 5 | Interact to open | Already done with "Open case study"; add a **hover glow / section-box** effect on the 3D subject before opening | Low |
| 6 | Day/night + weather | **Construction-day cycle**: morning (site starts) → night (lights on). Tie to scroll progress, not real time | Med |
| 7 | Whispers | **"Site sign-in board"**: visitors leave name + company + country. Needs a small backend + moderation → only if worth it | High |
| 8 | Behind the scene page | **"How this was built"** sheet: Three.js / R3F, That Open fragments, Grasshopper, the Revit→web pipeline. Shows the computational skill itself | Low |
| 9 | Quality toggle + respawn | **Quality setting** (already has `lib/quality.js`) exposed in UI + "Reset camera" button | Low |
| 10 | Sound on start click | Subtle site ambience (crane hum, distant hammer) **off by default**, toggle in header | Low–Med |

### Do NOT adopt
- A driving / physics game as the main navigation — hides the engineering content from recruiters.
- His car, island, art style, fonts or jokes — originality matters, and the audience is different.
- Anything that delays reaching **projects + CV** beyond one click (Quick tour / Classic view stay).

---

## 11. Checklist to apply after any upgrade

- [ ] Projects + CV reachable in ≤ 1 click from the first screen
- [ ] Loader feels like part of the world
- [ ] Works with mouse, touch and keyboard
- [ ] A "lost? reset" control exists
- [ ] Classic view still covers 100 % of content
- [ ] Production build checked on a mid-range phone
- [ ] Credits / "how it was built" section present
