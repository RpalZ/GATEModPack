# GATE dialogue and trading data

Everything a speaker says and sells lives in the JSON files in this folder. The engine is `kubejs/server_scripts/dialogue/engine.js`; the screen is in the GATE Core mod (0.2.0 or newer). Edit a file, then run `/reload` (or restart the world). The server log prints `[GATE dialogue] N speakers, M traders` and lists any problem, such as an unknown item.

| Folder | What |
| --- | --- |
| `npcs/` | One file per speaker: who it is, its talking sound, and its conversation. |
| `trades/` | One file per trader: the offers, stock and discount. |

The ten leaders and the villager files are generated: the leaders by `projects/gate/dialogue-data/leaders.py`, villagers and the quartermaster by `dialogue-data/villagers.py` (both in the Automata repo). Small text fixes can go straight into the JSON; bigger changes are easier in the scripts.

## Who opens the screen

Right-clicking an entity that a speaker file matches opens the GATE screen, as long as the player has GATE Core 0.2.0 (players without it keep the old menus).

- Sneak-right-click a villager: the plain vanilla trade screen.
- Creative mode, sneak-right-click an Easy NPC: the Easy NPC editor.
- Baby villagers and a villager clicked with a bundle (the orc robbing trick) are left alone.

## Speaker file (`npcs/*.json`)

```json
{
  "id": "prometheus",
  "match": { "type": "easy_npc:humanoid", "name": "Prometheus" },
  "name": "Prometheus",
  "title": "The Human Ambassador",
  "race": "human",
  "color": "835432",
  "blip": { "sound": "gate:dialogue.plain", "pitch": 0.82, "vary": 0.04 },
  "trade": "prometheus",
  "tradeLine": "Trade? Sure. Pick freely.",
  "start": [ { "if": { "notSeen": "first" }, "go": "first" }, { "go": "hub" } ],
  "nodes": { "first": { "say": "...", "go": "hub" } }
}
```

| Field | Meaning |
| --- | --- |
| `match` | `type` is the entity id; `name` (optional) must be the start of its custom name. Files with a name are checked first. |
| `name`, `title` | Shown on the name plate. `@entity` uses the entity's own name (villagers get their profession). |
| `race` | The speaker's race, used by `ownRace`. |
| `color` | Name plate colour (hex, no `#`). |
| `blip` | Talking sound: `sound` (one of `gate:dialogue.deep/rough/bubbly/airy/sharp/hollow/soft/plain`), `pitch`, `vary` (random wobble per letter), `spread` (each entity of this kind gets its own fixed pitch within ±spread). |
| `trade` | Trader file id, or `@profession` for `villager_<profession>`. |
| `tradeLine` | What the speaker says on the trade screen (a string or `variants`). |
| `start` | List of `{if, go}`; the first that matches picks the first node. |
| `nodes` | The conversation. |

### Nodes

| Field | Meaning |
| --- | --- |
| `say` | A line, or a list of lines (one page each). |
| `variants` | List of `{if, say}`; the first that matches is said. |
| `random` | List of `{if, say}`; one is picked at random from those that match, preferring the ones with conditions (70% of the time). |
| `do` | Actions run when the node opens (see below). |
| `choices` | Reply buttons: `{text, go, do, if, need, hint, leave}`. `if` hides the choice; `need` shows it greyed out with `hint` underneath. `leave` styles it as the goodbye. |
| `go` | Where to go after the last page when there are no choices. |
| `backTo`, `backText` | Adds a back button (default text "Back."). |

Text placeholders: `@player` (the player's name), `@npc` (the speaker's name), `@race` (the player's race).

### Conditions (`if`, `need`)

All keys in one object must match. Use `any`, `all` and `not` to combine.

| Key | True when |
| --- | --- |
| `stage`, `notStage` | The player has (has not) this game stage. |
| `chapter` | `one`, `two` (after the Wither), `three` (after Ignis), `end` (after the Dark Doppelganger). |
| `step`, `stepBelow`, `nextStep` | Story step reached, story step not yet reached, the next boss is this one. |
| `race`, `notRace`, `ownRace` | The player's race is (is not) this, or matches the speaker's. |
| `raceQuest` | `[race, n]`: race quest n of that race is done. `race` may be `@npc` or `@player`. |
| `quest` | This FTB quest id is done. |
| `wardenDead` | The Warden fight is done. Only call the Warden human under this condition. |
| `seen`, `notSeen` | The player has (has not) opened this node of this speaker before. |
| `flag`, `notFlag` | A flag set by the `flag` action. |
| `time` | `day` or `night`. `weather`: `clear`, `rain`, `thunder`. |
| `profession`, `dimension` | The villager's profession, the dimension id. |
| `chance` | Random, 0 to 1. |
| `hasTrades`, `hasVanilla` | The speaker has GATE offers / vanilla trades. |

### Actions (`do`)

| Key | Does |
| --- | --- |
| `trade` | Opens the trade screen. |
| `vanilla` | Opens the vanilla villager trades. |
| `close` | Ends the conversation. |
| `go` | Jumps to a node. |
| `raceChange` | `{stars, item, race}`: takes the Nether Stars and item and changes the player's race (the old leader cost). |
| `flag`, `unflag` | Sets or clears a flag on the player. |
| `met` | Marks the leader of this race as met (book topic). |
| `command` | Runs a command as the server, at the player. |
| `sound` | Plays a sound to the player. |

## Trader file (`trades/*.json`)

```json
{
  "id": "villager_weaponsmith",
  "stockPer": "entity",
  "discount": { "race": "human", "percent": 20 },
  "offers": [
    { "id": "9mm",
      "give": [ { "item": "minecraft:copper_ingot", "count": 6 }, { "item": "minecraft:gunpowder", "count": 2 } ],
      "get":  [ { "item": "tacz:ammo", "count": 24, "nbt": "{AmmoId:\"tacz:9mm\"}" } ],
      "stock": 6,
      "if": { "stage": "umvuthi" }, "lock": "After Umvuthi", "hide": false }
  ]
}
```

| Field | Meaning |
| --- | --- |
| `stockPer` | `player`: each player has their own stock (leaders). `entity`: the stock belongs to that villager. |
| `discount` | Players of this race pay `percent` less (rounded, never below 1). |
| `give`, `get` | Item lists: `item`, `count`, optional `nbt` (SNBT; items must contain at least these tags). |
| `stock` | How many times it can be bought per in-game day. Leave out for no limit. |
| `if`, `lock`, `hide` | Condition to unlock, the greyed-out text while locked, or hide it until unlocked. |

Shift-click buys 5. The server checks and takes the items from the main inventory (not armour or offhand), so there are no item slots to duplicate. Stock refills at each new in-game day.
