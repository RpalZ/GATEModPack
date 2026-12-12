// A new guard comes with every new village iron golem (Raya, 12 Dec 2026: "makes guards respawn every time an iron
// golem respawn in the village"). Villagers summon golems on their own, so this keeps villages guarded after guards die.
// Only golems the village made count (not ones a player built), and only with a villager within VILLAGE_RANGE.
// A village holds at most GUARD_CAP guards within GUARD_COUNT_RANGE, so guards never pile up.
// The guard gets its gun and NATO gear from entity/gunners.js, like every guard.
(function initializeGolemGuards() {
  let VILLAGE_RANGE = 32;
  let GUARD_COUNT_RANGE = 48;
  let GUARD_CAP = 6;

  function playerBuilt(golem) {
    try {
      return golem.isPlayerCreated();
    } catch (error) {
      return golem.nbt.getBoolean("PlayerCreated");
    }
  }

  EntityEvents.spawned("minecraft:iron_golem", (event) => {
    let golem = event.entity;
    let data = golem.persistentData;
    if (data.getBoolean("gateGolemSeen")) return;
    data.putBoolean("gateGolemSeen", true);
    if (playerBuilt(golem)) return;
    // Wait a moment: golems in new villages join while their chunk is still being generated.
    event.server.scheduleInTicks(40, () => {
      if (!golem.isAlive()) return;
      let level = golem.level;
      let near = level.getEntitiesWithin(golem.boundingBox.inflate(GUARD_COUNT_RANGE, 24, GUARD_COUNT_RANGE));
      let villager = near.some((e) => {
        if (String(e.type) != "minecraft:villager") return false;
        let dx = e.x - golem.x, dz = e.z - golem.z;
        return dx * dx + dz * dz < VILLAGE_RANGE * VILLAGE_RANGE;
      });
      if (!villager) return;
      let guards = near.filter((e) => String(e.type) == "guardvillagers:guard" && e.isAlive()).length;
      if (guards >= GUARD_CAP) return;
      try {
        let guard = level.createEntity("guardvillagers:guard");
        guard.mergeNbt({ PersistenceRequired: 1 });
        guard.setPosition(golem.x + 1, golem.y, golem.z + 1);
        guard.spawn();
        console.log(`[GolemGuards] a guard came with a new golem at ${Math.floor(golem.x)} ${Math.floor(golem.z)} (${guards + 1} guards here)`);
      } catch (error) {
        console.error(`[GolemGuards] ${error}`);
      }
    });
  });
})();
