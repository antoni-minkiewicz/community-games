# The first strip: from the sea to the pass

Status: a spec for review, written on 2026-12-11. Nothing built, nothing measured. It
narrows [land.md](land.md) to the first part we build. Where the two disagree, this file
is the newer one. Names of people, creatures and plants here are proposals until approved.

## What this is

About a tenth of the land, built as one long strip and not as a square around the start.
You begin in fog by the water with pale mountains over you, walk towards them for half an
hour, and come out above a white sea of fog with the whole land below.

The spec has three parts, built by different hands:

| Part | Who builds it | What this file gives them |
| --- | --- | --- |
| The land: ground, water, roads, places | This branch (`map`) | Everything below up to "The cast" |
| The cast: people, creatures, spirits | Another system, with stage-2, which owns `npcs.json` | A table per region, and the marks to stand them on |
| The growth: trees and plants | The land places them. Another system makes how each kind looks | A table per region, with sizes |

## Decided with the user

- The strip, with the things left out below.
- The cast and growth are written as prose tables. The other system turns them into
  content and models.
- The land decides where each plant stands, by rule. The other system only makes the look.
- Danger rises with the land. The road is always the safer way.
- Almost empty: about 14 people on the whole strip. Spirits and creatures carry the world.

## The strip

2 000 tiles wide and 6 000 long (3 km by 9 km), south to north. Three regions of about
2 000 x 2 000 each. A Seeker walks 3 tiles a second, so the straight line is 33 minutes
and the road is more.

| | Region | From the start, by road | What is there |
| --- | --- | --- | --- |
| 1 | The warm shore | 0 to 12 minutes | The settlement on its bay, the wreck, Ferry, the river mouth, fog pines |
| 2 | The hot ground | 12 to 28 minutes | The river valley, the scar beside it with hull pieces, the burn, Kiln at the head of the valley |
| 3 | The climb | 28 to 45 minutes | The tree line, scree, the top of the fog, snow, the Watch in the pass |

Changed from land.md: Kiln was three to four minutes from the start. It is now about
twenty, at the top of region 2, so that there is a town to walk to. Ferry stays two to
three minutes away.

**The edges.** South is the sea. East and west the fog thickens over about 200 tiles until
a line tells you to turn back. North, the Watch's far gate is shut. Everything past the
edges is seen and not walked.

**The whole land still exists** as a coarse shape (stage A of land.md). The horizon is
drawn from it. Only the strip has tiles.

## What is built, in order

1. **The shape of the whole land and the atlas page.** As stage A. We pick the seed here.
   The strip's place on the land is drawn on the atlas.
2. **The new start with the horizon behind it.** As stage B: the settlement as a stamp
   with named marks, a 512 x 512 window, the far mesh. The first thing you can play.
3. **Chunks on demand, limited to the strip.** `src/sim/map.js` keeps chunks made near
   movers and drops the least recently used. `scene.js` draws by chunk with real height.
   Tiles are never held whole: by the earlier reading of the map code the strip would be
   about 170 MB in memory if they were.
4. **Roads, the scar, Ferry, Kiln, the Watch, cairns in the fog.** Then the growth table,
   and the marks and ranges the cast stands on.

Needs, as in land.md: the marks agreed with stage-2 before step 2, and opening-gameplay's
`scene.js` work merged before step 3.

## Left out for now

- Roads made by simulated traffic. Roads are the cheapest path between about a dozen
  places pinned by hand, with the rules for slope and joining kept.
- The old machine roads. Only the scar and the hull pieces go in.
- Grown towns. Ferry, Kiln and the Watch are hand-drawn stamps. Villages are clusters of
  huts, and on this strip they are abandoned.
- The walk test, the map screen and boats. Ferry's boat is drawn up on the quay.
- Long-distance way-finding. Creatures and people stay near where they live.

## Places and marks

The land pins these places and gives each named marks. Content refers to a mark by name
and never to numbers. A stamp may add more marks; these are the ones promised.

| Place | Region | What it is | Marks |
| --- | --- | --- | --- |
| The settlement | 1 | Five people on a bay, beside the wreck. As now, moved to the water | `start.olun` `start.ise` `start.maro` `start.fen` `start.tam` `start.landing` `start.fire` |
| The wreck | 1 | The last hull piece, where the scar ends in the bay | `wreck.door` `wreck.heart` |
| Ferry | 1 | A quay at the river mouth. Most houses shut | `ferry.quay` `ferry.nets` `ferry.fire` |
| The ford | 1 | Where the road crosses the river. A cairn | `ford.cairn` |
| The empty village | 1 to 2 | Huts with no one in them, on the fog road | `village.well` |
| The fog road | 1 to 2 | Cairns, each in sight of the next | `fogroad.hut` |
| The hull field | 2 | Three hull pieces along the scar, the largest 150 m | `hull.camp` `hull.heart` |
| The burn | 2 | Young birch and black stumps either side of the scar | none |
| Kiln | 2 | Furnaces on hot ground. One still lit | `kiln.gate` `kiln.furnace` `kiln.yard` `kiln.stone` |
| The last hut | 3 | The highest roof below the snow | `hut.door` |
| The fog top | 3 | Where the road comes out above the fog. The view | `fogtop.cairn` |
| The Watch | 3 | One street inside a wall, in the pass, with a beacon | `watch.gate` `watch.beacon` `watch.far` |

Camps (a fire, a rest, where you wake) stand at `start.fire`, `ferry.fire`, `fogroad.hut`,
`hull.camp`, `kiln.yard`, `hut.door` and `watch.gate`: one every five to eight minutes.

## The cast

A brief for the system that builds NPCs. The land gives the marks and the ranges. Looks,
numbers, talk and drops are the builder's and stage-2's.

### How they are placed

- **People and spirits stand at marks.** One row each in the tables below.
- **Creatures live in ranges.** A range says: this kind, on this ground, in this region,
  about so many per 100 x 100 tiles, no nearer the road than so far. The land works out
  each creature's home from the range and the chunk's number, so every chunk comes back
  with the same homes. This replaces the list of numbered spawns, which cannot cover twelve
  million tiles. *It changes what stage-2 owns and needs agreeing.*
- **Nothing is simulated in chunks nobody is near.** A creature exists while its home
  chunk is loaded.

Strength is given against what exists now: a marten (weak, does not attack first) and a
thornback (attacks first within 5 tiles).

### People: 14

| Mark | Name | Trade | Look | Moves | What they tell you |
| --- | --- | --- | --- | --- | --- |
| `start.olun` | Olun | Keeper | keeper (exists) | Stands | As now |
| `start.ise` | Ise | Warden | warden (exists) | Wanders 2 | As now |
| `start.maro` | Maro | Surveyor | surveyor (exists) | Wanders 3 | As now. Points at the mountains and the pass |
| `start.fen` | Fen | Storeman | hand (exists) | Wanders 6 | As now |
| `start.tam` | Tam | Hand | hand (exists) | Wanders 5 | As now |
| `ferry.quay` | Oda | Ferry keeper | new: oilskin, a coil of rope | Stands | The boat does not sail. Follow the river to Kiln |
| `ferry.nets` | Hale | Net mender | new: old, seated | Stands | Who left Ferry and why. Keep to the cairns in the fog |
| `fogroad.hut` | Sorrel | Cairn keeper | new: a pole and a lamp | Wanders 8 | Step off the line of cairns and you are on your own |
| `hull.camp` | Dov | Salvager | new: hull plate on the back | Wanders 4 | The pieces get larger towards the sea. Something still has power in there |
| `kiln.furnace` | Bren | Furnace keeper | new: leather apron, soot | Stands | Why one furnace is kept lit |
| `kiln.yard` | Marl | Potter | new: clay to the elbows | Wanders 3 | Trades. The road to the pass, and what is on it |
| `kiln.stone` | Ine | Cantor | new: plain robe, bare head | Stands | The spirit in the furnace. How to behave near one |
| `hut.door` | Ketil | Herder | new: heavy coat, a staff | Wanders 5 | The fog has a top. Go up in daylight |
| `watch.beacon` | Aun | Watchman | new: long coat, a horn | Stands | Keeps the beacon. The far gate is shut, and why |

Nine new looks. Nobody else lives on the strip. Houses in Ferry, Kiln and the Watch are
mostly shut, and the village is empty.

### Spirits

Small spirits live in what still has power. On this strip that is the hull pieces and
Kiln's furnace. They do not fight and cannot be fought.

| Where | What | Look | Does |
| --- | --- | --- | --- |
| `wreck.heart` | The spirit of the wreck | A small steady light behind a panel | Speaks a few words. The first one a new player meets |
| `hull.heart` | The spirit of the largest hull piece | The same light, dimmer, slower | Speaks if you reach it. Off the road, past thornbacks |
| `kiln.furnace` | The spirit of the furnace | A shape in the fire | Does not speak. Ine speaks for it |
| `watch.beacon` | The spirit of the beacon | A light that turns | Silent. Seen from far below as a glow |
| Range: within 30 tiles of any hull piece, 3 per piece | Motes | Points of light that drift and go out | Nothing. They show where power is |

### Creatures

| Kind | Region | Ground | How many per 100 x 100 | From the road | Strength | Look |
| --- | --- | --- | --- | --- | --- | --- |
| Hare | 1, 2 | Moss, open pine | 2 | Any | Harmless, runs | exists |
| Crab | 1 | Shore, tidal flat | 3 | Any | Harmless | new: hand-sized, pale |
| Heron | 1 | River edge, marsh | 1 | Over 20 tiles | Harmless, flies up when near | new: tall, grey, still |
| Marten | 1 | Fog pines | 2 | Over 15 tiles | As now | exists |
| Thornback | 2 | The burn, around hull pieces | 2 | Over 25 tiles | As now | exists |
| Adder | 2 | Bare hot ground, warm rock | 1 | Over 10 tiles | Weaker than a marten, attacks first within 2 tiles, hard to see | new: short, ash grey |
| Boar | 2 | Birch, valley floor | 1 | Over 30 tiles | Between marten and thornback. Attacks if you come close | new: lean, bristled |
| Ram | 3 | Scree, above the trees | 1 | Over 15 tiles | Stronger than a thornback. Leaves you alone unless struck | new: heavy horns, shaggy |
| Wolf | 3 | Snow line and above, in pairs | 1 pair per 300 x 300 | Over 40 tiles | Twice a thornback each, attacks first within 8 tiles | new: pale, long-legged |

Six new looks. The road itself has nothing that attacks first in regions 1 and 2. In
region 3 the wolves' distance keeps the road clear in fog, and a player who leaves it
above the snow line needs strength or company.

## The growth

A brief for the system that makes how plants look. The land places every one by rule from
warmth, wet, slope, salt and fog, with dice from the chunk's number. The builder makes one
model per kind at the stated size. "Blocks" means you cannot walk through it.

| Kind | Region | Height | Grows where | How thick | Blocks | Look |
| --- | --- | --- | --- | --- | --- | --- |
| Fog pine | 1, low 2 | 25 to 35 m | Sheltered wet ground in fog | Dense in valleys, 1 tile in 6. Thin on ridges | Yes | The pine there is now, taller, bare trunk below, dark crown |
| Shore pine | 1 | 12 to 18 m | Within 60 tiles of the sea | 1 tile in 20 | Yes | Leans north, away from the sea wind. Crown on one side |
| Reed | 1 | 2 m | River edge, marsh, still water | Solid bands 2 to 5 tiles wide | No | Pale stalks. Hides a heron |
| Shrub | 1, 2 | 1 m | Edges of pine wood, clearings | 1 tile in 60 | Yes | As now. Gathered for berries |
| Moss | 1 | Ground | Under pines, north faces | Ground cover | No | A ground colour, as now |
| Kelp | 1 | Ground | Tidal flat, the high-water line | Lines along the shore | No | Dark ribbons on pale sand |
| Birch | 2 | 6 to 10 m | The burn: 150 tiles either side of the scar | 1 tile in 10 | Yes | Thin white trunks, small pale crown. Young |
| Black stump | 2 | 2 to 4 m | The burn | 1 tile in 15 | Yes | A burnt pine trunk, snapped |
| Standing dead pine | 2 | 20 to 30 m | The edge of the burn, 150 to 220 tiles from the scar | 1 tile in 25 | Yes | A fog pine with no needles, grey |
| Fern | 2 | 1 m | Warm wet ground near vents and pools | Patches of 10 to 30 tiles | No | Bright green, the one strong colour on the strip |
| Lichen | 2, 3 | Ground | Warm rock, scree | Ground cover in patches | No | Rust and pale yellow on stone |
| Nothing | 2 | | Bare hot ground around Kiln and the vents | | | Cracked ground and steam. No growth is the look |
| Low pine | 3 | 3 to 8 m | From the tree line down 300 tiles | Thins from 1 tile in 15 to single trees | Yes | Short, bent, wind-shaped |
| Juniper | 3 | 1 m | Scree and ledges above the trees | 1 tile in 40 | Yes | A dark low mound |
| Heather | 3 | Ground | Open slopes between the trees and the snow | Ground cover | No | Dull purple-brown |
| Cushion moss | 3 | Ground | Bare warm patches in the snow | Small rings around vents | No | Round green cushions on black rock in white snow |

Sixteen rows: eleven new models, two new ground colours, two that exist already, and bare ground.
Above the snow line nothing grows except on warm patches.

Stage-1 adds things to gather as one line each in this table. Shrub is the only one now.
Reed, kelp, fern and juniper are the likely next ones, and that is stage-1's to say.

## What each side hands over

| From | To | What |
| --- | --- | --- |
| The land | The cast builder, stage-2 | `marks.json` with every mark above. The ranges, as creature homes in each chunk |
| The land | The plant builder | The name and footprint of each plant kind, in `legend.json` |
| The cast builder | The game | A kind in `npcs.json` and a look for each row in the cast tables |
| The plant builder | The game | A model for each new kind, at the stated height |

Until a look or a model exists, the land draws a plain stand-in of the right size, so no
part waits on another.

## Tests

- The same seed gives the same chunk, with the same plants and the same creature homes.
  A fixed hash over a few hundred sample chunks, as in land.md.
- Every mark in this file exists and can be walked to from `start.landing`.
- No creature that attacks first has a home nearer the road than its row says.
- Chunks are dropped when nobody is near: memory stays level on a walk from the bay to
  the pass.
- The strip's edges cannot be walked through.

## More to choose from

Added on 2026-12-11 at the user's request: more small places, people, spirits, creatures,
growth and old things. **None of this is in the plan yet.** Each row is an offer. Strike
what you do not want, and what is left moves into the tables above with its marks.

Taking every person here brings the strip from 14 people to 34. That is no longer "almost
empty", so that line under "Decided with the user" would change. Most of the new people live alone or in
twos, away from the towns, which keeps the towns shut and quiet.

### Small places

| Place | Region | What it is | Who is there |
| --- | --- | --- | --- |
| The salt pans | 1 | Clay pans on the tidal flat and one boiling house with a low roof. White heaps under reed mats | Tove and Pell |
| The lamp | 1 | A stone tower on the far point of the bay. The light in it is older than the tower. Seen from the landing in fog as a slow pulse | Orm |
| The drowned road | 1 | The old straight road on the flats, from land.md. Walkable at low tide, 400 tiles out to a stump of a tower | Nobody. Crabs, the arm |
| The eel weir | 1 | Stakes and baskets across a side channel below the ford. A hut on stilts | Wade |
| The bell | 1 to 2 | A bell on a timber frame, half way along the fog road. Rung in thick fog, so it is heard before any cairn is seen | Ash |
| The orchard | 1 to 2 | Behind the empty village. Apple trees gone wild, a wall fallen in. The only fruit on the strip | Nobody |
| The rib | 2 | A house built under one curved hull plate, off the scar. Smoke comes out of a rivet hole | Edda and Bo |
| The charcoal camp | 2 | Three earth mounds that smoke, at the edge of the burn among the standing dead pines. A lean-to | Garn and Siv |
| The bath | 2 | A hot pool with cut stone steps and a changing hut, below Kiln. Old, and kept clean | Yarrow |
| The clay pit | 2 | A cut in the river bank with a sledge track up to Kiln | Holt |
| The toll | 2 | A hut and a bar across the road where the valley narrows. The bar has been up for years | Cade |
| The shelter | 3 | Three walls and a roof against the wind, on the climb. Names scratched in every stone | Wren |
| The summer huts | 3 | Six low stone huts above the tree line, for herders. Empty: only Ketil still goes up | Nobody. Goats in summer |
| The quarry | 3 | Where the Watch's wall was cut. Half-freed blocks, a broken crane, snow in the cut | Nobody. Rams, the echo |
| The cell | 3 | A room cut in the rock, far off the road, facing away from everything | The one in the cell |
| The open house | 3 | The one door in the Watch that is not shut. Soup, a bench, a bed | Mirren |

Camps could move to the bell, the bath and the shelter, which are better places to wake
than a bare mark.

### People: 19 more, and one on the road

| Where | Name | Trade | Look | What they are for |
| --- | --- | --- | --- | --- |
| The salt pans | Tove | Salt boiler | Bare arms, a rake, salt to the knees | Trades salt. Knows the tides, and when the drowned road is dry |
| The salt pans | Pell | Her child | Small, a sack over one shoulder | Combs the tide line. Shows you one find a day and will not sell the best one |
| The lamp | Orm | Lamp keeper | Thin, a rag and an oil can | Cleans a light he did not make and cannot put out. Will not say the word spirit |
| The eel weir | Wade | Eel catcher | Waders, a basket on the back | Food. Says what came down the river this year that should not have |
| The bell | Ash | Bell ringer | Hooded, hard of hearing | Rings in fog. Asks who you passed on the road, since nobody tells him |
| The graves on the headland | Una | Grave keeper | Grey shawl, a small chisel | Keeps the markers upright. Reads you one name if you ask, a different one each time |
| The rib | Edda | Smith | Short, a hammer, burn scars | Works hull plate cold, because it will not heat. Mends what you carry |
| The rib | Bo | Her brother | Tall, never looks at you | Sits with an ear to the plate. Says the house hums differently before weather |
| The charcoal camp | Garn | Charcoal burner | Black to the eyes | One of the two is always awake. Garn has the days |
| The charcoal camp | Siv | Charcoal burner | The same, a lantern | Siv has the nights. Their talk differs by the hour you come |
| The bath | Yarrow | Bath keeper | Old, sleeves rolled, a wooden pail | Tells you to sit down. The water mends you slowly |
| The clay pit | Holt | Digger | Broad, a spade, clay grey | Finds things in the bank and puts them on a shelf. Does not know what they are |
| The toll | Cade | Toll keeper | A stool, a ledger, a blanket | Takes no toll. Counts who goes up and who comes down, and tells you both numbers |
| `kiln.gate` | Rook | Examiner | Clean dark coat, a case of instruments | The office that checks no machine has begun to think. Asks what the wreck said to you |
| `kiln.yard` | Nell | A child | Soot on the nose | Feeds the furnace crusts when Bren is not looking. Has a name for it |
| The shelter | Wren | Pilgrim | A stick, a bound knee | On the way to the pass, stopped here a year by the knee. Asks you to carry something up |
| The cell | None | Hermit | Seen as a back and a blanket | Does not speak. A bowl stands outside. Leave food and something is in it next time |
| The open house | Mirren | Cook | Apron, a ladle | Feeds anyone who reaches the Watch. Knows who did not come back down |
| `watch.far` | Hob | Gate keeper | A ring of keys, one of them large | Holds the key to the far gate and has never turned it |

Two that cost more than a look, since both need to walk a road and the spec leaves
long-distance walking out:

| Where | Name | Trade | What they are for |
| --- | --- | --- | --- |
| The road, Ferry to Kiln and back | Esk | Carrier | A pack frame taller than the head. The only person you ever meet between places. Carries salt up and pots down |
| The road, one place a day | Rook | Examiner | The same Rook as above, but met in a different place each day, so nobody knows when the examination comes |

### Spirits

classes.md asks for eight spots where a class's spirit lives: the fog line, the fog
pines, the shore, the headland with its markers, the rocks, the steam vents, and the
wreck's sickbay and gun deck. The places table above pins none of the six outdoor ones.
They belong in the settlement's stamp as marks whatever else is chosen here.

| Where | What | Look | Does |
| --- | --- | --- | --- |
| The lamp | The spirit of the lamp | A slow white pulse | Turns to face whoever lands on the bay. Orm says it is the mechanism |
| `village.well` | The spirit of the well | Nothing. Dark water | Drop something in and it answers, a long time later, when you have walked on |
| Each cairn on the fog road | Cairn lights | A small light on top of the stones, in thick fog only | Shows the next cairn. Not there on a clear day |
| The quarry | The echo | Nothing | Says back a line somebody said here earlier, in their words. Needs chat lines kept for a day |
| One fog pine, 50 m, off the road | The old pine | Cloth strips tied to the low branches | Nothing you can see. Hares do not run from you under it |
| Tide pools on the flats | Pool spirits | A glint that moves against the ripples | Scatter when you step close, come back if you stand still |
| The rib | The spirit of the plate | The hum Bo listens to | Changes note before fog comes in thick. A weather sign you can learn |
| Warm patches above the snow line | Snow lights | Motes, but blue | Show warm ground under snow, where you do not freeze |
| The counter (see old things) | The one that counts | A row of lit marks behind glass | Puts out one mark a day |

### Creatures

| Kind | Region | Ground | Strength | What it adds |
| --- | --- | --- | --- | --- |
| Gull | 1 | The wreck, the quay, the pans | Harmless | Sits on anything tall. A flock going up tells you someone is ahead in the fog |
| Seal | 1 | Rocks in the bay | Out of reach | Watches you from the water. Seen, not walked to |
| Moth | 1, 2 | Near anything with power | Harmless | Settles by day on the panel a spirit is behind. A way to find one without motes |
| Owl | 1 | Fog pines | Never seen clearly | A call, and two points of light that are gone when you look |
| Bat | 2 | Inside hull pieces | Harmless | Pour out of the largest piece at dusk, a ribbon seen from Kiln |
| Salamander | 2 | Warm wet ground by vents | Harmless | Black with one orange stripe. The only bright animal |
| Fox | 2 | The burn | Runs | Takes a thing left on the ground and carries it to its den, where it can be found. Needs a rule |
| Crow | 2, 3 | Stumps, hull pieces, the Watch wall | Harmless | Gathers over anything that has just died. Follows wolves, so crows ahead mean wolves |
| Goat | 3 | Round the last hut | Tame | Ketil's. Bells you hear before you see the hut |
| Dog | 3 | `hut.door` | Tame | Ketil's. Walks with you up to the fog top and turns back there |
| Marmot | 3 | Scree | Harmless | Whistles and goes to ground when a wolf is within 30 tiles. Your warning |
| Grouse | 3 | Heather | Harmless | Bursts up from under your feet |
| Lynx | 3 | Low pine | Stronger than a thornback | Leaves you alone while you are whole. Comes for you below half health |
| The old bear | 2 to 3 | The tree line | Many times a wolf. One on the whole strip | Everyone on the server knows where it was last seen. Does not come back quickly once killed |

### Growth

| Kind | Region | Height | Grows where | Blocks | Look, and what it tells you |
| --- | --- | --- | --- | --- | --- |
| Dune grass | 1 | 1 m | Sand above high water | No | Pale blades that all lean one way |
| Thrift | 1 | Ground | Shore rock | No | Pink cushions. The one flower by the sea |
| Glasswort | 1 | Ground | Tidal flat, round the pans | No | Green fingers turning red. Gathered, eaten |
| Driftwood | 1 | Ground | The high-water line | No | Bleached trunks. Gathered for a fire |
| Alder | 1, 2 | 8 to 12 m | River banks | Yes | Dark, straight, roots in the water. A line of alder is a line of water |
| Willow | 1 | 6 m | One at the ford, one at the weir | Yes | Leans right over the stream |
| Cotton grass | 1 | Ground | Marsh | No | White tufts. Where it grows the ground is soft and you walk slowly |
| Beard lichen | 1 | On trees | Fog pines in the thickest fog | No | Grey strands hanging from every branch. Not a new model: a variant of the pine |
| Fallen pine | 1 | 30 m long | Rare, across streams and gullies | A bridge | A fog pine lying down. You can walk its trunk |
| Pine mushroom | 1 | Ground | In rings under fog pines | No | Pale caps. Gathered |
| Nettle | 1, 2 | 1 m | Where a hut once stood | No | Tells you people lived here, even where the walls are gone |
| Rowan | 1, 2, 3 | 5 m | One by each door, lived in or not | Yes | Red berries. Planted, never wild |
| Apple | 1 to 2 | 5 m | The orchard only | Yes | Crooked, unpruned. Gathered |
| Fireweed | 2 | 1.5 m | The burn, thick nearest the scar | No | Tall pink spikes. With fern, the second strong colour |
| Bramble | 2 | 1 m | The edge of the burn | Yes, in bands | Makes you go round. Berries |
| Creeper | 2 | On hull | The shaded side of hull pieces | No | Dark leaves climbing the plate. Thin where the hull is warm |
| Verdigris | 2 | On metal | Old metal only | No | A blue-green crust. Shows what is machine under the moss |
| Bloom | 2 | Ground | The rim of hot pools | No | Rings of rust, orange and green in the water's edge. A ground colour |
| Kitchen plots | 2 | Ground | Warm ground by Kiln and the bath | No | Kale and leeks in rows, green when all else is grey |
| Larch | 3 | 15 m | One stand by the last hut | Yes | Gold needles. The only tree that is not dark |
| Crooked birch | 3 | 2 to 4 m | With the low pine | Yes | White, bent flat by snow |
| Bilberry | 3 | Ground | In the heather | No | Gathered |
| Saxifrage | 3 | Ground | Cracks in rock above the trees | No | Small white stars |
| Gentian | 3 | Ground | Above the fog top, single | No | One deep blue flower. Seen from a long way off |
| Terraces | 3 | Ground | Below the Watch | No | Old barley strips, walled, gone to grass. The Watch once fed itself |

### Old things

Things the machines or the fall left, and a few that people made. They stand in the land,
do nothing or almost nothing, and are worth walking to.

| Thing | Region | What it is | Cost |
| --- | --- | --- | --- |
| The arm | 1 | A machine's arm, 10 m, on the drowned road with the hand open upwards. Crabs live in the palm | A model |
| The cable | 1 to 2 | As thick as a person. Comes out of the sea, crosses the beach and goes under. Surfaces every few hundred tiles up to the hull field. A trail off the road that is not a road | Land.md's buried line, drawn |
| The boat in the pines | 1 | A wooden boat, keel up, a kilometre from the water among the trees. Nobody says how | A model |
| The rib arch | 1 | Two whale ribs set as a gate where the road enters Ferry | A model |
| The name stones | 1, 2 | Road stones with a name cut in each, older than Ferry. Sorrel repaints them and cannot read them | A model, text |
| The door | 2 | A door in its frame, standing on open ground in the hull field. Locked. Nothing behind it | A model |
| The seat | 2 | A pilot's seat on a ridge facing the sea, far from any hull piece. Someone leaves flowers | A model |
| The kneeling one | 2 | A walking machine folded down in the burn, birch growing through it. One light comes on at dusk | A model, a light |
| The posts | 2 | Metal posts every 100 tiles along the old line. Each hums one note. Walked in order they make a phrase Ine knows | A model, eight sounds |
| The dish | 2 | A bowl 40 m across in the hot ground, full of rain. A word said at one rim is heard at the other | Shaped ground |
| The counter | 2 | In the smallest hull piece. A row of marks behind glass, one fewer every day. Rook examines it and says it is a clock | A promise: something has to happen at none |
| The hauler | 2 | A machine that still walks the scar once a day, hull field to the bay and back, stopping for nothing. Not thinking, only not finished | A mover with a stored run, which the engine has |
| The stair | 3 | Steps cut straight up the rock beside the road, each a metre high. Not made for people | Shaped ground |
| The fog marks | 3 | Lines cut on the wall of the last hut, one a year, where the top of the fog stood. Each is higher than the last | Lore: says the fog is rising |
| The old clock | 3 | In the Watch. Keeps a day two hours longer than this one, so it is right once in twelve | A model |
| The offering stones | All | A flat stone by each camp. Leave a thing and it is gone by morning | A rule: one way to lose items on purpose |

Small things to carry, found on the tide line, in Holt's bank and round the hull:

| Thing | Found | What it is |
| --- | --- | --- |
| Glass bead | The scar | Sand melted in the fall. Black, round, common |
| Hull scrap | Round hull pieces | Will not heat or rust. Edda works it |
| Warm stone | Vents | Stays warm for a day. Carried above the snow line it keeps off the cold |
| Clay token | Kiln | Marl's stamp on fired clay. The money of the strip |
| Salt cake | The pans | Traded up the valley, left on offering stones |
| Voice tin | Rare, the tide line | A sealed tin. Held to the ear it says one sentence in a voice long dead. Each tin a different one |
| Key | Holt's shelf | Fits nothing found so far |
| Lens | The drowned road | Shows the lamp's pulse in daylight, and so which panels a spirit is behind |

## Open

- The ranges move creature placement from `npcs.json` to the land. Stage-2 must agree.
- The names of the nine new people, six new creatures and eleven new plants.
- The times are the plan's guesses: six to eight weeks for steps 1 to 4, unmeasured.
- Which rows of "More to choose from" go in, and whether the strip stays almost empty.
- The six outdoor spots for class spirits from classes.md are not pinned as marks yet.
- Three offers carry a promise or a rule and want a yes of their own: the counter, the
  fog marks and the offering stones.
