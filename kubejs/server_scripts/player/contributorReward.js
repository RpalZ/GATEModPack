(function initializeContributorReward() {
  let contributorName = "Falcon_Lorimas";
  let rewardDataKey = "gateFalconContributionRewarded";
  let fireworkNbt =
    '{Life:0,LifeTime:24,FireworksItem:{id:"minecraft:firework_rocket",Count:1b,' +
    'tag:{Fireworks:{Flight:1b,Explosions:[{Type:1b,Flicker:1b,Trail:1b,' +
    'Colors:[I;16766720,16737792],FadeColors:[I;16777215]}]}}}}';

  function createContributorHead() {
    return Item.of("minecraft:player_head", 1, {
      SkullOwner: contributorName,
    })
      .withName(Text.of("Falcon_Lorimas's Head").gold().bold())
      .withLore([
        Text.of("Awarded for contributing to GATE.").gray().italic(),
        Text.of("A one-of-a-kind memento.").darkPurple(),
      ]);
  }

  function launchFirework(server, delay, offsetX, offsetZ) {
    server.scheduleInTicks(delay, () => {
      server.runCommandSilent(
        `execute at ${contributorName} run summon minecraft:firework_rocket ` +
        `~${offsetX} ~1 ~${offsetZ} ${fireworkNbt}`,
      );
    });
  }

  function celebrateContribution(server) {
    server.runCommandSilent(`title ${contributorName} times 10 100 20`);
    server.runCommandSilent(
      `title ${contributorName} subtitle ` +
      '{"text":"Falcon_Lorimas","color":"yellow"}',
    );
    server.runCommandSilent(
      `title ${contributorName} title ` +
      '{"text":"Thank you for your contribution","color":"gold","bold":true}',
    );

    launchFirework(server, 1, 0, 0);
    launchFirework(server, 9, 2, 1);
    launchFirework(server, 17, -2, -1);
  }

  PlayerEvents.loggedIn((event) => {
    let player = event.getPlayer();
    if (String(player.username).toLowerCase() !== contributorName.toLowerCase()) return;

    let playerPersistent = player.persistentData;
    if (playerPersistent.getBoolean(rewardDataKey)) return;

    player.give(createContributorHead());
    playerPersistent.putBoolean(rewardDataKey, true);
    celebrateContribution(event.server);

    console.log(
      `[ContributorReward] Gave the one-time contributor reward to ${contributorName}`,
    );
  });
})();
