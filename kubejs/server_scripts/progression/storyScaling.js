// Story scaling (Raya, 10 Dec 2026: "as the player stories advances, mobs around them gets buffed everytime").
// Every story boss a player beats (its quest gives a stage) is one story step. A hostile mob that spawns near a player
// grows with that player's steps: +5% health, +4% damage and +0.25 armor per step (19 steps: +95%, +76%, +4.75).
// Bosses are never scaled. Dungeon mobs are left to dungeonRealm/levels.js. Card: Automata brain/align/2026-12-10-gate-story-scaling.md
(function initializeStoryScaling() {
  const STEPS = ["umvuthi", "elder_guardian", "sandworm", "frostmaw", "catacombs", "forgotten_guardian", "wither",
    "ancient_remnant", "scylla", "the_harbinger", "maledictus", "enraged_dead_king", "fire_boss", "underworld_knight",
    "netherite_monstrosity", "ignis", "ender_dragon", "ender_guardian", "dark_doppelganger"];
  const HEALTH = 0.05, DAMAGE = 0.04, ARMOR = 0.25, RANGE = 64, BOSS_HEALTH = 150;
  const DUNGEON = "dungeon_realm:dungeon";
  const BOSSES = ["mowziesmobs:umvuthi", "minecraft:elder_guardian", "block_factorys_bosses:sandworm", "mowziesmobs:frostmaw",
    "block_factorys_bosses:infernal_dragon", "undergarden:forgotten_guardian", "minecraft:wither", "cataclysm:ancient_remnant",
    "cataclysm:scylla", "cataclysm:the_harbinger", "cataclysm:maledictus", "irons_spellbooks:dead_king", "cataclysm:the_leviathan",
    "irons_spellbooks:fire_boss", "block_factorys_bosses:underworld_knight", "cataclysm:netherite_monstrosity", "cataclysm:ignis",
    "minecraft:ender_dragon", "cataclysm:ender_guardian", "darkdoppelganger:dark_doppelganger", "traveloptics:the_nightwarden",
    "iceandfire:fire_dragon", "iceandfire:ice_dragon", "iceandfire:lightning_dragon"];
  const $Attributes = Java.loadClass("net.minecraft.world.entity.ai.attributes.Attributes");
  const $Modifier = Java.loadClass("net.minecraft.world.entity.ai.attributes.AttributeModifier");
  const $Operation = Java.loadClass("net.minecraft.world.entity.ai.attributes.AttributeModifier$Operation");
  const $Enemy = Java.loadClass("net.minecraft.world.entity.monster.Enemy");
  const $UUID = Java.loadClass("java.util.UUID");
  const HEALTH_ID = $UUID.fromString("7b1e8c42-5d3a-4f6e-8a21-3c9d0e5f7b01");
  const DAMAGE_ID = $UUID.fromString("7b1e8c42-5d3a-4f6e-8a21-3c9d0e5f7b02");
  const ARMOR_ID = $UUID.fromString("7b1e8c42-5d3a-4f6e-8a21-3c9d0e5f7b03");

  function stepsOf(player) {
    let n = 0;
    STEPS.forEach((s) => { if (player.stages.has(s)) n++; });
    return n;
  }
  global.gateStorySteps = stepsOf;   // for other scripts and tests

  function nearestPlayer(level, pos) {
    let best = null, bestDist = RANGE * RANGE;
    level.getPlayers().forEach((p) => {
      if (p.isSpectator()) return;
      let d = p.blockPosition().distSqr(pos);
      if (d < bestDist) { bestDist = d; best = p; }
    });
    return best;
  }

  function add(entity, attribute, id, amount, op) {
    let inst = entity.getAttribute(attribute);
    if (!inst || amount <= 0 || inst.getModifier(id)) return false;   // chunk reloads fire "spawned" again
    inst.addPermanentModifier(new $Modifier(id, "gate_story_scaling", amount, op));
    return true;
  }

  EntityEvents.spawned((event) => {
    let entity = event.entity;
    if (!(entity instanceof $Enemy) || !entity.isLiving() || entity.isPlayer()) return;
    if (String(event.level.getDimension()) === DUNGEON) return;
    if (BOSSES.indexOf(String(entity.type)) >= 0 || entity.tags.contains("boss")) return;
    let maxHealth = entity.getAttribute($Attributes.MAX_HEALTH);
    if (maxHealth && maxHealth.getBaseValue() >= BOSS_HEALTH) return;
    let player = nearestPlayer(event.level, entity.blockPosition());
    if (!player) return;
    let steps = stepsOf(player);
    if (steps <= 0) return;
    if (add(entity, $Attributes.MAX_HEALTH, HEALTH_ID, steps * HEALTH, $Operation.MULTIPLY_TOTAL)) entity.setHealth(entity.getMaxHealth());
    add(entity, $Attributes.ATTACK_DAMAGE, DAMAGE_ID, steps * DAMAGE, $Operation.MULTIPLY_TOTAL);
    add(entity, $Attributes.ARMOR, ARMOR_ID, steps * ARMOR, $Operation.ADDITION);
  });

  // tell the player when the world gets harder (checked every 5 seconds; KubeJS here has no stage-added event)
  PlayerEvents.tick((event) => {
    if (event.server.tickCount % 100 !== 0) return;
    let player = event.player, data = player.persistentData, steps = stepsOf(player);
    let known = data.contains("gateStorySteps"), before = data.getInt("gateStorySteps");
    if (known && steps === before) return;
    data.putInt("gateStorySteps", steps);
    if (!known || steps < before) return;
    player.tell(Text.of("The world stirs against you. Monsters near you now have +" + Math.round(steps * HEALTH * 100) +
      "% health and +" + Math.round(steps * DAMAGE * 100) + "% damage (story step " + steps + " of " + STEPS.length + ").").darkRed().italic());
  });
})();
