// The "Start Here" chapter (config/ftbquests/quests/chapters/start_here.snbt) and the first-hour help around it
// (Raya, 11 Dec 2026: "there is no onboarding to get the player started and running").
// - the quest book in the inventory once the player has picked a race;
// - a few tips in the first minutes, each shown once;
// - the chapter's custom tasks: talk to a Gun Dealer, start Chapter I, finish the bandit quest.
(function initializeStartHere() {
  let INTRO_QUEST = "46B96E1D0D8B7BCA"; // Main > Chapter I, "The Great War"
  let HUNT_QUEST = "79F4974E23BC93AA"; // Main > Chapter I, kill 10 bandits
  let TASK_DEALER = "5A7A05016D1C9E40";
  let TASK_INTRO = "5A7A06016D1C9E40";
  let TASK_HUNT = "5A7A07016D1C9E40";

  // seconds after the race is picked, title, text
  let TIPS = [
    [3, "Welcome, envoy", "Open the quest book and start with Start Here."],
    [120, "Ammo", "Monsters drop rounds for the gun you hold. Every village has a Gun Dealer."],
    [300, "Roads", "Roads lead to villages. Bandits wait on them, and they drop Gun Scrap."],
    [540, "Your first fight", "Main > Chapter I sends you after the road bandits, with a compass to the nearest village."],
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

  // Talking to a Gun Dealer (the dialogue opens on right-click).
  ItemEvents.entityInteracted((event) => {
    if (event.level.isClientSide()) return;
    let target = event.getTarget();
    if (String(target.type) != "minecraft:villager") return;
    if (String(target.getName().getString()) != "Gun Dealer") return;
    event.getPlayer().persistentData.putBoolean("gateMetGunDealer", true);
  });

  function flagTask(taskId, isDone) {
    FTBQuestsEvents.customTask(taskId, (event) => {
      event.setCheckTimer(20);
      event.setMaxProgress(1);
      event.setCheck((task, player) => {
        if (task.getProgress() < 1 && isDone(player)) task.setProgress(1);
      });
    });
  }

  flagTask(TASK_DEALER, (player) => player.persistentData.getBoolean("gateMetGunDealer"));
  flagTask(TASK_INTRO, (player) => completed(player, INTRO_QUEST));
  flagTask(TASK_HUNT, (player) => completed(player, HUNT_QUEST));
})();
