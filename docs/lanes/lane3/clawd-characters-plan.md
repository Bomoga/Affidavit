# Clawd courtroom cast: implementation plan

Branch `lane3/clawd-characters` (worktree `../Affidavit-clawd`, cut from `origin/main` at da62321e).
Lane 3 paths only: `apps/web/public/**`, `apps/web/src/app/courtroom.test.ts`. This doc sits in `docs/` (Lead).

## 1. What exists today (PRs 115 and 117)

- `apps/web/public/courtroom.html` is a single static page (three.js r128 from CDN, classic scripts, no bundler),
  embedded by `apps/web/src/app/CourtroomPage.tsx` in an iframe and driven by `postMessage`.
- Every character is built by one factory, `android(id, o)` (about lines 2539 to 3124): a suited humanoid with a
  sculpted face (`makeHead`), hair (`hairTex`), fingers, and so on.
- Eight characters are created in the `/* cast */` block (about lines 3236 to 3477): `steno`, `defense`,
  `prosecution`, `remedy`, `juror1`, `juror2`, `juror3`, `judge`. The `witness` is an octahedron exhibit, not a
  character, and stays as is.
- The rest of the scene only touches a character through the rig object the factory returns:
  `{ id, g, acc, vis, col, arms:[{pv,fo,hand} x2], legs, head, anchor, chest, y0, ph, base }`
  plus `actors[id] = { mats, anchor, g }`, `robots[]`, `byId{}`, and `g.userData.actor = id` for click picking.
  Consumers: `update()` (idle bob, chest breathing, head look-at, speaker arm gesture, steno typing, judge gavel
  via `judge.arms[1].pv.rotation.x` and `judge.arms[1].hand`), `pick()`, `focus()`, per-character `extra` hooks.

## 2. Method

Keep the rig contract, swap the body. One new factory `clawd(id, o)` returns the same rig shape, so camera,
picking, focus, speaker highlighting, typing, and the gavel keep working with small constant changes. Outfits are
data: a wardrobe table keyed by character id, each entry a function that attaches garment meshes to named
attachment points on the rig. Character code moves out of the 4.5k-line HTML into two classic scripts so the
work can be split and tested:

- `apps/web/public/courtroom/clawd.js` exposes `window.AffidavitClawd.createFactory(deps)`
- `apps/web/public/courtroom/outfits.js` exposes `window.AffidavitClawd.OUTFITS`
- `courtroom.html` loads both after three.js and calls them; `android`, `makeHead`, `hairTex`, `HEAD` are deleted.

No new dependencies. No external model or image assets: Clawd is built from box geometry, which is also true to
the pixel-art mascot.

### 2.1 Clawd reference

The Claude Code mascot, drawn as chunky pixel art: a wide, flat-faced terracotta block body (use `#D97757`, with
a slightly darker `#BD5D3A` for undersides and legs), two small vertical black rectangle eyes set wide on the
front face, one short square arm nub sticking straight out of each side at mid height, and four short square
legs under the body (two left, two right, a gap in the middle). No mouth, no nose, no antennae. Every edge is a
hard voxel edge. Body proportions roughly 1.0 wide : 0.62 tall : 0.6 deep, legs about 0.22 tall.

### 2.2 Rig contract (`clawd.js`)

`createFactory({ THREE, scene, add, std, glow, kit, inst, rnd, C, actors, robots, byId })` returns `clawd(id, o)`.

`o`: `x, y, z, ry, s, seated, outfit` (a function `(rig, tools) => void`), `tint` (optional body colour tweak).

Local units: standing Clawd is about 1.25 tall and 1.3 wide including arms at `s = 1`, feet at y = 0.

Returned rig (all existing fields keep their meaning):

- `g` root group, `userData.actor = id`, position/rotation/scale from `o`
- `head` a pivot group at the body centre with `rotation.order = 'YXZ'`; the whole body block, eyes, arms and
  every outfit piece hang off it, so look-at turns the entire crab on its legs. Legs stay on `g`.
- `chest` the body mesh (its `scale.y` is animated for breathing; keep its origin at the body base so it does
  not lift off the legs)
- `arms[2]` each `{ pv, fo, hand }`: `pv` pivot at the body side, `fo` pivot at the nub midpoint, `hand` group
  at the nub tip. Index 0 is the character's left (x negative), index 1 its right. At rest the nub points
  straight out sideways. `rotation.x` on `pv`/`fo` must swing the nub forward and up, since `update()` drives
  those. `rotation.z` is free for poses.
- `legs[4]` each `{ hip }`; seated pose tucks them (shorter, splayed forward)
- `anchor` group above the top of the tallest outfit piece (label anchor), `y0`, `ph`, `col`, `base`
- `acc` and `vis` materials in the character accent colour `C[id]` (`vis` is unlit glow; `update()` pulses it
  when the character speaks). The eyes use a dark material with a thin `vis` rim or underglow so the speaker
  pulse is still visible. `actors[id].mats = [[vis,'vis',col],[acc,'acc']]`.
- New attachment points, all children of `head`: `mount.top` (centre of body top face), `mount.front` (centre
  of front face), `mount.back`, `mount.neck` (front face, lower third, where a tie or collar sits),
  `mount.eyes` (midpoint between the eyes), plus `dims = { w, h, d, legH }` so outfits never hard-code sizes.

`tools` passed to outfits: `{ THREE, P, B, std, glow, fabric, lathe, gearGeo, brass, walnut, jointMat }`.

### 2.3 Wardrobe (`outfits.js`)

One distinct, readable silhouette per character. Accent colour stays the per-role hue from `C`.

| id | outfit | keeps from today |
| --- | --- | --- |
| judge | black robe draped over the body with wide sleeves on the arm nubs, white barrister wig with side curls, white jabot at `mount.neck` | gavel in right hand, clockwork halo and gears |
| prosecution | dressed like Miles Edgeworth: maroon (`#8E2340`) suit jacket open at the front with wide lapels and maroon sleeves on the arm nubs, black waistcoat with two dark buttons, a large white three-tier ruffled cravat at `mount.neck`, white cuffs, and swept grey (`#6B6468`) hair parted in the centre with two long bangs framing (not covering) the eyes | pointer rod with glowing tip (`r.tip`) |
| defense | dressed like Phoenix Wright: royal blue (`#22408F`) suit jacket with notched lapels and blue sleeves on the arm nubs, white shirt front and collar, hot pink (`#E0306E`) necktie, small round gold badge on the character's left lapel, and black hair swept back into several sharp spikes pointing rearward | hex shield on left arm |
| remedy | yellow hard hat with goggles pushed up, hi-vis vest, tool belt, backpack with antenna | wrench in right hand (`r.wrench`) |
| steno | green eyeshade visor, headset with boom mic, sleeve garters | typing pose (both arms forward) |
| juror1 | flat cap and a knitted scarf | seated |
| juror2 | bowler hat, tinted glasses bar, gear brooch (`r.gear`, spins) | seated |
| juror3 | wool beanie with pom, cardigan with buttons | seated |

The defense and prosecution outfits are costume homages only: clothing and hair in blocky voxel style on the
Clawd body. No character names, likenesses of faces, logos, or game art appear anywhere in code, copy, or assets.

Rules: outfits never cover the eyes or hide the terracotta body entirely (Clawd must stay recognisable from the
default cameras); every garment is a child of a mount or arm so it moves with the rig; merge static garment
parts with `kit()` where practical to keep draw calls down; no textures loaded from the network.

### 2.4 Integration (`courtroom.html`, tests)

- Add the two script tags, build the factory after the helpers exist, replace the eight `android(...)` calls with
  `clawd(id, { ..., outfit: OUTFITS[id] })`. Missing outfit is a no-op, not a crash.
- Re-place props that were hung on humanoid coordinates: judge halo and gears (parented to `judge.g`), chest
  gear, gavel, sleeves, shield, pointer, wrench.
- Re-tune for the new body: look-at uses `dy = tmpC.y - <eye height>` (was 1.7) and gentler clamps (yaw about
  0.6, pitch about 0.25) since the whole body turns; speaker gesture amplitudes; steno typing; gavel strike
  arc; seated juror height so eyes clear the jury rail; judge height over the bench; `focus()` framing; label
  anchor heights.
- Copy: "robot agents" / "android" wording in comments and any user-facing strings becomes Clawd wording. No em
  dashes.
- `prefers-reduced-motion` behaviour unchanged.
- Tests in `apps/web/src/app/courtroom.test.ts`: page loads both scripts; `android(` and `makeHead` are gone;
  `outfits.js` defines an outfit for each of the eight ids; the two new files contain no em dash. Existing
  tests stay green.

## 3. Work split

| phase | agent | scope | files |
| --- | --- | --- | --- |
| 1 | A: rig | `clawd.js` factory to the contract in 2.2, bare (unclothed) Clawd verified in a scratch preview page | `public/courtroom/clawd.js` |
| 2 (parallel) | B: wardrobe | all eight outfits to 2.3, verified against the rig in a scratch preview page | `public/courtroom/outfits.js` |
| 2 (parallel) | C: integration | everything in 2.4 | `public/courtroom.html`, `src/app/courtroom.test.ts` |
| 3 | lead | visual review of every stage shot, `pnpm typecheck lint test format:check` for `@affidavit/web`, PR | |

B and C touch disjoint files. C treats `OUTFITS[id]` as possibly undefined while B is still working.
Scratch preview pages live outside the repo and are not committed.

## 4. Done means

- All eight characters are Clawds, each identifiable by outfit and accent colour, in every stage camera shot.
- Clicking a character still focuses it; the speaker still pulses and gestures; the judge still strikes the
  gavel; the steno still types.
- No console errors; frame time not worse than before (fewer triangles than the sculpted humanoids).
- `pnpm --filter @affidavit/web typecheck lint test` and root `pnpm format:check` pass.
