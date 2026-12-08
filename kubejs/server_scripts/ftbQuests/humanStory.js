// The Human story: gun kills, the talk with Prometheus and the bonus from the final choice.
// Quest IDs are in config/ftbquests/quests/chapters/the_beginning.snbt.
(function initializeHumanStory() {
  let $Monster = Java.loadClass("net.minecraft.world.entity.monster.Monster");

  let gunTask = "4A7E03016D1C9E30";
  let gunQuest = "4A7E03006D1C9E30";
  let talkTask = "4A7E04016D1C9E30";
  let burnQuest = "4A7E06006D1C9E30";
  let nameQuest = "4A7E07006D1C9E30";
  let killsNeeded = 25;

  function done(player, quest) {
    return FTBQuests.getServerDataFromPlayer(player).isCompleted(quest);
  }

  TimelessGunEvents.entityKillByGun((event) => {
    if (event.getLogicalSide().isClient()) return;
    let player = event.getAttacker();
    if (!player || !player.isPlayer()) return;
    if (!(event.getKilledEntity() instanceof $Monster)) return;
    let kills = player.persistentData.getInt("gateGunKills");
    if (kills < killsNeeded) player.persistentData.putInt("gateGunKills", kills + 1);
  });

  FTBQuestsEvents.customTask(gunTask, (event) => {
    event.setCheckTimer(20);
    event.setMaxProgress(killsNeeded);
    event.setCheck((task, player) => {
      let kills = player.persistentData.getInt("gateGunKills");
      if (kills > task.getProgress()) task.setProgress(kills);
    });
  });

  ItemEvents.entityInteracted((event) => {
    if (event.level.isClientSide()) return;
    if (String(event.level.getDimension()) != "gate:leaders_world") return;
    if (!String(event.getTarget().getName().getString()).startsWith("Prometheus")) return;
    let player = event.getPlayer();
    if (done(player, gunQuest)) player.persistentData.putBoolean("gateMetPrometheus", true);
  });

  FTBQuestsEvents.customTask(talkTask, (event) => {
    event.setCheckTimer(20);
    event.setMaxProgress(1);
    event.setCheck((task, player) => {
      if (player.persistentData.getBoolean("gateMetPrometheus")) task.setProgress(1);
    });
  });

  // Attribute bonuses vanish on death and on logout, so they are put back each time
  function applyChoice(player) {
    if (done(player, burnQuest)) {
      player.modifyAttribute("taa:bullet_gundamage", "gate_human_burn", 0.1, "multiply_base");
    } else if (done(player, nameQuest)) {
      player.modifyAttribute("irons_spellbooks:max_mana", "gate_human_name", 100, "addition");
    }
  }

  [burnQuest, nameQuest].forEach((quest) => {
    FTBQuestsEvents.completed(quest, (event) => event.getOnlineMembers().forEach((player) => applyChoice(player)));
  });
  PlayerEvents.loggedIn((event) => applyChoice(event.player));
  PlayerEvents.respawned((event) => applyChoice(event.player));
})();
