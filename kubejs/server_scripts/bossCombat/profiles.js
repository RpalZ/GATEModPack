// Supported built-in categories:
// melee, physical, projectile, kinetic, bullet, rocket, explosion,
// magic, aqua_magic, blood_magic, eldritch_magic, ender_magic,
// evocation_magic, fire_magic, holy_magic, ice_magic, lightning_magic,
// nature_magic, flame/frost/lightning, flame_magic/frost_magic,
// holy, blood, nature, ender, arcane, fire, and environmental.
// Exact damage IDs such as "tacz:bullet" can also be used as rule keys.

(function registerGateBossCombatProfiles() {
  let combat = global.GateBossCombat;

  if (!combat) {
    console.error("[GateBossCombat] Framework was not loaded before boss profiles");
    return;
  }

  /**
   * Chapter II and III bosses share common profile settings while defining
   * their own health thresholds and damage adaptations below.
   *
   * @param {string} entityId
   * @param {Object[]} stages
   */
  function registerBoss(entityId, stages) {
    combat.registerProfile(entityId, {
      announceRadius: 96,
      defaultMultiplier: 1,
      debug: false,
      stages: stages,
    });
  }

  /** @param {BossStageEnterContext} context */
  function stageBurst(context, particle, count, spread, speed) {
    let boss = context.boss;
    try {
      context.level.spawnParticles(
        particle,
        true,
        boss.x,
        boss.y + 1,
        boss.z,
        spread,
        spread,
        spread,
        count,
        speed,
      );
    } catch (error) {
      console.error(`[GateBossCombat] Could not spawn ${particle}: ${error}`);
    }
  }

  /** @param {BossStageEnterContext} context */
  function stageSound(context, sound, volume, pitch) {
    try {
      context.level.playSound(
        context.boss,
        context.boss.blockPosition(),
        sound,
        "hostile",
        volume,
        pitch,
      );
    } catch (error) {
      console.error(`[GateBossCombat] Could not play ${sound}: ${error}`);
    }
  }

  /** @param {BossStageEnterContext} context */
  function stageBuff(context, effect, duration, amplifier) {
    try {
      if (!context.boss.potionEffects) return;
      context.boss.potionEffects.add(effect, duration, amplifier, false, true);
    } catch (error) {
      console.error(`[GateBossCombat] Could not apply ${effect}: ${error}`);
    }
  }

  /** @param {BossStageEnterContext} context */
  function visualLightning(context) {
    let boss = context.boss;
    try {
      context.level.spawnLightning(boss.x, boss.y, boss.z, true);
    } catch (error) {
      console.error(`[GateBossCombat] Could not spawn visual lightning: ${error}`);
    }
  }

  // Chapter II: desert and cursed-undead route.
  registerBoss("cataclysm:ancient_remnant", [
    {
      id: "desert_colossus",
      atOrBelow: 1,
      damage: { default: 1 },
    },
    {
      id: "sandstone_hide",
      atOrBelow: 0.7,
      announce: "The Ancient Remnant's hide compacts into sandstone! Projectiles deal 65% less damage.",
      resistMessage: "The Remnant's sandstone hide deflects projectiles.",
      damage: {
        projectile: 0.35,
        default: 1,
      },
      onEnter: function (context) {
        stageBurst(context, "minecraft:ash", 90, 1.8, 0.08);
        stageSound(context, "minecraft:entity.husk.ambient", 1.4, 0.65);
        stageBuff(context, "minecraft:resistance", 160, 0);
      },
    },
    {
      id: "primeval_rampage",
      atOrBelow: 0.35,
      announce: "The Ancient Remnant begins a primeval rampage! Melee attacks deal 80% less damage.",
      resistMessage: "The rampaging Remnant shrugs off melee attacks.",
      damage: {
        melee: 0.2,
        default: 1,
      },
      onEnter: function (context) {
        stageBurst(context, "minecraft:cloud", 70, 2.5, 0.25);
        stageBurst(context, "minecraft:poof", 45, 1.4, 0.18);
        stageSound(context, "minecraft:entity.ravager.roar", 1.8, 0.7);
        stageBuff(context, "minecraft:strength", 240, 0);
      },
    },
  ]);

  registerBoss("cataclysm:scylla", [
    {
      id: "tempest_witch",
      atOrBelow: 1,
      damage: { default: 1 },
    },
    {
      id: "raging_tide",
      atOrBelow: 0.6,
      announce: "Scylla calls the raging tide! Aqua magic damage is reduced by 70%.",
      resistMessage: "The raging tide absorbs aqua magic.",
      damage: {
        aqua_magic: 0.3,
        default: 1,
      },
      onEnter: function (context) {
        stageBurst(context, "minecraft:splash", 100, 2.0, 0.22);
        stageBurst(context, "minecraft:bubble", 60, 1.4, 0.12);
        stageSound(context, "minecraft:entity.guardian.attack", 1.3, 0.8);
        stageBuff(context, "minecraft:speed", 200, 0);
      },
    },
    {
      id: "eye_of_the_storm",
      atOrBelow: 0.25,
      announce: "Scylla enters the eye of the storm! Lightning damage is reduced by 60%.",
      resistMessage: "Scylla bends lightning into her storm.",
      damage: {
        lightning: 0.4,
        default: 1,
      },
      onEnter: function (context) {
        stageBurst(context, "minecraft:electric_spark", 100, 2.2, 0.3);
        visualLightning(context);
        stageSound(context, "minecraft:entity.lightning_bolt.thunder", 1.6, 1.25);
        stageBuff(context, "minecraft:speed", 260, 1);
      },
    },
  ]);

  registerBoss("cataclysm:the_harbinger", [
    {
      id: "ancient_weapon",
      atOrBelow: 1,
      damage: { default: 1 },
    },
    {
      id: "ballistic_analysis",
      atOrBelow: 0.75,
      announce: "The Harbinger adapts to ballistic fire! Bullet damage is reduced by 80%.",
      resistMessage: "The Harbinger's plating redirects bullets.",
      damage: {
        bullet: 0.2,
        default: 1,
      },
      onEnter: function (context) {
        stageBurst(context, "minecraft:electric_spark", 75, 1.5, 0.18);
        stageBurst(context, "minecraft:crit", 45, 1.1, 0.12);
        stageSound(context, "minecraft:block.beacon.activate", 1.2, 0.55);
        stageBuff(context, "minecraft:resistance", 180, 0);
      },
    },
    {
      id: "siege_protocol",
      atOrBelow: 0.4,
      announce: "The Harbinger activates its siege protocol! Explosions deal 65% less damage.",
      resistMessage: "The siege protocol disperses explosive force.",
      damage: {
        explosion: 0.35,
        default: 1,
      },
      onEnter: function (context) {
        stageBurst(context, "minecraft:explosion", 16, 2.0, 0.12);
        stageBurst(context, "minecraft:large_smoke", 80, 2.4, 0.2);
        stageSound(context, "minecraft:entity.generic.explode", 1.7, 0.7);
        stageBuff(context, "minecraft:strength", 260, 0);
      },
    },
  ]);

  registerBoss("cataclysm:maledictus", [
    {
      id: "cursed_king",
      atOrBelow: 1,
      damage: { default: 1 },
    },
    {
      id: "bloodbound_curse",
      atOrBelow: 0.55,
      announce: "Maledictus invokes a bloodbound curse! Ice magic damage is reduced by 60%.",
      resistMessage: "The bloodbound curse thaws all ice magic.",
      damage: {
        ice_magic: 0.4,
        default: 1,
      },
      onEnter: function (context) {
        stageBurst(context, "minecraft:witch", 90, 1.7, 0.12);
        stageBurst(context, "minecraft:soul", 45, 1.3, 0.08);
        stageSound(context, "minecraft:entity.evoker.prepare_attack", 1.4, 0.7);
        stageBuff(context, "minecraft:regeneration", 180, 0);
      },
    },
    {
      id: "undying_will",
      atOrBelow: 0.2,
      announce: "Maledictus asserts his undying will! Melee attacks deal 75% less damage.",
      resistMessage: "Maledictus refuses to yield to melee attacks.",
      damage: {
        melee: 0.25,
        default: 1,
      },
      onEnter: function (context) {
        stageBurst(context, "minecraft:soul_fire_flame", 110, 2.0, 0.16);
        stageSound(context, "minecraft:entity.wither.ambient", 1.6, 0.65);
        stageBuff(context, "minecraft:strength", 280, 1);
      },
    },
  ]);

  registerBoss("irons_spellbooks:dead_king", [
    {
      id: "fallen_monarch",
      atOrBelow: 1,
      damage: { default: 1 },
    },
    {
      id: "grave_chill",
      atOrBelow: 0.65,
      announce: "The Dead King wraps himself in grave chill! Ice magic damage is reduced by 65%.",
      resistMessage: "The grave chill swallows ice magic.",
      damage: {
        ice_magic: 0.35,
        default: 1,
      },
      onEnter: function (context) {
        stageBurst(context, "minecraft:snowflake", 120, 2.0, 0.14);
        stageBurst(context, "minecraft:soul", 45, 1.2, 0.06);
        stageSound(context, "minecraft:entity.stray.ambient", 1.4, 0.75);
        stageBuff(context, "minecraft:resistance", 180, 0);
      },
    },
    {
      id: "royal_aegis",
      atOrBelow: 0.35,
      announce: "The Dead King raises his royal aegis! Projectile damage is reduced by 70%.",
      resistMessage: "The royal aegis turns aside projectiles.",
      damage: {
        projectile: 0.3,
        default: 1,
      },
      onEnter: function (context) {
        stageBurst(context, "minecraft:enchant", 100, 1.8, 0.3);
        stageBurst(context, "minecraft:crit", 55, 1.3, 0.12);
        stageSound(context, "minecraft:item.shield.block", 1.5, 0.6);
        stageBuff(context, "minecraft:resistance", 260, 1);
      },
    },
  ]);

  // Chapter II: Nether route.
  registerBoss("irons_spellbooks:fire_boss", [
    {
      id: "pyromancer",
      atOrBelow: 1,
      damage: { default: 1 },
    },
    {
      id: "living_inferno",
      atOrBelow: 0.7,
      announce: "The Pyromancer becomes a living inferno! Fire magic damage is reduced by 80%.",
      resistMessage: "The living inferno feeds on fire magic.",
      damage: {
        fire_magic: 0.2,
        default: 1,
      },
      onEnter: function (context) {
        stageBurst(context, "minecraft:flame", 130, 2.0, 0.18);
        stageBurst(context, "minecraft:lava", 35, 1.4, 0.12);
        stageSound(context, "minecraft:entity.blaze.ambient", 1.5, 0.8);
        stageBuff(context, "minecraft:fire_resistance", 300, 0);
      },
    },
    {
      id: "blast_furnace",
      atOrBelow: 0.3,
      announce: "The Pyromancer burns like a blast furnace! Explosions deal 60% less damage.",
      resistMessage: "The blast furnace smothers the explosion.",
      damage: {
        explosion: 0.4,
        default: 1,
      },
      onEnter: function (context) {
        stageBurst(context, "minecraft:flash", 4, 0.5, 0);
        stageBurst(context, "minecraft:explosion", 20, 2.1, 0.14);
        stageSound(context, "minecraft:entity.generic.explode", 1.8, 1.25);
        stageBuff(context, "minecraft:strength", 220, 0);
      },
    },
  ]);

  registerBoss("block_factorys_bosses:underworld_knight", [
    {
      id: "underworld_champion",
      atOrBelow: 1,
      damage: { default: 1 },
    },
    {
      id: "blackguard_stance",
      atOrBelow: 0.6,
      announce: "The Underworld Knight assumes a blackguard stance! Melee attacks deal 70% less damage.",
      resistMessage: "The blackguard stance parries melee attacks.",
      damage: {
        melee: 0.3,
        default: 1,
      },
      onEnter: function (context) {
        stageBurst(context, "minecraft:crit", 110, 1.7, 0.18);
        stageBurst(context, "minecraft:smoke", 55, 1.2, 0.08);
        stageSound(context, "minecraft:item.armor.equip_netherite", 1.5, 0.7);
        stageBuff(context, "minecraft:speed", 200, 0);
      },
    },
    {
      id: "infernal_plate",
      atOrBelow: 0.25,
      announce: "The Underworld Knight's infernal plate locks shut! Kinetic damage is reduced by 80%.",
      resistMessage: "Infernal plate absorbs the kinetic impact.",
      damage: {
        kinetic: 0.2,
        default: 1,
      },
      onEnter: function (context) {
        stageBurst(context, "minecraft:soul_fire_flame", 100, 1.8, 0.14);
        stageBurst(context, "minecraft:lava", 30, 1.1, 0.1);
        stageSound(context, "minecraft:block.anvil.land", 1.6, 0.55);
        stageBuff(context, "minecraft:strength", 260, 1);
      },
    },
  ]);

  registerBoss("cataclysm:netherite_monstrosity", [
    {
      id: "nether_forge",
      atOrBelow: 1,
      damage: { default: 1 },
    },
    {
      id: "molten_core",
      atOrBelow: 0.75,
      announce: "The Netherite Monstrosity exposes its molten core! Fire magic damage is reduced by 85%.",
      resistMessage: "The molten core devours fire magic.",
      damage: {
        fire_magic: 0.15,
        default: 1,
      },
      onEnter: function (context) {
        stageBurst(context, "minecraft:lava", 90, 2.2, 0.2);
        stageBurst(context, "minecraft:flame", 90, 1.8, 0.14);
        stageSound(context, "minecraft:entity.ravager.roar", 1.7, 0.5);
        stageBuff(context, "minecraft:regeneration", 180, 0);
      },
    },
    {
      id: "netherite_bulwark",
      atOrBelow: 0.4,
      announce: "The Netherite Monstrosity becomes a netherite bulwark! Explosions deal 65% less damage.",
      resistMessage: "The netherite bulwark withstands the explosion.",
      damage: {
        explosion: 0.35,
        default: 1,
      },
      onEnter: function (context) {
        stageBurst(context, "minecraft:large_smoke", 120, 2.5, 0.18);
        stageBurst(context, "minecraft:ash", 85, 2.0, 0.1);
        stageSound(context, "minecraft:entity.iron_golem.repair", 1.6, 0.45);
        stageBuff(context, "minecraft:resistance", 280, 1);
      },
    },
  ]);

  registerBoss("cataclysm:ignis", [
    {
      id: "burning_warrior",
      atOrBelow: 1,
      damage: { default: 1 },
    },
    {
      id: "molten_guard",
      atOrBelow: 0.5,
      announce: "Ignis enters Molten Guard! Fire magic damage is reduced by 80%.",
      resistMessage: "Ignis resists fire magic during Molten Guard.",
      damage: {
        fire_magic: 0.2,
        default: 1,
      },
      onEnter: function (context) {
        stageBurst(context, "minecraft:flame", 100, 1.8, 0.16);
        stageBurst(context, "minecraft:soul_fire_flame", 65, 1.4, 0.1);
        stageSound(context, "minecraft:entity.blaze.shoot", 1.5, 0.6);
        stageBuff(context, "minecraft:fire_resistance", 320, 0);
      },
    },
    {
      id: "hardened_armor",
      atOrBelow: 0.3,
      announce: "Ignis hardens his armor! Kinetic damage is reduced by 70%.",
      resistMessage: "Ignis's hardened armor absorbs the kinetic impact.",
      damage: {
        kinetic: 0.3,
        default: 1,
      },
      onEnter: function (context) {
        stageBurst(context, "minecraft:ash", 100, 1.8, 0.16);
        stageBurst(context, "minecraft:crit", 70, 1.2, 0.12);
        stageSound(context, "minecraft:block.anvil.land", 1.7, 0.4);
        stageBuff(context, "minecraft:resistance", 300, 1);
      },
    },
  ]);

  registerBoss("cataclysm:the_leviathan", [
    {
      id: "abyssal_hunger",
      atOrBelow: 1,
      damage: { default: 1 },
    },
    {
      id: "abyssal_current",
      atOrBelow: 0.65,
      announce: "The Leviathan summons an abyssal current! Aqua magic damage is reduced by 60%.",
      resistMessage: "The abyssal current carries aqua magic away.",
      damage: {
        aqua_magic: 0.4,
        default: 1,
      },
      onEnter: function (context) {
        stageBurst(context, "minecraft:nautilus", 110, 2.5, 0.22);
        stageBurst(context, "minecraft:bubble", 90, 2.0, 0.14);
        stageSound(context, "minecraft:block.conduit.activate", 1.6, 0.65);
        stageBuff(context, "minecraft:speed", 220, 0);
      },
    },
    {
      id: "void_maw",
      atOrBelow: 0.2,
      announce: "The Leviathan opens its void maw! Ender magic damage is reduced by 80%.",
      resistMessage: "The void maw consumes ender magic.",
      damage: {
        ender_magic: 0.2,
        default: 1,
      },
      onEnter: function (context) {
        stageBurst(context, "minecraft:squid_ink", 120, 2.6, 0.2);
        stageBurst(context, "minecraft:reverse_portal", 100, 2.0, 0.3);
        stageSound(context, "minecraft:entity.warden.sonic_boom", 1.8, 0.6);
        stageBuff(context, "minecraft:strength", 280, 1);
      },
    },
  ]);

  // Chapter III: the path into the Void.
  registerBoss("minecraft:ender_dragon", [
    {
      id: "dragon_queen",
      atOrBelow: 1,
      damage: { default: 1 },
    },
    {
      id: "end_crystal_resonance",
      atOrBelow: 0.7,
      announce: "The Ender Dragon resonates with the End! Ender magic damage is reduced by 65%.",
      resistMessage: "The dragon's resonance absorbs ender magic.",
      damage: {
        ender_magic: 0.35,
        default: 1,
      },
      onEnter: function (context) {
        stageBurst(context, "minecraft:end_rod", 120, 2.4, 0.2);
        stageBurst(context, "minecraft:enchant", 80, 1.8, 0.24);
        stageSound(context, "minecraft:block.beacon.activate", 1.6, 1.3);
        stageBuff(context, "minecraft:regeneration", 180, 0);
      },
    },
    {
      id: "storm_of_wings",
      atOrBelow: 0.35,
      announce: "The Ender Dragon summons a storm of wings! Projectile damage is reduced by 75%.",
      resistMessage: "The storm of wings throws the projectile aside.",
      damage: {
        projectile: 0.25,
        default: 1,
      },
      onEnter: function (context) {
        stageBurst(context, "minecraft:dragon_breath", 140, 3.0, 0.2);
        stageBurst(context, "minecraft:cloud", 80, 2.5, 0.25);
        stageSound(context, "minecraft:entity.ender_dragon.growl", 1.8, 0.85);
        stageBuff(context, "minecraft:speed", 260, 1);
      },
    },
  ]);

  registerBoss("cataclysm:ender_guardian", [
    {
      id: "end_bulwark",
      atOrBelow: 1,
      damage: { default: 1 },
    },
    {
      id: "void_rune_armor",
      atOrBelow: 0.6,
      announce: "The Ender Guardian's runes blaze! Ender magic damage is reduced by 70%.",
      resistMessage: "The Guardian's runes nullify ender magic.",
      damage: {
        ender_magic: 0.3,
        default: 1,
      },
      onEnter: function (context) {
        stageBurst(context, "minecraft:portal", 130, 2.0, 0.4);
        stageBurst(context, "minecraft:end_rod", 70, 1.4, 0.16);
        stageSound(context, "minecraft:block.respawn_anchor.charge", 1.5, 0.55);
        stageBuff(context, "minecraft:resistance", 220, 0);
      },
    },
    {
      id: "unyielding_bulwark",
      atOrBelow: 0.3,
      announce: "The Ender Guardian becomes an unyielding bulwark! Kinetic damage is reduced by 80%.",
      resistMessage: "The unyielding bulwark absorbs the kinetic impact.",
      damage: {
        kinetic: 0.2,
        default: 1,
      },
      onEnter: function (context) {
        stageBurst(context, "minecraft:reverse_portal", 130, 2.2, 0.35);
        stageBurst(context, "minecraft:crit", 80, 1.5, 0.16);
        stageSound(context, "minecraft:entity.iron_golem.attack", 1.7, 0.55);
        stageBuff(context, "minecraft:strength", 280, 1);
      },
    },
  ]);

  registerBoss("darkdoppelganger:dark_doppelganger", [
    {
      id: "corrupted_reflection",
      atOrBelow: 1,
      damage: { default: 1 },
    },
    {
      id: "mirrored_steel",
      atOrBelow: 0.75,
      announce: "The Dark Doppelganger mirrors your martial form! Physical damage is reduced by 60%.",
      resistMessage: "Your physical attack is reflected by mirrored steel.",
      damage: {
        physical: 0.4,
        default: 1,
      },
      onEnter: function (context) {
        stageBurst(context, "minecraft:crit", 100, 1.8, 0.2);
        stageBurst(context, "minecraft:poof", 70, 1.5, 0.16);
        stageSound(context, "minecraft:item.armor.equip_netherite", 1.4, 1.35);
        stageBuff(context, "minecraft:speed", 220, 1);
      },
    },
    {
      id: "mirrored_sorcery",
      atOrBelow: 0.25,
      announce: "The Dark Doppelganger mirrors your arcane form! Magic damage is reduced by 70%.",
      resistMessage: "Your magic is swallowed by its mirrored sorcery.",
      damage: {
        magic: 0.3,
        default: 1,
      },
      onEnter: function (context) {
        stageBurst(context, "minecraft:witch", 120, 2.0, 0.18);
        stageBurst(context, "minecraft:enchant", 90, 1.7, 0.3);
        stageSound(context, "minecraft:entity.illusioner.mirror_move", 1.6, 0.8);
        stageBuff(context, "minecraft:strength", 260, 0);
      },
    },
  ]);

  registerBoss("traveloptics:the_nightwarden", [
    {
      id: "fading_mage",
      atOrBelow: 1,
      damage: { default: 1 },
    },
    {
      id: "miasma_shroud",
      atOrBelow: 0.5,
      announce: "The Night Warden draws the Miasma close! Eldritch magic damage is reduced by 80%.",
      resistMessage: "The Miasma assimilates eldritch magic.",
      damage: {
        eldritch_magic: 0.2,
        default: 1,
      },
      onEnter: function (context) {
        stageBurst(context, "minecraft:sculk_soul", 130, 2.3, 0.18);
        stageBurst(context, "minecraft:squid_ink", 100, 2.0, 0.15);
        stageSound(context, "minecraft:entity.warden.ambient", 1.7, 0.65);
        stageBuff(context, "minecraft:regeneration", 220, 0);
      },
    },
    {
      id: "last_human_dream",
      atOrBelow: 0.15,
      announce: "The Night Warden clings to the last human dream! Magic damage is reduced by 65%.",
      resistMessage: "The last human mage bends your magic to his will.",
      damage: {
        magic: 0.35,
        default: 1,
      },
      onEnter: function (context) {
        stageBurst(context, "minecraft:end_rod", 160, 2.5, 0.25);
        stageBurst(context, "minecraft:reverse_portal", 130, 2.2, 0.35);
        visualLightning(context);
        stageSound(context, "minecraft:block.beacon.deactivate", 1.8, 0.5);
        stageBuff(context, "minecraft:glowing", 300, 0);
        stageBuff(context, "minecraft:strength", 300, 1);
      },
    },
  ]);
})();
