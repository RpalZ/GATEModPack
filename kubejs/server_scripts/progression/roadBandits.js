// Bandits along the roads (Raya, 11 Dec 2026: "bandits to spawn along the road. they can only spawn if the player is
// following along the road"). RoadWeaver builds the roads and answers "is this spot on a road" (RoadPositionQuery).
// That answer comes from RoadWeaver's own map of every road it laid (position and width), so it covers every road type
// (Raya, 12 Dec 2026: "there are multiple types of roads"): stone streets, mud and nether roads, the per-biome natural
// roads (grass, sand, snow...), bridges and, if turned on, highways. The road blocks under the player are a fallback.
// A player who keeps walking a road for ROAD_BLOCKS blocks may be ambushed ahead by 2-3 bandits with guns. Never near a
// village, never more often than COOLDOWN. Bandits are Easy NPC humans (real player skins, so TaCZ's gun pose shows; Raya:
// "the gun animation dont work on them bandits" as pillagers). Easy NPC only picks the target; entity/gunners.js keeps
// them 7-14 blocks from it, strafing ("make em engage at a minimum distance"), and fires the real TaCZ gun. Easy NPC's
// own GUN_ATTACK is not used: it shoots arrows with a blaze sound.
// Bandits drop Gun Scrap for the village Gun Dealer; every pillager or vindicator has a chance to drop some too.
(function initializeRoadBandits() {
  let $Attributes = Java.loadClass("net.minecraft.world.entity.ai.attributes.Attributes");
  let $BlockPos = Java.loadClass("net.minecraft.core.BlockPos");
  let CHECK_TICKS = 40;
  let ROAD_BLOCKS = 100; // blocks walked along a road before an ambush can happen
  let MIN_STREAK = 6; // checks on the road (12 s)
  let AMBUSH_CHANCE = 0.2; // per check once the above are met
  let COOLDOWN_TICKS = 20 * 60 * 6;
  // While the first story quest (kill 10 bandits, progression/banditHunt.js) is open, ambushes come much sooner.
  let HUNT = { roadBlocks: 50, minStreak: 4, chance: 0.35, cooldown: 20 * 90 };

  // Blocks RoadWeaver paves with that rarely occur on their own (gravel and coarse dirt only count beside them).
  let STRONG = {
    "minecraft:dirt_path": 1, "minecraft:cobblestone": 1, "minecraft:mossy_cobblestone": 1, "minecraft:stone_bricks": 1,
    "minecraft:polished_andesite": 1, "minecraft:mud_bricks": 1, "minecraft:blackstone": 1, "minecraft:end_stone_bricks": 1,
  };
  let WEAK = { "minecraft:gravel": 1, "minecraft:coarse_dirt": 1, "minecraft:rooted_dirt": 1, "minecraft:packed_mud": 1 };

  // Bandit weapons by rarity (Raya, 11 Dec 2026: "give them a variety of rare level weapons"): [weight, id, fire mode, magazine].
  // A killed bandit drops its gun (empty) and its vest (Raya, 12 Dec 2026: "drop their vest and guns").
  let BANDIT_GUNS = [
    [14, "tacz:glock_17", "SEMI", 17], [12, "tacz:m1911", "SEMI", 7], [10, "tacz:cz75", "AUTO", 16], [10, "tacz:p320", "SEMI", 12],
    [10, "tacz:db_short", "SEMI", 2],
    [7, "tacz:uzi", "AUTO", 20], [6, "tacz:hk_mp5a5", "AUTO", 30], [5, "tacz:ump45", "AUTO", 25], [5, "tacz:vector45", "AUTO", 20],
    [6, "tacz:m870", "SEMI", 5], [5, "tacz:sks_tactical", "SEMI", 10],
    [3, "tacz:ak47", "AUTO", 30], [2, "tacz:m4a1", "AUTO", 30], [2, "tacz:deagle", "SEMI", 7], [2, "tacz:spas_12", "SEMI", 5],
    [1, "tacz:hk416d", "AUTO", 30],
  ];

  function pickGun() {
    let total = 0;
    BANDIT_GUNS.forEach((g) => (total += g[0]));
    let roll = Math.random() * total;
    for (let i = 0; i < BANDIT_GUNS.length; i++) {
      roll -= BANDIT_GUNS[i][0];
      if (roll < 0) return BANDIT_GUNS[i].slice(1);
    }
    return BANDIT_GUNS[0].slice(1);
  }
  let BANDIT_ARMOR = { chest: "fracturepoint:insurgency_shturmovik_chestplate" };

  function roadKind(id) {
    id = String(id);
    if (STRONG[id] || id.endsWith("_slab")) return 2;
    if (WEAK[id]) return 1;
    return 0;
  }

  let $RoadQuery = null;
  try {
    $RoadQuery = Java.loadClass("net.shiroha233.roadweaver.persistence.RoadPositionQuery");
  } catch (error) {
    console.error(`[RoadBandits] RoadWeaver's road lookup not found, using road blocks only: ${error}`);
  }

  // On a RoadWeaver road (the spot under the player or one block around it).
  function onRoadWeaverRoad(player) {
    if (!$RoadQuery) return false;
    let feet = player.blockPosition();
    for (let dy = -1; dy <= 0; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          if ($RoadQuery.isOnRoad(player.level, feet.offset(dx, dy, dz))) return true;
        }
      }
    }
    return false;
  }

  function onRoad(player) {
    try {
      if (onRoadWeaverRoad(player)) return true;
    } catch (error) {
      console.error(`[RoadBandits] road lookup: ${error}`);
      $RoadQuery = null;
    }
    return onRoadBlocks(player);
  }

  // Fallback: the block underfoot is road, and the 5x5 patch around it is mostly road with some strong road blocks.
  function onRoadBlocks(player) {
    let level = player.level;
    let x = Math.floor(player.x), y = Math.floor(player.y - 0.2), z = Math.floor(player.z);
    if (roadKind(level.getBlock(x, y, z).id) == 0 && roadKind(level.getBlock(x, y + 1, z).id) == 0) return false;
    let road = 0, strong = 0;
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        let kind = Math.max(roadKind(level.getBlock(x + dx, y, z + dz).id), roadKind(level.getBlock(x + dx, y + 1, z + dz).id));
        if (kind > 0) road++;
        if (kind == 2) strong++;
      }
    }
    return road >= 11 && strong >= 3;
  }

  function nearVillage(player) {
    return player.level.getEntitiesWithin(player.boundingBox.inflate(48, 16, 48)).some((e) => {
      let type = String(e.type);
      return type == "minecraft:villager" || type == "guardvillagers:guard";
    });
  }

  function surfaceAt(level, x, z) {
    let y = level.getHeight("motion_blocking_no_leaves", x, z);
    let ground = level.getBlock(x, y - 1, z);
    if (!ground.blockState.isSolid()) return null;
    if (!level.getBlock(x, y, z).blockState.isAir() || !level.getBlock(x, y + 1, z).blockState.isAir()) return null;
    let road = roadKind(ground.id) > 0;
    try {
      if (!road && $RoadQuery) road = roadColumn(level, x, z);
    } catch (error) {}
    return { x: x + 0.5, y: y, z: z + 0.5, road: road };
  }

  // On a RoadWeaver road at this column (the road can sit a block or two off the height map: paths, slabs, bridges).
  function roadColumn(level, x, z) {
    let y = level.getHeight("motion_blocking_no_leaves", x, z);
    for (let dy = -2; dy <= 1; dy++) if ($RoadQuery.isOnRoad(level, new $BlockPos(x, y + dy, z))) return true;
    return false;
  }

  // Follow the road ahead of the player: three hops of 7-9 blocks, each to the road spot that keeps going the most in
  // the walking direction, so bandits stand on the road around bends too. null without RoadWeaver's lookup.
  function roadAhead(player, dirX, dirZ) {
    if (!$RoadQuery) return null;
    let level = player.level;
    let cx = Math.floor(player.x), cz = Math.floor(player.z);
    for (let hop = 0; hop < 3; hop++) {
      let best = null, bestDot = 0.3;
      for (let k = 0; k < 24; k++) {
        let angle = (k / 24) * 6.283185307179586;
        for (let r = 7; r <= 9; r++) {
          let x = Math.round(cx + Math.cos(angle) * r), z = Math.round(cz + Math.sin(angle) * r);
          let dot = ((x - cx) * dirX + (z - cz) * dirZ) / r;
          if (dot <= bestDot || !roadColumn(level, x, z)) continue;
          best = [x, z];
          bestDot = dot;
        }
      }
      if (!best) return null;
      let len = Math.sqrt((best[0] - cx) * (best[0] - cx) + (best[1] - cz) * (best[1] - cz));
      dirX = (best[0] - cx) / len;
      dirZ = (best[1] - cz) / len;
      cx = best[0];
      cz = best[1];
    }
    for (let r = 0; r <= 2; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dz = -r; dz <= r; dz++) {
          let spot = surfaceAt(level, cx + dx, cz + dz);
          if (spot && spot.road) return spot;
        }
      }
    }
    return null;
  }

  // A spot ahead of the player, on the road if one is found there.
  function ambushSpot(player, dirX, dirZ) {
    try {
      let spot = roadAhead(player, dirX, dirZ);
      if (spot) return spot;
    } catch (error) {
      console.error(`[RoadBandits] road ahead: ${error}`);
    }
    let level = player.level;
    let fallback = null;
    for (let distance = 30; distance >= 20; distance -= 5) {
      let cx = Math.floor(player.x + dirX * distance), cz = Math.floor(player.z + dirZ * distance);
      for (let r = 0; r <= 4; r++) {
        for (let dx = -r; dx <= r; dx++) {
          for (let dz = -r; dz <= r; dz++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) != r) continue;
            let spot = surfaceAt(level, cx + dx, cz + dz);
            if (!spot) continue;
            if (spot.road) return spot;
            if (!fallback) fallback = spot;
          }
        }
      }
    }
    return fallback;
  }

  // Real player skins (Raya, 12 Dec 2026: "give them real player skins as well"): Minecraft accounts whose names fit a
  // bandit; Easy NPC loads each skin from Mojang by name and UUID on the client.
  let SKINS = [
    ["Brigand", [837879944, -1120059266, -1266999896, -247394779]],
    ["Deserter", [-1459232381, -2078586229, -1088100724, -758134856]],
    ["Hitman", [-1955735665, -2062464252, -1919717263, -1279085076]],
    ["Looter", [-565124752, -1687007885, -2051548232, 1668214745]],
    ["Mercenary", [-826100271, -662814560, -1380899336, 26440307]],
    ["Mobster", [1337266916, 870534339, -1872420893, 1219606553]],
    ["Gangster", [936045058, 1611808921, -1677386810, -386842762]],
    ["Renegade", [1463276898, 1512653421, -1258043954, -32433567]],
    ["Rogue", [-718511540, 1163022177, -1624914494, 358860592]],
    ["Scavenger", [1906225020, 1066420964, -1240449697, 1464070036]],
    ["Sniper", [1633291672, -980071526, -1749625696, -682864592]],
    ["Thief", [-221317835, 830032744, -1212156139, 1763897683]],
    ["Marauder", [979429033, 610619094, -1270731249, 1891523960]],
    ["Smuggler", [-1230579413, 2016362694, -1577860963, 187547684]],
  ];

  function skinNbt() {
    let skin = SKINS[Math.floor(Math.random() * SKINS.length)];
    return `SkinData:{Type:"PLAYER_SKIN",Name:"${skin[0]}",UUID:[I;${skin[1].join(",")}]}`;
  }
  let BANDIT_NBT =
    'CustomName:\'{"text":"Bandit","color":"red"}\',' +
    'ObjectiveData:{HasObjectives:1b,ObjectiveDataSet:[{Type:"FLOAT",Prio:0},{Type:"HURT_BY_TARGET",Prio:1},' +
    '{Type:"ATTACK_PLAYER",Prio:2},{Type:"LOOK_AT_PLAYER",Prio:7}]}';
  let BANDIT_ATTRIBUTES = {
    CanBeHitByProjectile: 1, CanBeLeashed: 0, CanBreatheUnderwater: 0, CanCloseDoor: 1, CanFloat: 1, CanOpenDoor: 1,
    CanPassDoor: 1, CanUseNetherPortal: 0, Freefall: 0, HealthRegeneration: 0.0, IsAttackableByMonsters: 1,
    IsAttackableByPlayers: 1, IsInvulnerable: 0, IsPushable: 1, NoGravity: 0, PushEntities: 1,
  };
  let BANDIT_LIFETIME_MS = 5 * 60 * 1000; // Easy NPCs never despawn on their own

  function spawnBandits(player, dirX, dirZ) {
    let spot = ambushSpot(player, dirX, dirZ);
    if (!spot) return 0;
    let level = player.level;
    let server = player.server;
    let count = 2 + (Math.random() < 0.5 ? 1 : 0);
    let tag = "gate_bandit_new";
    for (let i = 0; i < count; i++) {
      let x = spot.x + (i - 1) * 1.5 * dirZ, z = spot.z - (i - 1) * 1.5 * dirX;
      server.runCommandSilent(`execute in ${level.dimension} run summon easy_npc:humanoid ${x.toFixed(2)} ${spot.y} ${z.toFixed(2)} {Tags:["${tag}"],${skinNbt()},${BANDIT_NBT}}`);
    }
    let bandits = [];
    level.getEntitiesWithin(AABB.of(spot.x - 8, spot.y - 4, spot.z - 8, spot.x + 8, spot.y + 4, spot.z + 8)).forEach((e) => {
      if (e.tags.contains(tag)) bandits.push(e);
    });
    bandits.forEach((bandit) => {
      bandit.removeTag(tag);
      bandit.addTag("gate_bandit");
      bandit.mergeNbt({ EntityAttribute: BANDIT_ATTRIBUTES, Health: 20 });
      // Damage: 70% of the gun (Raya, 12 Dec 2026: "dont cap the damage. just reduce it by 30%").
      // Easy NPC humans walk at 0.6, three times a zombie (Raya: "they are also too fast"); 0.25 is about a zombie.
      bandit.getAttribute($Attributes.MOVEMENT_SPEED).setBaseValue(0.25);
      bandit.persistentData.putBoolean("gateBandit", true);
      bandit.persistentData.putLong("gateBanditUntil", Date.now() + BANDIT_LIFETIME_MS);
      // Aim: 9 degrees of spread, plus recoil in a burst (Raya, 12 Dec 2026: "these npcs are deadly bro. maybe reduce
      // accuracy a bit"; it was 4).
      global.gateMakeGunner(bandit, pickGun(), BANDIT_ARMOR, { delay: 28, spread: 9, damage: 0.7, keepDistance: [7, 14] });
    });
    if (bandits.length) player.tell(Text.red("Bandits block the road ahead!"));
    return bandits.length;
  }

  // Bandits leave when nobody is near or their time is up.
  ServerEvents.tick((event) => {
    let server = event.server;
    if (server.tickCount % 200 != 0) return;
    server.allLevels.forEach((level) => {
      level.getEntities().forEach((e) => {
        if (!e.persistentData.getBoolean("gateBandit")) return;
        let nearest = level.getNearestPlayer(e, 96);
        if (!nearest || Date.now() > e.persistentData.getLong("gateBanditUntil")) e.discard();
      });
    });
  });

  global.gateSpawnBandits = spawnBandits;
  global.gateOnRoad = onRoad;
  global.gateOnRoadWeaverRoad = onRoadWeaverRoad;

  let state = {}; // uuid -> { x, z, streak, walked, next, misses }
  global.gateRoadBanditState = (uuid, reset) => {
    if (reset) delete state[uuid];
    let s = state[uuid];
    return s ? { streak: s.streak, walked: Math.round(s.walked), misses: s.misses, next: s.next, moved: Math.round(s.moved || 0) } : null;
  };

  ServerEvents.tick((event) => {
    let server = event.server;
    if (server.tickCount % CHECK_TICKS != 0) return;
    server.players.forEach((player) => {
      if (player.isSpectator() || player.isCreative()) return;
      if (String(player.level.dimension) != "minecraft:overworld") return;
      let uuid = String(player.uuid);
      let s = state[uuid] || (state[uuid] = { x: player.x, z: player.z, streak: 0, walked: 0, next: 0, misses: 0 });
      let dx = player.x - s.x, dz = player.z - s.z;
      let moved = Math.sqrt(dx * dx + dz * dz);
      s.x = player.x;
      s.z = player.z;
      s.moved = moved;
      // Riding counts (horses on roads); teleports do not. Standing still pauses the count; one check off the road
      // (a bridge, a bend, stepping aside) is forgiven, two in a row start it over.
      if (moved > 60) {
        s.streak = 0;
        s.walked = 0;
        return;
      }
      if (moved < 1.5) return;
      if (!onRoad(player)) {
        if (++s.misses >= 2) {
          s.streak = 0;
          s.walked = 0;
        }
        return;
      }
      s.misses = 0;
      s.streak++;
      s.walked += moved;
      let hunt = global.gateBanditHunting && global.gateBanditHunting(player);
      let roadBlocks = hunt ? HUNT.roadBlocks : ROAD_BLOCKS;
      let minStreak = hunt ? HUNT.minStreak : MIN_STREAK;
      let chance = hunt ? HUNT.chance : AMBUSH_CHANCE;
      if (s.walked < roadBlocks || s.streak < minStreak || server.tickCount < s.next) return;
      if (Math.random() >= chance || nearVillage(player)) return;
      try {
        if (spawnBandits(player, dx / moved, dz / moved) > 0) {
          s.next = server.tickCount + (hunt ? HUNT.cooldown : COOLDOWN_TICKS);
          s.walked = 0;
        }
      } catch (error) {
        console.error(`[RoadBandits] ${error}`);
      }
    });
  });

  // Loot: bandits always drop scrap, their gun and their vest (and often emeralds and ammo), other pillagers and vindicators sometimes drop scrap.
  EntityEvents.death((event) => {
    let mob = event.entity;
    let type = String(mob.type);
    let bandit = mob.persistentData.getBoolean("gateBandit");
    if (!bandit && type != "minecraft:pillager" && type != "minecraft:vindicator") return;
    let killer = event.source.getPlayer();
    if (!killer) return;
    // Counted for the first story quest (progression/banditHunt.js).
    if (bandit) killer.persistentData.putInt("gateBanditKills", killer.persistentData.getInt("gateBanditKills") + 1);
    let scrap = bandit ? 1 + Math.floor(Math.random() * 3) : Math.random() < 0.4 ? 1 : 0;
    if (scrap > 0) mob.block.popItem(Item.of("kubejs:gun_scrap", scrap));
    if (bandit && Math.random() < 0.5) mob.block.popItem(Item.of("minecraft:emerald", 1 + Math.floor(Math.random() * 2)));
    if (bandit && Math.random() < 0.5) {
      let ammo = global.gateAmmoDropFor(killer);
      if (ammo) mob.block.popItem(ammo);
    }
    if (bandit && mob.mainHandItem.id == "tacz:modern_kinetic_gun") {
      let gun = mob.mainHandItem.copy();
      gun.getOrCreateTag().putInt("GunCurrentAmmoCount", 0);
      gun.getOrCreateTag().putBoolean("HasBulletInBarrel", false);
      mob.block.popItem(gun);
    }
    if (bandit && !mob.chestArmorItem.isEmpty()) mob.block.popItem(mob.chestArmorItem.copy());
  });
})();
