// Makes sure a NEW world's spawn is on dry land. Villages come first: see
// config/villagespawnpoint.json5 and data/gate/tags/worldgen/structure/spawn_villages.json.
// This is the safety net for when that still lands in water.
(function initializeSafeSpawn() {
  let $SpawnHeightmap = Java.loadClass("net.minecraft.world.level.levelgen.Heightmap$Types");
  let checkedKey = "gateSpawnChecked";
  let wetBiome = /ocean|river|beach|shore|swamp|reef|mushroom/;

  // Asks the world generator directly, so no chunks are loaded.
  function isLandBiome(level, x, z) {
    let biome = level.getUncachedNoiseBiome(x >> 2, 16, z >> 2);
    return !wetBiome.test(String(biome.unwrapKey().get().location()));
  }

  function surfaceIfDry(level, x, z) {
    if (!isLandBiome(level, x, z)) return null;
    level.getChunk(x >> 4, z >> 4);
    let y = level.getHeight($SpawnHeightmap.MOTION_BLOCKING_NO_LEAVES, x, z);
    let ground = level.getBlockState(new BlockPos(x, y - 1, z));
    if (ground.isAir() || !ground.getFluidState().isEmpty()) return null;
    return new BlockPos(x, y, z);
  }

  // Calls visit(x, z) on square rings around a centre until it returns something.
  function searchRings(centerX, centerZ, step, rings, visit) {
    let found = null;
    for (let r = 0; r <= rings; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dz = -r; dz <= r; dz++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) != r) continue;
          found = visit(centerX + dx * step, centerZ + dz * step);
          if (found) return found;
        }
      }
    }
    return null;
  }

  function isInland(level, x, z) {
    return isLandBiome(level, x, z) &&
      isLandBiome(level, x + 48, z) && isLandBiome(level, x - 48, z) &&
      isLandBiome(level, x, z + 48) && isLandBiome(level, x, z - 48);
  }

  ServerEvents.loaded((event) => {
    let server = event.server;
    if (server.persistentData.getBoolean(checkedKey)) return;
    checkSpawn(server);
    server.persistentData.putBoolean(checkedKey, true);
  });

  function checkSpawn(server) {
    let level = server.overworld();
    if (level.getLevelData().getGameTime() > 1200) return; // existing world: leave its spawn alone

    let spawn = level.getSharedSpawnPos();
    let x = spawn.getX();
    let z = spawn.getZ();
    if (surfaceIfDry(level, x, z)) {
      console.log(`[SafeSpawn] Spawn ${x}, ${z} is on dry land`);
      return;
    }

    // Try close by first (a river or a pond in a village), then the nearest inland area.
    let target = searchRings(x, z, 4, 6, (px, pz) => surfaceIfDry(level, px, pz));
    if (!target) {
      target = searchRings(x, z, 64, 64, (px, pz) =>
        isInland(level, px, pz)
          ? searchRings(px, pz, 8, 2, (qx, qz) => surfaceIfDry(level, qx, qz))
          : null,
      );
    }

    if (!target) {
      console.error(`[SafeSpawn] No dry land found near ${x}, ${z}; spawn unchanged`);
      return;
    }
    level.setDefaultSpawnPos(target, 0);
    console.log(`[SafeSpawn] Moved spawn from ${x}, ${z} to ${target.getX()}, ${target.getY()}, ${target.getZ()}`);
  }
})();
