// First-minute help (Raya, 11 Dec 2026: "there is no onboarding to get the player started and running"). No new
// quest chapter (Raya, 12 Dec 2026: "i never told u make a new chapter"), just:
// - the quest book in the inventory once the player has picked a race;
// - a few tips in the first minutes, each shown once.
(function initializeFirstSteps() {
  let HUNT_QUEST = "79F4974E23BC93AA"; // Main > Chapter I, "First Quest": kill 10 bandits

  // seconds after the race is picked, title, text
  let TIPS = [
    [3, "Welcome, envoy", "Open the quest book: Main > Chapter I is your story."],
    [120, "Ammo", "Monsters drop rounds for the gun you hold. Every village has a Gun Dealer."],
    [300, "Roads", "Roads lead to villages. Bandits wait on them, and they drop their guns and Gun Scrap."],
    [540, "Your first fight", "Main > Chapter I sends you after the road bandits, with a compass to the next village."],
  ];

  function completed(player, id) {
    try {
      return FTBQuests.getServerDataFromPlayer(player).isCompleted(id);
    } catch (error) {
      return false;
    }
  }

  function racePicked(player) {
    try {
      let race = String(getOriginRace(player.nbt) || "");
      return race != "" && race.indexOf("origins:empty") < 0;
    } catch (error) {
      return false;
    }
  }

  PlayerEvents.tick((event) => {
    let player = event.player;
    if (event.server.tickCount % 20 != 0) return;
    let data = player.persistentData;
    if (data.getBoolean("gateStartHereDone")) return;
    if (!racePicked(player)) return;
    // Players who already finished the first story fight do not need the tips.
    if (completed(player, HUNT_QUEST)) {
      data.putBoolean("gateStartHereDone", true);
      return;
    }
    let seconds = data.getInt("gateStartSeconds");
    data.putInt("gateStartSeconds", seconds + 1);
    if (!data.getBoolean("gateQuestBookGiven")) {
      data.putBoolean("gateQuestBookGiven", true);
      player.give(Item.of("ftbquests:book"));
    }
    let shown = data.getInt("gateTipsShown");
    if (shown < TIPS.length && seconds >= TIPS[shown][0]) {
      player.notify(Text.gold(TIPS[shown][1]), Text.of(TIPS[shown][2]));
      data.putInt("gateTipsShown", shown + 1);
    }
    if (shown >= TIPS.length) data.putBoolean("gateStartHereDone", true);
  });
})();
