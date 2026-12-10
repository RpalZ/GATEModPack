// Dungeon levels (Raya, 9 Dec 2026: "more mob variety, levels if possible, effects").
// Each dungeon boss you help kill raises your dungeon level by one (up to 50). The mobs of your dungeon grow with it:
// +8% health and +5% damage per level (bosses +5% health), and each boss pays more XP the higher you are.
// The level is per player and shows when you enter a dungeon. Bosses carry the "boss" tag from bosses.js.
(function initializeDungeonLevels() {
  const DIM = "dungeon_realm:dungeon";
  const MAX_LEVEL = 50;
  const $Attributes = Java.loadClass("net.minecraft.world.entity.ai.attributes.Attributes");
  const $Modifier = Java.loadClass("net.minecraft.world.entity.ai.attributes.AttributeModifier");
  const $Operation = Java.loadClass("net.minecraft.world.entity.ai.attributes.AttributeModifier$Operation");
  const $Enemy = Java.loadClass("net.minecraft.world.entity.monster.Enemy");   // every hostile mob
  const $UUID = Java.loadClass("java.util.UUID");
  const HEALTH_ID = $UUID.fromString("6a0d6f3e-1c55-4f7e-9d0b-6a7e2d1c0a01");
  const DAMAGE_ID = $UUID.fromString("6a0d6f3e-1c55-4f7e-9d0b-6a7e2d1c0a02");

  function levelOf(player) { return Math.max(1, player.persistentData.getInt("dungeonLevel") || 1); }

  function nearestPlayer(level, pos) {
    let best = null, bestDist = 96 * 96;
    level.getPlayers().forEach((p) => {
      let d = p.blockPosition().distSqr(pos);
      if (d < bestDist) { bestDist = d; best = p; }
    });
    return best;
  }

  function scale(entity, attribute, id, amount) {
    let inst = entity.getAttribute(attribute);
    if (!inst || amount <= 0 || inst.getModifier(id)) return false;   // chunk reloads fire "spawned" again
    inst.addPermanentModifier(new $Modifier(id, "gate_dungeon_level", amount, $Operation.MULTIPLY_TOTAL));
    return true;
  }

  EntityEvents.spawned((event) => {
    let entity = event.entity;
    if (String(event.level.getDimension()) !== DIM || !entity.isLiving() || entity.isPlayer()) return;
    if (!(entity instanceof $Enemy)) return;   // (KubeJS gives entity.type as text, so no category check)
    let player = nearestPlayer(event.level, entity.blockPosition());
    if (!player) return;
    let steps = levelOf(player) - 1;
    if (steps <= 0) return;
    let boss = entity.tags.contains("boss");
    if (scale(entity, $Attributes.MAX_HEALTH, HEALTH_ID, steps * (boss ? 0.05 : 0.08))) entity.setHealth(entity.getMaxHealth());
    if (!boss) scale(entity, $Attributes.ATTACK_DAMAGE, DAMAGE_ID, steps * 0.05);
  });

  // a dungeon boss died: everyone fighting nearby goes up a level and gets XP for the level they were on
  EntityEvents.death((event) => {
    let entity = event.entity;
    if (String(event.level.getDimension()) !== DIM || !entity.tags.contains("boss")) return;
    let pos = entity.blockPosition();
    event.level.getPlayers().forEach((p) => {
      if (p.blockPosition().distSqr(pos) > 64 * 64) return;
      let lvl = levelOf(p);
      p.giveExperiencePoints(40 * lvl);
      if (lvl >= MAX_LEVEL) return;
      p.persistentData.putInt("dungeonLevel", lvl + 1);
      p.tell(Text.of("Dungeon level " + (lvl + 1) + ". The next dungeon fights harder.").gold());
    });
  });

  // show the level once each time a player arrives in a dungeon
  PlayerEvents.tick((event) => {
    let player = event.player;
    if (event.server.tickCount % 20 !== 0) return;
    let inside = String(event.level.getDimension()) === DIM;
    let shown = player.persistentData.getBoolean("dungeonLevelShown");
    if (inside && !shown) {
      player.persistentData.putBoolean("dungeonLevelShown", true);
      player.setStatusMessage(Text.of("Dungeon level " + levelOf(player)).gold().italic());
    } else if (!inside && shown) player.persistentData.putBoolean("dungeonLevelShown", false);
  });
})();
