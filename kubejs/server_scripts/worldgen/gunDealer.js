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
})();
