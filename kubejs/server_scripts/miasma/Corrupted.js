// The Miasma corrupts a few of the monsters that spawn naturally in forests and caves.
// They are a bit tougher and always pay out, and they never put effects on the player.
// Killing the Night Warden outside the dungeons ends the Miasma for the whole world.
(function initializeMiasma() {
  let $Monster = Java.loadClass("net.minecraft.world.entity.monster.Monster");

  let chance = 8; // percent
  let healthMultiplier = 1.5;
  let caveHeight = 50;

  function inMiasma(level, pos) {
    if (level.getBiome(pos).tags().anyMatch((tag) => String(tag.location()) == "minecraft:is_forest")) return true;
    return pos.y < caveHeight && !level.canSeeSky(pos);
  }

  function corrupt(mob) {
    if (!mob.isAlive() || mob.isRemoved() || mob.persistentData.getBoolean("gateCorrupted")) return;
    if (!inMiasma(mob.level, mob.blockPosition())) return;

    mob.persistentData.putBoolean("gateCorrupted", true);
    mob.maxHealth = mob.maxHealth * healthMultiplier;
    mob.health = mob.maxHealth;
    mob.setCustomName(Text.of("Corrupted ").append(mob.getName()).darkPurple());
    // Only for the dark particles; it does nothing to a monster
    mob.potionEffects.add("minecraft:darkness", -1, 0, false, true);
  }

  // Do not use Forge's spawn events here (MobSpawnEvent). They also run on the threads that
  // generate land, where a script can freeze the whole game.
  EntityEvents.spawned((event) => {
    let mob = event.entity;
    if (!(mob instanceof $Monster)) return;
    if (String(mob.getSpawnType()) != "NATURAL") return;
    // The roll comes from the monster's own ID, so loading it again never rolls again
    if (Math.abs(mob.uuid.hashCode() % 100) >= chance) return;
    if (String(event.level.getDimension()) != "minecraft:overworld") return;
    if (event.server.persistentData.getBoolean("gateMiasmaEnded") || bossStageGates[mob.type]) return;
    event.server.scheduleInTicks(1, () => corrupt(mob));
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
