// Dungeon elites (Raya, 9 Dec 2026: "effects"). Some dungeon mobs spawn with one trait that makes them tougher.
// Dungeon Realm's own mob effects never apply in GATE: Library of Exile only hands them out when another mod
// (Mine and Slash) asks for them, and GATE has none. So the traits are given here instead.
// The chance grows with your dungeon level (levels.js): 10% at level 1, +1% per level, at most 50%.
// An elite carries its trait in its name ("Brutal Zombie"), shown when you look at it. Bosses never get one.
(function initializeDungeonElites() {
  const DIM = "dungeon_realm:dungeon";
  const $Enemy = Java.loadClass("net.minecraft.world.entity.monster.Enemy");
  const $Effect = Java.loadClass("net.minecraft.world.effect.MobEffectInstance");
  const $Effects = Java.loadClass("net.minecraft.world.effect.MobEffects");
  const $Attributes = Java.loadClass("net.minecraft.world.entity.ai.attributes.Attributes");
  const $Modifier = Java.loadClass("net.minecraft.world.entity.ai.attributes.AttributeModifier");
  const $Operation = Java.loadClass("net.minecraft.world.entity.ai.attributes.AttributeModifier$Operation");
  const $UUID = Java.loadClass("java.util.UUID");
  const FOREVER = -1;   // effect duration that never runs out

  function effect(mob, fx) { mob.addEffect(new $Effect(fx, FOREVER, 0, false, true)); }
  function attribute(mob, attr, id, amount, op) {
    let inst = mob.getAttribute(attr);
    if (inst && !inst.getModifier(id)) inst.addPermanentModifier(new $Modifier(id, "gate_dungeon_elite", amount, op));
  }
  const TRAITS = [
    ["Regenerating", (m) => effect(m, $Effects.REGENERATION)],
    ["Fireproof", (m) => effect(m, $Effects.FIRE_RESISTANCE)],
    ["Stalwart", (m) => effect(m, $Effects.DAMAGE_RESISTANCE)],
    ["Swift", (m) => effect(m, $Effects.MOVEMENT_SPEED)],
    ["Brutal", (m) => attribute(m, $Attributes.ATTACK_DAMAGE, $UUID.fromString("6a0d6f3e-1c55-4f7e-9d0b-6a7e2d1c0b01"), 0.3, $Operation.MULTIPLY_TOTAL)],
    ["Armored", (m) => attribute(m, $Attributes.ARMOR, $UUID.fromString("6a0d6f3e-1c55-4f7e-9d0b-6a7e2d1c0b02"), 6, $Operation.ADDITION)],
    ["Unshakable", (m) => attribute(m, $Attributes.KNOCKBACK_RESISTANCE, $UUID.fromString("6a0d6f3e-1c55-4f7e-9d0b-6a7e2d1c0b03"), 1, $Operation.ADDITION)],
  ];

  function nearestLevel(level, pos) {
    let best = 1, bestDist = 96 * 96;
    level.getPlayers().forEach((p) => {
      let d = p.blockPosition().distSqr(pos);
      if (d < bestDist) { bestDist = d; best = Math.max(1, p.persistentData.getInt("dungeonLevel") || 1); }
    });
    return best;
  }

  EntityEvents.spawned((event) => {
    let mob = event.entity;
    if (String(event.level.getDimension()) !== DIM || !(mob instanceof $Enemy)) return;
    if (mob.tags.contains("gate_rolled")) return;   // chunk reloads fire "spawned" again
    mob.addTag("gate_rolled");
    if (mob.tags.contains("boss") || mob.hasCustomName()) return;
    let chance = Math.min(0.5, 0.1 + 0.01 * (nearestLevel(event.level, mob.blockPosition()) - 1));
    if (Math.random() >= chance) return;
    let trait = TRAITS[Math.floor(Math.random() * TRAITS.length)];
    trait[1](mob);
    mob.addTag("gate_elite");
    mob.setCustomName(Text.of(trait[0] + " ").append(mob.getName()).gold());   // (mob.type is text in KubeJS)
  });
})();
