LootJS.modifiers((event) => {
  event
    .addLootTypeModifier(LootType.CHEST)
    .removeLoot("superbwarfare:rifle_ammo_box")
    .removeLoot("superbwarfare:sniper_ammo_box")
    .removeLoot("superbwarfare:shotgun_ammo_box")
    .removeLoot("superbwarfare:handgun_ammo_box")
    .removeLoot("superbwarfare:heavy_ammo")
    .pool((p) => {
      // Ammo was in 3% of chests and the early game ran dry (Raya, 11 Dec 2026): now about 1 chest in 4.
      p.rolls([1, 2]);
      p.randomChance(0.25);
      p.addWeightedLoot(
        [1,2],
        [
          Item.of("tacz:ammo", 36, '{AmmoId:"tacz:30_06"}').withChance(10),
          Item.of("tacz:ammo", 60, '{AmmoId:"tacz:9mm"}').withChance(30),
          Item.of('tacz:ammo', 48, '{AmmoId:"tacz:308"}').withChance(5),
          Item.of('tacz:ammo', 60, '{AmmoId:"tacz:556x45"}').withChance(20),
          Item.of('tacz:ammo', 60, '{AmmoId:"tacz:762x39"}').withChance(20),
          Item.of('tacz:ammo', 36, '{AmmoId:"tacz:12g"}').withChance(20),
          Item.of('tacz:ammo', 60, '{AmmoId:"tacz:45acp"}').withChance(30)
        ],
      );
    });

    // Gun Scrap for the village Gun Dealers (Raya, 11 Dec 2026): about 1 chest in 5.
    event.addLootTypeModifier(LootType.CHEST).pool((p) => {
      p.randomChance(0.2);
      p.rolls([1, 4]);
      p.addLoot("kubejs:gun_scrap");
    });

    event.addLootTypeModifier(LootType.CHEST)
    .removeLoot(Ingredient.of("#superbwarfare:blueprint"))


});
