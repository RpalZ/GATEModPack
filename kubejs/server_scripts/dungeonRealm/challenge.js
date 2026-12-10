// Dungeon mini game: the timed challenge (Raya, 9 Dec 2026: "maybe mini games"; first of three ideas, 10 Dec).
// Killing a mob in a dungeon sometimes starts a challenge: kill 15 mobs in 60 seconds. Make it and you get a dungeon
// loot roll (better tables at higher dungeon levels, see levels.js) plus XP; miss it and nothing is lost.
// Progress shows above the hotbar. Leaving the dungeon ends the challenge.
(function initializeDungeonChallenge() {
  const DIM = "dungeon_realm:dungeon";
  const GOAL = 15, SECONDS = 60, CHANCE = 1 / 30, COOLDOWN_TICKS = 2 * 60 * 20;
  const $Enemy = Java.loadClass("net.minecraft.world.entity.monster.Enemy");

  function data(player) { return player.persistentData; }
  function active(player) { return data(player).getLong("chEnd") > 0; }
  function stop(player, cooldown) {
    let d = data(player);
    d.putLong("chEnd", 0); d.putInt("chKills", 0);
    if (cooldown) d.putLong("chNext", player.server.tickCount + COOLDOWN_TICKS);
  }
  function sound(player, id) {
    player.server.runCommandSilent("execute as " + player.username + " at @s run playsound " + id + " master @s ~ ~ ~ 1 1");
  }

  EntityEvents.death((event) => {
    if (String(event.level.getDimension()) !== DIM) return;
    let player = event.source.getPlayer(), mob = event.entity;
    if (!player || !(mob instanceof $Enemy) || mob.tags.contains("boss")) return;
    let d = data(player), now = event.server.tickCount;
    if (!active(player)) {
      if (now < d.getLong("chNext") || Math.random() >= CHANCE) return;
      d.putLong("chEnd", now + SECONDS * 20); d.putInt("chKills", 0);
      player.tell(Text.of("Challenge! Kill " + GOAL + " mobs in " + SECONDS + " seconds.").gold().bold());
      sound(player, "minecraft:event.raid.horn");
      return;
    }
    let kills = d.getInt("chKills") + 1;
    d.putInt("chKills", kills);
    if (kills < GOAL) return;
    let level = Math.max(1, d.getInt("dungeonLevel") || 1);
    let tier = Math.min(5, 1 + Math.floor((level - 1) / 10));
    event.server.runCommandSilent("loot give " + player.username + " loot dungeon_realm:chests/tier_" + tier + "_dungeon");
    player.giveExperiencePoints(30 * level);
    player.tell(Text.of("Challenge complete! A tier " + tier + " dungeon chest is yours.").green().bold());
    sound(player, "minecraft:ui.toast.challenge_complete");
    stop(player, true);
  });

  PlayerEvents.tick((event) => {
    let player = event.player;
    if (event.server.tickCount % 20 !== 0 || !active(player)) return;
    if (String(event.level.getDimension()) !== DIM) { stop(player, false); return; }
    let left = Math.ceil((data(player).getLong("chEnd") - event.server.tickCount) / 20);
    if (left <= 0) {
      player.tell(Text.of("Challenge failed. Another may come.").gray().italic());
      stop(player, true);
      return;
    }
    player.setStatusMessage(Text.of("Challenge: " + data(player).getInt("chKills") + "/" + GOAL + " · " + left + "s").gold());
  });
})();
