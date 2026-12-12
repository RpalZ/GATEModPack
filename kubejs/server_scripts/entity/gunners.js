// Mobs with guns: village guards (Raya, 11 Dec 2026: "humans have conquered technology", so guards carry modern guns
// and armor instead of crossbows) and the road bandits (progression/roadBandits.js).
// Guard Villagers' own AI only shoots crossbows, so this script aims and pulls the trigger of the TaCZ gun for any mob
// tagged as a gunner: real TaCZ bullets, damage and sounds. The magazine refills itself; mobs never drop these guns.
// Note: Math.PI is undefined in KubeJS (that gave NaN angles and bullets that fell at the mob's feet), so DEG is spelled out.
(function initializeGunners() {
  let $EquipmentSlot = Java.loadClass("net.minecraft.world.entity.EquipmentSlot");
  let $IGunOperator = Java.loadClass("com.tacz.guns.api.entity.IGunOperator");
  let $AttachmentPropertyManager = Java.loadClass("com.tacz.guns.resource.modifier.AttachmentPropertyManager");
  let $Float = Java.loadClass("java.lang.Float");
  let DEG = 180 / 3.141592653589793;

  let CHECK_TICKS = 4; // how often gunners look for a shot
  let RANGE = 28; // blocks
  // Bursts (Raya, 12 Dec 2026: "allow burst shots"): a gunner fires a few shots BURST_GAP ticks apart, then waits
  // delay * (1 + shots) / 2, so a burst of 4 rounds costs a longer pause and the damage per minute stays close to
  // single shots (bandit damage was tuned on single shots). Shots per burst by fire mode; shotguns fire one at a time.
  let BURST_GAP = 4;
  let BURST_RECOIL = 2; // degrees of extra spread per shot already fired in the burst
  let BURSTS = { AUTO: [3, 5], SEMI: [1, 2], SHOTGUN: [1, 1] };
  let SHOTGUNS = { "tacz:m870": 1, "tacz:spas_12": 1, "tacz:db_short": 1, "tacz:aa12": 1 };

  // id, fire mode, magazine
  let GUARD_GUNS = [
    ["tacz:hk_mp5a5", "AUTO", 30],
    ["tacz:m4a1", "AUTO", 30],
    ["tacz:ump45", "AUTO", 25],
    ["tacz:m870", "SEMI", 5],
  ];
  let GUARD_ARMOR = {
    head: "fracturepoint:nato_helmet",
    chest: "fracturepoint:nato_shturmovik_chestplate",
  };

  function gunStack(spec) {
    return Item.of("tacz:modern_kinetic_gun", `{GunId:"${spec[0]}",GunFireMode:"${spec[1]}",GunCurrentAmmoCount:${spec[2]},HasBulletInBarrel:1b}`);
  }

  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  global.gateGunStack = gunStack;

  // Give a mob a gun and mark it as a gunner. armor: { head, chest, legs, feet } item ids, any may be missing.
  // options: delay (ticks between bursts, default 10), spread (degrees of aim error, default 2),
  // damage (multiplier on the gun's damage, default 1), maxHit (cap on one hit's damage), keepDistance ([min, max] blocks: the script moves the mob to stay
  // in that band and strafes; for mobs with no ranged AI of their own, such as the bandits)
  global.gateMakeGunner = function (mob, gunSpec, armor, options) {
    options = options || {};
    mob.setItemSlot($EquipmentSlot.MAINHAND, gunStack(gunSpec));
    mob.setDropChance($EquipmentSlot.MAINHAND, 0);
    let slots = { head: $EquipmentSlot.HEAD, chest: $EquipmentSlot.CHEST, legs: $EquipmentSlot.LEGS, feet: $EquipmentSlot.FEET };
    for (let key in armor || {}) {
      if (!armor[key] || !Item.exists(armor[key])) continue;
      mob.setItemSlot(slots[key], Item.of(armor[key]));
      mob.setDropChance(slots[key], 0);
    }
    mob.persistentData.putBoolean("gateGunner", true);
    mob.persistentData.putInt("gateGunnerMag", gunSpec[2]);
    mob.persistentData.putInt("gateGunnerDelay", options.delay || 10);
    let burst = SHOTGUNS[gunSpec[0]] ? BURSTS.SHOTGUN : BURSTS[gunSpec[1]] || BURSTS.SEMI;
    mob.persistentData.putInt("gateGunnerBurstMin", burst[0]);
    mob.persistentData.putInt("gateGunnerBurstMax", burst[1]);
    mob.persistentData.putDouble("gateGunnerSpread", options.spread == null ? 2 : options.spread);
    mob.persistentData.putDouble("gateGunnerDamage", options.damage == null ? 1 : options.damage);
    if (options.maxHit) mob.persistentData.putDouble("gateGunnerMaxHit", options.maxHit);
    if (options.keepDistance) {
      mob.persistentData.putDouble("gateGunnerMin", options.keepDistance[0]);
      mob.persistentData.putDouble("gateGunnerMax", options.keepDistance[1]);
    }
  };

  let strafe = {}; // uuid -> { side: 1 or -1, until: tick }

  // Stay between min and max blocks from the target: walk in, back off, or strafe sideways.
  function keepDistance(mob, target, tick) {
    let min = mob.persistentData.getDouble("gateGunnerMin");
    let max = mob.persistentData.getDouble("gateGunnerMax");
    if (!(max > 0)) return;
    let nav = mob.getNavigation();
    let dx = mob.x - target.x, dz = mob.z - target.z;
    let d = Math.sqrt(dx * dx + dz * dz) || 1;
    let ux = dx / d, uz = dz / d;
    if (d > max) {
      nav.moveTo(target, 1.0);
    } else if (d < min) {
      nav.moveTo(mob.x + ux * 6, mob.y, mob.z + uz * 6, 1.15);
    } else {
      let uuid = String(mob.uuid);
      let s = strafe[uuid];
      if (!s || tick > s.until) s = strafe[uuid] = { side: Math.random() < 0.5 ? 1 : -1, until: tick + 30 + Math.floor(Math.random() * 30) };
      nav.moveTo(mob.x - uz * 3 * s.side, mob.y, mob.z + ux * 3 * s.side, 0.8);
    }
  }

  TimelessGunEvents.entityHurtByGunPre((event) => {
    let attacker = event.getAttacker();
    if (!attacker || attacker.isPlayer() || !attacker.persistentData.getBoolean("gateGunner")) return;
    let factor = attacker.persistentData.getDouble("gateGunnerDamage");
    let amount = event.getBaseAmount();
    if (factor > 0 && factor != 1) amount *= factor;
    let cap = attacker.persistentData.getDouble("gateGunnerMaxHit");
    if (cap > 0) amount = Math.min(amount, cap);
    if (amount != event.getBaseAmount()) event.setBaseAmount(amount);
  });

  // Guard Villagers gives a guard its melee goal for anything that is not a bow or crossbow, so with a gun it ran up to
  // targets and swung (Raya, 12 Dec 2026: "the guard villagers still fight like they have melee"). Goals are not saved,
  // so the melee goal is taken out every time a guard loads (Moonlight makes Mob.goalSelector public); this script
  // keeps the guard GUARD_RANGE blocks from its target and strafes, like the bandits.
  let GUARD_RANGE = [6, 16];
  // Aim: 6 degrees of spread plus burst recoil (Raya, 12 Dec 2026, after bandits went from 4 to 9: "same thing with the
  // guards"; it was 1.5). Set on every load, so guards placed before this change aim the same.
  let GUARD_SPREAD = 6;

  function removeMelee(guard) {
    let goals = [];
    guard.goalSelector.getAvailableGoals().forEach((wrapped) => {
      if (String(wrapped.getGoal().getClass().getName()).indexOf("GuardMeleeGoal") >= 0) goals.push(wrapped.getGoal());
    });
    goals.forEach((goal) => guard.goalSelector.removeGoal(goal));
    return goals.length;
  }

  global.gateGuardMeleeGoals = function (guard) {
    let names = [];
    guard.goalSelector.getAvailableGoals().forEach((wrapped) => names.push(String(wrapped.getGoal().getClass().getSimpleName())));
    return names;
  };

  // Guards' armor is hidden (Raya, 12 Dec 2026: "Can u hide the armor guard villagers wear"): they wear nothing, but keep
  // the armor and toughness it gave as their own base stats, so they are as tough as before. A new guard counts the NATO
  // helmet and chestplate (GUARD_ARMOR) plus whatever legs and boots Guard Villagers gave it; an older guard counts what
  // it wears. Done once per guard; armor a player gives a guard afterwards still shows.
  let $Attributes = Java.loadClass("net.minecraft.world.entity.ai.attributes.Attributes");
  let $Guard = Java.loadClass("tallestegg.guardvillagers.entities.Guard");
  let GUARD_SLOTS = { head: $EquipmentSlot.HEAD, chest: $EquipmentSlot.CHEST, legs: $EquipmentSlot.LEGS, feet: $EquipmentSlot.FEET };

  function sumModifiers(stack, slot, attribute) {
    let total = 0;
    let it = stack.getAttributeModifiers(slot).get(attribute).iterator();
    while (it.hasNext()) total += it.next().getAmount();
    return total;
  }

  function hideGuardArmor(guard, isNew) {
    if (guard.persistentData.getBoolean("gateArmorHidden")) return;
    let armor = 0, toughness = 0;
    for (let key in GUARD_SLOTS) {
      let slot = GUARD_SLOTS[key];
      let stack = isNew && GUARD_ARMOR[key] && Item.exists(GUARD_ARMOR[key]) ? Item.of(GUARD_ARMOR[key]) : guard.getItemBySlot(slot);
      if (!stack.isEmpty()) {
        armor += sumModifiers(stack, slot, $Attributes.ARMOR);
        toughness += sumModifiers(stack, slot, $Attributes.ARMOR_TOUGHNESS);
      }
      // Guard Villagers draws and saves armor from its own guardInventory, so clear it there too.
      guard.setItemSlot(slot, Item.of("minecraft:air"));
      if (guard.guardInventory) guard.guardInventory.setItem($Guard.slotToInventoryIndex(slot), Item.of("minecraft:air"));
    }
    let a = guard.getAttribute($Attributes.ARMOR);
    let t = guard.getAttribute($Attributes.ARMOR_TOUGHNESS);
    if (a) a.setBaseValue(a.getBaseValue() + armor);
    if (t) t.setBaseValue(t.getBaseValue() + toughness);
    guard.persistentData.putBoolean("gateArmorHidden", true);
  }

  global.gateHideGuardArmor = hideGuardArmor;

  // Guards: re-equip once, the first time each guard is seen (new villages and old ones).
  EntityEvents.spawned("guardvillagers:guard", (event) => {
    let guard = event.entity;
    try {
      removeMelee(guard);
    } catch (error) {
      console.error(`[Gunners] guard melee goal: ${error}`);
    }
    let isNew = !guard.persistentData.getBoolean("gateGunner");
    if (isNew) {
      global.gateMakeGunner(guard, pick(GUARD_GUNS), {}, { delay: 12, spread: GUARD_SPREAD, keepDistance: GUARD_RANGE });
    } else {
      guard.persistentData.putDouble("gateGunnerSpread", GUARD_SPREAD);
      if (!(guard.persistentData.getDouble("gateGunnerMax") > 0)) {
        guard.persistentData.putDouble("gateGunnerMin", GUARD_RANGE[0]);
        guard.persistentData.putDouble("gateGunnerMax", GUARD_RANGE[1]);
      }
    }
    // A tick later: Guard Villagers hands out its own armor while the guard is still being set up.
    event.server.scheduleInTicks(2, () => {
      if (!guard.isAlive()) return;
      try {
        hideGuardArmor(guard, isNew);
      } catch (error) {
        console.error(`[Gunners] hide guard armor: ${error}`);
      }
    });
  });

  let drawn = {}; // uuid -> true once the gun is drawn this session (TaCZ keeps that only in memory)

  // One shot at the target with the mob's TaCZ gun. Returns TaCZ's result ("SUCCESS", "COOL_DOWN"...) or "drawing".
  // extraSpread: degrees added on top of the mob's spread (recoil in a burst).
  global.gateGunnerFire = function (shooter, target, extraSpread) {
    let gun = shooter.mainHandItem;
    if (!gun || gun.id != "tacz:modern_kinetic_gun") return "no gun";
    let nbt = gun.getOrCreateTag();
    nbt.putInt("GunCurrentAmmoCount", shooter.persistentData.getInt("gateGunnerMag") || 30);
    nbt.putBoolean("HasBulletInBarrel", true);
    let operator = $IGunOperator.fromLivingEntity(shooter);
    let uuid = String(shooter.uuid);
    if (!drawn[uuid]) {
      operator.initialData();
      operator.draw(() => shooter.mainHandItem);
      $AttachmentPropertyManager.postChangeEvent(shooter, shooter.mainHandItem);
      drawn[uuid] = true;
      return "drawing";
    }
    try {
      shooter.getLookControl().setLookAt(target, 60, 60);
    } catch (error) {}
    let dx = target.x - shooter.x;
    let dy = target.y + target.getBbHeight() * 0.6 - (shooter.y + shooter.getEyeHeight());
    let dz = target.z - shooter.z;
    let flat = Math.sqrt(dx * dx + dz * dz);
    let spread = shooter.persistentData.getDouble("gateGunnerSpread") + (extraSpread || 0);
    let yaw = new $Float(Math.atan2(dz, dx) * DEG - 90 + (Math.random() * 2 - 1) * spread);
    let pitch = new $Float(-Math.atan2(dy, flat) * DEG + (Math.random() * 2 - 1) * spread);
    let result = String(operator.shoot(() => pitch, () => yaw));
    if (result == "NOT_DRAW") delete drawn[uuid];
    return result;
  };

  function targetOf(mob) {
    let target = null;
    try {
      target = mob.getTarget();
    } catch (error) {}
    if (!target || !target.isAlive()) return null;
    if (mob.distanceToEntity(target) > RANGE) return null;
    if (!mob.hasLineOfSight(target)) return null;
    return target;
  }

  let nextShot = {}; // uuid -> server tick of the next allowed shot
  let burstLeft = {}; // uuid -> shots left in the current burst
  let burstShots = {}; // uuid -> shots in the current burst

  function burstSize(mob) {
    let min = mob.persistentData.getInt("gateGunnerBurstMin") || 1;
    let max = mob.persistentData.getInt("gateGunnerBurstMax") || min;
    return min + Math.floor(Math.random() * (max - min + 1));
  }

  ServerEvents.tick((event) => {
    let server = event.server;
    if (server.tickCount % CHECK_TICKS != 0) return;
    let seen = {};
    server.players.forEach((player) => {
      player.level.getEntitiesWithin(player.boundingBox.inflate(64)).forEach((mob) => {
        let uuid = String(mob.uuid);
        if (seen[uuid]) return;
        seen[uuid] = true;
        if (!mob.isLiving() || !mob.persistentData.getBoolean("gateGunner")) return;
        if (mob.persistentData.getDouble("gateGunnerMax") > 0) {
          let chase = null;
          try {
            chase = mob.getTarget();
          } catch (error) {}
          if (chase && chase.isAlive() && mob.distanceToEntity(chase) < 48) {
            try {
              keepDistance(mob, chase, server.tickCount);
            } catch (error) {
              console.error(`[Gunners] moving ${mob.type}: ${error}`);
            }
          }
        }
        if (nextShot[uuid] && server.tickCount < nextShot[uuid]) return;
        let target = targetOf(mob);
        if (!target) {
          delete burstLeft[uuid];
          return;
        }
        let left = burstLeft[uuid];
        if (!(left > 0)) left = burstShots[uuid] = burstSize(mob);
        burstLeft[uuid] = --left;
        let pause = Math.round(((mob.persistentData.getInt("gateGunnerDelay") || 10) * (1 + burstShots[uuid])) / 2);
        nextShot[uuid] = server.tickCount + (left > 0 ? BURST_GAP : pause);
        try {
          global.gateGunnerFire(mob, target, (burstShots[uuid] - left - 1) * BURST_RECOIL);
        } catch (error) {
          console.error(`[Gunners] ${mob.type}: ${error}`);
        }
      });
    });
  });

  EntityEvents.death((event) => {
    delete drawn[String(event.entity.uuid)];
    delete nextShot[String(event.entity.uuid)];
    delete strafe[String(event.entity.uuid)];
    delete burstLeft[String(event.entity.uuid)];
    delete burstShots[String(event.entity.uuid)];
  });
})();
