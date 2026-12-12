// The race starter echoes (T.O Magic 'n Extras school echoes) imbue for free (Raya, 12 Dec 2026: "now that we buffed
// the human side, we need to buff the magical race too so for the starter magic amulet, make it so it doesnt require
// any levels to imbue"). The mod hard-codes "10 levels, then take 10" in AbstractSchoolEchoCurio.use, so the player is
// lent 10 levels just before the item runs; a successful imbue takes them back. If it did not imbue, the loan is
// returned one tick later, so this never gives free levels.
(function initializeFreeEchoImbue() {
  let ECHOES = ["aqua", "blood", "eldritch", "ender", "evocation", "fire", "holy", "ice", "lightning", "nature"].map(
    (school) => `traveloptics:${school}_echo`
  );
  let COST = 10;

  ItemEvents.rightClicked((event) => {
    let item = event.item;
    if (ECHOES.indexOf(String(item.id)) < 0) return;
    if (item.nbt && item.nbt.contains("spellAssigned")) return;
    let player = event.player;
    let before = player.experienceLevel;
    player.giveExperienceLevels(COST);
    event.server.scheduleInTicks(1, () => {
      let extra = player.experienceLevel - before;
      if (extra > 0) player.giveExperienceLevels(-extra);
    });
  });
})();
