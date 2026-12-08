// The Miasma corrupts a few of the monsters that spawn naturally in forests and caves.
// They are a bit tougher and always pay out, and they never put effects on the player.
// Killing the Night Warden outside the dungeons ends the Miasma for the whole world.
(function initializeMiasma() {
  let $FinalizeSpawn = Java.loadClass("net.minecraftforge.event.entity.living.MobSpawnEvent$FinalizeSpawn");
  let $Monster = Java.loadClass("net.minecraft.world.entity.monster.Monster");

  let chance = 0.08;
  let healthMultiplier = 1.5;
  let caveHeight = 50;

  function inMiasma(level, pos) {
    if (level.getBiome(pos).tags().anyMatch((tag) => String(tag.location()) == "minecraft:is_forest")) return true;
    return pos.y < caveHeight && !level.canSeeSky(pos);
  }

  NativeEvents.onEvent($FinalizeSpawn, (event) => {
    if (String(event.getSpawnType()) != "NATURAL") return;
    let mob = event.getEntity();
    if (!(mob instanceof $Monster)) return;
    if (Math.random() >= chance) return;

    let level = mob.level;
    if (String(level.getDimension()) != "minecraft:overworld") return;
    if (mob.server.persistentData.getBoolean("gateMiasmaEnded")) return;
    if (bossStageGates[mob.type] || !inMiasma(level, mob.blockPosition())) return;

    mob.persistentData.putBoolean("gateCorrupted", true);
    mob.maxHealth = mob.maxHealth * healthMultiplier;
    mob.health = mob.maxHealth;
    mob.setCustomName(Text.of("Corrupted ").append(mob.getName()).darkPurple());
    // Only for the dark particles; it does nothing to a monster
    mob.potionEffects.add("minecraft:darkness", -1, 0, false, true);
  });

  EntityEvents.drops((event) => {
    let mob = event.entity;
    if (!mob.persistentData.getBoolean("gateCorrupted")) return;
    if (!event.source.getPlayer()) return;
    event.addDrop(Item.of("minecraft:emerald", 1 + Math.floor(Math.random() * 2)));
    event.addDrop("irons_spellbooks:arcane_essence", 0.25);
  });

  EntityEvents.death("traveloptics:the_nightwarden", (event) => {
    if (String(event.level.getDimension()) == "dungeon_realm:dungeon") return;
    let data = event.server.persistentData;
    if (data.getBoolean("gateMiasmaEnded")) return;
    data.putBoolean("gateMiasmaEnded", true);
    event.server.tell(Text.of("The air clears. The Miasma is gone.").lightPurple().italic());
  });
})();
