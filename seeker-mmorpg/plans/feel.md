# Feel: the moments that pass too quietly (2026-12-11)

A list of what would make the game feel better for the least work, written after a read of
the stage-2 branch. The basics of a fight are already there (numbers rising, a flinch, sparks,
a sound for a hit and a miss, the ship's camera shake). What is missing is weight on the
moments: the ones a player meets every few minutes and remembers.

None of this touches the land (the map branch) or the quests' content (stage-1).

Ranked by what it gives for what it costs.

## 1. Going up a level is a moment

- [x] A bar of experience under the ability bar, always in view, as in WoW: the level at its
      left, the numbers and what comes next when you point at it.
- [x] Going up: a column of light from the character in the spirit's colours, a sound of its
      own, and a card in the middle of the screen: the level, what was learned (with its
      key), a slot opened, health gained.
- [x] What comes next is told ahead: "level 6: Hammer arm" on the bar, so there is a reason
      to go on.
- [x] The new ability's button glows on the bar for a while, so the eye finds it.

## 2. A sound for each kind of moment

About a dozen sounds carry the whole game, and `gate` and `recorded` stand in for five or six
things each. A player hears what happened before reading it. Give each its own:

- [ ] A quest taken, a quest step done, a quest finished (the last the biggest of the three).
- [x] Going up a level (`level`, done with 1).
- [ ] Something picked up or given; a creature killed; a trial won.
- [ ] A skill's level (gathering) apart from the class's.

The engine draws its sounds in code (audio.js, foley.js), so each is a few lines.

## 3. A kill lands

The hits show; the end of a fight is where the satisfaction is.

- [ ] A short stop on the killing blow (60 to 80 ms), and a small jolt of the camera (the
      shake in fleet.js can be borrowed).
- [ ] A proper fall and fade of the creature.
- [ ] What it drops flies to you, with a sound.

All on the page; nothing in the rules changes.

## 4. Day and night

`audio.mood.night` is fixed at 0 and the sky is one colour. A slow turn of the day (20 to 30
minutes) moving the sun, the fog's colour and the music's mood would make the camp live. The
sky and the horizon already take a sun and a fog colour. More work than 1 to 3, the biggest
change to how the place feels, and it suits the tone.

## 5. Play the opening through, and note every rough spot

From the boat to Ise, writing down each pause, each unclear goal, each dead walk and each
missing sound. The opening is where a player decides to stay. This is likely the best value
of all, and it feeds the next list.

## Left for later

More spirits, levels past 9, ships fighting. Big, and they add more of the game rather than
making what is there better.
