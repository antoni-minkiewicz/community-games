# Biomes: more than one kind of place on a planet

Status: proposal, 2026-12-30. Nothing here is built. Follows `docs/metagame/foundation.md` and the planet types spec. **(D)** marks a decision made here.

## What is wrong today
Measured on 80 living planets, 500 points each:

| | Median | Middle half of planets |
|---|---|---|
| Share of the land where a tree species may grow | 88% | 61 to 96% |
| Share of the land where the grass may grow | 84% | 49 to 97% |
| Plants shared by two random places | 76% | 69 to 81% |

Why, in the code:
- A planet has 2 or 3 common tree species and one main grass (`ecology.js`). Both are made for the whole planet.
- A plant asks only for moisture and height (`niche.wet`, `niche.high`). The bands are wide.
- **Nothing is warm or cold by place.** `world.heat` is one number for the whole planet. Only the white poles know where they are.
- Patches are 120 to 520 m wide, and each species has its own. So every place is the same mix, a little thicker or thinner.
- The ground has two colours that blend by height, everywhere alike.

So plants are scattered over a planet, but they do not make *places*.

## The idea
**First decide what kind of place this is. Then let the place decide everything in it.**
A planet gets four to six biomes. Regions are 3 to 6 km across, on planets that are half as large again as today. One plant rules it, and something common elsewhere is missing. Ground, plants, animals, light and sound change together.

Three rules:
1. **One ruler.** One plant makes up most of what stands there. A wood of one tree is a place. A mixture of six is wallpaper.
2. **Something is missing.** A meadow is strong because it has no trees.
3. **It has a reason.** Wet lowland, dry side of a range, cold height. A player should be able to guess what lies behind the hill.

## How far apart
**Bigger distances were asked for. But a region that is only large is a uniform planet again.** So there are three sizes:

| | Across | On foot, running | Hoverbike |
|---|---|---|---|
| Region | 3 to 6 km | 7 to 15 min | 2 to 5 min |
| Pocket of a neighbouring biome inside it | 150 to 500 m | under 1 min to cross | |
| The odd biome | 400 to 900 m | 1 to 2 min | |

- One walks long enough to feel *in* a place, and still meets something else every few minutes.
- The next region should be seen before it is reached: a different colour on the far hill.
- From a random landing the nearest border is about 1 km off. No landing is more than 3 km from one.
- Speeds are today's: 6.8 m a second running, about 20 to 30 on the bike.

## How a point finds its biome
Every point must be able to work this out by itself, the same in every worker.

1. **Warmth**, new: `heat of the planet - 0.9 x closeness to the pole - height + slow noise`. The pole is `world.axis`, as for the white caps.
2. **Moisture**, exists as `o.moist`. New: a **rain shadow**. The range noise is asked once more, 2.5 km up the wind. A range there makes this side dry and the other wet.
3. **The table.** Warmth and moisture are two axes. Each biome of the planet has a spot on them, and the nearest one wins.
4. **The odd one (D).** One biome ignores climate: a slow noise puts it in a few spots, 2 to 4% of the land. It is the place one tells others about.
5. **Borders** wander, by adding a little noise before the table is asked. Most are 40 to 120 m wide, and the two rulers mix there. Tree lines, shores and burnt edges are sharp.

The result of `sample()` gets three plain fields: `o.bio`, `o.bio2` (the neighbour) and `o.edge` (0 in the middle, 1 on the border). All change slowly, so `washes()` can work them out at every fourth point, as it does for moisture.

## The biomes of living planets
Twelve kinds. A planet gets four or five that fit its climate, and one odd one. The planet's own plants fill the roles, so two Tall Woods on two planets look different but both read as a tall wood.

| Biome | Climate | Rules | Missing | What one feels |
|---|---|---|---|---|
| Tall wood | mild, moist | the first tree, tall and close | grass | dim, high, quiet, light in shafts |
| Glades | mild, middling | trees in small groups | thick wood | easy walking, always a next clearing |
| Grass sea | mild, dry | one grass to the hip | every tree | wind draws waves to the horizon, herds |
| Fen | low, wet | reeds, still pools | firm straight paths | mist, one goes round and round |
| Moss country | cool, wet | moss over every stone | flowers | soft, silent, green light |
| Thorn country | hot, dry | low round bushes far apart | shade | hard light, many small animals |
| Giant grove | warm, wet | giants, far apart | small trees | one feels small |
| Bloom | mild, on slopes | one flower, one colour | anything taller than a knee | seen from far off as a stain on a hill |
| Heath | cool, dry, high | low plants of the second colour | trees | long views, landmarks stand out |
| Snow wood | cold | the second tree, dark and narrow | undergrowth | tracks, no echo |
| Burnt wood (odd) | any | black trunks, new shoots | leaves | something happened here |
| Lantern wood (odd) | any | mushrooms and plants that glow | grass | by day odd, by night the reason to come |

## Inside a biome it is not even either
- **Age (D).** A slow noise says how old a stand is: young and thick, grown, old with gaps and fallen trunks.
- **Spacing.** Rulers keep a distance from each other. Smaller plants gather under or away from them. Today every plant is placed alone.
- **Water leads.** In dry biomes trees stand in the hollows, so a line of green shows where it is wet.
- **Density has range.** From nothing to very thick, not always the middle.
- **Paths.** Where animals herd, a thin line without grass. It goes somewhere.

## Regions of the other planet types
Dead worlds need this too, or they are uniform dust. No plants are needed: ground, landform and light make the place. Each type gets two or three regions beside its main one.

| Type | Regions |
|---|---|
| Tally | ruled plain; worn plain, where craters rubbed the lines out; the unruled hills |
| Quarry | pit country; the untouched land; the yard, with cut blocks in rows |
| Husk | plates; the shatter belt, all rifts; a smooth cap that never cracked |
| Dustsea | open dust; the archipelago; a shore where dust runs over cliffs |
| Lodestone | hanging stones; combed iron hills; a bare field where all has fallen |
| Geode | shut domes; open bowls; a plain of crystal splinters |
| Stillwood | standing forest; the fallen forest; stumps and ash |
| Saltern | terraces; dry white flats; the dead shore |
| Blackwell | dune sea; pool basins; gravel with bones; a dry river with thorns |
| Underglass | clear ice; ridges; open water; blue ice caves' roofs |
| Leeward | long hills; standing stones; the calm behind the ranges, the only place with low trees |
| Strikeglass | black swells; rod groves; scar fields |
| Kiln | crust; seams; ash dunes; cooled hollow hills |
| Lowtide | table tops; ridges between them; the fog floor |
| Halfway | the living half has biomes, the counted half those of Tally |

## What changes, by file
| File | Change |
|---|---|
| `planet/biomes.js` (new) | the table of biomes, `biomesOf(world) -> list`, `biomeAt(...)`. Pure |
| `planet/terrain.js` | warmth and rain shadow in `slows()` and `washes()`; the three fields in `sample()` |
| `essence/ecology.js` | each plant gets `bio: { id: how much }`. Today's plants keep their ids and order. New ones are added after them with draws of their own |
| `planet/build.js scatter` | ask for the biome before all else, and leave early if the plant does not belong. Then age and spacing |
| `planet/build.js _color`, `planet/ground.js` | ground colours by biome: two shades each, from the planet's palette |
| `life/herd.js`, `audio/outside.js`, `gfx/air.js` | who lives here, what one hears, a little mist or clarity. All fade over the border |
| `planet/mapper.js`, `space/bodymap.js` | biomes as colours, so they show on the map and from orbit |

## Cost
- One more slow noise for warmth and one for the rain shadow. Limit: 0.4 microseconds more for each point; a point costs 1.4 to 2.7 today.
- Placing plants should get **cheaper**: most candidates are refused before the full ground is asked.
- More species exist on a planet, but at most two biomes meet at one spot. Limit: no more plant draw calls in view than today, measured at 50 borders.
- Ground stays one material.

## What stays safe
- **Planets landed on do not change.** Biomes come with `world.gen`. A Remnant of generation 0 is today's planet, line for line.
- **They should come with release 1 (D).** A green planet somebody lands on before that stays uniform for good.
- Every plant of today's list keeps a biome with at least 8% of the land. So whatever a buried case or a level needs still grows there. Planet 8000 and its ember flower are tested by name.
- Wood, fibre and plants can be found within 1.5 km of any landing on a living planet. The pockets see to that, also in a grass sea.

## Tests
- Two random places share at most 35% of their plants (76% today). No tree may grow on more than 40% of the land (88% today).
- From 200 random hilltops, two biomes or more are in sight in 7 of 10. Pockets count.
- From 200 random landings, a border lies within 3 km, and within 1.2 km for half of them.
- Every biome of a planet holds at least 5% of the land, the odd one 1 to 4%.
- The same point gives the same biome in every worker and at every level of detail.
- `endless.test` passes with its old sums.
- Pictures: each biome of six planets, small and in grey. If two on the same planet cannot be told apart, one goes back.

## Build order
1. Warmth, rain shadow and the table, shown only as colours on the map. This is where the shapes are tuned.
2. Ground colours by biome.
3. Rulers and missing plants. This is the step that ends the uniform look.
4. Age, spacing, water lines.
5. Animals, sound and air by biome.
6. Regions of Tally, Blackwell, Stillwood and Underglass, then of each later type with its release.

## The first planet
Decided: old journeys keep today's planet. New journeys begin on a new version of it, larger and with biomes. How that is chosen and tested is in the planet types spec, "The new first planet".
