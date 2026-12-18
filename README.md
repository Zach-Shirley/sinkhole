# Sinkhole.io

You are a hole in the ground. Drive around a toy city and swallow anything that fits: cones and people first, then benches, cars, buses, houses and finally skyscrapers. Every bite makes you bigger, and a bigger hole can swallow a smaller one whole.

Play: https://zach-shirley.github.io/sinkhole/

## How it plays
- **Round (2:30):** biggest hole at the bell wins. If you get swallowed you respawn small.
- **Rush:** a 1:30 round where food regrows fast and quick chains of swallows (each within a second of the last) multiply what every hole gains, up to ×2 at a 31-swallow chain. A meter under the timer shows your multiplier and how long until the chain breaks.
- **Endless:** one life. How big can you get? There is no size cap: grow past 200 m, and the hole that touches all four edges of the map at once swallows the town and wins.
- **Teams:** three colour teams (five, six or eight a side by difficulty) in a 2:30 round. Teammates can't swallow each other and bots ignore their own side; every bite banks points for your team, and the team with the most points at the bell wins.
- **Daily:** one 2:30 round on today's seeded city, harbour, funfair, airport or ski town. Everyone gets the same layout, the same rivals and the same condition of the day (rush hour, roadworks, big rivals, packed, or a clear day). Keeps today's best and a day streak.
- **Maps:** City (downtown skyscrapers), Funfair (game stalls, teacups, carousels, drop towers, roller coasters, Ferris wheels and a fairy-tale castle) and Harbour (old town, market square, warehouses, boatyards, container docks with cranes, dry-docked cargo ships, a ferry terminal and a lighthouse on the quay) and Airport (suitcases, baggage carts and tugs, fuel trucks, helicopters, business jets, hangars, a control tower, terminals, airliners at the gates and two taxiing down the runway) and Ski Town (skiers traversing the pistes, sleds, snowmen, snowmobiles, piste groomers, snowy pines, chalets, an ice rink, lift stations with gondola cabins, ski lodges and a ski jump on the mountain).
- **Easy / Normal / Hard:** 16 / 20 / 36 rival holes (bots), with sharper bots and more road crews as it gets harder.
- **Road crews (the twist):** the city dispatches orange repair trucks along the streets after whoever is in 1st place. A truck patches the first hole it rolls over and shrinks it by a fifth. Lead one over a rival and they get patched instead.
- **Dash:** a burst of speed that costs a sliver of your size.
- **Rim styles:** 24 hole rims, most unlocked by the 37 awards.

Controls: drag anywhere (touch), point with the mouse or WASD/arrows (desktop). Space/Shift/right-click to dash, P/Esc to pause, M to mute.

## Tech
Plain ES modules, no build step. Three.js (vendored in `js/vendor/`) renders the city with instancing; holes are real cut-outs (the ground is stencil-masked over each hole, so swallowed things fall into a pit). `js/sim.js` is pure logic and also runs in node for balance simulations.

All rights reserved; source is public to read.

The camera never hides your hole: anything between it and your hole dissolves (a screen-door cutaway in the object shader), and the camera rises above any tall building it would otherwise sit inside.
