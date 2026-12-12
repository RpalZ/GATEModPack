// Crafted GATE decrees for Bountiful bounty boards (Raya, 12 Dec 2026: "how to get the warfare decree").
// A blank decree turns into a random one of 14 types on the board, so the two GATE decrees get their own recipes:
// any decree + Gun Scrap + gunpowder = Warfare (pays ammo and Gun Scrap); any decree + lapis + amethyst = Arcane Studies.
// Bountiful (through Kambrik) keeps a decree's type as a JSON string under "bountiful:decree_data".
ServerEvents.recipes((event) => {
  function decree(id) {
    return Item.of("bountiful:decree", { "bountiful:decree_data": `{"ids":["${id}"]}` });
  }
  event.shapeless(decree("warfare"), ["bountiful:decree", "kubejs:gun_scrap", "minecraft:gunpowder"]).id("gate:bounty/warfare_decree");
  event.shapeless(decree("arcane"), ["bountiful:decree", "minecraft:lapis_lazuli", "minecraft:amethyst_shard"]).id("gate:bounty/arcane_decree");
});
