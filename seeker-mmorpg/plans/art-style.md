# Art style: how the game gets the other Seeker games' look

The rules come from the Seeker Codex skill (https://github.com/TheSeekerGame/seeker-codex,
`SKILL.md`, section 5 "Art", and section 13 "Field notes"). Read it before changing how
anything looks. This page says how this game follows it, and where each piece came from.

## The look, in five parts

1. **Pixels.** The world is drawn at about 300 pixels tall and scaled up by a whole number
   with nearest-neighbor sampling (`src/client/gfx/pixel.js`, from Soundings). If frames
   get slow, the pixels get bigger. `?pixels=420` asks for a finer picture.
2. **Flat facets in the Codex palette.** Every surface is vertex-colored from the palette
   (`gfx/palette.js`) and shaded per face (normals from screen derivatives), with no
   outlines. Light comes from a sky and ground hemisphere, a low sun in two steps, pale rims
   and the fires (`gfx/materials.js`, from Soundings).
3. **Posterized with ordered dithering** (a 4x4 Bayer matrix, 40 levels), the way the Seeker
   does gradients.
4. **Fog that takes the distance, at dusk.** It is a layer with a top (`gfx/fog.js`): thick
   in the valleys, thinning up the climb and gone above the land's fog line (1 000 m,
   plan.json's `climate.fogTop`), so the road to the Watch comes out over a pale sea of it.
   In it, it drifts in slow banks and is total by about 380 m; most of the forest is grey
   layers within 100 m. Above it only a thin haze over kilometres, and far mountain tops
   stand clear of it (`gfx/horizon.js`, GIANTS). The sky's
   horizon is the fog's color, so the land never shows an end. The colors are Low Pass's
   fog belt at dusk, between its twilight and its low day, without its warm glow, so the
   fire and the cold lights (berries, the posts' cores, the visor) are what lead the eye.
5. **One focal color.** Your Seeker is Low Pass's own model (`gfx/seeker.js`): the hooded
   cloak in muted gold `#B9A87B`, darkness inside the cowl and one white glint of visor.
   It is the only yellowish thing in view (which is why Low Pass's gold birches are left
   out), and its material is lit partly from within (`uLift`) so the dusk never muddies
   it. Others wear the same rig in the Codex's neutral figure. It is posed on the 12 fps
   grid: walking, kneeling to pick, a hop. Light is rare and cold (berries, the posts' cores), and the fire is the one warm
   accent.

## The interface

Low Pass's (`style.css`): The Seeker's pixel font, plates with cut corners, key caps, and
the Codex's interface palette, all drawn at one interface pixel `--u`, which is one world
pixel on screen (set by `gfx/pixel.js`), so the text never has a finer pixel than the
world. The cold glow is the only accent. The skill sits at the backpack's head, its way to
the next level shown as ten steps; a new level is one note.

## Scale: small in a tall forest

The game counts in tiles, and the picture counts in meters, as Soundings and Low Pass do.
**One tile is 1.5 m** (`M` in `gfx/scene.js`). A Seeker stands 1.6 m tall, and the speed of
3 tiles a second is 4.5 m/s, between Low Pass's walk (2.6) and run (5.2). Spruces and firs
are Low Pass's own (`gfx/trees.js`), 20 to 35 m tall, with the "walk among" crowns that
start a third of the way up, so trunks stand clear around you and the boughs hang high
overhead. Their trunks are half as thick as Low Pass's, to match what you bump into
(0.41 m). The camera stays under the lowest boughs (5.5 m) and comes in front of trunks.

## No edge to the world

The map's rock tiles (`#`) are now forest you cannot enter. Past the map, the land goes on
for about 570 m as procedural hills and forest: full trees near the clearing and spires
further out, all fading into the fog. The grid's cells grow wider with distance, so this
costs about 60 thousand triangles of land. Walking is still limited to the map; only the
picture goes on.

## Sound

Low Pass's score and air (`src/client/audio/`, copied as they are, without the artifact
voices): a drone, a slow five-voice chord that never repeats, wind, and a long hall. Added
here: footsteps on each stride, and a soft swell when a skill gains experience. It starts
on the first key or touch. `?mute` keeps it silent.
