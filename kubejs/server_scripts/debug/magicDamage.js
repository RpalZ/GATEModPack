{
  let debug = true;

  EntityEvents.hurt("cataclysm:ignis", (event) => {
    if (debug) return;

    let entity = event.entity;
    let dmg = event.source;
    let type = dmg.getType();
    let tagType = dmg
      .typeHolder()
      .getTagKeys()
      .map((m) => m.location().toString())
      .toList();

    let player = event.source.getPlayer();

    player.tell(type);
    player.tell(tagType);
  });
}
