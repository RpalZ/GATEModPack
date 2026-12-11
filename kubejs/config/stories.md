# GATE: stories and mechanics

How the story fits together, what each race's quests do, and where to change things. `lore.md` is the original plan; this file is what is in the game (version 0.4.0).

## The story in one minute

Ten races fought the Great War. Nine have magic. Humans burned their spellbooks and built guns. One human mage refused. His own people hunted him, and he asked every other race for help. **Every one of them turned him away.** He fled to the Void, learned dark magic and came back as the Night Warden, with the Miasma.

Nobody knows the Warden is that human. Each race only holds one piece: the day he came to *their* door.

### How the secret comes out

| When | What the player learns |
| --- | --- |
| Race quest 1 | An old book: a nameless human mage once asked our people for help, and we said no |
| Chapter I | The Warden is a monster from the Void |
| After the Wither | The ten leaders hint that something is off (no mana, thinks like a general, human blood) |
| Race quest 4 | Your own leader admits they were there and feels guilty |
| Chapter III | The Warden dies in a human library |
| Race quest 5 | You connect them: the Warden is the human from the book |
| Race quests 6 and 7 | You choose what your people do about it |

**Rule when writing more:** never say the Warden is human before the Warden dies. An automatic test checks that race quests 1 to 4 do not mention the Warden.

## Every race story has the same shape

1. **The book.** Tick the box, get a readable book.
2. **The grudge.** Kill an old enemy of your race.
3. **The trial.** Kill monsters the way your race fights. Kills made before the quest count too.
4. **Ask your leader.** Needs the Hero Gem quest (after the Wither). Talk to your leader in the Leaders' Hall.
5. **The truth.** Needs the Night Warden dead.
6. or 7. **The choice.** Pick one; the other locks. It gives a small bonus.

**The bonus** works only while you are that race, so nobody can collect all ten by changing race. After changing race it updates the next time you die or log in. Quest progress is shared by a team, so a team makes each choice once, together.

## The ten races

### Human (leader: Prometheus)
**Their shame:** they hunted their own mages.
1. *What We Burned*: The Burning List, scholars who were hunted. One name is scratched out.
2. *The Other Side*: kill 3 Necromancers.
3. *Our Own Kind of Magic*: kill 25 monsters with TaCZ guns.
4. *Ask Prometheus*: "So you found it. My grandfather signed those orders. One name we scratched out ourselves, because he got away. I never asked where he ran to. I should have."
5. *The Last Name*: the Warden is the scratched-out name.
6. *Burn the List* (10% more gun damage) **or** *Write His Name* (100 maximum mana)

### Vampire (leader: Vlad)
**Their shame:** he begged them to stop the hangings; they kept drinking.
1. *The Red Guest Book*: the book "The Red Guest Book".
2. *Unwelcome*: destroy two Iron Golems.
3. *Night Shift*: kill 15 monsters at night. Earlier kills count.
4. *Ask Vlad*: "You read my guest book? Rude. Yes, he sat right there. He begged me to stop the hangings. I poured another glass. I have not enjoyed one since."
5. *A Familiar Taste*: The Warden's blood is on your hands, and you know the taste. Vlad was right. It is human, and it once sat at your family's table asking for help.
6. *Drink to Him* (10% stronger blood magic) **or** *Close the Book* (2 extra hearts)

### Elf (leader: Linaeth)
**Their shame:** he asked to learn their songs; they laughed.
1. *Songs Not Taught*: the book "Songs Not Taught".
2. *Axes in the Wood*: kill five Pillagers.
3. *Unseen Hand*: kill 15 monsters from a distance, with arrows or spells. Earlier kills count.
4. *Ask Linaeth*: "The songbook... I wrote that page. He sang us one verse of his own, quite badly, and a flower opened. I told everyone it was the wind."
5. *The Flower*: In the Warden's library a pressed flower marks a page. You know the kind. It only opens for a song. He was the human your choir laughed at.
6. *Plant the Flower* (10% stronger nature magic) **or** *Sing His Verse* (5% more speed)

### Orc (leader: Or'Fal)
**Their shame:** he healed their captain's leg; they threw him in a river.
1. *Captain's Count*: the book "Captain's Count".
2. *Pointy Hats*: kill three Witches.
3. *Up Close*: kill 20 monsters up close. Earlier kills count.
4. *Ask Or'Fal*: "Ha! Captain's book! Captain was Or'Fal's mother. Tiny mage fixed her leg. She threw tiny mage in the river. Orcs take no gifts. Stupid orcs."
5. *Tiny Mage*: The Warden fought like a general, but he was small under that cloak. Small and human. He fixed the captain's leg, and your people threw him in a river.
6. *Pay the Debt* (2 extra hearts) **or** *Break the Rule* (10% more melee damage)

### Merfolk (leader: Mer'Kol)
**Their shame:** he paid for passage; they sent his raft back out to sea.
1. *Harbor Log*: the book "Harbor Log".
2. *Sailors Who Stayed*: kill ten Drowned.
3. *Home Water*: kill 15 monsters while you are in water. Earlier kills count.
4. *Ask Mer'Kol*: "My harbor log! Fish... forgive me. He paid with his last coin and no port would take him. So I put him back on the raft. The tide was going out."
5. *Fading*: The whales sang one word when the Miasma came: 'fading'. It was never a threat. It was a human on a raft, talking to the only ones who would listen.
6. *Bring Him Ashore* (10% stronger aqua magic) **or** *Harden the Harbor* (4 extra armor)

### Dragonborne (leader: Sirith)
**Their shame:** he climbed nine days to warn them about guns; they threw him off the ledge.
1. *Roost Ledger*: the book "Roost Ledger".
2. *Arrows From Below*: kill 15 Skeletons.
3. *Death From Above*: kill 15 monsters while your feet are off the ground. Earlier kills count.
4. *Ask Sirith*: "He climbed nine days to warn us about the guns. I had him thrown from the ledge. That spring they shot my brother. Do not look at me like that."
5. *Nine Days*: His hands were scarred under the gloves, old burns from hot rock. The Warden was the human who climbed nine days to save your kind.
6. *Carve His Name* (10% stronger fire magic) **or** *Guard the Climb* (4 extra armor)

### Celestial (leader: Kaska)
**Their shame:** he asked for one night of shelter; they wrote that he had no soul.
1. *Gate Log*: the book "Gate Log".
2. *Let Them Rest*: kill three Necromancers. They come out at night.
3. *Mercy*: kill 20 undead monsters. Earlier kills count.
4. *Ask Kaska*: "The gate log. My writing was neater then. I wrote 'no soul' beside his name so the others would not have to feel it. So I would not have to."
5. *No Soul*: You prayed over the Warden's body and felt a soul leave. A human soul, tired and grieving. It was the one your temple wrote off as missing.
6. *Light a Candle* (10% stronger holy magic) **or** *Open the Gate* (2 extra hearts)

### Stormkin (leader: Zeliot)
**Their shame:** he asked for one spark, to join magic and machines; they sent a lightning bolt.
1. *The Copper Letter*: the book "The Copper Letter".
2. *Stolen Spark*: kill eight Creepers.
3. *Never Standing Still*: kill 15 monsters while sprinting. Earlier kills count.
4. *Ask Zeliot*: "That letter! He asked for one spark, to prove magic and machines could share a wire. We sent a lightning bolt instead. It missed by a hair."
5. *One Spark*: The Warden's scythe hums like a machine and cuts like a spell. Both at once, just as the letter promised. He was human, and he made it work alone.
6. *Share the Spark* (10% stronger lightning magic) **or** *Outrun the Guilt* (5% more speed)

### Yeti (leader: Ye'R)
**Their shame:** he came half frozen; they did not open the gate.
1. *Gatekeeper's Book*: the book "Gatekeeper's Book".
2. *Cold Company*: kill five Strays. They live in the snow.
3. *Snowed In*: kill 15 monsters in a snowy place. Earlier kills count.
4. *Ask Ye'R*: "Where'd you dig that up? I was on the gate that night. I had the key in my paw. The elders said no, and I was cold, so I went to bed. I kept the key."
5. *Footprints*: The Warden's library is cold like an empty house. On a shelf is a goat-chewed curtain ring from your gate. He was human. He kept it all this time.
6. *Keep the Gate Open* (10% stronger ice magic) **or** *Carry the Key* (2 extra hearts)

### Enderian (leader: Endronuscalia)
**Their shame:** he asked the way out of the Void for a hundred years; they knew and never answered.
1. *What the Dark Said*: the book "What the Dark Said".
2. *The Nameless*: kill five Endermen.
3. *Closer to the Dark*: kill 15 monsters deep underground, below Y 0. Earlier kills count.
4. *Ask Endronuscalia*: "A Listener's notes. A hundred years it asked us the way out. We knew the way. We only wished to hear what it would ask next."
5. *The Way Out*: On the Warden's wall are the same questions, over and over, in a human hand. The last one is crossed out. He stopped asking and found the way out alone.
6. *Answer Him* (10% stronger ender magic) **or** *Keep Counting* (100 maximum mana)

## What the leaders say to everyone

Every leader has two buttons for any player. Prometheus also has "I found a list." and the other nine have "I found this book."

| Leader | The Great War? | What is the Warden? |
| --- | --- | --- |
| Prometheus | Nine races had magic. We had graves. So we burned our spellbooks and built guns. The Council calls that courage. I have read the list of scholars who refused to burn theirs. It was not a short list. | The mages say nothing living could fight without mana. @initiator, I fight without mana every day. I haven't told the Council that. I would rather be wrong. |
| Linaeth | We sang for peace for a hundred years. The humans answered with gunfire. Once, a hooded stranger begged us to teach them. A human, wanting magic! We laughed. They thanked us anyway. I still remember that. | Its spells are ugly things, forced together like gears. Real magic grows. This was built. I cannot imagine what sort of creature would even try. |
| Ye'R | We sat out most of the war. Too hot. One winter a stranger came to our gate, half frozen, carrying more books than food. The elders said no. By morning there were only footprints. I wanted to open that gate. | People say it feels nothing. I don't buy it. The Miasma is cold, but not winter cold. It's cold like an empty house. |
| Sirith | I burned armies before your grandmother drew breath. Then a human shot my brother out of the sky with a tube of iron. I hated them for it. I also respected them. Do not repeat that. | The Ashlord was my vice general until the Miasma took him. It did not break him. It promised him something. Mindless beasts do not make promises. |
| Endronuscalia | The Void took no side. We listened. Thousands fell screaming into the dark, and none of them lasted. Well... one did. That one did not scream. It asked questions. | We heard your Warden long before it had a name. It counts, you know. In the dark, over and over, as if afraid to lose its place. Gods do not count, @initiator. |
| Vlad | Ah, the war. I dined very well. The humans called us monsters, then hanged their own mages in the square. I watched from the rooftops. I have never felt so civilised. | I went and smelled this Miasma. Under all that rot there is blood. Old, thin and terribly familiar. The Council says I am mistaken. I am never mistaken about blood. |
| Or'Fal | Best days of my life! Elves are smug, angels are loud, humans are tiny. But the humans never ran! No claws, no magic, just guns and nerve. Or'Fal likes that. | The Warden doesn't fight like a beast! It hits the strong first and cuts the roads. That's a general's head! I told the mages. They told Or'Fal to sit down. |
| Kaska | We believed heaven chose our side. So did everyone. A human once begged at our temple for shelter from their own kind. I said a people who threw away magic had no soul to save. I was very young. | I prayed over the Miasma and expected hatred. I felt grief. I have told no one else. Please, @initiator, when you find it, look before you strike. |
| Zeliot | Storms do not sign treaties, yet here I stand. The humans caught our lightning and locked it in copper wire. An insult! Also clever. Mostly an insult. | Everything that lives gives off a spark of mana. The Warden gives none. I know only one race so quiet. But they cannot cast, so it cannot be them. Can it? |
| Mer'Kol | Fish... I mean, war is terrible. Human ships leaked oil for years. Sailors told stories too, of a mage with no country, paying for passage to anywhere. No port let that mage ashore. | When the Miasma reached the deep, our whales went silent. Then they sang one word, over and over. We had to ask a human what it meant. It means 'fading'. |

## Mechanics

**Miasma.** 8% of monsters that spawn naturally in Overworld forests, or underground below Y 50, become Corrupted: 1.5 times the health, a purple name, dark particles. A player who kills one gets 1 or 2 emeralds and a 25% chance of arcane essence. It never puts effects on players, and spawners and bosses are left out. It ends for the whole world when the Night Warden dies, except for the copies in the repeatable dungeons.

**Leaders' Hall updates.** The hall is saved in each world, so changing its file does not change old worlds. When `$GameVersion` goes up, the next Hero Gem used in a world rebuilds the hall once. **Raise the version every time the hall changes.**

**Scroll Shops.** Each race's shop needs only that race's own upgrade orb.

## Where to change things

| To change | Edit |
| --- | --- |
| Quest text, goals, rewards | In the game's quest editor, or `config/ftbquests/quests/chapters/` |
| Trial kinds and kill counts, bonuses | `kubejs/server_scripts/ftbQuests/raceStories.js` (change the number in the quest text too) |
| Leader and villager dialogue, trades | `kubejs/gate/npcs/` and `kubejs/gate/trades/` (see `kubejs/gate/README.md`); needs GATE Core 0.2.0. Leader positions and skins stay in `kubejs/data/gate/structures/story/main/leaders_hallway.nbt`, then raise `$GameVersion` |
| `$GameVersion` | `kubejs/server_scripts/globals/main.js` |
| Miasma numbers | Top of `kubejs/server_scripts/miasma/Corrupted.js` |
| Questbook colors | `kubejs/assets/ftbquests/ftb_quests_theme.txt` |
| Questbook banners and panels | `kubejs/assets/gate/textures/quests/` |

## Before releasing

From the `minecraft` folder:

```bash
node --test kubejs/tests/pack.test.mjs
```

Two traps found while building this:
- **Never use Forge's mob spawn events (`MobSpawnEvent`) in a script.** They also run while land is being generated, where a script can freeze the whole game.
- **Chunks load before the mobs inside them.** Clearing the hall too early left old leaders next to new ones.

## How the questbook looks

- **Race pages:** own color, banner, emblem, and a STORY and a MAGIC (or SUPPLIES) panel.
- **Main chapters:** every boss and story step has a round medallion with its name. The order of the quests, what they ask for and what they give did not change. **The GATE / GUNS / MAGIC letters are Raya's title art: leave them alone.** An automatic test counts their blocks.
- **Portals are Raya's signature art: never remove them, and give every quest that leads to another dimension one.** Now: Undergarden, Leaders' Hall, Nether, the End (its ring holds the twelve eyes the player collects), the Gate, the Night Warden's rift and the dungeons. They use the game's own textures, so most of them move. An automatic test checks Raya's originals are there.
- **Technology:** five panels (guns, vehicles, armor, power, automation) around the first quest. **Magic:** Iron's Spellbooks on the left, Ars Nouveau on the right. **Black Market:** one panel per shop, one row per rarity.
- **Text:** the main chapters and the ??? page are serious and plain: short sentences, no slang, no contractions in the narration, no jokes about the game (Raya, 9 Dec 2026: the casual version was "too informal"). The technology, magic and market pages are guides, not story, and stay casual, in Raya's voice (`brain/voice.md` in Automata).

Changing things:

- Names and prices drawn on the medallions and shop panels are **part of the pictures** (`kubejs/assets/gate/textures/quests/`). Change a price in a quest and the picture must be redone.
- Picture file names must be lowercase, or the game shows pink squares.
- Pictures are drawn at 6/7 size, so their width and height in the chapter files are multiplied by 7/6.
- `autofocus_id` in a chapter file is the quest the page opens on. Do not use the Black Market's main quest: the mouse lands on it and all 65 lines light up.
- Page colors: `kubejs/assets/ftbquests/ftb_quests_theme.txt`.

## Boss last words

When one of the 20 bosses dies (the Forgotten Guardian is not a boss), players within 128 blocks hear it speak and see its words above the hotbar. Everyone else gets a chat line. The script is `server_scripts/ftbQuests/entityGate/bossDeathLines.js`, the sounds are in `assets/gate/sounds/boss`. Both are made by `projects/gate/boss-voices` in Automata: change `lines.py`, run `voices.py` (costs ElevenLabs credits), `check.py`, then `build.py`.
