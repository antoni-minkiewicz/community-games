# The classes and the lore: an overview

Status: an outline, written on 2026-12-11, for you to fill in. It sets the eight classes of
[classes.md](classes.md) against the lore that stage-1 wrote out in
[story/lore.md](story/lore.md) (now copied into this branch, with the rest of
[story/](story/README.md)). Nothing here is decided. Where a line says **To fill**, the
answer is yours. The Codex wins over all of it.

## What the classes have to sit inside

The short version of the canon and of what we added (full detail and sources in
[story/lore.md](story/lore.md)):

- **Theorem** is a vast organisation that discovers and formalises knowledge. **The
  Codex** is its archive. A **Seeker** is a role, not a species: an explorer in Theorem's
  service, who travels and works alone and reaches the Codex through the visor.
- **Attunement** is a Seeker's gift: sensing the frequencies and structures of other beings.
- **The planet** is icy. Life shelters where its heat reaches. Something near the core
  seems to be calling. Guardians watch over it. We do not touch either.
- **Ours:** on this shore, spirits live in places (great spirits) and in warm, ordered
  machines (small ones). **The Law** of the low country forbids making anything that
  thinks, and in practice means breaking anything that answers. **The glass** reads a
  spirit until it stops answering. **The Fog** has shut the coast to hide the land from
  the next, larger glass.
- **Hidden truth 2** (proposal): each spirit that answers reached for one Seeker because a
  Seeker knows a thing by attunement, not by the glass. They did not choose fighters.
  They chose people who can look beside a thing.

## The one idea that ties the classes to it

**Your class is the spirit that chose you, and what you carry is its house.** Theorem sent
you to read the planet into the Codex. A spirit here chose you first, because you could
look at it without reading it to death. Every class is a different answer to the canon's
question: *is recording a thing the same as understanding it?*

This gives each class three lore anchors, which the table below drafts and you fill in:

1. **The spirit:** which one, where it lives, and what it wants protected.
2. **Why it chose a Seeker:** what it needs from someone who is attuned and not armed.
3. **The tension with Theorem:** where serving the spirit and serving the Codex pull apart.

## The eight, against the lore

| Class | Spirit | Why it called a Seeker (draft, shown in game) | Tension with Theorem | To fill |
| --- | --- | --- | --- | --- |
| **Augur** | The Fog | It keeps things from being looked at. It wants someone who knows how to look beside a thing | The Fog is hiding the land from a glass. A Seeker's whole job is to record it | Omen and Unmaking as "seeing and not seeing"? The boatman (truth 7) as the Augur's teacher? |
| **Outrider** | The Pine | Shelters the motes under its boughs (silent for now) | Tracks and trails are exactly what the Codex wants mapped | What the Pine wants. Its first task |
| **Cantor** | The Tide | A cantor speaks for a spirit: "It says". The Tide wants it said gently | Speaking for a spirit is the opposite of recording it | Ine is a cantor of the furnace. Is the Cantor her order? |
| **Duelist** | The Wind, on the headland of the crew's markers | Keeps the headland and its graves (silent for now) | The Patience's dead are part of the Survey Office's record | Why the Wind fights. Is it the crew's spirit? |
| **Warden** | The Stone | Forgets nothing. Wants someone to stand between the shore and whatever comes to read it | A Warden guards the land against readers, which one day includes Theorem's | The ring at the camp, older than its posts |
| **Stoker** | The Vent, Olun's | Keeps its own counsel (silent for now) | Grown machines are houses. Making more of them sits close to the Law | Olun's past (truth 6) as the Stoker's way in |
| **Surgeon** | The sickbay of the Patience | Still counts pulses that stopped thirty years ago (silent for now) | It lived because the glass did not face it. It knows what the glass does | Is the Surgeon healing, or keeping things from being read? |
| **Lancer** | The last gun of the Patience | Lived through the glass that read the rest of the ship. Counts, and says "we" | A gun's spirit chose someone who was not a soldier. Why? | The reckoner's voice. What "we" means |

### Questions the table raises

- **Fighters at all?** Truth 2 says the spirits did not choose fighters, but every class
  fights. Suggestion: a class fights the way its spirit protects itself. **To fill.**
- **The two wreck classes** (Surgeon, Lancer) carry the Patience's story: the ship that
  read itself to death (truth 3). They should feel like survivors, not weapons. **To fill.**
- **Magic and tech** in lore terms: magic is the great spirit acting, tech is a small
  spirit's house that you carry. Both are the same kind of being. Keep that, or not?
- **Theorem's word for it.** Does Theorem know about the spirits? Does the Codex have an
  entry? A Seeker who records their own spirit would be doing harm (truth 8). **To fill.**
- **Names.** Plain old words, as now (memory: no invented compounds). Do any of the eight
  need to change to fit the lore? Augur, Cantor and Warden fit. Lancer and Duelist are
  the most purely martial.

## What character creation now asks

The opening menu (`src/client/front.js`) now has four steps:

1. **Spirit.** The eight, with a line on Theorem above them. Each shows its *calling*
   (`content/classes.json`, `calling`: draft text from the table above), how it fights,
   its abilities, and what it *carries* (`marks`). The figure turns slowly and wears the
   class's marks as you look through them.
2. **Look.** Height, build, cloak, and a new **wrap** (a plain scarf in felt, wool or
   oilskin). The cloak stays the Seeker's gold in every choice.
3. **Past.** What you were before Theorem sent you (`content/looks.json`, `pasts`). It
   carries **no numbers**, by the giving rule. Draft options:

   | Past | Line | Lore hook (to fill) |
   | --- | --- | --- |
   | Archivist | Kept a corner of the Codex | Knows the record. Cuts hardest against "recording is not understanding" |
   | Surveyor | Went out with the Survey Office | Knows what a glass is for. Maro's kind, and the Patience's |
   | Keeper | Kept something alive that was not yours | Canon's "caretaker". Olun, Sorrel, Aun |
   | Pilgrim | Felt the pull before Theorem spoke | Canon's "worshipper", and the pull in canon |
   | Novice | Young when Theorem took you in | A blank, for players who want one |

   Later, people in the story could speak to your past. Nothing reads it yet.
4. **Name.** With a summary of the whole character before the last boat.

## What each class carries (the marks)

Drawn in `src/client/gfx/marks.js`, on your figure in the menu and in the world. Dark kit
from the Codex palette, plus one small **cold light per spirit** (the only colour a mark
adds, so the fire stays the one warm thing and the cloak the one gold thing).

| Class | Carries | Light |
| --- | --- | --- |
| Warden | Slabs of the Stone's rock on the shoulders, a stone in the chest | Slate blue |
| Cantor | A hand bell on a cord, a sash with one bead | Sea teal |
| Lancer | The gun's barrel across the back, its reckoner, a second lens | Cold violet |
| Augur | Smoke-grey glass down the front, a pale veil from the cowl | Fog white |
| Outrider | A short bow and a quiver | Cold green |
| Duelist | A slim blade at the hip, wraps across the chest | Thin blue |
| Stoker | A pressure tank on the back, a pipe over each shoulder | Steam |
| Surgeon | An instrument roll, a satchel, a loupe | Old-screen cyan |

**To fill:** whether each mark is the spirit's *house* (so the Lancer's barrel *is* the
reckoner's home) or only its sign. The lore would like the first.

## To check

- Against the Seeker Codex: "spirit", the Law, and whether a Seeker may serve something
  other than Theorem (lore.md section 6 lists the rest).
- The Survey Office and its glass are borrowed from Low Pass. Credit stays with it.
