// Every village gets a Gun Dealer (Raya, 11 Dec 2026: "for every village, there should be a gun dealer accepting
// emeralds or gun scraps for ammo or level 2 guns"). The dealer is a master weaponsmith named "Gun Dealer"; the talk
// menu and trades come from kubejs/gate/npcs/gun_dealer.json and kubejs/gate/trades/gun_dealer.json.
// The first time a grown villager is seen, the script checks for a dealer within DEALER_SPACING blocks (the list of
// placed dealers is kept in the world save, so unloaded ones count too) and adds one next to it if there is none.
(function initializeGunDealers() {
  let DEALER_SPACING = 96;
  let KEY = "gateGunDealers"; // "dimension x z;dimension x z;..."

  function dealers(server) {
    let raw = String(server.persistentData.getString(KEY) || "");
    return raw ? raw.split(";").map((entry) => entry.split(" ")) : [];
  }

  function remember(server, dimension, x, z) {
    let raw = String(server.persistentData.getString(KEY) || "");
    let entry = `${dimension} ${Math.floor(x)} ${Math.floor(z)}`;
    server.persistentData.putString(KEY, raw ? raw + ";" + entry : entry);
  }

  function dealerNear(server, dimension, x, z) {
    return dealers(server).some((d) => {
      if (d[0] != dimension) return false;
      let dx = Number(d[1]) - x;
      let dz = Number(d[2]) - z;
      return dx * dx + dz * dz < DEALER_SPACING * DEALER_SPACING;
    });
  }

  function isDealer(entity) {
    return String(entity.getName().getString()) == "Gun Dealer";
  }

  function spawnDealer(villager) {
    let level = villager.level;
    let type = "minecraft:plains";
    try {
      type = String(villager.nbt.getCompound("VillagerData").getString("type")) || type;
    } catch (error) {}
    let dealer = level.createEntity("minecraft:villager");
    dealer.mergeNbt({
      CustomName: '{"text":"Gun Dealer","color":"gold"}',
      CustomNameVisible: 1,
      PersistenceRequired: 1,
      VillagerData: { profession: "minecraft:weaponsmith", level: 5, type: type },
      Xp: 250,
      Offers: { Recipes: [] },
    });
    dealer.setPosition(villager.x + 0.5, villager.y, villager.z + 0.5);
    dealer.spawn();
    return dealer;
  }

  global.gateSpawnGunDealer = spawnDealer;

  EntityEvents.spawned("minecraft:villager", (event) => {
    let villager = event.entity;
    let data = villager.persistentData;
    if (data.getBoolean("gateDealerChecked")) return;
    data.putBoolean("gateDealerChecked", true);
    if (isDealer(villager)) return;
    let server = event.server;
    // Wait a moment: villagers join while their chunk is still being generated.
    server.scheduleInTicks(40, () => {
      if (!villager.isAlive() || villager.isBaby()) return;
      let dimension = String(villager.level.dimension);
      if (dealerNear(server, dimension, villager.x, villager.z)) return;
      let nearby = villager.level.getEntitiesWithin(villager.boundingBox.inflate(DEALER_SPACING, 32, DEALER_SPACING));
      if (nearby.some((e) => String(e.type) == "minecraft:villager" && isDealer(e))) {
        remember(server, dimension, villager.x, villager.z);
        return;
      }
      try {
        spawnDealer(villager);
        remember(server, dimension, villager.x, villager.z);
        console.log(`[GunDealer] placed a dealer at ${Math.floor(villager.x)} ${Math.floor(villager.z)} (${dimension})`);
      } catch (error) {
        console.error(`[GunDealer] ${error}`);
      }
    });
  });

  // Respawn (Raya, 12 Dec 2026: "Yes, add respawn"): when a Gun Dealer dies, a new one comes to the same village one
  // Minecraft day of play later (24000 ticks, counted only while the world runs), next to a grown villager there,
  // once a player is within RESPAWN_PLAYER_RANGE. Pending respawns live in the world save as "dimension x z ticksLeft;...".
  let RESPAWN_TICKS = 24000;
  let RESPAWN_CHECK = 200;
  let RESPAWN_PLAYER_RANGE = 128;
  let PENDING = "gateGunDealerRespawns";

  function pending(server) {
    let raw = String(server.persistentData.getString(PENDING) || "");
    return raw ? raw.split(";").map((entry) => entry.split(" ")) : [];
  }

  function savePending(server, list) {
    server.persistentData.putString(PENDING, list.map((p) => p.join(" ")).join(";"));
  }

  EntityEvents.death("minecraft:villager", (event) => {
    let dealer = event.entity;
    if (!isDealer(dealer)) return;
    let server = event.server;
    let list = pending(server);
    list.push([String(dealer.level.dimension), Math.floor(dealer.x), Math.floor(dealer.z), RESPAWN_TICKS]);
    savePending(server, list);
    console.log(`[GunDealer] dealer died at ${Math.floor(dealer.x)} ${Math.floor(dealer.z)}; a new one comes in ${RESPAWN_TICKS} ticks`);
  });

  function respawnAt(server, p) {
    let dimension = p[0], x = Number(p[1]), z = Number(p[2]);
    let done = false;
    server.players.forEach((player) => {
      if (done || String(player.level.dimension) != dimension) return;
      let px = player.x - x, pz = player.z - z;
      if (px * px + pz * pz > RESPAWN_PLAYER_RANGE * RESPAWN_PLAYER_RANGE) return;
      let range = RESPAWN_PLAYER_RANGE + DEALER_SPACING;
      let villagers = player.level.getEntitiesWithin(player.boundingBox.inflate(range, 48, range)).filter((e) => {
        if (String(e.type) != "minecraft:villager" || !e.isAlive() || e.isBaby()) return false;
        let dx = e.x - x, dz = e.z - z;
        return dx * dx + dz * dz < DEALER_SPACING * DEALER_SPACING;
      });
      if (villagers.some((e) => isDealer(e))) {
        done = true; // a dealer is already there
        return;
      }
      if (!villagers.length) return; // nobody left in that village yet: try again later
      try {
        spawnDealer(villagers[0]);
        console.log(`[GunDealer] respawned a dealer at ${Math.floor(villagers[0].x)} ${Math.floor(villagers[0].z)} (${dimension})`);
        done = true;
      } catch (error) {
        console.error(`[GunDealer] respawn: ${error}`);
      }
    });
    return done;
  }

  // Catch-up for dealers that died before respawning existed (or out of sight): a remembered dealer village with a
  // player standing in it (within MISSING_RANGE), grown villagers but no dealer, and nothing pending, starts the same timer.
  let MISSING_CHECK = 1200;
  let MISSING_RANGE = 48;

  function queueMissing(server) {
    let list = pending(server);
    let changed = false;
    dealers(server).forEach((d) => {
      let dimension = d[0], x = Number(d[1]), z = Number(d[2]);
      if (list.some((p) => p[0] == dimension && Math.abs(Number(p[1]) - x) < DEALER_SPACING && Math.abs(Number(p[2]) - z) < DEALER_SPACING)) return;
      let queued = false;
      server.players.forEach((player) => {
        if (queued || String(player.level.dimension) != dimension) return;
        let px = player.x - x, pz = player.z - z;
        if (px * px + pz * pz > MISSING_RANGE * MISSING_RANGE) return;
        let villagers = player.level.getEntitiesWithin(player.boundingBox.inflate(DEALER_SPACING + MISSING_RANGE, 48, DEALER_SPACING + MISSING_RANGE)).filter((e) => {
          if (String(e.type) != "minecraft:villager" || !e.isAlive()) return false;
          let dx = e.x - x, dz = e.z - z;
          return dx * dx + dz * dz < DEALER_SPACING * DEALER_SPACING;
        });
        if (!villagers.length || villagers.some((e) => isDealer(e))) return;
        list.push([dimension, String(x), String(z), RESPAWN_TICKS]);
        queued = true;
        changed = true;
        console.log(`[GunDealer] no dealer at ${x} ${z}; a new one comes in ${RESPAWN_TICKS} ticks`);
      });
    });
    if (changed) savePending(server, list);
  }

  ServerEvents.tick((event) => {
    let server = event.server;
    if (server.tickCount % MISSING_CHECK == 0) queueMissing(server);
    if (server.tickCount % RESPAWN_CHECK != 0) return;
    let list = pending(server);
    if (!list.length) return;
    let left = [];
    list.forEach((p) => {
      p[3] = Math.max(0, Number(p[3]) - RESPAWN_CHECK);
      if (p[3] > 0 || !respawnAt(server, p)) left.push(p);
    });
    savePending(server, left);
  });

  global.gateGunDealerRespawns = (server) => pending(server);
})();
