// LivingDamageEvent carries the final damage, after armor, potions and absorption,
// so this only triggers on hits that would really kill.
let $MightyArmorDamageEvent = Java.loadClass(
  "net.minecraftforge.event.entity.living.LivingDamageEvent",
);

NativeEvents.onEvent($MightyArmorDamageEvent, (event) => {
  let player = event.getEntity();
  if (!player.isPlayer()) return;
  if (event.getAmount() < player.health) return;

  if (String(getOriginRace(player.nbt)) != "gate:dragonborne") return;
  if (Math.random() >= 0.25) return; // 25% chance

  event.setCanceled(true);
  player.setInvulnerable(true);
  player.setStatusMessage(Text.of("Your mighty scales deflected the fatal blow!").yellow().italic());
  player.level.spawnParticles("minecraft:flash", true, player.x, player.y + 1, player.z, 0, 0, 0, 1, 0);

  player.server.scheduleInTicks(2, (c) => {
    player.setInvulnerable(false);
  });
});
