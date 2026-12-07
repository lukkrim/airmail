# Airmail: stage two plan

Stage one built the flight, real wind, the saved journey, the route map and the
friend links. The game is live at https://lukkrim.github.io/airmail/.

Stage two is about polish: a real theme and better UI/UX, a flight course built
from the real land under each day's route, a coherent look (now pixel-3D), a
shared daily challenge, and a better route map. The friend playtest is skipped
for now.

## Where it stands (2026-12-06)

| Phase | State |
|---|---|
| A. Theme, UI and UX | Built. Not yet checked by a person on a real phone. |
| B. Real-world course | Built and live. |
| C. Look and performance | Pixel-3D chosen and live; the realistic work is kept behind `?style=real` and the `realistic-3d` tag. Phone frame rate not measured. |
| F1. Daily Sky | Live without a server (results on the device). |
| D, E, F2, F3 | Not started. |

Checklists: `[x]` done, `[ ]` to do, `[~]` dropped.

The game now looks finished enough. What we don't know yet is whether the
flight is fun to a new player and whether the Daily Sky brings people back,
so the next steps test that before building more.

## Next up (in order)

1. **Playtest with 2–3 people who haven't seen the game** (half an hour, see
   G1). Give them the live link, explain nothing, watch the first flight.
   Everything after this may move depending on what it shows. The kit is
   ready (2026-12-06): `docs/playtest.md` and the `?playtest` recorder. What's
   left needs you: the people and the half hour.
2. ~~**Check every Daily Sky spot flies well** and give the Daily Sky a
   reference-pilot score (G3).~~ Done 2026-12-06.
3. ~~**Show where the air rises and sinks** (C3 and G2): rain shafts, thermal
   markers, ridge lift hints.~~ Done 2026-12-06 (`airMarks.js`).
4. **Real phones and an installable app** (Phase E): installable app,
   offline play and a loading screen done 2026-12-06, and the game checked in
   iOS Safari (Simulator). Left: a real iPhone and Android phone with
   `?perf`, which needs you.
5. ~~**Load faster** (G6): split off what pixel-3D never uses.~~ Done
   2026-12-06 (main script 1.6 MB → 845 KB).
6. **Server and rankings** (F3), only if the playtest and the share links show
   people coming back for the Daily Sky.

## Decisions (agreed 2026-11-19, updated 2026-12-06)

| Question | Decision |
|---|---|
| Art direction | **Pixel-3D world, paper interface** (2026-12-05, after a side-by-side test). The world is drawn at low resolution with a limited palette, dithering, soft outlines and faceted shapes; desk, postcards, stamps and menus stay paper. Was: realistic world (2026-11-19, tagged `realistic-3d`), before that realistic papercraft. |
| Engine | **three.js in the browser** (2026-11-20). Unreal was considered for the landscape and set aside: it can't export to the web, a hand-sculpted map doesn't fit routes that go anywhere on Earth, and it isn't scriptable from here. |
| 3D models | **Made in code** for pixel-3D (faceted trees, flat-coloured houses, the paper plane). The Blender scripts stay for the realistic look only. |
| Landscape | Generated in code from real map data, never modelled by hand. |
| Long routes | A day's course is a **squeezed summary** of the real land along the route. True scale is impossible on long routes. |
| Order | Was **A → B → C → D → E**. Now (2026-12-06): see "Next up" above. The Daily Sky (F1) shipped before D and E. |
| Competition | **Daily Sky + par** (2026-11-20): one shared daily throw with a leaderboard, and letter flights scored against par. |

## Folder layout

The code is grouped by what it's about. New work goes in the matching folder.

| Folder | Holds | Future additions |
|---|---|---|
| `src/core/` | Tuning knobs, settings, picture quality, units, noise and math helpers | — |
| `src/environment/` | The course (practice valley and real land), drawing, weather, sky, the pixel-3D style and effects | Lift markers (C3), finer coasts |
| `src/flight/` | Plane physics and meshes, wind streaks, trail, minimap | Feel effects (G2) |
| `src/journey/` | Saved journey, daily rule, real-map legs, share links, stamps, Daily Sky | Par (F2), the server client (F3) |
| `src/ui/` | Desk, screens, route map, share cards, album, lesson, styles | 3D globe (Phase D), Daily Sky history |
| `src/audio/` | Synthesised sound | — |
| `scripts/sim/` | Headless flight and pacing checks | Daily Sky spot check (G3) |
| `scripts/blender/`, `scripts/assets/` | The realistic look's models and photo assets | — (not used by pixel-3D) |
| `public/` | Fonts, models, textures | — |

---

## Phase A: Theme, UI and UX (about 1–2 weeks)

Goal: one identity across the whole game, **postal paper**.

Progress (2026-11-19): **Phase A is built.** What's left is checking by a
person, which can't be done from here: hearing the sound, trying it on real
phones, and watching a new player catch a thermal with the lesson. Optional extras: paper clips, hand-drawn icons, a
true dark palette, the real moon. The theme lives
in `src/ui/theme.js` (canvas colours, fonts, stamps, postmarks) and
`src/ui/styles/` (tokens, base components, flight HUD, screens).

### A1. Design system
- [x] Colour tokens: airmail red, airmail blue, cream paper, ink, pencil grey.
- [ ] Dark variant of the tokens.
- [x] Paper textures: grain, fibres, a folded-crease overlay (small, tiled,
      bundled).
- [x] Fonts, bundled (no font CDN): a display face for titles, a clean UI face,
      and a handwriting face for letters.
- [x] Visual language: stamps, postmarks, airmail stripes, tape. Shared CSS
      components (card, button, stamp, postmark, field, lined paper).
- [x] Torn edges on every panel (menus and flight cards).
- [ ] Paper clips (later, optional).
- [ ] Icon set drawn in the same pencil-and-paper style (later, optional).

### A1b. Day and night (added 2026-11-19)
- [x] The sky follows the real sun: where the plane is for today's flight, at
      home (the letter's start city, or a guess from the time zone) otherwise.
      Sunrise and sunset glow, stars, a paper sun and moon, lit town windows.
- [x] Menus switch to a night theme (lamplit desk, warmer paper) after dusk at
      the player's home, by their own clock. A dusk desk in between.
- [x] Night changes only the look; lift and physics stay the same (decided for
      fairness across time zones).
- [x] Settings override: always day, always night, or real sun.
- [ ] A real moon position and phase (now a stand-in opposite the sun).

### A2. Redesigned screens
- [x] **Home**: a kraft-paper writing desk with the letter in flight as an
      envelope (status and today's button), fresh paper for a new letter, and
      a paper plane for practice. The game opens here; back links return here.
- [x] Menu panels are pages torn from a writing pad (torn top edge, the next
      page peeking out). Airmail stripes are kept for real envelopes only.
- [x] **Setup**: write the letter on lined paper, address the envelope (from
      and to cities).
- [x] **Setup**: choose a stamp (three starters plus any from your album). It
      shows on the envelope, the friend's letter view and travels in the link.
- [x] **Journey map**: a postal route chart. Each day's landing gets a dated
      postmark.
- [x] **Landing**: a postcard from where the plane came down (place, country,
      km, time aloft, rating).
- [x] **Delivery**: after the replay, the wax seal pops, the flap lifts and the
      handwritten letter slides out of the envelope.
- [x] **Share card**: a postcard with stamps and a postmark, replacing the
      current card.
- [x] Phone layouts for the restyled screens (checked at 375 px).

### A3. Flight screen
- [x] Replace the dashboard numbers with themed instruments: a
      pencil-drawn altimeter, a wind sock, a climb meter, distance on a paper
      tag.
- [x] Minimap as a folded paper map.
- [x] Keep it readable at a glance: big numbers, high contrast over the sky.

### A4. Moments that feel good
- [x] Folding animation: in aim, the sheet opens flat, closes like a book and
      settles into the chosen fold (3D, about 0.9 s, skipped with reduced motion).
- [x] Sound (`src/audio/sound.js`), all synthesised (no audio files): paper
      rustle, throw whoosh, wind that rises with speed, climb beeps in lift,
      landing thud, splash, postmark thump, envelope tear, delivery chime, button taps.
- [x] Light vibration on phones (throw, entering lift, stall, landing, splash,
      delivery). Android only; iOS browsers don't support it.
- [x] Smooth transitions between screens (`src/ui/styles/motion.css`): sheets
      are laid down, desk items set down in turn, cards slide up and back down,
      the postcard drops in, instruments ease in. Reduced motion turns them off.

### A5. Guidance, settings and collection
- [x] First-time flying lesson on the first practice flight: five taped notes
      (throw, climb and dive, find rising air with a pointer, circle, glide) that
      wait for the player to do each thing, then a wrap-up on the postcard.
      Replay it from Settings. The desk marks practice "New? Start here".
- [x] Settings (desk → Settings): sound and volume, climb beeps, vibration,
      km or miles, time of day (real sun, always day, always night), motion.
- [x] Stamp collection: a stamp for every country a daily flight comes down
      in (and one for a night at sea), drawn from the country's real outline.
      The new stamp drops onto the landing postcard and the share image; an
      album on the desk opens a page of every stamp with where and when.

**Done when:** every screen uses the new design system, sound and settings
work, the first-time guide teaches a new player to catch a thermal, and the
game is checked at desktop and phone widths.

---

## Phase B: A real-world flight course (about 2–3 weeks)

Goal: each day's course is built from the real ground under that day's route,
replacing the fixed practice valley in daily flights.

Progress (2026-11-21): **Phase B is built and live.** Daily flights fly over
the real land under the route. How it works:
- A background worker (`courseWorker.js` → `courseBuild.js`) loads elevation
  tiles near the course and out to the horizon, and OpenStreetMap land-cover
  tiles (forest, farmland, towns, lakes, rivers, roads, coastline, town
  names), then builds height grids and a land-cover grid. About 1–2 s.
- The course is laid out like the journey leg: game −Z along the aim, one
  unit = the day's pace in real metres. Moving the aim redraws the land.
- Relief along the flight path is fitted into a flyable range (at most 140
  units), and the launch hill clears the first ridge ahead on a normal glide.
- Fields and the town move to real farmland and towns near the flight line;
  over open sea there are weaker thermals. Real cloud cover sets thermal
  strength; rain clouds sit where it's raining now (Open-Meteo).
- Drawing (`worldView.js`): the natural ground colour (height, slope, rock,
  snow, climate and season) under a land-cover texture with three sizes of
  grain; lakes and rivers; a see-through sea with sky reflections; land to
  the horizon with haze; forests and houses drawn in chunks near the camera;
  soft clouds.
- Pacing over real land checked with `scripts/sim/real-pacing.mjs` (12 varied
  courses): good 3–5 days, average 5–7, weaker 7–10. A typical flight is now
  1,250 units.

Known gaps: lakes are drawn but landing on one counts as ground; houses in
real towns are scenery (only the game's town block can be hit); trees are
simple code-made shapes (Phase C can make better ones); not yet tried on a
real phone; a daily course works offline only if its map tiles were loaded
before (they're cached on the device).

**Courses must be deterministic** (needed for Phase F): the same place,
bearing, date and wind must build exactly the same course on every device and
on a server, so nothing in a course may use `Math.random` or the device's clock.

### B1. Data (free, no account keys)
- [x] Elevation and sea depth: AWS Terrain Tiles (Terrarium PNG).
- [x] Land cover: OpenStreetMap vector tiles (OpenFreeMap) for water,
      farmland, forest, towns and roads.
- [x] Today's weather: Open-Meteo for cloud cover and rain along the course.

### B2. Building the course
- [x] Sample a strip of land along a direction (test: `?ground=`).
- [x] Use it for daily flights, along today's direction to the friend.
- [x] Short routes (about 84 km a flight): close to true scale.
- [x] Long routes (about 1,700 km a flight): the real land squeezed by the
      journey's pace, keeping the coastline, mountains and towns.
- [x] Exaggerate hills vertically so they read clearly.
- [x] Keep a launch hill so every flight starts fairly.

### B3. Gameplay from real features
- [x] Thermals over real farmland and towns, stronger when it's sunny there.
- [x] Ridge lift from real slopes; lee sink behind them.
- [x] Rain sink where it's actually raining now.
- [x] Sea where the route really crosses water.
- [x] Re-run the pacing checks so good, average and weaker players still land
      in 3–5, 5–7 and 7–10 days (`scripts/sim/real-pacing.mjs`).

### B4. Speed and reliability
- [x] Load and build the course in a background worker; it starts while the
      player reads the journey page.
- [x] Cache each day's course (map tiles on the device, built courses for the
      session).
- [x] Offline or on error, fall back to the practice valley.
- [x] Real sun position sets the time of day and shadow direction (Phase A).

**Done when:** a daily flight from any city pair shows recognisable real land,
lift comes from real features, pacing targets still hold, and the game still
works offline.

---

## Phase C: Look and performance (about 2–3 weeks)

Goal: one coherent look that runs smoothly on phones. This phase went
papercraft → realistic (C1, C2) → pixel-3D (C2b, the current look). C1 and C2
are kept as a record; their output is used only by `?style=real`.

### C1. Blender model kit (`scripts/blender/`), dropped 2026-12-06

Dropped: pixel-3D draws its trees, houses and plane in code, so the open items
below aren't needed. The scripts stay for the realistic look.

Pilot done (2026-11-19): a conifer, a broadleaf tree and a cottage, built by
`scripts/blender/build_kit.py` through the Blender MCP connection, exported to
`public/models/` (9–27 KB each) and placed in the game as instances: the
forest and every town and farm house, with the town's roof and wall inks and
cottage windows that light up at night. Paper look: flat creased facets, a
slightly different shade per facet, pale cut edges on the roof card, the
game's paper grain.

- [x] Install Blender (free) on the build machine.
- [~] `bpy` scripts that generate each model (dropped):
  - the three paper planes (Dart, Glider, Stunt);
  - buildings in a few regional styles (done for the realistic look);
  - trees, boats, windmills, lighthouses;
  - clouds, gulls, sheep.
- [~] Export as compressed glTF into `public/models/` (dropped).
- [~] One command regenerates the whole kit (dropped).

Realistic test (2026-11-19): `scripts/blender/build_shophouse.py` builds a
detailed shop-house (about 20,000 triangles: ~800 clay tiles, lattice
storefront, corrugated awning, utility pole and wires, leaf-card ivy) with
procedural realistic materials, renders it with Cycles, bakes colour,
weathering and occlusion into one 2048 px texture and exports
`public/models/house_shop.glb` (2.3 MB). It runs in a headless Blender so long
renders can't disturb the open one. The game shows it beside the throw spot.
Decided 2026-11-19: realistic world; replaced by pixel-3D on 2026-12-05.

### C2. Lighting and look (the realistic look, now `?style=real`)

Realism pass done (2026-11-20), all in the browser (the user chose this over
switching to an app). Aim: get as close as a browser can to the reference
render the user shared (forest, river, misty mountains).

- [x] Photo ground: Poly Haven textures (CC0) for grass, forest floor, rock
      (mapped from three sides on cliffs), snow and sand close up, an aerial
      texture further out, all with normal maps. The real map's colours stay;
      the photos add detail (`scripts/assets/prepare_ground.py`).
- [x] Realistic trees: Poly Haven firs and broadleaves baked in Blender into
      impostors, 64 views each with normals
      (`scripts/blender/bake_impostors.py`, `scripts/assets/prepare_impostors.py`).
      One quad per tree, lit by the sun, casting shadows, with light shining
      through the leaves against the sun. 9,000 drawn on desktop, 3,000 on
      phones. A few big trees frame the throw hill.
- [x] Close-up ground: swaying grass tufts, wild flowers, mossy rocks and
      ferns (Poly Haven, cut down in `scripts/blender/prepare_props.py`) near
      the camera when it's low.
- [x] Air: haze that thickens with distance and glows towards the sun; patchy
      valley mist; high cirrus; soft low cloud on the hillsides.
- [x] Real directional shadows; stronger sun, softer skylight, deeper sky.
- [x] Camera look (desktop): sun rays past hills and trees, a soft glow, a
      filmic tone curve, a light grade with darker corners. Phones keep the
      tone curve and skip the extra passes.
- [x] City centres (2026-11-21): real OpenStreetMap building heights
      (`cityData.js`, loaded only around the course's biggest towns, up to 13
      detailed tiles) become towers, mid-rises, malls and warehouses
      (`world.js` makeCity), drawn by `city.js` in one batch with a facade
      shader (real-size floors and bays, glass that reflects the sky, lit
      windows at night). They are solid. The squeezed map packs each
      downtown: fewer, taller buildings the more it's squeezed (22–130); a
      downtown at the throw moves across the valley so the hill overlooks it;
      the glide path and thermal columns stay clear. Pacing unchanged
      (`real-pacing.mjs`; `--cities` checks six city courses).
- [x] Hills and towers cast shadows over the whole course (2026-11-21,
      `terrainShadow.js`): a sun-height map worked out a slice per frame as
      the sun moves, applied to every lit material; valleys fall into shade
      at dusk. Phones too.
- [x] Soft contact shading (desktop): a depth-only ambient-occlusion pass
      in `postfx.js`, so the custom tree, grass and city shaders work with it.
- [x] Lakes, rivers and sea mirror the hills, trees, towns and clouds
      (desktop, `waterReflect.js`): a half-size mirrored render at the water
      height the camera sees most, blended by viewing angle with ripples.
- [x] Shaders compile in the background before the frame that needs them.
- [x] Sky shaded per pixel (2026-11-21): smooth gradient, bright haze low
      down, a halo around the sun, sunset colours along the horizon and the
      pink Belt of Venus opposite a low sun.
- [x] Clouds lit like clouds: sunlit tops and sides, grey-blue bases, light
      glowing through thin edges against the sun; firmer cumulus edges.
- [x] Wind streaks have a real width, so far ones fade instead of
      scratching the whole sky.
- [x] Life (2026-11-21): trees sway in the wind (shadows too), surf foam
      rolls up beaches, flocks of birds wheel overhead (gulls over the sea).
- [~] Sharper trees up close (realistic look only; dropped).
- [x] Detailed houses in regional styles (2026-11-21): `scripts/blender/build_houses.py`
      builds cottage, plastered, brick, Nordic red wooden, Mediterranean
      villa, American clapboard with porch, barn and apartment block, plus a
      church and bell tower, from Poly Haven photo materials, each baked to
      one colour texture and normal map (`public/models/houses.glb`, 3.3 MB,
      930–5,500 triangles each). Styles are picked by region (Norway gets red
      wooden houses, Italy villas, the US clapboard, Britain brick), barns in
      the country, a few blocks in towns. Window glass reflects the sky and
      some windows light up at night.

### C2b. Art direction test (2026-12-05)

The user found the realistic look glitchy and incoherent (photo grass, puff
clouds, baked houses and a flat paper plane in one frame; map-data artefacts
read as bugs). Two stylized looks were built over the same world for a
side-by-side choice, behind `?style=pixel` and `?style=paper`.

- [x] Chosen: **pixel-3D** (2026-12-05), now the default. Phones run it too
      (a light effect chain at very few pixels). Houses and landmarks are
      flat-coloured shapes with lit windows at night; the realistic-only
      downloads (photo ground, tree atlases, detailed houses, ground props,
      the shop-house) are skipped. Picture quality sets the pixel size.
      `?style=real` and `?style=paper` remain for comparison.
- [x] Pixel pieces (2026-12-06): crisp flat-faceted paper plane (a touch
      bigger, darker shadow), clouds with hard edges and three flat shading
      bands, water as flat colour bands with drifting ripple lines and
      twinkling glints, coastlines blended from the map's finer coastline
      (no more right-angle steps; pacing unchanged).
- [x] The last realistic version is tagged `realistic-3d` on GitHub.
- [x] Lighter outlines (2026-12-06): the edge lines were near-black at full
      strength out to the horizon, so every far ridge was inked. Now a line is
      a darker, cooler shade of the surface itself (with 12% ink), it fades
      out between 220 and 1,100 units away, and it needs a bigger depth jump
      to start. Tuning: `outline*` in `postfx.js`.
- [ ] Shores still zigzag a little up close (the ground's 12 m triangles).
      Fix: a finer ground mesh in a band along the coast, or cut the water's
      edge in the ground shader from the map's coastline.
- [ ] Pixel shimmer: when the camera moves, edges crawl a pixel back and forth
      because the low-resolution picture isn't anchored to the world. Snap
      the camera to whole pixels (in view space) and shift the final image by
      the remainder, the usual pixel-3D fix.
- [ ] Palettes for the time of day: a warmer palette at dusk and a blue one at
      night instead of the same 32 colours darkened.
- [ ] Keep the plane readable over dark forest: a one-pixel light rim on the
      plane only.

### C3. Weather and time of day
- [x] Visible rain (2026-12-06): rain clouds are dark slate instead of the
      fair-weather cream, with a shaft of falling streaks under each one that
      leans downwind. Rain clouds sit where it's really raining on letter
      flights; the Daily Sky and practice keep the fixed ones.
- [x] Night flights with lit-up towns (Phase A day and night; windows light up
      in towns and city centres).

### C4. Performance
- [ ] 60 frames per second on a mid-range phone. Not measured yet. Pixel-3D
      draws very few pixels (about 200–320 rows), so the GPU should be fine;
      the risk is the CPU (chunked trees and houses, the course worker) and
      memory on older phones. Measure with `?perf` on a real phone.
- [x] Quality levels chosen automatically (2026-11-22, `quality.js`): the
      user saw 10 fps in flight. Measured with GPU timers: a full-screen
      laptop window took ~120 ms a frame (2× resolution, 4× multisampling,
      contact shading at full size, a full-ground lake layer). Now: a pixel
      budget per level, FXAA instead of multisampling below the top level,
      depth effects in one pass, shadows from the nearest trees and houses
      only and every other frame, the lake layer only where there's water,
      the water mirror smaller and less often; ~20 ms at level 1 and ~12 ms
      at level 2 for the same window. Steps down when frames are slow, up
      when there's room, and undoes a step that didn't help (capped frame
      rates). Trees and grass for new land are prepared ahead as ready-made
      instance data, one chunk a frame, so flying into new land no longer
      stalls (spikes from 40–480 ms down to under ~10 ms). `?perf` shows it;
      `?quality=N` fixes a level.
- [x] Setting to override (2026-11-22): Settings → Picture quality: Auto,
      High (level 0), Medium (level 2), Low (level 4), saved on the device.

**Done when:** the pixel-3D look holds together on every kind of course
(coast, mountains, plains, city, night), lift can be seen, and the frame rate
holds on a real phone.

---

## Phase D: Route map upgrade (about 1 week)

- [ ] 3D paper globe in three.js, same paper style; spin and pinch to zoom.
- [ ] Higher-resolution coastlines when zoomed in.
- [ ] Shaded relief so mountains read as paper folds.
- [ ] Country and city labels along the route.
- [ ] Postmark icons where the plane landed each day.
- [ ] Journey replay on the globe.

**Done when:** the globe replaces the flat route map on every screen and in
the replay, and stays smooth on a phone.

---

## Phase F: Competition (decided 2026-11-20: Daily Sky + par)

The problem: players throw from different places on different winds, so
"who flew furthest" isn't fair across players. The fix is to compare players
only where conditions are the same, or to score each flight against what its
own conditions allowed. Chosen: **Daily Sky** for the shared competition and
**par** to make letter flights comparable. It needs only Phase B (real courses
and the pacing simulator), so it can move earlier than C and D.

### F1. Daily Sky (the shared flight)
First version without a server (2026-12-05): everything below is checked
except rank, which needs F3.
- [x] One throw a day for everyone: the same real place, the same real wind
      (the spot's wind at 00:00 UTC the night before, rounded to 0.5 m/s and
      5°), the same course at true scale (8 m a unit), without today's
      clouds and rain. One attempt: it counts from the throw, and closing the
      page keeps the distance flown so far.
- [x] The place is picked from a seeded list of 32 good spots (coasts, ridges,
      valleys, a few cities; `src/journey/skySpots.js`), so every device picks
      the same one without a server. No spot repeats within a pass through
      the list; spots in polar twilight that day swap with one half a list
      away. The sky is always drawn in the early afternoon there.
- [x] Separate from the letter: it doesn't move the letter, and the letter
      flight stays personal.
- [x] Results: distance (one decimal), time aloft and highest point, saved on
      the device. Rank (world and friends) waits for F3.
- [x] Share card and text with the height profile (block characters in the
      text), the streak and a `#sky` link that opens the desk with today's
      Daily Sky picked out. Rank goes on the card once F3 exists.
- [x] A Daily Sky stamp for the album (counts the days flown), a postmark on
      the landing postcard, and a streak counter.
- [x] Desk: a Daily Sky item beside the letter envelope.
- [ ] Watch whether people come back for it (needs the playtest, or F3's
      counts).

### F2. Par for letter flights
- [ ] For each day's letter course, a reference pilot (the simulator in
      `scripts/sim/`, run in the browser) flies it with the real wind to set
      *par*.
- [ ] Score = your distance against par (for example 130%), shown on the
      landing postcard.
- [ ] Friends board: average par over the week, so friends anywhere can
      compare.
- [ ] Check that par feels fair: weak, average and good pilots should score
      clearly apart on very different courses (calm plains, windy coasts,
      mountains).

### F3. Server and fair play
- [ ] A small server and database for scores and friends (for example
      Cloudflare Workers or Supabase), on the user's accounts.
- [ ] Simple player names, no passwords at first (a name and a device key).
- [ ] The game sends its recorded inputs; the server replays the flight (the
      physics runs in fixed steps, so a replay gives the same result) and only
      then accepts the score.
- [ ] Courses build identically on every device and on the server (see the
      Phase B note on deterministic courses).

Set aside for later: races between friends (a weekly destination, or duels
where the first delivery wins) and team totals by city or country.

**Done when:** everyone gets the same Daily Sky with a shared leaderboard,
letter flights show a par score, friends can compare both, and replayed
scores reject tampered results.

---

## G. Improvements, fixes and ideas (added 2026-12-06)

A backlog, roughly best value first within each group. Pick from it after the
playtest; strike what the playtest shows doesn't matter.

### G1. Playtest (do first)
- [x] Playtest kit (2026-12-06): `docs/playtest.md` (setup, what to say,
      what to watch, three questions afterwards, how to decide what's next)
      and `?playtest`, which records on the device what the player does:
      screens, throws, entering rising air (with seconds into the flight),
      stalls, landings and the lesson. A small "PT" tab in the corner shows
      the answers to the questions below, takes timed notes, copies or
      downloads a report, and can reset the device to a brand-new player.
      Nothing is sent anywhere. `?playtest=off` turns it off.
- [ ] Two or three people who haven't seen the game, the live link, no
      explanation. Watch, don't help. Note:
  - Do they find lift (a thermal or a ridge) within about 30 seconds?
  - Do they understand why the plane sinks when it does?
  - Do they throw again without being asked? Do they open the Daily Sky?
  - Where do they hesitate on the desk and in setup?
- [ ] Write down what they did in a short note here, and decide what to fix
      first. If they don't find lift, G2 comes before everything else.

#### Playtest results

(Paste each player's PT report and their three answers here.)

### G2. Reading the air, and feel
- [x] Thermal markers (2026-12-06): two or three dark birds circle up
      inside each land thermal (they climb with it), and the rising paper
      scraps are drawn bigger in pixel-3D so they read as a column.
- [x] Ridge lift hint (2026-12-06): small flat cap clouds sit over the
      ridges giving the most lift in the current wind (up to 8, at least 320
      units apart, not at the throw spot). They move when the wind or the aim
      changes (about 6 ms each time). Chosen over curling wind streaks, which
      only show near the plane.
- [x] Rain shafts under rain clouds (C3).
- [ ] Playtest check: do new players use the markers? If not, a line in the
      flying lesson ("birds circling = rising air").
- [ ] Entering lift: a soft paper flutter sound and a slight camera lift as
      well as the beep and tag, so it's felt without reading the HUD.
- [ ] Stall: a short wobble of the wings and a camera nudge before the drop,
      to warn earlier.
- [ ] Landing: the plane skids and tips over on grass, and bobs on water,
      instead of stopping dead.
- [ ] A slight widening of the view at high speed (respecting reduced
      motion).

### G3. Daily Sky follow-ups
- [x] Spot check (2026-12-06, `scripts/sim/sky-spots.mjs`): builds every
      spot's course in Node, flies hands-off and the reference pilot on 12
      winds, and flags spots with little lift, short or very long flights,
      near-instant landings, mostly sea or a failed build.
      `sky-bearings.mjs` tries 12 throw directions for one spot. First run:
      18 of 32 flagged, mostly because the pilot flew into hillsides; after
      fixing the pilot and turning six spots (Bergen, Queenstown, Dolomites,
      Dover, Lofoten, Table Mountain), only three scenic coasts are left
      flagged as "mostly sea", which is fine. Median reference flight 15.7 km.
- [x] Reference-pilot score (2026-12-06): the reference pilot
      (`src/flight/pilot.js`, shared by the game and the Node checks) flies
      today's Daily Sky straight ahead in a glider on the same wind, right
      after the player lands (about 60 ms). The landing card, desk, share
      text and share card show "0.41× the reference pilot". The same spot
      and wind give the same number in the browser and in Node
      (`sky-ref-check.mjs`), so a server can check it later. The pilot steers
      for the nearest thermal it can reach over the terrain and circles up;
      it doesn't work ridges or dodge rain, so good players beat it.
- [ ] After landing, show the reference pilot's path on the minimap as a
      dotted line, so the player sees the lift they missed.
- [ ] Practise yesterday's sky: fly any past Daily Sky without it counting.
- [ ] A small history page: past Daily Skies with place, distance and streak.
- [ ] Note for later: Daily Sky numbers follow the player's own date, so
      friends in far-apart time zones play different skies for part of the
      day. Fine for now; F3 may switch to one world date.

### G4. The letter journey
- [ ] When today's flight is used, the desk could show tomorrow's land ("your
      plane is resting near Salinas; tomorrow it crosses the Gabilan Range").
- [ ] A reminder that the plane is ready (needs the installable app, Phase E;
      push notifications would need F3's server).
- [ ] A finished journey becomes a page in a "postcard book" on the desk, with
      the route, the days and the letter, so finished letters aren't lost
      when a new one starts.
- [ ] Landing in a lake still counts as ground (Phase B gap): treat it as a
      splash with drift to the nearest shore.

### G5. Accessibility and comfort
- [ ] Check the lift tag and climb meter (warm/cool colours) for colour
      blindness; add an arrow or sign as well as colour.
- [ ] One-hand phone mode: hold to climb anywhere, tilt or swipe to steer.
- [ ] Text size setting for the paper UI.

### G6. Speed, reliability and code health
- [x] Split the main script (2026-12-06): it was 1.6 MB minified, most of
      the 8 s first load on the iOS Simulator. Measured with an esbuild
      metafile: 736 KB was the country map (world-atlas), 542 KB three.js,
      43 KB the glTF loader; the realistic-only game code is only ~25 KB. Now
      the country map is its own file, fetched once the desk is up (the route
      map, stamps, share card, letter view and daily flights wait for it),
      and the glTF loader loads only for `?style=real`. The main script is
      845 KB (244 KB compressed). First visit on a fresh iOS Simulator: the
      loading screen at once, the desk after about 6–7 s (was about 8 s; the
      Simulator has no real phone GPU, so measure on a phone too).
- [ ] Small automated checks that run in Node before each deploy: Daily Sky
      spot order and numbers, the journey leg maths (delivery, drift), the
      units, and a short headless pacing run.
- [ ] Audit the course build for anything that varies by device (needed for
      F3's replays): no `Math.random` or clock in course code (today only
      sound and wind streaks use `Math.random`, which is fine), and the same
      tiles on every device.
- [ ] Error states: one clear message on the desk when the map or weather
      services are down, instead of per-screen notes.

---

## Phase E: Wrap-up pass (about 1 week)

- [x] Loading screen (2026-12-06): plain HTML and CSS in `index.html`, so it
      shows at once; a paper plane gliding over the desk colour, gone when the
      desk is ready. The first visit took about 8 s on the iOS Simulator.
- [ ] Testing on real phones (iOS Safari, Android Chrome). Done so far
      (2026-12-06): iOS 18.3 Safari in the Simulator (iPhone 16). The desk,
      the pixel look, the flying lesson, throwing, the climb and steer
      buttons all work; a repeat visit loads from the device. Still needed: a
      real iPhone and an Android phone, with `?perf` for the frame rate.
- [x] Installable web app with offline caching (2026-12-06): a manifest with
      home-screen icons (`scripts/assets/make_icons.py`), iOS home-screen tags,
      and a service worker (`public/sw.js`) that keeps the game's own files on
      the device after the first visit. Checked with the game's server
      stopped: the desk opens and practice flies. Settings shows "Install as
      an app" where the browser offers it (Chrome, Edge, Android) and the
      Share → Add to Home Screen steps on iPhone and iPad. Daily flights still
      need the network for the wind (they fall back to a saved or stand-in
      wind) and for map tiles not seen before (they fall back to the valley).
- [ ] Automatic visual check of key screens before each deploy.
- [ ] Turn off the `?dev` testing button on the live site.
- [ ] A link preview: page title, description and a still image (Open Graph
      tags), so a shared `#sky` or letter link shows a card in chat apps.
- [ ] A short "how it works" page or credits (map data from OpenStreetMap,
      elevation from AWS Terrain Tiles, weather from Open-Meteo and MET
      Norway, Natural Earth), which the data licences ask for anyway.

**Done when:** the game installs to a phone home screen, plays offline in
practice mode, and every deploy passes the visual checks.
