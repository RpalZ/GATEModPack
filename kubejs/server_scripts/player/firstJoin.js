(function initializeFirstJoin() {
  let spawnDragonCleanupKey = "gateSpawnDragonCleanupDone";
  let raceProtectionKey = "gateAwaitingRaceSelection";
  let spawnProtectionRadius = 500;
  let dragonTypes = {
    "iceandfire:fire_dragon": true,
    "iceandfire:ice_dragon": true,
    "iceandfire:lightning_dragon": true,
  };

  function isTamed(entity) {
    try {
      return entity.isTame();
    } catch (error) {
      return false;
    }
  }

  function getSelectedRace(player) {
    try {
      return getOriginRace(player.getNbt()) || "";
    } catch (error) {
      return "";
    }
  }

  function removeLoadedSpawnDragons(event, player) {
    let level = event.server.getLevel("minecraft:overworld");
    if (!level) {
      throw new Error("Could not access the Overworld");
    }

    let spawn = level.getSharedSpawnPos();
    let spawnX = spawn.getX() + 0.5;
    let spawnZ = spawn.getZ() + 0.5;
    let radiusSquared = spawnProtectionRadius * spawnProtectionRadius;
    let dragonsToRemove = [];

    // level.entities contains only currently loaded entities. This avoids
    // force-loading thousands of chunks around spawn for a one-time cleanup.
    level.entities.forEach((entity) => {
      // KubeJS remaps getType() to the namespaced entity ID string.
      let type = entity.getType();
      if (!dragonTypes[type] || isTamed(entity)) return;

      let deltaX = entity.x - spawnX;
      let deltaZ = entity.z - spawnZ;
      if (deltaX * deltaX + deltaZ * deltaZ > radiusSquared) return;

      dragonsToRemove.push(entity);
    });

    let removed = 0;
    dragonsToRemove.forEach((dragon) => {
      try {
        // discard() removes the dragon without creating free drops or XP.
        dragon.discard();
        removed++;
      } catch (error) {
        console.error(
          `[SpawnSafety] Could not remove ${dragon.getType()} near spawn: ${error}`,
        );
      }
    });

    console.log(
      `[SpawnSafety] Initialized world spawn for ${player.username}: removed ${removed} ` +
      `loaded wild Ice and Fire dragon(s) within ${spawnProtectionRadius} blocks of spawn`,
    );
  }

  PlayerEvents.loggedIn((event) => {
    let player = event.getPlayer();
    let playerPersistent = player.persistentData;
    let serverPersistent = event.server.persistentData;
    let isFirstJoin = !playerPersistent.getBoolean("firstJoined");

    if (isFirstJoin) {
      playerPersistent.putBoolean(raceProtectionKey, true);
    }
    if (playerPersistent.getBoolean(raceProtectionKey)) {
      player.setInvulnerable(true);
    }

    if (!serverPersistent.getBoolean(spawnDragonCleanupKey)) {
      if (!isFirstJoin) {
        // This is an established world created before the world-scoped flag.
        // Mark it complete without risking player-owned dragons around spawn.
        serverPersistent.putBoolean(spawnDragonCleanupKey, true);
        console.log(
          "[SpawnSafety] Existing world detected; skipped retroactive spawn dragon cleanup",
        );
      } else {
        try {
          removeLoadedSpawnDragons(event, player);
          serverPersistent.putBoolean(spawnDragonCleanupKey, true);
        } catch (error) {
          // Leave both flags unset so initialization retries next login.
          console.error(`[SpawnSafety] Spawn dragon cleanup failed: ${error}`);
          return;
        }
      }
    }

    if (!isFirstJoin) return;

    playerPersistent.putBoolean("firstJoined", true);

    player.notify(
      Text.of("Welcome to GGM!"),
      Text.of("Check out your questbook to get started!"),
    );
  });

  PlayerEvents.tick((event) => {
    let player = event.getPlayer();
    let playerPersistent = player.persistentData;
    if (!playerPersistent.getBoolean(raceProtectionKey)) return;

    // Reassert protection in case another mechanic changed the entity flag.
    player.setInvulnerable(true);
    if (event.server.tickCount % 5 !== 0) return;

    let race = getSelectedRace(player);
    if (!race || race === "origins:empty") return;

    playerPersistent.putBoolean(raceProtectionKey, false);
    player.setInvulnerable(false);
    console.log(
      `[SpawnSafety] ${player.username} selected ${race}; first-join protection removed`,
    );
  });
})();
