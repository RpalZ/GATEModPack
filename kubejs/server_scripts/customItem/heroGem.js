// Right-clicking the Hero Gem takes the player to the Leaders' Hall.
// The hall is built on first use and rebuilt once after every $GameVersion change.
(function initializeHeroGem() {
  let $BlockPos = Java.loadClass("net.minecraft.core.BlockPos");

  let inHall = "execute in gate:leaders_world run ";
  let building = false;
  let waiting = []; // names of players to send once the hall is ready

  function send(server, name) {
    server.runCommandSilent(inHall + `tp ${name} 15 103 99`);
    let player = server.getPlayer(name);
    if (player) player.setStatusMessage("");
  }

  function isCurrent(server) {
    let data = server.persistentData;
    return data.getBoolean("hallwayGenerated") && data.getString("version") == $GameVersion;
  }

  // Entities load after their chunks do. Clearing too early would leave the old leaders standing.
  function isLoaded(level) {
    for (let x = -32; x <= 16; x += 16) {
      for (let z = -32; z <= 192; z += 16) {
        if (!level.isPositionEntityTicking(new $BlockPos(x, 101, z))) return false;
      }
    }
    return true;
  }

  function finish(server, built) {
    server.runCommandSilent(inHall + "forceload remove all");
    building = false;
    let names = waiting;
    waiting = [];
    names.forEach((name) => {
      if (built) return send(server, name);
      let player = server.getPlayer(name);
      if (player) player.setStatusMessage(Text.of("The Leaders' Hall is still forming. Try again.").yellow().italic());
    });
  }

  function build(server, level, triesLeft) {
    if (!isLoaded(level)) {
      if (triesLeft <= 0) return finish(server, false);
      server.scheduleInTicks(20, () => build(server, level, triesLeft - 1));
      return;
    }

    let old = [];
    level.getEntities().forEach((entity) => {
      if (String(entity.type).startsWith("easy_npc:")) old.push(entity);
    });
    old.forEach((entity) => entity.discard());

    let placed = server.runCommandSilent(inHall + "place template gate:story/main/leaders_hallway 0 100 0 none none");
    if (placed) {
      server.runCommandSilent(inHall + "setworldspawn 15 103 99");
      server.persistentData.merge({ hallwayGenerated: true, version: $GameVersion });
    }
    server.scheduleInTicks(5, () => finish(server, !!placed));
  }

  ItemEvents.rightClicked("kubejs:hero_gem", (event) => {
    let player = event.getPlayer();
    let server = event.getServer();
    let name = String(player.username);

    player.setStatusMessage(Text.of("You feel your feet lifted...").yellow().italic());

    if (!building && isCurrent(server)) {
      server.scheduleInTicks(20, () => send(server, name));
      return;
    }

    if (waiting.indexOf(name) < 0) waiting.push(name);
    if (building) return;
    building = true;
    server.runCommandSilent(inHall + "forceload add -30 -30 30 200");
    server.scheduleInTicks(20, () => build(server, server.getLevel("gate:leaders_world"), 30));
  });
})();
