// Recipes for the war armor that had none (Fracture Point and Warborn Renewed), and for the armor plates.
// Raya, 10 Dec 2026: the tech armor is about equal, since bulletproof plates do the real work, so every piece costs
// the same. Many pieces share a slot, so one crafting pattern each would collide (the grid only offers the first match).
// Instead: craft a carbide frame for the slot (startup_scripts/customItems/armorFrames.js), then pick the piece at a
// stonecutter, which lists every piece for that frame. The plates are the tiers.
ServerEvents.recipes((event) => {
  const CARBIDE = "superbwarfare:cemented_carbide_ingot";
  const F = (slot) => "kubejs:armor_frame_" + slot;

  // the frames: vanilla armor shapes in carbide, a leather pack, two pads, and a vine weave
  event.shaped(F("head"), ["AAA", "A A"], { A: CARBIDE });
  event.shaped(F("chest"), ["A A", "AAA", "AAA"], { A: CARBIDE });
  event.shaped(F("legs"), ["AAA", "A A", "A A"], { A: CARBIDE });
  event.shaped(F("feet"), ["A A", "A A"], { A: CARBIDE });
  event.shaped(F("backpack"), ["LLL", "LCL", "LLL"], { L: "minecraft:leather", C: CARBIDE });
  event.shaped(F("shoulder"), ["A A"], { A: CARBIDE });
  event.shaped(F("ghillie"), ["VVV", "VSV", "VVV"], { V: "minecraft:vine", S: "minecraft:string" });

  const ARMOR = [
    // Fracture Point
    "beta7_chestplate_ash", "beta7_helmet_ash", "beta7_leggings_ash", "beta7_nvg_helmet_ash", "beta7_shoulderpads_ash",
    "beta7_shoulderpads_slate", "fsb_soldier_chestplate", "fsb_soldier_helmet", "fsb_uniform", "insurgency_shturmovik_backpack",
    "insurgency_shturmovik_chestplate", "mashinegunner_ru_chestplate", "nato_helmet", "nato_helmet_woodland", "nato_mg_chestplate",
    "nato_mg_chestplate_woodland", "nato_shturmovik2_chestplate", "nato_shturmovik2_chestplate_woodland", "nato_shturmovik_chestplate",
    "nato_shturmovik_chestplate_woodland", "nato_sqad_leader_backpack", "nato_sqad_leader_backpack_woodland", "nato_ukr_chestplate",
    "nato_ukr_chestplate_woodland", "nato_ukr_helmet", "nato_ukr_helmet_woodland", "razvetchik_chestplate", "shturmovik_ru_backpack",
    "shturmovikv2_chestplate", "soviet_leggings", "soviet_officer_chestplate", "soviet_officer_helmet", "soviet_soldier_backpack",
    "soviet_soldier_chestplate", "soviet_soldier_helmet", "soviet_uniform", "squad_lider_ru_backpack", "squad_lider_ru_chestplate",
    "sso_machine_gunner_backpack", "sso_machine_gunner_chestplate", "sso_machine_gunner_helmet", "sso_machine_gunner_leggings",
    "sso_shoulderpads", "sso_soldier_backpack", "sso_soldier_chestplate", "sso_soldier_helmet", "sso_soldier_leggings",
    "sso_squad_leader_chestplate", "sso_squad_leader_helmet", "sso_squad_leader_leggings", "tagilla_chestplate", "tagilla_helmet",
  ].map((p) => "fracturepoint:" + p).concat([
    // Warborn Renewed
    "6b45-desert", "6b45-wood", "6b47-atacsfg", "6b47-desert", "6b47-emr", "6b47-green", "ghillie-body-autumn", "ghillie-body-sosna",
    "ghillie-helmet-autumn", "ghillie-helmet-sosna", "ghillie-legs-autumn", "ghillie-legs-sosna", "iotv-black", "iotv-desert",
    "iotv-green", "iotv-multicam", "iotv-ucp", "iotv-white", "opscore-atacsfg", "opscore-black", "opscore-desert", "opscore-emr",
    "opscore-green", "opscore-mm14", "opscore-multicam", "opscore-standard", "opscore-white", "pack_boots", "pack_chestplate",
    "pack_helmet", "pack_leggings", "pastgt-black", "pastgt-blue", "pastgt-desert", "pastgt-green", "pastgt-mm14", "pastgt-multicam",
    "pastgt-white", "press-helmet", "press-vest", "warmor-black",
  ].map((p) => "warbornrenewed:" + p));

  // Gun Scrap from breaking a piece down, by frame (a chest frame takes 7 carbide, a helmet 5, boots 4).
  const SCRAP = { head: 2, chest: 3, legs: 2, feet: 1, backpack: 2, shoulder: 1 };
  let made = 0;
  for (let id of ARMOR) {
    if (!Item.exists(id)) continue;
    let frame;
    if (/backpack/.test(id)) frame = "backpack";
    else if (/shoulderpads/.test(id)) frame = "shoulder";
    else if (/ghillie/.test(id)) frame = "ghillie";
    else frame = { head: "head", chest: "chest", legs: "legs", feet: "feet" }[String(Item.of(id).item.getEquipmentSlot().getName())] || "chest";
    event.stonecutting(id, F(frame));
    // Break it back down into Gun Scrap at a crafting table (Raya, 12 Dec 2026: "make modern armor pieces turn to gun
    // scrap too"); any plates inside are lost. The ghillie suits are cloth, so they give none.
    if (SCRAP[frame]) event.shapeless(Item.of("kubejs:gun_scrap", SCRAP[frame]), [id]).id("gate:gun_scrap/" + id.replace(":", "/"));
    made++;
  }
  // the two bandages are worn like armor: cloth and string
  if (Item.exists("warbornrenewed:arm_bandage")) event.shaped("warbornrenewed:arm_bandage", ["WSW"], { W: "minecraft:white_wool", S: "minecraft:string" });
  if (Item.exists("warbornrenewed:leg_bandage")) event.shaped("warbornrenewed:leg_bandage", ["W W", "WSW"], { W: "minecraft:white_wool", S: "minecraft:string" });

  // Armor plates, the real tiers: soft IIIA, then III (steel or plastic), then IV (built on a IIIA plate).
  const FP = (p) => "fracturepoint:" + p;
  event.shaped(FP("kevlar_plate_level_iiia"), ["SLS", "LSL", "SLS"], { S: "minecraft:string", L: "minecraft:leather" });
  event.shaped(FP("steel_plate_level_iii"), ["III", "IKI", "III"], { I: "#forge:ingots/steel", K: FP("kevlar_plate_level_iiia") });
  event.shaped(FP("polyethylene_plate_level_iii"), ["HHH", "HKH", "HHH"], { H: "mekanism:hdpe_sheet", K: FP("kevlar_plate_level_iiia") });
  event.shaped(FP("ceramic_plate_level_iv"), ["BCB", "CPC", "BCB"], { B: "minecraft:brick", C: CARBIDE, P: FP("steel_plate_level_iii") });
  event.shaped(FP("composite_plate_level_iv"), ["HCH", "CPC", "HCH"], { H: "mekanism:hdpe_sheet", C: CARBIDE, P: FP("polyethylene_plate_level_iii") });
  console.info("[warArmor] 7 frames, " + made + " armor pieces at the stonecutter (and back to Gun Scrap), 2 bandages and 5 plates");
});
