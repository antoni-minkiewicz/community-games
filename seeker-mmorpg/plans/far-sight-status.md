# Far sight: where it stands

Most of the far-sight plan ([far-sight.md](far-sight.md)) is built and merged into `map`, but parts of it aren't finished. Stages 6 (the wood shell) and 3 (the edge line) haven't been checked by eye, and stage 7's lights aren't connected yet. The 32 relevant tests pass. After merging, three pictures were taken with the real GPU: from the air the land now opens out to the far land and mountains, and on foot it looks as before.

## What was built

| Stage | State |
|---|---|
| 1. Light the trees | Built. Trees have pale tops at every distance, a new far shape for spruce and fir, stand colours that widen with distance, a darker wood floor and paler open ground. In a thinner-fog test the far wood shows pale tops instead of black spires. |
| 2. Fog for flying | Built. Climbing turns the fog into a thick ground fog plus a thin haze, the 380 m wall only applies on foot, and ridges get paler with distance. A picture on foot is identical before and after. |
| 3. Edge line, smallest size | Built, but the edge line hasn't been checked by eye. `?edge=0` turns it off. |
| 4. Detail where you look | Built. Detail goes by true distance from the eye, chunks ahead of the ship are made first, and far trees are one draw per chunk. Draw calls went from 857 to 499. |
| 5. Real trees to 1.6 km | Built, in two workers. There's a new "how far you see" setting in the video menu: near on phones, far on desktop, or farthest. |
| 6. Woods to 6 km | Built and runs without errors, but not yet checked by eye. |
| 7. Lights, lines, big things | Rivers, roads, the shore and big things are drawn far off. The fire and lamp points (`lights.js`) are written but not connected to the game. |
| 8. Tree shadows | Built. They show on foot too. |

## Still to do

- **Fog by region is backwards.** The land's fog field makes the shore by the start the foggiest place in the playable area, so from the air the start and the bay sit under a fog floor while the pines to the north open up. The code follows the field. Decision needed: should the shore be clear instead? If so, the numbers are at the top of `fog.js`.
- Connect `lights.js` so fires and lamps show as points through the fog.
- Carry stage 1's light over to the far trees. The trees past the near ring still use copies of the old tree colour and rime, so they don't get the new pale tops.
- Check stages 3 and 6 by eye. No picture of either has been looked at yet.
- **Speed is over budget.** Aloft there are 270–385 draw calls against a target of 250, and triangles sometimes go a little over 1.5 million. On "far" a frame takes about 18.6 ms against 9 ms on "near" (Apple M2).
- There's a short freeze on arrival. Filling the shadow texture the first time takes 200–300 ms.

## Future improvements

- Merge near ground into larger pieces and thin out trees past about 1 km, to get under the draw-call budget.
- Spread the first shadow fill over several frames.
- Make the fog floor whiter. Today it's grey, and the fog is wrong where a hill stands between the eye and the point being looked at.
- Soften the shadows: with the sun this low they're long, and from straight above they look like stripes.
- Brighten the picture overall. It's still very dark.
- Ship range is unchanged: you can see 6 km but are still turned back 250 m past the playable area.

## Changes outside the plan

- In `ground-view.html`, the `?far` setting now means how far you see, and past "near" it also draws the horizon.
- Small props past 200 m are now hidden, on "near" too. This is the one change to the near game.

## Where things are

Everything is committed on branch `map`. [far-sight.md](far-sight.md) has a "What is built" section at the end listing the above. The pictures are not committed; they're in each agent's worktree under `.claude/worktrees/*/seeker-mmorpg/tools/out/far-sight/`.
