// Monsters a player kills sometimes drop ammo for the gun that player carries (Raya, 11 Dec 2026:
// "killing mobs have a chance of dropping ammo"; early humans spent most of their time looking for ammo).
// Humans: 30% per kill. Other races: 12%. The drop is half to one full magazine of the right ammo.
(function initializeMobAmmo() {
  let $Monster = Java.loadClass("net.minecraft.world.entity.monster.Monster");
  let CHANCE = { "gate:human": 0.3 };
  let DEFAULT_CHANCE = 0.12;

  function gunOf(player) {
    let held = player.mainHandItem;
    if (held && held.id == "tacz:modern_kinetic_gun") return held;
    let found = null;
    player.inventory.allItems.forEach((stack) => {
      if (!found && stack.id == "tacz:modern_kinetic_gun") found = stack;
    });
    return found;
  }

  global.gateAmmoDropFor = function (player) {
    let gun = gunOf(player);
    if (!gun || !gun.nbt) return null;
    let gunId = String(gun.nbt.getString("GunId"));
    if (!gunId) return null;
    let data = TaCZJSUtils.getGunIndex(gunId).getGunData();
    let ammoId = String(data.getAmmoId());
    let mag = Math.max(6, Math.min(60, data.getAmmoAmount()));
    let count = Math.ceil(mag / 2) + Math.floor(Math.random() * (Math.floor(mag / 2) + 1));
    return Item.of("tacz:ammo", count, { AmmoId: ammoId });
  };

  EntityEvents.death((event) => {
    let mob = event.entity;
    if (!(mob instanceof $Monster)) return;
    let player = event.source.getPlayer();
    if (!player) return;
    let race = "";
    try {
      race = String(getOriginRace(player.nbt)).replace(/"/g, "");
    } catch (error) {}
    let chance = CHANCE[race] || DEFAULT_CHANCE;
    if (Math.random() >= chance) return;
    try {
      let ammo = global.gateAmmoDropFor(player);
      if (ammo) mob.block.popItem(ammo);
    } catch (error) {
      console.error(`[MobAmmo] ${error}`);
    }
  });
})();
