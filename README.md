# Sinkhole.io

You are a hole in the ground. Drive around a toy city and swallow anything that fits: cones and people first, then benches, cars, buses, houses and finally skyscrapers. Every bite makes you bigger, and a bigger hole can swallow a smaller one whole.

Play: https://zach-shirley.github.io/sinkhole/

## How it plays
- **Round (2:30):** biggest hole at the bell wins. If you get swallowed you respawn small.
- **Endless:** one life. How big can you get?
- **Maps:** City (downtown skyscrapers) and Harbour (old town, market square, warehouses, boatyards, container docks with cranes, dry-docked cargo ships, a ferry terminal and a lighthouse on the quay).
- **Easy / Normal / Hard:** 18 / 26 / 36 rival holes (bots), with sharper bots and more road crews as it gets harder.
- **Road crews (the twist):** the city dispatches orange repair trucks along the streets after whoever is in 1st place. A truck patches the first hole it rolls over and shrinks it by a fifth. Lead one over a rival and they get patched instead.
- **Dash:** a burst of speed that costs a sliver of your size.
- **Rim styles:** 16 hole rims, most unlocked by the 24 awards.

Controls: drag anywhere (touch), point with the mouse or WASD/arrows (desktop). Space/Shift/right-click to dash, P/Esc to pause, M to mute.

## Tech
Plain ES modules, no build step. Three.js (vendored in `js/vendor/`) renders the city with instancing; holes are real cut-outs (the ground is stencil-masked over each hole, so swallowed things fall into a pit). `js/sim.js` is pure logic and also runs in node for balance simulations.

All rights reserved; source is public to read.
