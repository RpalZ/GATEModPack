// Armor frames for the war armor (server_scripts/recipes/warArmor.js). One frame per slot is crafted from cemented
// carbide; a stonecutter turns it into any armor piece for that slot, so every piece costs the same and the player picks
// the look (Raya, 10 Dec 2026: the tech armor is about equal, the plates are the real tiers). Icons drawn for GATE.
StartupEvents.registry("item", (event) => {
  [
    ["armor_frame_head", "Combat Helmet Frame"],
    ["armor_frame_chest", "Combat Vest Frame"],
    ["armor_frame_legs", "Combat Leggings Frame"],
    ["armor_frame_feet", "Combat Boots Frame"],
    ["armor_frame_backpack", "Combat Backpack Frame"],
    ["armor_frame_shoulder", "Shoulder Pad Frame"],
    ["armor_frame_ghillie", "Ghillie Weave"],
  ].forEach(([id, name]) => {
    event.create(id).displayName(name).texture("kubejs:item/" + id).maxStackSize(16);
  });
});
