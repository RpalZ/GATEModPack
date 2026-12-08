// LivingDamageEvent carries the final damage, after armor, potions and absorption,
// so this only triggers on hits that would really kill.
let $NegationDamageEvent = Java.loadClass(
  "net.minecraftforge.event.entity.living.LivingDamageEvent",
);

NativeEvents.onEvent($NegationDamageEvent, (event) => {
  let player = event.getEntity();
  if (!player.isPlayer()) return;
  if (event.getAmount() < player.health) return;

  if (String(getOriginRace(player.nbt)) != "gate:enderian") return;
  if (Math.random() >= 0.35) return; // 35% chance

  event.setCanceled(true);
  player.setInvulnerable(true);
  player.heal(player.maxHealth);

  // Random teleport in 50 block radius
  player.server.scheduleInTicks(2, (c) => {

    player.setInvulnerable(false)
    player.setStatusMessage(
      Text.of("Void energy teleports you away from death!")
        .darkPurple()
        .italic(),
    );
    let rx = (Math.random() - 0.5) * 100;
    let rz = (Math.random() - 0.5) * 100;

    player.teleportTo(player.x + rx, player.y + 5, player.z + rz);

    player.level.spawnParticles(
      "minecraft:portal",
      true,
      player.x,
      player.y + 1,
      player.z,
      1,
      1,
      1,
      50,
      0.1,
    );
    player.server.runCommandSilent(
      `execute at ${player.uuid} run playsound minecraft:entity.enderman.teleport player @a ~ ~ ~ 1 1`,
    );
  });
});
