# Proposal

## Why

The plant game, the two unfinished stroll and shelf games, and the missing cooking game still do not look like a hard-edged 8-bit picture. The garden is a smooth lit 3D scene, and the other three titles are either absent or catalog cards. A phone is 390px wide, so a console-sized frame or a filter on the current camera will blur the edges the picture has to keep.

## What Changes

- Add one opaque pixel stage: a small indexed buffer, nearest sampling, and an integer scale of at least 2 that still fits a 390-wide phone. Chinese type and the glass dock stay outside that buffer.
- **BREAKING** for the garden picture only: replace the antialiased Three.js window with pixel drawings keyed to the existing stages. Simulation, coins, seeds, and schema 3 saves stay.
- Add 烹饪 as a playable one-pot cooking toy with its own save, a soft miss, and silhouettes of the ten vegetables.
- Make 云上散步 playable as a stroll with no fail state, whole-pixel steps, and a small original walker.
- Make 记忆货架 playable as a flash-and-replace shelf of fixed unique silhouettes, with 8px drawings inside 44px targets.
- Draw catalog stamps for these four cards in the same ink ramp.
- Do not copy the sample's character, bricks, coins, or castle. Do not change convenience-store scoring or the shooter.

## Capabilities

### New Capabilities

- `pixel-stage`: shared opaque pixel buffer, integer scale, nearest sampling, and the rule that page type stays outside it
- `home-cooking`: 烹饪, one pot, own save, soft miss, ten vegetable silhouettes
- `cloud-walk`: 云上散步, no fail state, whole-pixel steps, original walker
- `memory-shelf`: 记忆货架, flash then one gap, unique silhouettes, large hit targets

### Modified Capabilities

- `games-catalog`: register 烹饪 and mark 云上散步 and 记忆货架 playable, with pixel stamps for those four cards
- `window-garden`: the play picture is a pixel still life; schema 3 and the care loop remain

## Impact

- `web/src/lib/games/catalog.ts`, the play route if-chain, `GameCover.svelte`, and a new pixel stage module
- `web/src/lib/games/garden/render.ts` and `GardenPlay.svelte` picture path; `sim.ts` and `persist.ts` behavior stay
- New play modules for cooking, cloud walk, and memory shelf
- Store simulation and sky-sortie stay on their current renderers
- No new backend, account, or required dependency
