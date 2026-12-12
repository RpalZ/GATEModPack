// Monsters a magic race kills sometimes drop spell materials (Raya, 12 Dec 2026: "now that we buffed the human side,
// we need to buff the magical race too", then picked "Magic race drops"). The mirror of loot/mobAmmo.js for humans:
// every race but humans has 30% per monster kill (humans keep their ammo drops instead). One drop per kill, weighted:
// arcane essence, common ink, source gems, a blank rune, the rune of the race's own school, now and then uncommon ink.
(function initializeMobMagic() {
  let $Monster = Java.loadClass("net.minecraft.world.entity.monster.Monster");
  let CHANCE = 0.3;
  let SCHOOL_RUNE = {
    "gate:angel": "irons_spellbooks:holy_rune",
    "gate:merfolk": "traveloptics:aqua_rune",
    "gate:vampire": "irons_spellbooks:blood_rune",
    "gate:orc": "irons_spellbooks:evocation_rune",
    "gate:elf": "irons_spellbooks:nature_rune",
    "gate:dragonborne": "irons_spellbooks:fire_rune",
    "gate:yeti": "irons_spellbooks:ice_rune",
    "gate:enderian": "irons_spellbooks:ender_rune",
    "gate:stormkin": "irons_spellbooks:lightning_rune",
    "gate:automaton": "irons_spellbooks:arcane_rune",
  };
  // [weight, item, min, max]; "rune" is the race's school rune.
  let TABLE = [
    [40, "irons_spellbooks:arcane_essence", 1, 3],
    [18, "irons_spellbooks:common_ink", 1, 1],
    [15, "ars_nouveau:source_gem", 1, 2],
    [10, "irons_spellbooks:blank_rune", 1, 1],
    [11, "rune", 1, 1],
    [6, "irons_spellbooks:uncommon_ink", 1, 1],
  ];
  let TOTAL = TABLE.reduce((sum, row) => sum + row[0], 0);

  global.gateMagicDropFor = function (race) {
    let roll = Math.random() * TOTAL;
    for (let i = 0; i < TABLE.length; i++) {
      let row = TABLE[i];
      roll -= row[0];
      if (roll >= 0) continue;
      let id = row[1] == "rune" ? SCHOOL_RUNE[race] || "irons_spellbooks:blank_rune" : row[1];
      if (!Item.exists(id)) return null;
      return Item.of(id, row[2] + Math.floor(Math.random() * (row[3] - row[2] + 1)));
    }
    return null;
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
    if (!race || race == "gate:human") return;
    if (Math.random() >= CHANCE) return;
    try {
      let drop = global.gateMagicDropFor(race);
      if (drop) mob.block.popItem(drop);
    } catch (error) {
      console.error(`[MobMagic] ${error}`);
    }
  });
})();
