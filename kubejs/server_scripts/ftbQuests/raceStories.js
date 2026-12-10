// The story of each race: the trial, the talk with the leader and the bonus from the final choice.
// How it all works: kubejs/config/stories.md. Quest IDs are 4A7E <quest> <part> 6D1C9E <30 + id>.
(function initializeRaceStories() {
  let $Monster = Java.loadClass("net.minecraft.world.entity.monster.Monster");

  // bonus: [first choice, second choice], each [attribute, amount, how]
  let stories = [
    { race: "human", leader: "Prometheus", id: 0, need: 25, trial: "gun",
      bonus: [["taa:bullet_gundamage", 0.1, "multiply_base"], ["irons_spellbooks:max_mana", 100, "addition"]] },
    { race: "vampire", leader: "Vlad", id: 1, need: 15, trial: "night",
      bonus: [["irons_spellbooks:blood_spell_power", 0.1, "multiply_base"], ["minecraft:generic.max_health", 4, "addition"]] },
    { race: "elf", leader: "Linaeth", id: 2, need: 15, trial: "ranged",
      bonus: [["irons_spellbooks:nature_spell_power", 0.1, "multiply_base"], ["minecraft:generic.movement_speed", 0.05, "multiply_base"]] },
    { race: "orc", leader: "Or'Fal", id: 3, need: 20, trial: "melee",
      bonus: [["minecraft:generic.max_health", 4, "addition"], ["minecraft:generic.attack_damage", 0.1, "multiply_base"]] },
    { race: "merfolk", leader: "Mer'Kol", id: 4, need: 15, trial: "water",
      bonus: [["traveloptics:aqua_spell_power", 0.1, "multiply_base"], ["minecraft:generic.armor", 4, "addition"]] },
    { race: "dragonborne", leader: "Sirith", id: 5, need: 15, trial: "air",
      bonus: [["irons_spellbooks:fire_spell_power", 0.1, "multiply_base"], ["minecraft:generic.armor", 4, "addition"]] },
    { race: "angel", leader: "Kaska", id: 6, need: 20, trial: "undead",
      bonus: [["irons_spellbooks:holy_spell_power", 0.1, "multiply_base"], ["minecraft:generic.max_health", 4, "addition"]] },
    { race: "stormkin", leader: "Zeliot", id: 7, need: 15, trial: "sprint",
      bonus: [["irons_spellbooks:lightning_spell_power", 0.1, "multiply_base"], ["minecraft:generic.movement_speed", 0.05, "multiply_base"]] },
    { race: "yeti", leader: "Ye'R", id: 8, need: 15, trial: "snow",
      bonus: [["irons_spellbooks:ice_spell_power", 0.1, "multiply_base"], ["minecraft:generic.max_health", 4, "addition"]] },
    { race: "enderian", leader: "Endronuscalia", id: 9, need: 15, trial: "deep",
      bonus: [["irons_spellbooks:ender_spell_power", 0.1, "multiply_base"], ["irons_spellbooks:max_mana", 100, "addition"]] },
  ];

  function questId(story, quest, part) {
    return "4A7E0" + quest + "0" + part + "6D1C9E3" + story.id;
  }

  function done(player, story, quest) {
    return FTBQuests.getServerDataFromPlayer(player).isCompleted(questId(story, quest, 0));
  }

  // ---------- quest 3: the trial

  let trials = {
    night: (player, mob, source) => player.level.isNight(),
    ranged: (player, mob, source) => String(source.getType()) != "player",
    melee: (player, mob, source) => String(source.getType()) == "player",
    water: (player, mob, source) => player.isInWater(),
    air: (player, mob, source) => !player.onGround(),
    undead: (player, mob, source) => mob.isUndead(),
    sprint: (player, mob, source) => player.isSprinting(),
    snow: (player, mob, source) => player.level.getBiome(player.blockPosition()).value().coldEnoughToSnow(player.blockPosition()),
    deep: (player, mob, source) => player.y < 0,
  };

  function kills(player, story) {
    return player.persistentData.getInt("gateTrial_" + story.trial);
  }

  function addKill(player, story) {
    let count = kills(player, story);
    if (count < story.need) player.persistentData.putInt("gateTrial_" + story.trial, count + 1);
  }

  EntityEvents.death((event) => {
    let mob = event.entity;
    if (!(mob instanceof $Monster)) return;
    let player = event.source.getPlayer();
    if (!player) return;
    stories.forEach((story) => {
      let trial = trials[story.trial];
      if (trial && trial(player, mob, event.source)) addKill(player, story);
    });
  });

  TimelessGunEvents.entityKillByGun((event) => {
    if (event.getLogicalSide().isClient()) return;
    let player = event.getAttacker();
    if (!player || !player.isPlayer()) return;
    if (event.getKilledEntity() instanceof $Monster) addKill(player, stories[0]);
  });

  // ---------- quest 4: the talk

  ItemEvents.entityInteracted((event) => {
    if (event.level.isClientSide()) return;
    if (String(event.level.getDimension()) != "gate:leaders_world") return;
    let name = String(event.getTarget().getName().getString());
    let player = event.getPlayer();
    stories.forEach((story) => {
      if (name.startsWith(story.leader) && done(player, story, 3)) player.persistentData.putBoolean("gateMet_" + story.race, true);
    });
  });

  stories.forEach((story) => {
    FTBQuestsEvents.customTask(questId(story, 3, 1), (event) => {
      event.setCheckTimer(20);
      event.setMaxProgress(story.need);
      event.setCheck((task, player) => {
        if (kills(player, story) > task.getProgress()) task.setProgress(kills(player, story));
      });
    });

    FTBQuestsEvents.customTask(questId(story, 4, 1), (event) => {
      event.setCheckTimer(20);
      event.setMaxProgress(1);
      event.setCheck((task, player) => {
        if (player.persistentData.getBoolean("gateMet_" + story.race)) task.setProgress(1);
      });
    });

    [6, 7].forEach((quest) => {
      FTBQuestsEvents.completed(questId(story, quest, 0), (event) => event.getOnlineMembers().forEach((player) => applyBonus(player)));
    });
  });

  // ---------- quests 6 and 7: the choice

  // Bonuses vanish on death and logout, so they are put back each time.
  // Only your current race's bonus counts; otherwise changing race would collect them all.
  function applyBonus(player) {
    let race = null;
    stories.forEach((story) => {
      let choice = done(player, story, 6) ? 0 : done(player, story, 7) ? 1 : -1;
      if (choice < 0) return;
      // The race comes back with quotes around it, such as "gate:elf"
      if (race === null) race = String(getOriginRace(player.nbt)).replace(/"/g, "");
      let bonus = story.bonus[choice];
      let name = "gate_story_" + story.race;
      if (race == String("gate:" + story.race)) player.modifyAttribute(bonus[0], name, bonus[1], bonus[2]);
      else player.removeAttribute(bonus[0], name);
    });
  }

  PlayerEvents.loggedIn((event) => applyBonus(event.player));
  PlayerEvents.respawned((event) => applyBonus(event.player));
})();
