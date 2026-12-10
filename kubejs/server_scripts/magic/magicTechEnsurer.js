ItemEvents.rightClicked((event) => {
  const item = event.getItem();
  const hasTech = item.hasTag(global.techTag);
  const hasMagic = item.hasTag(global.magicTag);
  const player = event.getPlayer();
  const playerMagic = player.persistentData.getBoolean("isMagic");
  const playerTech = player.persistentData.getBoolean("isTech");

  const level = event.getLevel();

  //   level.tell(`magic: ${playerMagic}, tech: ${playerTech}`)

  if (item.isBlock()) return;
  if (item.isEdible()) return;
  

  if (!playerMagic && hasMagic) {
    player.setStatusMessage(
      Text.of("You need to unlock magic to use this item...").yellow().italic(),
    );
    event.cancel();
  }
  if (!playerTech && hasTech) {
    player.setStatusMessage(
      Text.of("You need to unlock tech to use this item...").yellow().italic(),
    );
    event.cancel();
  }
});

PlayerEvents.spellPreCast((event) => {
  const player = event.getPlayer();

  if (!player) return;
  const isMagic = player.persistentData.getBoolean("isMagic");

  if (!isMagic) {
    player.setStatusMessage(
      Text.of("You need to unlock magic to cast spells...").yellow().italic(),
    );

    event.cancel();
  }
});

BlockEvents.rightClicked((event) => {
  const player = event.getPlayer();
  const block = event.getBlock()



  
  const isMagicBlock = block.hasTag(global.magicTag);
  const isTechBlock = block.hasTag(global.techTag);
  const isMagic = player.persistentData.getBoolean("isMagic")
  const isTech = player.persistentData.getBoolean("isTech");

  // player.tell("clicked!")

  // player.tell(isMagicBlock)
  // player.tell(isTechBlock)

  if(isMagicBlock && !isMagic) {
    player.setStatusMessage(Text.of("It seems to reject you due to lack of magic...").yellow().italic())
    event.cancel()
    
  }
  
  if(isTechBlock && !isTech) {
    player.setStatusMessage(Text.of("It seems to be too complicated for you to use...").yellow().italic())
    event.cancel()
    
  }

});



// Curios also fires "equip" while a player is still logging in. Messages then crashed the login, and an item
// given back at that moment was wiped when the inventory finished loading. So during login the check waits
// one second and then looks at the curio slots again.
function gateCurioCheck(player, stack) {
  if (stack.isEmpty()) return
  if (player.stages.getAll().contains("skipcuriocheck")) return

  const isMagicItem = stack.hasTag(global.magicTag)
  const isTechItem = stack.hasTag(global.techTag)
  const hasMagic = player.persistentData.getBoolean("isMagic")
  const hasTech = player.persistentData.getBoolean("isTech")

  if(!hasMagic && isMagicItem){
    player.setStatusMessage(Text.of("You need to unlock magic to equip this item...").yellow().italic());
    player.give(stack.copyAndClear());
  }
  else if(!hasTech && isTechItem){
    player.setStatusMessage(Text.of("You need to unlock tech to equip this item...").yellow().italic());
    player.give(stack.copyAndClear());
  }
}

function gateCurioRecheck(player) {
  const $Curios = Java.loadClass("top.theillusivec4.curios.api.CuriosApi")
  $Curios.getCuriosInventory(player).ifPresent(inv => {
    inv.getCurios().values().forEach(handler => {
      const stacks = handler.getStacks()
      for (let i = 0; i < stacks.getSlots(); i++) gateCurioCheck(player, stacks.getStackInSlot(i))
    })
  })
}

CuriosJSEvents.equip(event => {
  const player = event.getPlayer()
  if(!player) return
  if (!player.connection) {
    player.server.scheduleInTicks(20, () => gateCurioRecheck(player))
    return
  }
  gateCurioCheck(player, event.stack)
})


TimelessGunEvents.gunFire(event => {
  const player = event.getShooter()
  if(!player.isPlayer()) return

  const hasTech = player.persistentData.getBoolean("isTech")

  if(!hasTech) {
    player.setStatusMessage(
      Text.of("Your hands lack the dexterity...").yellow().italic()
    )

    event.cancel()
  }
})


ItemEvents.entityInteracted(event =>{
  const interacted = event.getTarget()
  const tags = interacted.getEntityType().getTags().map(m => m.location().toString()).toList()
  
  const tech = "gate:tech"
  const magic = "gate:magic"

  const player = event.getPlayer()

  // player.tell(tags)

  if(tags.contains(magic) && !player.persistentData.getBoolean("isMagic")) {
    player.setStatusMessage(Text.of("You lack Magical Tendency").red().italic())
    event.cancel()
  }

  if(tags.contains(tech) && !player.persistentData.getBoolean("isTech")) {
    player.setStatusMessage(Text.of("You lack Technical Tendency").red().italic())
    event.cancel()
  }
  
})
