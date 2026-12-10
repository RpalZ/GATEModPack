// Idle thoughts (Raya, 10 Dec 2026: "a cool idle voice whenever a user is just walking around not doing anything...
// the voice comes the player themselves"). After a few minutes of wandering without fighting, mining, building or
// using things, the player thinks out loud: a line in their own voice, shown above the hotbar like the boss last words.
// Lines follow the story (Chapter I, II, III, the end) plus a few for night, rain and the deep.
// Text only for now: give a line a "sound" (registered in assets/gate/sounds.json) and it plays as well.
(function initializeIdleThoughts() {
  const DEFAULTS = { idleTicks: 150 * 20, cooldownTicks: 8 * 60 * 20, cooldownJitter: 4 * 60 * 20, movedWithin: 30 * 20 };
  function cfg() { try { return global.gateIdleConfig || DEFAULTS; } catch (e) { return DEFAULTS; } }   // tests swap in short times
  const DUNGEON = "dungeon_realm:dungeon";
  const COLOR = "#B8C4D6";
  const LINES = {
    one: [
      "Quiet out here. Too quiet for a world at war.",
      "The Pact sent me to find him, and I don't even know what he looks like.",
      "That scholar's journal... it has to lead somewhere.",
      "Every forest smells a little of rot lately.",
      "I need to get stronger. The next fight won't wait for me.",
    ],
    two: [
      "They call him a god. Gods don't hide.",
      "No magic signature at all. How do you hunt someone who leaves no trace?",
      "Every one of them spoke of him before they fell. I can't stop hearing it.",
      "The monsters are getting bolder. Or I'm getting slower.",
    ],
    three: [
      "The End is waiting. I can feel it from here.",
      "Whatever he is now, he was something else once.",
      "If I fall now, the Pact falls with me.",
    ],
    end: [
      "One door left, and then the Void.",
      "Strange... part of me almost pities him.",
    ],
    night: ["The nights feel heavier than they used to."],
    rain: ["Even the rain tastes of ash."],
    deep: ["Down here, the whispers are louder."],
  };

  let state = {};   // per player: last activity tick, last move tick, last position, next allowed line, last line
  global.gateIdleState = state;
  function st(player) {
    let k = String(player.uuid);
    if (!state[k]) state[k] = { active: player.server.tickCount, moved: 0, x: player.x, z: player.z, next: 0, last: "" };
    return state[k];
  }
  function active(player) { if (player && player.isPlayer && player.isPlayer()) st(player).active = player.server.tickCount; }

  function chapter(player) {
    let s = player.stages;
    if (s.has("dark_doppelganger")) return "end";
    if (s.has("ignis")) return "three";
    if (s.has("wither")) return "two";
    return "one";
  }

  function pick(player, last) {
    let pool = LINES[chapter(player)].slice(), level = player.level;
    if (!level.isDay()) pool = pool.concat(LINES.night);
    if (level.isRaining()) pool = pool.concat(LINES.rain);
    if (player.y < 30) pool = pool.concat(LINES.deep);
    let choices = pool.filter((l) => (typeof l === "string" ? l : l.text) !== last);
    let line = choices[Math.floor(Math.random() * choices.length)];
    return typeof line === "string" ? { text: line } : line;
  }

  function speak(player, line) {
    let ticks = Math.min(200, 50 + line.text.length * 2), name = player.username, server = player.server;
    player.paint({
      gateIdleName: { type: "text", text: name, x: 0, y: -92, alignX: "center", alignY: "bottom", scale: 1, color: COLOR, shadow: true, draw: "ingame" },
      gateIdleWords: { type: "text", text: "§o" + line.text, x: 0, y: -74, alignX: "center", alignY: "bottom", scale: 1.25, color: "#FFFFFF", shadow: true, draw: "ingame" },
    });
    if (line.sound) server.runCommandSilent(`execute as ${name} at @s run playsound ${line.sound} voice @s ~ ~ ~ 1 1`);
    server.scheduleInTicks(ticks, () => {
      let p = server.getPlayer(name);
      if (p) p.paint({ gateIdleName: { remove: true }, gateIdleWords: { remove: true } });
    });
  }

  function think(player) {
    let s = st(player), line = pick(player, s.last);
    s.last = line.text;
    s.next = player.server.tickCount + cfg().cooldownTicks + Math.floor(Math.random() * cfg().cooldownJitter);
    speak(player, line);
    return line.text;
  }
  global.gateIdleThink = think;   // for tests

  // anything that is "doing something" resets the idle clock; walking does not
  EntityEvents.hurt((event) => {
    if (event.entity.isPlayer()) active(event.entity);
    active(event.source.getPlayer());
  });
  BlockEvents.broken((event) => active(event.player));
  BlockEvents.placed((event) => active(event.entity));
  BlockEvents.rightClicked((event) => active(event.player));
  ItemEvents.rightClicked((event) => active(event.player));
  PlayerEvents.inventoryOpened((event) => active(event.player));

  PlayerEvents.tick((event) => {
    let player = event.player, now = event.server.tickCount;
    if (now % 20 !== 0) return;
    let s = st(player), dx = player.x - s.x, dz = player.z - s.z;
    if (dx * dx + dz * dz > 0.25) { s.moved = now; s.x = player.x; s.z = player.z; }
    if (now - s.active < cfg().idleTicks || now < s.next || now - s.moved > cfg().movedWithin) return;
    if (player.isSpectator() || player.isSleeping() || !player.isAlive() || String(event.level.getDimension()) === DUNGEON) return;
    think(player);
  });
})();
