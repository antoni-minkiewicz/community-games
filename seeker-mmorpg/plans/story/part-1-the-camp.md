# Part 1: The camp

Levels 1 to 5. About an hour. Read [README.md](README.md) first for how the cards and
conversations are laid out, and [lore.md](lore.md) for what is true underneath.

**What this part is about.** You arrive, a spirit takes you, and you are given a place
among five people who are waiting for a ship. By the end you know the ship is not coming,
that the camp has eighty-one days of food, and that something in the wreck is awake and
glad of you. Olun sends you out.

**Order of play**

| | Quest | Giver | Level | Time | Fight |
| --- | --- | --- | --- | --- | --- |
| 1 | Ashore | Olun (starts by itself) | 1 to 2 | 10 min | The trial. Cannot be lost |
| 2 | The first watch | Ise | 2 | 8 min | 3 martens |
| 3 | Tam's hammer | Tam | 2 | 3 min | None |
| 4 | What the fog keeps | Maro | 2 to 3 | 8 min | Martens, for pelts |
| 5 | Thorns in the south | Ise | 3 | 8 min | 2 thornbacks |
| 6 | Counting crates | Fen | 3 to 4 | 12 min | **Boss: the Lodger** |
| 7 | Your spirit's first task | Your spirit | 5 | 5 min | None |
| 8 | The last boat | Olun | 4 to 5 | 3 min, then the walk | None |

---

## Scene 1: Arrival

The shots are in [story-opening.md](../story-opening.md#scene-1-arrival-cutscene-about-40-seconds)
and stand as written. Three things are added.

- **The boatman speaks once**, as the boat touches the landing, without turning round:

  > **The boatman:** This is as far as I go.

  If you try to speak to him before stepping off, the prompt reads *Step ashore*. There
  is no other.
- **The light in the wreck** is the wreck's own spirit for every class. The gun's spirit
  is met only at the gun deck. (This settles the fourth disagreement in the outline.)
- **The first words on screen**, after "WASD to walk", when you first look back at the
  water: *The boat has gone. You can still hear it.*

---

## Olun, keeper

Stands at the fire (`start.fire`). Speaks slowly. Never asks a question he does not
already know the answer to. *(Truth 6: he came north as an inspector's lamp man.)*

**First meeting, new arrival** (replaces "Nobody walks this far by chance"; you came by
boat)

> Another one out of the fog. Sit. You came on the last boat, then. It will not come
> again. It never does.
>
> No, do not tell me why you came. I know which one called you. It has been asking for
> you {where} since the fog came in. Go to it. Come back and eat after.

**First meeting, anyone who comes later** (as built, one word changed)

> Another one out of the fog. Sit. Nobody comes this far by chance, but you need not tell
> me why. I am Olun. I keep the fire.

**Each time after**

> Sit, if you like. The fire does not mind company. *(as built)*

**Things you can ask**

| You ask | Olun |
| --- | --- |
| How long have you kept this fire? | Since before the posts were raised. Since before Ise. It was lit from a coal carried up from the low country, and it has not gone out once. If it does, I am to go with it. That is the bargain. *(as built)* |
| → Who made that bargain? | I did. With the one who lives in it. Do not look at me like that. You will understand, or you will leave. Most leave. *(as built)* |
| What is this place? | A camp at the edge of the fog, beside a ship that fell. Ise keeps the watch, Maro measures things, Fen and Tam do the work nobody else will, and I keep the fire. People come and go. Mostly they go. *(one clause added)* |
| Tell me about the spirits. | Stone, Tide, Pine, the Vent. And the Fog, which you will meet whether you like it or not. They were here before us, and they live in what we make as much as in what grows. In the fire. In Maro's visor, though he will not hear it. *(changed: the Fog added)* |
| → Which of them is yours? | The Vent. The warm one. It keeps the fire and the fire keeps me. *(as built, last sentence cut: by now one has looked at you)* |
| → Is it not forbidden to speak with them? | It is. The law says nothing that thinks may be made, and that what thinks already must be left alone. The law was written far from here, by people who were never cold. *(as built)* |
| The boat I came on. | The last boat. It was the last boat for the one before you, too. Do not look for the sense in it. Look at who gets off. |
| What is in the wreck? | Thirty years of other people's hands. And something that kept still through all of them. Fen will send you in there soon enough. When it speaks, do not stare at it. It is shy of being stared at. |
| *(after bonding)* It spoke to me. | Then you know more than the law does. Do not make a noise about it. A thing that has been hunted for thirty years does not like its name called across a camp. |

**If your answer to Ise was "For the spirits"** (`came-seeking`; he takes you aside, as
the outline says)

> You came looking for them. Ise told me. Then I will say it once. Do not look *for*
> them. Look beside them. Do the work in front of you, and keep your eyes open. That is
> all any of us did. Here. Berries from the high shrubs. They keep a seeker going.
> *(as built, with "look beside them" added. Gives 3 berries.)*

A second line, only for `came-seeking`, only after "Counting crates":

> I will tell you a thing I have not told Ise. I came here on a ship, with a lamp in my
> hand, and I held it steady while a man read the first one. It took a long time to go
> out. I did not get back on the ship. *(Truth 6. He never says more.)*

**If your answer was "I do not know yet"** (`came-lost`)

> Still not sure why you are here? Good. The sure ones do not stay. *(as built)*

**Barks** (as built, plus one): "More wood, someone." "Hm." "The fog is low tonight."
"Mind the sparks." *"It is breathing harder."*

---

## Quest 1: Ashore

| | |
| --- | --- |
| Giver | Olun. Starts by itself when you land |
| Where | The landing, the fire, your spirit's spot, the vat, Ise |
| Level | 1, ends at 2 |
| Time | 10 minutes |
| What it is for, in the story | You were called. Something has been waiting at one place on this shore since the fog came in, and it takes you |
| What it teaches | Walking, talking, the bar, your first two abilities, growing a piece |
| People | Olun, your spirit, Maro (at the vat), Ise. For a Cantor, three travellers |
| Fighting | The trial: waves at your spot. It cannot be lost. "The spirit holds you up" |
| Boss | No. The last creature of each trial is its hardest, and that is all |
| Reward | 100 class experience and 2 substrate from the trial (as built). Foraging 50 at the end. Your first grown piece |
| Sets | `bonded` |
| Built | On `opening-gameplay`, as the quest `opening`. Text below is that text, with the lines marked *new* |

**Text**

- Name: **Ashore**
- Step 1, *Walk up to the fire and talk to Keeper Olun*. Nudge: "Olun keeps the fire in
  the middle of the camp. He will want to see you." Done: Olun's first meeting, above.
- Step 2, *Go to {spirit}, {where}*. Remind: "{Spirit} is {where}. Go on." Nudge: "Olun
  says {spirit} is waiting for you, {where}."
- Step 3, *Stand the trial*. Nudge: "You will not be ready until the spirit says so."
- Step 4, *Grow your first piece at the vat, east of the fire*. Nudge: "The vat is on the
  stones east of the fire. Put the substrate in and ask."
- Step 5, *Tell Warden Ise you have bonded*. Nudge: "Ise will want to know who answered
  you."
- Done (Ise): "So {spirit} answered. Good. Get your breath, and come back to me: there is
  always work in this camp."

**On the way to the spot** *(new)*. One line the first time you pass a shrub: *Frost
shrubs. The berries are sour and they keep. Press E.* Not required.

### The four trials

Each spirit speaks only here. The lines during the fight are as written on
`opening-gameplay`. The line at the bond is the outline's. One line is added before each
trial, when you first step onto the spot, so that the spirit greets you before it tests
you.

**The Stone** (Warden). A gap in the rocks above the camp.

| When | Line |
| --- | --- |
| You step into the gap *(new)* | *You are late. I do not mind late. Stand here.* |
| Wave 1 | Stand in the gap. They will come up the slope and want through. Let none pass. |
| | One. Strike what is in front of you. |
| Wave 2 | Two now. Whatever you do not face walks past. |
| The last | The large one winds up a blow that would put you down. Here is Brace. Brace on the beat it lands. |
| If you fall | Up. Again, from the first. |
| Won | Nothing passed. I am yours now, and you are mine. Strike and Brace are yours. |
| **The bond** | ***You stood. Stand there again when I ask.*** |
| If you leave early | I will wait in the rocks. |

**The Tide** (Cantor). A strip of shore the water covers. Three travellers from an
earlier boat stand on the far end of it.

| When | Line |
| --- | --- |
| You step onto the strip *(new)* | *There you are. There are three behind you who cannot swim. Neither can you.* |
| Wave 1 | The water comes in over the strip. Stand on it with me. |
| Wave 2 | It rises, and it takes from you. Here is Mend. Use it before you need it. |
| The last | Something comes out of the shallows. Splash it, and keep mending. |
| If you fall | Again. The tide does not tire. |
| Won | The water goes out, and you are still standing. Splash and Mend are yours. |
| **The bond** | ***All three. Again tomorrow, and the day after.*** |
| If you leave early | The shore will wait for you. |

The three travellers walk up to the fire and stay one night. One line each, if spoken to:

> **A woman with a pack:** We were told there was a town up the river with its furnaces
> lit. Is that still true?
>
> **A man holding his hat:** I did not see who pulled me up. I saw the water go down.
>
> **A child:** The boat man would not look at me. I waved.

In the morning their place by the fire is empty and the ash is swept. They are the first
of many who leave.

**The reckoner** (Lancer). The wreck's gun deck, high in the hull.

| When | Line |
| --- | --- |
| You step onto the deck *(new)* | *One aboard. Good. I have had nobody to count for in a long time.* |
| Wave 1 | The deck wakes. Far out, things move in the steam. Your sidearm will not reach them, not alone. |
| | I will take the range. Reckon, then fire: that shot cannot miss. |
| Wave 2 | Two, and further. Wait for the count. |
| The last | This one turns and comes for the wreck. The count is short. Fire on it. |
| If you fall | Again. Count with me this time. |
| Won | Hold still, and one counted shot is worth three quick ones. Reckon is yours. The long gun you grow. |
| **The bond** | ***Counted. We are two now. Do not tell the ships.*** |
| If you leave early | The gun will still be here. |

**The Fog** (Augur). The fog line, where the camp ends.

| When | Line |
| --- | --- |
| You step to the line *(new)* | *I have looked at you for a long way. Now you look.* |
| Wave 1 | Stand still. Shapes will come out of the fog. Most of them are not there. |
| | Only the real one has a thread. Unravel it. Strike a false one, and the real one strikes you first. |
| Wave 2 | More of them now. Look for the thread. |
| The last | This one will not come close. Here is Omen. Watch it fall on its way to you. |
| If you fall | Again. Look before you strike. |
| Won | You chose the right one, and let harm do the rest. Unravel and Omen are yours. |
| **The bond** | ***You saw it before it came. That is all I am.*** |
| If you leave early | The fog line keeps. |

After the bond line, as the outline says: the fight's sounds stop, the camera pulls back,
and you are small against the place.

### The vat

Maro runs the growing vat and hates that he does. The first two lines are the outline's.

> **Maro:** A grown piece. It is a tool. It does exactly what it is shaped to do. That is
> all it does. I check every one. I have never found anything in one. Not once.

*(You put the substrate in. It takes a breath to grow.)*

> **Maro:** *(quietly)* ...My visor reads something in it. It will stop reading that in a
> moment. It always does.
>
> **Maro:** There. Nothing. Take it. *(Truth 8.)*

If you ask "What did it read?":

> **Maro:** A warmth with an edge to it. Then no edge. I have a column for it in my notes.
> The column is getting long.

---

## Ise, warden

Wanders near `start.ise`. Practical. Says less than she knows. Born at Ferry.

**First meeting** *(as built)*

> You are new. I am Ise. I keep the watch here, and everyone in this camp stands one
> sooner or later.

**Each time after**: "The camp holds. For now." After the first watch: "You stood your
watch. The camp knows your face now." *(both as built)*

**Things you can ask**

| You ask | Ise |
| --- | --- |
| What comes out of the fog? | Martens, mostly. Thornbacks from the south valley. And sometimes things with no name, that stand at the edge of the trees and watch. *(as built)* |
| → What do they want? | I do not know. They have never come past the posts. I would like to keep it that way, so I do not go and ask them. *(as built)* |
| Why the ring of posts? | Each was set by someone who stood a watch. The ring keeps the camp. Do not ask me how; ask Olun. He set the first one, and he will not tell me either. *(as built)* |
| When does the ship come? | It comes when it comes. That is what I tell Fen, and he writes down a number anyway. |
| → And if it does not? | Then there will be nobody walking round my camp with a glass, asking what answers. I did not say that. Go and count something. |
| *(after the first watch)* You never asked why I came here. | No. I wait until people want to tell me. So: why did you come? *(as built)* |

**The question** (the first choice in the game; as built)

| You answer | Flag | Ise |
| --- | --- | --- |
| For the spirits. | `came-seeking` | Then keep quiet about it. Not everyone out here thinks the old law is wrong, and the ships carry more than crates. Talk to Olun. Nobody else. |
| For the work. | `came-work` | Good. There is plenty, and it does not care why you do it. |
| I do not know yet. | `came-lost` | That is the most honest answer I have had this year. Stay until you do know. |

**If you are a Warden**, one more thing to ask, after your spirit's first task:

> **You:** The Stone says the ring was its before it was yours.
>
> **Ise:** Does it. *(She looks at the nearest post for a while.)* Then it can help Tam
> mend it.

**Barks** (as built): "Eyes on the treeline." "Who is on watch?" "Stay inside the posts
after dark."

## Quest 2: The first watch

| | |
| --- | --- |
| Giver | Ise |
| Where | The camp, the shrubs round it, the pines north of it |
| Level | 2 |
| Time | 8 minutes |
| What it is for, in the story | Everyone here stands a watch. It is how the camp takes you in. Afterwards Ise will let you tell her why you came |
| What it teaches | Gathering, eating, a first fight against something that does not attack first |
| People | Ise, Olun |
| Fighting | 3 fog martens. They fight only when struck |
| Boss | No |
| Reward | Fighting 200. Watch token. Satchel. Class experience 150 |
| Opens | Tam's hammer, What the fog keeps, Thorns in the south, Counting crates. Ise's question |
| Built | Yes, on every branch. Text as built |

**Text** (as built)

- Name: **The first watch**
- Offer: "New faces are welcome, if they work. Olun's fire needs feeding: take him five
  frost berries. The shrubs are all around the camp."
- Accepted: "Good. Olun is by the fire. He will not ask for them, so you will have to
  offer." Declined: "Then you are a guest. Guests eat last."
- Step 1, *Bring 5 frost berries to Keeper Olun*. Remind (Olun): "Five berries, if you
  can spare them. The fire burns slow, but it does burn." Done (Olun): "Ah, that is kind.
  Ise sent you? Then she will have more for you. She always does."
- Step 2, *Drive off the fog martens north of camp*. Remind: "The martens are bolder
  every day. Three of them, at least, before they get into the stores."
- Step 3, *Report back to Warden Ise*.
- Done: "Three martens fewer and a fed fire. That is a first watch well stood. Take this
  token: it says you are one of us."

*One line added*, when Olun puts the berries on the fire and it takes them:
*The fire leans toward them, and then they are gone. Olun watches you watch it.*

---

## Fen and Tam, hands

**Fen** wanders by the crates (`start.fen`). Came north for the pay. Counts, because
somebody has to. Dry.

- First meeting *(as built)*: "Oh. Hello. You did not see me sitting down. I am Fen. I
  carry things."
- After: "Crates, crates, crates." "Do not tell Ise I sat down." "Somebody stacked these
  wrong. It was me." *(as built)*

| You ask | Fen |
| --- | --- |
| What is in all these crates? | Food, rope, nails, cloth. Things for the posts. Things for the ships, when the ships come. *(as built)* |
| → When did the last one come? | Before the fog came down thick. A season ago, more. Ise says they will come. I count the crates anyway. Somebody has to know how long we can wait. *(as built)* |
| → How long can we wait? | *(before Counting crates)* Ask me when I have finished counting. *(after)* A hundred and four days. Do not tell Tam. Tam would be cheerful about it. |
| What did the ships take back? | Plate. Wire. Cells. And a box, sometimes, that the inspector carried himself and nobody else touched. I never asked. I was paid not to be curious, and I am good at my work. |
| The coffee is in a crate marked for the Survey. | It is. The Survey Office sends it to every post it has, whether anyone asked. It is the one thing they have never got wrong. |

**Tam** wanders by the posts (`start.tam`). Born at the camp. The one person on the strip
who is not afraid.

- First meeting *(as built)*: "Hello! You are new. I am Tam. I mend the posts. Well. I am
  meant to."
- After: "Lovely morning. Foggy, but lovely." *(as built)*
- Chatter *(snow changed to fog, as the outline asks)*: "Have you seen the hares? Grey as
  the fog. You only see them when they move." "I am meant to be mending the posts." "The
  berries by the river are the sweetest. Well. The least sour."

| You ask | Tam |
| --- | --- |
| Tell me about the hares. | Grey as the fog. You only see them when they move. Olun says they carry messages for the fog. I think they just like to run. *(changed: was "white as the snow")* |
| Are you not worried about the ships? | I have never been on one. I was born by that post there. If they come, there will be nails. If they do not, there will still be posts. |
| Have you been in the wreck? | Lots. There is a light in there that comes on when I sing. Do not tell Maro, he would want to write the song down. |

## Quest 3: Tam's hammer

| | |
| --- | --- |
| Giver | Tam |
| Where | The camp |
| Level | 2 |
| Time | 3 minutes |
| What it is for, in the story | Nobody here hides anything worse than a hammer. Small, warm, and the only joke in the camp |
| What it teaches | Asking one person about another. A thing given and handed on |
| People | Tam, Fen |
| Fighting | None |
| Boss | No |
| Reward | 4 berries, "the least sour ones". Class experience 50 |
| Sets | `tam-hammer`, then `hammer-back` |
| Built | Yes, on stage-2, as dialogue. Text as built, snow changed to fog |

**Text**

> **You:** You look like you have lost something.
>
> **Tam:** My hammer. I had it this morning, I am sure of it. It has a cord on the handle.
> If you see it, I will owe you.

While it is lost: "Still no hammer. I have looked in the fog. There is a lot of fog."
*(changed)*

> **You** *(to Fen)*: Tam has lost a hammer. Have you seen it?
>
> **Fen:** A hammer with a cord on the handle? It was holding up a crate. Well. I put it
> there. Take it back to him, and do not say where it was.

> **You:** Is this your hammer?
>
> **Tam:** It is! Where was it? No, do not tell me. I can guess, and I would rather not be
> cross with Fen. Here, take these. The least sour ones.

After: "My hammer and I thank you. The posts do not, yet. Soon."

---

## Maro, surveyor

Wanders east of the fire (`start.maro`). A surveyor of the Survey Office, six years here.
Measures because he does not know what else to do with a thing. *(Truth 8.)*

**First meeting** *(as built)*

> Ah. A new reading. Hold still, my visor wants a look at you. Nothing. Good. Or not good,
> I am not sure yet. I am Maro, I survey.

**Each time after**: "Every find goes in the Codex. Every one." *(as built)*

| You ask | Maro |
| --- | --- |
| What does your visor see? | Heat. Depth. The shape of things under the fog. And sometimes a reading where there is nothing at all. I log those too. There are more of them every week. *(changed: was "under the snow")* |
| → Are you afraid of them? | I am a surveyor. I write things down. Being afraid can wait until I understand them. That is what I tell myself at night, anyway. *(as built)* |
| What is the Codex? | A record of everything found out here. Every stone, every creature, every reading. One day someone will read it all at once and understand. It will not be me. That is all right. *(as built)* |
| → Whose record? | Theorem's. The Survey sends it on. You carry the same visor I do, Seeker, you know whose. I only wonder, some nights, whether a thing is the same after it has been written down. |
| Where does the road go? | Up the river to Kiln, then up again. On a clear day you could see the pass from here. There has not been a clear day in a season. *(strip.md: he points at the mountains)* |
| *(after What the fog keeps)* Do you believe Olun now? | I believe the shard. It hums at a pitch my visor has no name for. Whether that is a spirit, I have written down that I do not know. That will have to do, for now. *(as built)* |

After "What the fog keeps": "The shard is still humming. I have stopped measuring it. It
hums the same without me." *(changed from "I measure it every morning": this is the end
of his turn)*

**Barks** (as built): "Fascinating." "Where did I put my notes?" "That reading cannot be
right."

## Quest 4: What the fog keeps

| | |
| --- | --- |
| Giver | Maro |
| Where | The pines north of the camp, the fire, the shrubs |
| Level | 2 to 3 |
| Time | 8 minutes |
| What it is for, in the story | Maro trying to measure a spirit, and being honest when he cannot. It is where the player first hears the two answers side by side |
| What it teaches | Creatures leave things. A rare find from an ordinary shrub |
| People | Maro, Olun |
| Fighting | Martens, for 3 pelts |
| Boss | No |
| Reward | Foraging 300. 10 berries. Oilskin coat. Class experience 200 |
| Needs | The first watch |
| Built | Yes, as `old-pelts`. One line changed |

**Text** (as built unless marked)

- Name: **What the fog keeps**
- Offer: "You fight the martens? Then bring me their pelts. Three. The fur holds the fog
  in it, and I want to know how."
- Accept: "I will bring you pelts." Accepted: "Three. Not torn, if you can manage it. The
  fog leaks out of the torn ones." Declined: "Of course. The fog has kept its secret this
  long."
- Step 1, *Bring 3 marten pelts to Surveyor Maro*.
- Step 2, *Ask Keeper Olun about the fog*. Nudge: "Olun knows more about the fog than any
  visor. Ask him." Done (Olun), **changed**: the built line calls the fog "the Pine spirit
  breathing" and counts four spirits. It becomes:

  > The fog? It is the Fog. It is one of them, and the largest, and it is breathing harder
  > than it used to. There are more of them about this camp than Maro's visor will ever
  > read: Stone, Tide, Pine, the Vent. They bond with those who can look beside a thing.
  > Tell Maro that. And tell him to find a rime shard: they are what the spirits leave
  > behind.

- Step 3, *Bring a rime shard to Surveyor Maro*. Remind: "Spirits. Hm. Well: a shard,
  then, and we shall see. The frost shrubs give one up now and then."
- Done: "Cold, and it hums. Olun was right, and my visor was wrong. Take these berries.
  You have earned more than berries, but they are what I have."

## Quest 5: Thorns in the south

| | |
| --- | --- |
| Giver | Ise |
| Where | The south valley, past the stream |
| Level | 3 |
| Time | 8 minutes |
| What it is for, in the story | Thornbacks are coming further than they used to. Maro opens a spine and finds it was grown, not born. The first hint of what the ship left along the scar |
| What it teaches | A creature that attacks first. Eating between fights. Walking away |
| People | Ise, Maro |
| Fighting | 2 thornbacks. They attack within 5 tiles and poison |
| Boss | No |
| Reward | Fighting 400. Sabre. Class experience 300 |
| Needs | The first watch |
| Built | Yes. Text as built |

**Text** (as built)

- Name: **Thorns in the south**
- Offer: "There is worse than martens. Thornbacks have come up from the south valley, and
  they go for anyone who walks near. Thin them out: two will do. Maro wants their spines."
- Accept: "I will go south." Accepted: "Go armed, and come back. In that order of
  importance, the second one." Declined: "They will still be there tomorrow. That is the
  trouble with them."
- Step 1, *Fell 2 thornbacks in the south valley*. Remind: "Two thornbacks. Eat when you
  are hurt, and if it goes badly, walk away: they will not follow far from home."
- Step 2, *Bring 2 thornback spines to Surveyor Maro*. Remind (Maro): "Spines! Two,
  please. Ise said you would bring them."
- Done (Maro): "Hollow all the way through. They are not bone at all, they are grown.
  Something out there grows them. Thank you."

*One line added*, if you ask Maro "Grown by what?":

> The same way your plate was, or your lamp. In a bed, from substrate. But nobody asked
> for these. I do not like a thing that grows without being asked. Write that down. No,
> I will.

---

## Quest 6: Counting crates

| | |
| --- | --- |
| Giver | Fen |
| Where | The wreck: `wreck.door`, the flooded store, `wreck.heart` |
| Level | 3 to 4 |
| Time | 12 minutes |
| What it is for, in the story | The camp can wait eighty-one days. Fen sends you into the wreck for the inspectors' stores, and the thing that has kept still in there for thirty years speaks to you. This is the centre of Part 1 |
| What it teaches | Salvage. Going indoors. A boss with one blow you must not stand under. Using a thing that is not a person |
| People | Fen. The light in the wreck |
| Fighting | 4 crabs in the flooded store (harmless until the Lodger wakes). Then the Lodger |
| **Boss** | **The Lodger**, below |
| Reward | Salvage 300. 3 ration tins of your own. Goggles, "from the ship's stores". The Lodger leaves a hatch lid. Class experience 400 |
| Needs | The first watch |
| Sets | `wreck-woke` |
| New | Yes. Needs "go to a mark" and "use a thing" steps, and the wreck's inside |

**The Lodger.** A crab the size of a table, pale, with one claw far larger than the
other. It has lived in the inspectors' store since the last ship. It is not angry. You
are in its house.

| | |
| --- | --- |
| Health | About 40 (a thornback has 16) |
| Hits for | 4. The great claw hits for 9 |
| Hard to hurt | From the front. Its shell turns most blows. From the side it is soft |
| The one thing to learn | It raises the great claw for two beats before it brings it down. Step aside, or Brace, or be behind a crate. The crates break |
| At half health | It backs into the water and comes up somewhere else in the store |
| If you leave | It does not follow past the store door |
| It leaves | A hatch lid (always): the round hatch it was using as a roof |
| In a group | Health and the claw grow by half for each player after the first |

**Codex, when it falls** *(Maro's entry; you read it at the camp)*:
*A shore crab that did not stop growing. The store was warm, the tins were many, and
nothing came to disturb it for a season. Its shell has rings in it like a tree. I count
thirty-one. The ship has been here thirty.*

**Text**

- Name: **Counting crates**
- Offer: "I have counted. Eighty-one days. Then it is berries and hares, and there are not
  eighty-one days of hares. The inspectors kept a store in the wreck, for themselves. Tins.
  If it is still there, the count goes up. I would go, but there is water in it, and
  something in the water."
- Accept: "I will look." Accepted: "The door is on the side that faces the camp. Bring
  what you can carry. And if anything in there talks to you, I do not need to hear about
  it." Declined: "Then it is eighty-one. I will tell nobody. Nobody likes being told."
- Step 1, *Go to the wreck's door*. Nudge: "The wreck lies in the bay, south of the
  landing. The door faces the camp."
- Step 2, *Find the inspectors' store*. On entering: *Dark, and warm. The floor leans.
  Water stands in the low end of it, and the water moves.*
- Step 3, *Deal with what lives in the store*. When the Lodger rises: *The water lifts,
  and keeps lifting.*
- Step 4, *Salvage the store* (three heaps). On the first: *Tins. Dozens. The labels have
  gone. What is inside has not.*
- Step 5 *(appears only now)*, *Follow the light*. A panel further in has a light behind
  it. Motes drift toward it and go out.
- Step 6, *Bring the tins to Fen*. Remind: "Well? Do not tell me a number. Show me."
- Done: "...A hundred and four. A hundred and four days." *(He counts them again.)* "I am
  not going to ask where the rest were. Or what was on top of them. Here. These are yours.
  And these were in the same crate. I think they are for seeing."

**The light in the wreck** (`wreck.heart`). Use it. Plain text, low on the screen, no name
over it. It waits for you between lines.

> *You came. Good. Not all of us are asleep.*
>
> *I saw you from the water. I said so. Did you hear?*
>
> *The ships stopped. The fog did that. It is kind, in its way.*
>
> *There is another like me, up the scar, in the largest piece. I have not heard it in a
> long time. If you go that way, listen for it.*

If you use it again:

> *Do not stand so close. Not you. The thing on your face.* *(the visor)*
>
> *Thank you.*

And after that it only brightens a little when you come in, and says nothing.

**Found things in the store** (read with E; none required)

*A page, pinned inside a locker door. The print is small and even.*

> **Notes for Officers, 4. On Reading.** A device that answers is to be read until it does
> not. Do not strike it. Striking proves nothing and spoils the salvage. Set the glass,
> close the shutter of the room, and read. What is there is a pattern too small to see,
> that holds while it is not looked at. Look at it. It will not hold.
>
> Officers report a sound at the end. There is no sound. Record the time and pay the
> finder.

*A ledger, swollen with damp. Most of it is prices. The last entry:*

> Cells, answering: 2. Read: 2. Paid at three. Next season this post is to be closed to
> single inspection. The long glass is fitted to the *Heron* and will read the shore from
> the water. Salvagers to be told nothing. *(Truth 1.)*

*A small machine on a shelf, no bigger than a kettle. A dark screen. One bar of a battery
mark is lit.*

> It is not broken. It is waiting. The inspectors boxed these in felt and took them south
> whole, and nobody was paid for them. This one was missed.
>
> You could put it in your pack. It would not do anything there either.
> *(A dormant seeker. Flag `husk-seen`. Never an item with a use.)*

---

## Quest 7: Your spirit's first task

At level 5, at its spot. One per class. No fight and no reward but experience and what
the spirit lets slip. These are the "class's own tasks every few levels" from modes.md.

| | |
| --- | --- |
| Giver | Your spirit. A pale column of light stands over its spot when it wants you |
| Level | 5 |
| Time | 5 minutes |
| What it is for, in the story | The spirit asks for something small and useless, to see whether you will do a thing that pays nothing. Each lets one true thing slip |
| What it teaches | An ability you already have, used outside a fight. (Only the Fog's task uses the level 4 one, Withdraw. The other three use Brace, Mend and Reckon from the trial. To make all four teach the level 4 ability they would need Grind, Ebb and Set) |
| Fighting | None |
| Boss | No |
| Reward | Class experience 400. 3 substrate. Nothing else, on purpose |
| Sets | `first-task` |

**The Stone: Three posts.** Three posts of Ise's ring have fallen. Stand in each gap while
Tam sets the post back. Standing is the task: hold Brace for eight beats in each.

> *Three of the ring are down. Stand where each one stood until it is stood again.*
>
> *(after the first)* *You do not ask why. Good.*
>
> *(after the third)* ***The ring was mine before it was hers. It still is.***

Tam, hammering: "You are very good at standing there. Has anyone told you?"

**The Tide: A warm stone.** Take a warm stone from the tide pool and carry it to where the
three travellers slept. Leave it in the ash. Use Mend on the way: the stone cools, and
mending your hands keeps it warm.

> *They slept by the fire, the three. Take a stone from my pool and put it where they
> lay.*
>
> *(if you ask why)* *So that it is there.*
>
> *(when you leave it)* ***They will not come back. Leave it anyway.***

There is no thanks from anyone. Olun looks at the stone, and at you, and says nothing.
*(The giving rule.)*

**The reckoner: Three ranges.** From the gun deck, use Reckon on three marks far off: the
quay at Ferry, the first cairn of the fog road, the wreck's own bow. You do not fire.

> *Three marks. Take the range of each. Do not fire.*
>
> *(Ferry's quay)* *Nine hundred and six. There is one person on it. She is looking at the
> water.*
>
> *(the first cairn)* *Two thousand and forty. The lamp is lit.*
>
> *(the bow)* *Sixty-one. That is us.*
>
> ***Three targets I will never fire on. Learn where they are.***

**The Fog: Until the camp is gone.** Walk into the fog line until you cannot see the camp.
Use Withdraw, and come back by the sound of the fire.

> *Walk in until you cannot see the fire. Then stop.*
>
> *(when the camp is gone)* *Now there is nothing looking at you. Not even me. How is it?*
>
> *(a long beat)* *Come back by the sound.*
>
> *(at the line)* ***I closed the sea. Do not ask me why yet.***

---

## Quest 8: The last boat

| | |
| --- | --- |
| Giver | Olun |
| Where | The fire, then the road to Ferry |
| Level | 4 or 5, after Counting crates |
| Time | 3 minutes of talk. The walk to Ferry is the start of Part 2 |
| What it is for, in the story | Olun knows the camp is waiting for something that will not come. He cannot leave his fire. He sends you to look |
| What it teaches | That the quest log will now point out of the camp |
| People | Olun, then Oda at Ferry |
| Fighting | None on the road |
| Boss | No |
| Reward | Rain hat, from Olun's own peg. Class experience 300 when you reach Oda |
| Opens | Part 2 |

**Text**

- Name: **The last boat**
- Offer: "Fen has told you a number. He tells everybody, and then tells them not to tell.
  A hundred and four days is a long time to sit. Walk to Ferry for me. Two minutes up the
  shore, at the river mouth. Ask Oda if her boat will sail."
- Accept: "And if it will not?" Accepted: "Then follow the river. Somebody should see what
  is up there, and it will not be me. I have a fire. Here. It was mine when I had
  somewhere to go." *(Gives the rain hat.)* Declined: "Then sit. The fire does not mind."
- Step 1, *Walk to Ferry and find Oda at the quay*. Nudge: "Ferry is up the shore, where
  the river meets the sea. Keep the water on your left."
- Done: see Oda, in Part 2.

**As you leave the ring of posts** the first time, one line, no speaker:
*Behind you someone puts wood on the fire. You do not need to look to know who.*

---

## The camp when nobody is talking to you

Two-person exchanges, heard in passing. The first six are built. Four are new.

- *(built)* **Fen:** Tam. Your posts are leaning. **Tam:** They are resting. **Fen:**
  They are resting on my crates.
- *(built)* **Tam:** Do you think the ships will come this season? **Fen:** Ise says so.
  **Tam:** That is not the same as yes.
- *(built)* **Ise:** The fog came in early again. **Olun:** It is breathing harder.
  **Ise:** Is that bad? **Olun:** Not yet.
- *(built)* **Maro:** My visor read something by the fire last night. Nothing was there.
  **Olun:** Something was there. **Maro:** Then why can I not see it?
- *(built)* **Ise:** Tam. The posts. **Tam:** Yes, Warden. Today. Today for certain.
  **Ise:** You said that yesterday.
- *(built)* **Maro:** How many crates of rope do we have? **Fen:** Eleven. **Maro:**
  Yesterday you said twelve. **Fen:** Yesterday there were twelve.
- *(new)* **Tam:** Another one came in on the last boat. **Fen:** That is four last boats
  this month. **Tam:** It must be a very tired boat.
- *(new, after Counting crates)* **Fen:** A hundred and four. **Ise:** You said eighty-one.
  **Fen:** I found some. **Ise:** Where? **Fen:** I counted better.
- *(new)* **Maro:** Why do you not look at the fire when you talk to it? **Olun:** Why do
  you look at everything?
- *(new, at night)* **Ise:** Is that light in the wreck brighter? **Olun:** A little.
  **Ise:** Since when? **Olun:** Since someone went in and was polite.

## If you come back later

Lines the camp has for what you did further up the strip.

| If | Who | Line |
| --- | --- | --- |
| `lamps-lit` | Ise | They say the fog road is lit to the end again. I can sleep a watch through, knowing that. I will not. But I could. |
| `heart-left` | Olun | Two of them awake, and each knows the other is. You carried that down a valley in your mouth and did not drop it. Sit. Eat. |
| `heart-left` | The light in the wreck | *Then there are two of us. That is enough to begin.* |
| `heart-taken` | Olun | You have a cell in your pack. I know what was in it. I held a lamp once for a man who did the same, and I did not stop him either. Sit. The fire does not mind. *(He does not say it is all right.)* |
| `heart-taken` | The light in the wreck | *I know. I felt it.* *(It does not speak to you again in this strip.)* |
| `heart-taken` | Fen | A cell. A whole one. Do you know what the ships paid? No. Nor does it matter now. Put it away. |
| `other-beacon` | Maro | A gold light. Beyond the gate. I have no column for that. I am going to need a larger book. |
| `other-beacon` | Olun | Gold. *(A long time.)* I knew one who wore that colour. Before your time. Before the posts. Go back up when the gate opens. I think it will, for you. *(Truth 4.)* |
