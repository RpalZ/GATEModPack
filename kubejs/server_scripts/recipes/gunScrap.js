// Guns can be broken down into Gun Scrap at a crafting table (Raya, 12 Dec 2026: "make it so that guns can also be
// turned to scrap and scrap can be traded for emeralds too"; the emerald trade is in kubejs/gate/trades/gun_dealer.json).
// One TaCZ gun, any ammo or attachments (they are lost), gives scrap by gun type. Every gun in the pack's gunpacks is
// listed, sorted by the "type" in its gunpack index (304 guns, read 12 Dec 2026). The Gun Dealer sells guns for 20-34
// scrap, so breaking one down never pays back what it cost.
(function initializeGunScrapping() {
  let SCRAP = { pistol: 3, smg: 4, shotgun: 4, rifle: 6, sniper: 6, mg: 8, rpg: 8 };
  let GUNS = {
  pistol: [
    "beans:deagle_12g", "beans:g19s", "beans:timeless_50", "beans:timeless_50_long", "beans:tti_2011",
    "emxarms:emx_kund50", "emxarms:emx_kund50ex", "emxarms:emx_mac100", "emxarms:emx_mac50", "emxarms:emx_nikana",
    "emxarms:emx_pulse", "emxarms:emx_pulsex2", "emxarms:emx_tknife", "hamster:colt1873", "hamster:colt1873_lb",
    "hamster:coltm1851", "hamster:coltm1851_chain", "hamster:coltm1892", "hamster:coltm1892pair", "hamster:flaregun",
    "hamster:lugerp08", "hamster:lugerp08_artillerie", "hamster:m1879revolver", "hamster:makarov",
    "hamster:nagantcarbine", "hamster:nagantm1895", "hamster:sw_mk2", "hamster:sw_mk2_41", "hamster:uppercut",
    "hamster:webley", "maple:deagle_diamond", "maple:ots23", "maxstuff:1851_navy", "maxstuff:af2011",
    "maxstuff:blicky", "maxstuff:c96", "maxstuff:deagle_12g", "maxstuff:deagle_50bmg", "maxstuff:glock_18c",
    "maxstuff:glock_54", "maxstuff:glock_bulpup", "maxstuff:m17", "maxstuff:mk23", "maxstuff:thunderbird",
    "maxstuff:thunderbird_short", "rainbow:rb40", "tacz:b93r", "tacz:cz75", "tacz:deagle", "tacz:deagle_golden",
    "tacz:glock_17", "tacz:m1911", "tacz:p320", "tacz:timeless50"
  ],
  smg: [
    "emxarms:emx_expel32", "emxarms:emx_expel32se", "emxarms:emx_mac50flux", "emxarms:emx_umx32", "hamster:mp18",
    "maple:ppk20", "maxstuff:ar57", "maxstuff:aug_a3_para", "maxstuff:colt_mars", "maxstuff:hk_mp5k",
    "maxstuff:hk_mp5sd", "maxstuff:luty", "maxstuff:mp7", "maxstuff:nailgun", "maxstuff:ro635", "maxstuff:saiga9",
    "maxstuff:udp9", "maxstuff:ump9", "maxstuff:vector9", "maxstuff:vityas", "maxstuff:z80", "mk16:ppk20",
    "mk16:ro635", "mk16:ro991", "mk16:ump9", "tacz:hk_mp5a5", "tacz:p90", "tacz:ump45", "tacz:uzi", "tacz:vector45"
  ],
  shotgun: [
    "emxarms:emx_draftsman", "emxarms:emx_enforcer", "emxarms:emx_scgraves", "hamster:auto5", "hamster:m1887",
    "hamster:m1887_hc", "hamster:one_barrel", "maple:db_talon", "maple:shorty", "maxstuff:db_50",
    "maxstuff:db_long_d", "maxstuff:db_short_d", "maxstuff:db_short_tactical", "maxstuff:genesis12",
    "maxstuff:genesis12_dragons_breath", "maxstuff:genesis12_fl", "maxstuff:m870t", "maxstuff:saiga12",
    "maxstuff:sap6", "tacz:aa12", "tacz:db_long", "tacz:db_short", "tacz:m1014", "tacz:m870", "tacz:spas_12"
  ],
  rifle: [
    "beans:ak47_ins", "beans:bca_bc10", "beans:bca_bc15", "beans:kittykat", "emxarms:emx_mk951l",
    "emxarms:emx_mk951r", "emxarms:emx_rivet", "emxarms:emx_umx57", "hamster:sks", "maple:lr300", "maple:m16a1wf",
    "maple:ptr32", "maxstuff:aa50beowulf", "maxstuff:adar2", "maxstuff:ak107", "maxstuff:ak108", "maxstuff:ak109",
    "maxstuff:ak12", "maxstuff:ak15", "maxstuff:ak19", "maxstuff:ak22", "maxstuff:ak308", "maxstuff:ak63e",
    "maxstuff:ak74", "maxstuff:ak74m", "maxstuff:ak9", "maxstuff:ak_alpha", "maxstuff:ak_delta", "maxstuff:aks74u",
    "maxstuff:aks74ub", "maxstuff:ar10", "maxstuff:ar10b", "maxstuff:ar18", "maxstuff:ar762", "maxstuff:arp",
    "maxstuff:aug_a2", "maxstuff:aug_a3", "maxstuff:aug_a5", "maxstuff:beowulf_ecr", "maxstuff:beowulf_tcr",
    "maxstuff:brn10", "maxstuff:colt_933", "maxstuff:cursed15", "maxstuff:g36", "maxstuff:hk416c", "maxstuff:hk417",
    "maxstuff:hk_g33", "maxstuff:honey_badger", "maxstuff:m16a2", "maxstuff:m16a3", "maxstuff:m1_garand",
    "maxstuff:m1_garand_tac", "maxstuff:mk11", "maxstuff:mk18", "maxstuff:mk18_auto", "maxstuff:mk18_burst",
    "maxstuff:mk47", "maxstuff:mojave223", "maxstuff:potassium_power", "maxstuff:qbz_97", "maxstuff:scar_15p",
    "maxstuff:scar_pdw", "maxstuff:scar_sbr", "maxstuff:sks_golden", "maxstuff:sks_wooden", "maxstuff:sr15",
    "maxstuff:sr16", "maxstuff:xm177", "maxstuff:z15", "maxstuff:z15_a", "mk16:308", "mk16:acp", "mk16:ak101",
    "mk16:ak102", "mk16:ak103", "mk16:ak104", "mk16:ak105", "mk16:ak107", "mk16:ak108", "mk16:ak109", "mk16:ak12",
    "mk16:ak12_2016", "mk16:ak12k", "mk16:ak12m1", "mk16:ak15", "mk16:ak15k", "mk16:ak19", "mk16:ak200",
    "mk16:ak201", "mk16:ak202", "mk16:ak203", "mk16:ak204", "mk16:ak205", "mk16:ak22", "mk16:ak74m", "mk16:ak74n",
    "mk16:aks74", "mk16:aks74u", "mk16:m4", "mk16:m4urgi", "mk16:m4urgi10", "mk16:m723", "mk16:m727", "mk16:m727bhd",
    "mk16:m733", "mk16:mod2", "mk16:sr15", "mk16:sr16", "mk16:sr25pc", "mk16:t81v", "mk16:xm177", "tacz:ak47",
    "tacz:aug", "tacz:fn_fal", "tacz:g36k", "tacz:hk416d", "tacz:hk_g3", "tacz:m16a1", "tacz:m16a4", "tacz:m4a1",
    "tacz:mk14", "tacz:qbz_191", "tacz:qbz_95", "tacz:scar_h", "tacz:scar_l", "tacz:sks_tactical", "tacz:spr15hb",
    "tacz:type_81"
  ],
  sniper: [
    "emxarms:emx_mk88", "emxarms:emx_pmg90", "hamster:berthier", "hamster:gew98", "hamster:gras1874", "hamster:krag",
    "hamster:lebel1886", "hamster:lebel1886_07c", "hamster:luger1906", "hamster:m1903", "hamster:m1garand",
    "hamster:martinihenry", "hamster:mosin91", "hamster:mosin9130", "hamster:sharps", "hamster:smle_mk3",
    "hamster:type99", "hamster:win1873", "hamster:win1894", "maple:vss", "maple:vssm", "maxstuff:ai_awp",
    "maxstuff:ai_aws", "maxstuff:ar338", "maxstuff:dragonuv_svd", "maxstuff:dragonuv_svdm", "maxstuff:dragonuv_svds",
    "maxstuff:excaliber", "maxstuff:gm6_lynx", "maxstuff:kar98", "maxstuff:m82a2", "maxstuff:mini_fix",
    "maxstuff:mk18_mjolnir", "maxstuff:mrad", "maxstuff:msr", "maxstuff:scar_ssr", "mk16:sr25", "rainbow:rb60_gs",
    "tacz:ai_awp", "tacz:m107", "tacz:m700", "tacz:m95", "tacz:springfield1873"
  ],
  mg: [
    "emxarms:emx_mg57", "emxarms:emx_mg90", "emxarms:emx_mk951lmg", "emxarms:emx_sf7b", "hamster:madsen",
    "hamster:mg1417", "maxstuff:aug_hbar", "maxstuff:dp28", "maxstuff:m231", "maxstuff:quatro15", "maxstuff:rpk16",
    "maxstuff:rpk_74", "maxstuff:rpk_74m", "maxstuff:scar_hamr", "mk16:hbar", "mk16:rpk16", "tacz:fn_evolys",
    "tacz:m249", "tacz:minigun", "tacz:rpk"
  ],
  rpg: [
    "maxstuff:can_cannon", "maxstuff:m320t", "tacz:m320", "tacz:rpg7"
  ],
  };

  ServerEvents.recipes((event) => {
    // Gun Scrap smelts back into steel (Raya, 12 Dec 2026: "make it so that u can also smelt gun scrap back to steel"):
    // one scrap, one Mekanism steel ingot, in a furnace or (twice as fast) a blast furnace.
    event.smelting("mekanism:ingot_steel", "kubejs:gun_scrap").xp(0.5).id("gate:gun_scrap/smelt_steel");
    event.blasting("mekanism:ingot_steel", "kubejs:gun_scrap").xp(0.5).id("gate:gun_scrap/blast_steel");

    Object.keys(GUNS).forEach((type) => {
      GUNS[type].forEach((id) => {
        event
          .shapeless(Item.of("kubejs:gun_scrap", SCRAP[type]), [Item.of("tacz:modern_kinetic_gun", `{GunId:"${id}"}`).weakNBT()])
          .id(`gate:gun_scrap/${id.replace(":", "/")}`);
      });
    });
  });
})();
