// Mekanism: More Machines ships recipes only for mods GATE does not have (Immersive Engineering), so its CNC machines
// sat idle. Raya, 10 Dec 2026: they should make the same parts as the Create machines. This copies, at every reload:
//   Create pressing (sheets, plates)        -> CNC Stamper, with an iron pressure plate as the mold (the mold is kept)
//   Create Additions rolling, wires          -> CNC Rolling Mill
//   Create Additions rolling, rods           -> CNC Lathe
// The factory versions of each machine use the same recipes.
ServerEvents.recipes((event) => {
  const MOLD = "minecraft:heavy_weighted_pressure_plate";
  const PART = /(^|_)(sheet|plate)s?($|_)/;
  let made = { stamper: 0, rolling_mill: 0, lathe: 0 }, add = [];

  // one Mekanism item input from a Create ingredient JSON (an item or a tag)
  function mekInput(ing, amount) {
    let i = ing.has("tag") ? { tag: String(ing.get("tag").getAsString()) } : { item: String(ing.get("item").getAsString()) };
    let out = { ingredient: i };
    if (amount > 1) out.amount = amount;
    return out;
  }
  function outputOf(res) {
    let o = { item: String(res.get("item").getAsString()) };
    if (res.has("count") && res.get("count").getAsInt() > 1) o.count = res.get("count").getAsInt();
    return o;
  }
  function path(id) { return id.split(":")[1]; }

  event.forEachRecipe({ type: "create:pressing" }, (r) => {
    try {
      let j = r.json, ings = j.get("ingredients"), results = j.get("results");
      if (ings.size() != 1 || results.size() != 1) return;
      let out = outputOf(results.get(0).getAsJsonObject());
      if (!PART.test(path(out.item)) || !ings.get(0).isJsonObject()) return;
      add.push([{ type: "mekmm:stamper", input: mekInput(ings.get(0).getAsJsonObject(), 1), mold: { ingredient: { item: MOLD } }, output: out },
        "gate:more_machines/stamper/" + path(out.item)]);
      made.stamper++;
    } catch (e) { console.warn("[moreMachines] skipped " + r.getId() + ": " + e); }
  });

  event.forEachRecipe({ type: "createaddition:rolling" }, (r) => {
    try {
      let j = r.json, ing = j.get("input"), res = j.get("result");
      if (!ing || !res || !ing.isJsonObject()) return;
      let out = outputOf(res.getAsJsonObject()), p = path(out.item);
      let kind = /wire/.test(p) ? "rolling_mill" : /rod|stick/.test(p) ? "lathe" : null;
      if (!kind) return;
      add.push([{ type: "mekmm:" + kind, input: mekInput(ing.getAsJsonObject(), 1), output: out }, "gate:more_machines/" + kind + "/" + p]);
      made[kind]++;
    } catch (e) { console.warn("[moreMachines] skipped " + r.getId() + ": " + e); }
  });

  // added after the loops: adding recipes while walking the recipe list is not safe
  let seen = {};
  for (let [json, id] of add) { if (seen[id]) continue; seen[id] = true; event.custom(json).id(id); }
  console.info("[moreMachines] stamper " + made.stamper + ", rolling mill " + made.rolling_mill + ", lathe " + made.lathe);
});
