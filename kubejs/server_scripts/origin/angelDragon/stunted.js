// Celestials (angel) and Dragonborne can be shot down.
// While FLYING, every PROJECTILE hit that lands (arrows, bullets, shells) drains a hidden
// flight HP. At 0 they drop out of the air and cannot fly for 30 seconds, then it refills.
(function initializeShootDown() {
  let $ShootDownHurtEvent = Java.loadClass("net.minecraftforge.event.entity.living.LivingHurtEvent");
  let $ShootDownProjectile = Java.loadClass("net.minecraft.world.entity.projectile.Projectile");
  let $ShootDownTags = Java.loadClass("net.minecraft.tags.DamageTypeTags");

  let flightHealth = 100;
  let groundedTicks = 20 * 30; // 30 seconds
  let healthKey = "angelHealth";
  let untilKey = "gateFlightBlockedUntil";

  // Saved world time, so a restart can neither extend nor skip the 30 seconds.
  function worldTime(player) {
    return player.server.overworld().getLevelData().getGameTime();
  }

  NativeEvents.onEvent($ShootDownHurtEvent, (event) => {
    let player = event.getEntity();
    if (!player.isPlayer() || !player.isFallFlying()) return;

    let source = event.getSource();
    let isProjectile = source.is($ShootDownTags.IS_PROJECTILE) || source.immediate instanceof $ShootDownProjectile;
    if (!isProjectile) return;

    let race = getOriginRace(player.nbt);
    if (race != "gate:angel" && race != "gate:dragonborne") return;

    let data = player.persistentData;
    let current = data.contains(healthKey) ? data.getFloat(healthKey) : flightHealth;
    let left = current - event.getAmount();
    if (left > 0) {
      data.putFloat(healthKey, left);
      return;
    }

    data.remove(healthKey);
    data.putLong(untilKey, worldTime(player) + groundedTicks);
    player.stopFallFlying();
    player.setStatusMessage(Text.of("You were shot down! You cannot fly for 30 seconds.").red().italic());
  });

  PlayerEvents.tick((event) => {
    let player = event.player;
    let data = player.persistentData;
    if (!data.contains(untilKey)) return;

    if (worldTime(player) >= data.getLong(untilKey)) {
      data.remove(untilKey);
      player.setStatusMessage(Text.of("You can fly again.").green().italic());
      return;
    }
    if (player.isFallFlying()) player.stopFallFlying();
  });
})();
