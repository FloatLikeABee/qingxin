# Design

## Context

See proposal.md for why. The garden picture is an antialiased Three.js scene (`garden/render.ts`). Cloud walk and the memory shelf are catalog cards. Cooking does not exist. The play route's final branch mounts the store. Store scoring and the shooter stay on their current renderers.

## Goals / Non-Goals

**Goals:**

- One opaque buffer, 192×120, shown at an integer scale of at least 2 on a 390px-wide phone (2× is 384×240).
- Nearest sampling, no image smoothing, no full-resolution pixelation pass.
- Garden sim and schema 3 unchanged; only the picture changes.
- Four toys share one ink ramp of at most 16 colors and original silhouettes.

**Non-Goals:**

- Copying the sample's character, bricks, coins, or castle.
- Pixelating the glass dock, Chinese type, store, shooter, or 潮汐呼吸.
- A harvest pantry that cooking reads from the garden save.
- A new npm dependency. Canvas 2D is enough.

## Decisions

### Buffer size is 192×120, not 320×180

A 320-wide frame cannot scale by 2 inside 390px (390/320 = 1.22). 192×2 = 384, which fits, and 120×2 = 240, which leaves room for the dock. Scale is `Math.floor(Math.min(maxW / 192, maxH / 120))`, minimum 2 when the box allows it, otherwise letterbox at 1 only if the box is smaller than 384×240.

Alternative considered: a Three.js low-res target. Rejected. The garden's smooth meshes still read as a filter, and a 2D buffer cannot accidentally turn smoothing back on.

### Garden picture is a still life

`GardenPlay` keeps the sim, care buttons, and save. It stops mounting `mountGardenScene`. A pixel drawer paints twelve pots from `stage`, `plantId`, water, nutrient, and bugs. Pot hit testing uses the same cell grid as the drawing, so the front row is not under the dock. `meshPlan.ts` can go once nothing imports it. `three` stays for the store.

### Cooking, stroll, and shelf are separate sims

- `home-cooking`: one pot, ten vegetable ids already in the garden catalog, a generous beat, soft miss, key `qingxin.games.home-cooking`.
- `cloud-walk`: position on a tile lattice, pause, no score, original walker.
- `memory-shelf`: a fixed unique set, flash, one gap, 8px seal inside a DOM or mapped target that is at least 44px. Wrong seal lifts off.

The play route names these ids before the store fallback.

### Type stays on the page

Labels use the existing Chinese type and glass dock. The canvas is opaque. Dark mode does not recolor buffer pixels.

### Covers

The four cards draw a 32×32 stamp from the same ramp and scale it by a whole number. Store and shooter covers stay as they are.

## Risks / Trade-offs

- [Twelve pots in 192×120 look blunt] → Give each pot a 48×40 cell and a 1px light rim; test at 390 and 1280 before calling the picture done.
- [Ten vegetables collide] → Silhouette first, then fruit ink. Do not freeze the ramp to the four brand colors.
- [Players miss the 3D window] → The season in the save is the thing they keep. The picture is allowed to change.
- [Integer scale fails under browser zoom] → Letterbox rather than stretch. A later measurement pass can score uneven pixels; this change does not open an experiment branch.

## Migration Plan

Schema stays 3. No save rewrite. Rollback is reverting the garden picture module; old saves still load either way.

## Open Questions

None that change the specs or the task split. Exact hex values inside the 16-color cap are chosen while drawing, not before.
