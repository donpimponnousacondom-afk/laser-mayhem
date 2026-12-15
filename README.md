# Laser Mayhem

[Play Laser Mayhem](https://laser-mayhem.vercel.app/)

An original first-person destruction sandbox for WebGL 2 browsers. The island has 15 buildings and 70,339 structural blocks. There is no timer, health bar or ammo limit.

## First run

Start on the floating pad with Crown Plaza in the crosshair. Hold the laser still for a second to widen the cut, or sweep it across a storey. Try slow motion just as the upper floors start to tilt. Walk off the pad to reach the street. There is no fall damage.

The black hole gathers nearby pieces and flings them outward. Each 2,500 broken building blocks fills the Mayhem meter. Aim somewhere with an expensive skyline and let the ducks loose.

| Action | Desktop |
| --- | --- |
| Move and look | WASD or arrow keys and mouse |
| Fire and zoom | Hold left and right mouse buttons respectively |
| Select laser, RPG or black hole | 1, 2, 3 or scroll wheel |
| Sprint | Shift |
| Jump or boost | Tap or hold Space |
| Toggle flight | F |
| Fly up or down | Space or C |
| Slow motion | T |
| Release Mayhem | X |
| Rebuild the island | R |
| Pause | Esc or P |
| Mute | M |

On touchscreens, move with the left stick and drag to look. Drag the fire button to keep aiming as you shoot. Hold the up arrow to boost. Tap Fly and move in the direction you are looking. Access slow motion, graphics controls and rebuilding through pause.

## Run locally

Use Node.js 22.12+ or 24, then run these commands from the repository root.

```sh
npm ci
npm test
npm run dev
```

For the static production build, run `npm run build` and serve `dist/`. Use `npm run preview` to try the compiled build. All runtime assets are served locally. No environment variables or third-party API keys are needed. The game stores preferences in local storage.

## Simulation

- `architecture.js` defines each building, including lobbies, columns, furniture, floors, glass and rooftop details. `island.js` supplies the waterfront, streets, vegetation and breakable props.
- `blocks.js` stores occupied cells and emits visible faces. Shots trace through this same grid. Six-neighbour searches identify disconnected sections, and uneven support can make a storey fail. Sections tumble under gravity until a collision breaks them into smaller pieces and damages nearby blocks.
- Debris uses a pool of up to 13,000 instances, a spatial hash for approximate impacts, and a height field for settling. Old pieces expire or get recycled. These arcade physics favour responsive chain reactions over structural engineering accuracy. The terrain, distant scenery and starting platform are fixed.
- `world.js` coordinates movement, the three tools and duck rain. `rig.js`, `effects.js` and `duck.js` generate their 3D visuals. `main.js` handles keyboard, mouse, touch and menus.
- `audio.js` plays a locally bundled bank of 39 cues. It varies takes, pitch, low-pass filtering, distance and stereo position, limits simultaneous voices, and applies short street reflections and master compression. [Sound sources and credits](CREDITS.md).
- The title art is a separate illustration. Gameplay uses real-time Three.js geometry. The fonts are Anton, Barlow and Barlow Condensed from Fontsource.

## Verification

`npm test` checks block bounds and connectivity, ray travel through holes, rotating collapses, impact fragmentation, debris removal, resets and complete demolition of every building. To check interactions in a browser, try a sustained shot, fire while zoomed, trigger Mayhem, then rebuild and confirm both counters return to zero.

