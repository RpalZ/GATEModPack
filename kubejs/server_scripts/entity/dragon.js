EntityEvents.spawned((event) => {
  const entity = event.getEntity();
  const server = event.getServer();
  const type = entity.getType();
  const iceAndFire = type.includes("iceandfire");

  //   const player = event.getPlayer()
  //   player.setAttributeBaseValue("generic.max_health")
  //   player.setHealth()

  // player.getAttribute("generic.max_health").addPermanentModifier()

  if (!iceAndFire) return;

  const isDragon = type.includes("dragon");

  if (!isDragon) return;

  if (!entity) return;

  const maxHealth = entity.maxHealth || null;

  if (!maxHealth) return;

  const newMaxHealth = maxHealth * 1.65;

  // Ice and Fire resets the max health from the dragon's age on every load, so it
  // is raised again each time; the dragon is only healed the first time.
  entity.maxHealth = newMaxHealth;
  if (entity.persistentData.getBoolean("gateHealthSet")) return;
  entity.persistentData.putBoolean("gateHealthSet", true);
  entity.health = newMaxHealth;
});
