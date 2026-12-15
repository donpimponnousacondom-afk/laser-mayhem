# Laser Mayhem v2.0.0

[Play Laser Mayhem](https://laser-mayhem.vercel.app/)

An original first-person destruction sandbox for WebGL 2 browsers. The 598 × 598 island has 203 buildings, 562,555 structural blocks and six districts. There is no timer, health bar or ammo limit.

## First run

Start on the floating pad with Crown Plaza in the crosshair. Hold the laser still for a second to widen the cut, or sweep across a storey. Try slow motion just as the upper floors start to tilt. Once a piece hits the ground you can cut it again. Walk off the pad to reach the street. There is no fall damage.

The black hole gathers nearby pieces and flings them outward. Each 2,500 broken building blocks fills the Mayhem meter. Aim somewhere with an expensive skyline and let the ducks loose.

| Action | Desktop |
| --- | --- |
| Move and look | WASD or arrow keys and mouse |
| Fire and zoom | Hold left and right mouse buttons respectively |
| Laser, RPG, black hole | 1, 2, 3 |
| Buzzsaw, meteor, grav glove | 4, 5, 6 after purchase |
| Cycle unlocked tools | Scroll wheel |
| Shop and city map | B and Tab |
| Sprint | Shift |
| Jump or boost | Tap or hold Space |
| Toggle flight | F |
| Fly up or down | Space or C |
| Suppress a boot bounce on landing | Hold C |
| Slow motion | T |
| Release Mayhem | X |
| Rebuild the island | R |
| Pause | Esc or P |
| Mute | M |

On touchscreens, move with the left stick and drag to look. Drag the fire button to keep aiming as you shoot. Hold the up arrow to boost. Tap Fly and move in the direction you are looking. Tap your cash to shop or the map to travel. Pause for slow motion, settings and rebuilding.

## Earn, unlock and travel

Start at $1 per destroyed block. Broken scenery also pays out. Bringing a building down earns a $250 bonus once per rebuild. Spend cash on a spinning saw that cuts a thin plane, a falling meteor or a gravity glove. Hold fire with the glove to pull a wall or a fallen section toward you, then release to throw it.

Increase running and flight speeds, cut cooldowns or raise your earnings. The jetpack adds turbo flight and vertical thrust. The boots lower gravity and rebound on hard landings. Tap either purchase again to turn it off or back on for free.

Travel between Crown City, High Pines, Ironworks, Sunset Beach, Old Town and Starport using the city map. The map shows damaged lots and collapsed buildings. Travel keeps the entire scene intact. Starting a new game, reloading the page or rebuilding restores the island. Cash, upgrades and preferences stay in local storage on the same browser and site.

## The birds

Eleven rooftop nests are scattered across the island. Look left from the starting platform for the pink Flamingo building. Break a nest or bring down the roof beneath it, and the gulls will come after you. Keep moving to shake them off or hit them to scatter the flock. Pecks are harmless. Switching off **Angry gulls** in Settings immediately clears the attack and hides the nests.

## Run locally

Use Node.js 22.12+ or 24, then run these commands from the repository root.

```sh
npm ci
npm test
npm run dev
```

For the static production build, run `npm run build` and serve `dist/`. Use `npm run preview` to try the compiled build. All runtime assets are served locally. No environment variables or third-party API keys are needed.

## Simulation

- `layout.js`, `architecture.js` and `island.js` supply the buildings, waterfront, streets, vegetation and breakable props. `lod.js` builds lightweight façades for distant lots. The detailed collision grid stays available for every building.
- `blocks.js` traces shots through occupied cells. Six-neighbour searches identify disconnected sections. An estimate of the strength and balance of each floor can also trigger a collapse. Rapier simulates rotating rigid bodies with voxel colliders at 60 Hz. Hard impacts can split a section into smaller connected pieces and damage neighbours. The cutting code transforms subsequent hits into the moving grid.
- Structural pieces of at least eight cells stay in the scene until destroyed, lost at sea or reset. Loose debris uses a pool of up to 13,000 instances, a spatial hash for approximate impacts and a height field for settling. These small particles expire or get recycled. The terrain, distant scenery and starting platform are fixed. The physics are tuned for arcade play.
- `world.js` coordinates movement and tools. `rig.js`, `effects.js`, `ordnance.js`, `birds.js` and `duck.js` generate their visuals. `main.js`, `career.js` and `map.js` handle controls, progression and navigation.
- `audio.js` plays two locally bundled banks of 70 cues with varied takes, distance filtering, stereo position, street reflections and compression. [Sound sources and credits](CREDITS.md).
- The title art is a separate illustration. Gameplay uses real-time Three.js geometry. The fonts are Anton, Barlow and Barlow Condensed from Fontsource.

## Verification

`npm test` checks the map, structural connectivity, impact fractures, rotated ray hits, recutting and throwing fallen sections, total demolition, rebuilding, bird encounters, purchases, movement upgrades and local saves.
