// What a boss says as it dies: a voice and a subtitle for players nearby, a chat line for everyone else.
// Made by projects/gate/boss-voices in Automata. "parts" are [game ticks after the voice starts, words on screen].
const bossDeathLines = [
  {"entity": "mowziesmobs:umvuthi", "sound": "gate:boss.umvuthi", "color": "#FFAA00", "end": 137, "parts": [[2, "The sun... it sets on me..."], [70, "Why is the sky so dark?"]]},
  {"entity": "minecraft:elder_guardian", "sound": "gate:boss.elder_guardian", "color": "#55FFFF", "end": 134, "parts": [[2, "The sea remembers..."], [58, "Something foul leaks into the deep..."]]},
  {"entity": "block_factorys_bosses:sandworm", "sound": "gate:boss.sandworm", "color": "#FFAA00", "end": 177, "parts": [[2, "Hungry... so hungry... so hungry..."], [110, "Even the sand is rotting..."]]},
  {"entity": "mowziesmobs:frostmaw", "sound": "gate:boss.frostmaw", "color": "#55FFFF", "end": 120, "parts": [[2, "So cold..."], [38, "I never felt cold before..."]]},
  {"entity": "block_factorys_bosses:infernal_dragon", "sound": "gate:boss.infernal_dragon", "color": "#FF5555", "end": 87, "parts": [[2, "I don't know what has gotten into me..."]]},
  {"entity": "undergarden:forgotten_guardian", "sound": "gate:boss.forgotten_guardian", "color": "#55FF55", "end": 143, "parts": [[2, "I guarded this place so long..."], [59, "I forgot what I was guarding..."]]},
  {"entity": "minecraft:wither", "sound": "gate:boss.wither", "color": "#FF5555", "end": 110, "parts": [[2, "Fools..."], [32, "You will regret going further..."]]},
  {"entity": "cataclysm:ancient_remnant", "sound": "gate:boss.ancient_remnant", "color": "#FFFF55", "end": 105, "parts": [[2, "Rahhhh...!"]]},
  {"entity": "cataclysm:scylla", "sound": "gate:boss.scylla", "color": "#7799FF", "end": 94, "parts": [[2, "I wish you good luck"], [27, "onto the next one, warrior..."]]},
  {"entity": "cataclysm:the_harbinger", "sound": "gate:boss.the_harbinger", "color": "#FF5555", "end": 91, "parts": [[2, "Core failing..."], [37, "He sees you now..."]]},
  {"entity": "cataclysm:maledictus", "sound": "gate:boss.maledictus", "color": "#44CC44", "end": 120, "parts": [[2, "Impossible..."], [39, "You will pay with your next life..."]]},
  {"entity": "irons_spellbooks:dead_king", "sound": "gate:boss.dead_king", "color": "#AAAAAA", "end": 101, "parts": [[2, "He promised me"], [27, "I would never die again..."]]},
  {"entity": "cataclysm:the_leviathan", "sound": "gate:boss.the_leviathan", "color": "#CC66FF", "end": 153, "parts": [[2, "I swallowed the ships..."], [47, "Now the sea swallows me..."]]},
  {"entity": "irons_spellbooks:fire_boss", "sound": "gate:boss.fire_boss", "color": "#FFFF55", "end": 98, "parts": [[17, "Flames burn out quick, don't they?"]]},
  {"entity": "block_factorys_bosses:underworld_knight", "sound": "gate:boss.underworld_knight", "color": "#FF5555", "end": 118, "parts": [[2, "My oath is broken..."], [53, "Burn me with my brothers..."]]},
  {"entity": "cataclysm:netherite_monstrosity", "sound": "gate:boss.netherite_monstrosity", "color": "#FF4444", "end": 101, "parts": [[2, "Finally free from this prison..."]]},
  {"entity": "cataclysm:ignis", "sound": "gate:boss.ignis", "color": "#FF5555", "end": 100, "parts": [[2, "I've been bested..."], [43, "I am sorry, my lord..."]]},
  {"entity": "minecraft:ender_dragon", "sound": "gate:boss.ender_dragon", "color": "#FF55FF", "end": 102, "parts": [[2, "You can't go near him..."], [54, "not yet..."]]},
  {"entity": "cataclysm:ender_guardian", "sound": "gate:boss.ender_guardian", "color": "#FF55FF", "end": 101, "parts": [[2, "No..."], [25, "I shouldn't let you..."]]},
  {"entity": "darkdoppelganger:dark_doppelganger", "sound": "gate:boss.dark_doppelganger", "color": "#CC66FF", "end": 115, "parts": [[2, "Alas... I couldn't protect you"], [56, "as the final bulwark..."]]},
  {"entity": "traveloptics:the_nightwarden", "sound": "gate:boss.nightwarden", "color": "#CC66FF", "end": 239, "parts": [[2, "After all these years..."], [56, "I tried my best,"], [88, "knowing it will be my demise..."], [138, "Thank you, player..."], [170, "For you have freed me from reality..."]]}
];

const bossSubtitleRange = 128;
let bossSubtitleTurn = 0;

function showBossSubtitle(player, name, color, words) {
  player.paint({
    gateBossName: { type: "text", text: name, x: 0, y: -92, alignX: "center", alignY: "bottom", scale: 1, color: color, shadow: true, draw: "ingame" },
    gateBossWords: { type: "text", text: "§o" + words, x: 0, y: -74, alignX: "center", alignY: "bottom", scale: 1.5, color: "#FFFFFF", shadow: true, draw: "ingame" },
  });
}

function hideBossSubtitle(player) {
  player.paint({ gateBossName: { remove: true }, gateBossWords: { remove: true } });
}

function playBossDeathLine(server, boss, line) {
  let name = String(boss.getName().getString());
  let words = line.parts.map((p) => p[1]).join(" ");
  let turn = ++bossSubtitleTurn;
  let dimension = String(boss.level.getDimension());
  let names = [];

  server.players.forEach((player) => {
    let dx = player.x - boss.x, dy = player.y - boss.y, dz = player.z - boss.z;
    let near = String(player.level.getDimension()) === dimension && dx * dx + dy * dy + dz * dz <= bossSubtitleRange * bossSubtitleRange;
    if (!near) return player.tell(Text.of(`[${name}] : ${words}`).color(line.color).italic());
    let username = String(player.username);
    names.push(username);
    player.persistentData.putInt("gateBossTurn", turn);
    server.runCommandSilent(`execute as ${username} at @s run playsound ${line.sound} voice @s ~ ~ ~ 1 1`);
  });

  // a newer boss line takes over the screen; players are looked up again because they may have died or left
  let each = (fn) => server.players.forEach((player) => {
    if (names.indexOf(String(player.username)) >= 0 && player.persistentData.getInt("gateBossTurn") === turn) fn(player);
  });
  line.parts.forEach((part) => server.scheduleInTicks(Math.max(part[0], 1), () => each((player) => showBossSubtitle(player, name, line.color, part[1]))));
  server.scheduleInTicks(line.end, () => each((player) => hideBossSubtitle(player)));
}

bossDeathLines.forEach((line) => {
  EntityEvents.death(line.entity, (event) => {
    if (event.level.isClientSide()) return;
    let boss = event.entity;
    // some bosses "die" more than once
    if (boss.persistentData.getBoolean("gateLastWords")) return;
    boss.persistentData.putBoolean("gateLastWords", true);
    playBossDeathLine(event.server, boss, line);
  });
});
