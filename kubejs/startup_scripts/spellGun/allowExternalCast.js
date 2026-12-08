// Client only: key presses do not exist on a dedicated server, and loading
// Iron's Spells' KeyMappings there crashed it at startup.
if (Platform.isClientEnvironment()) {
  let $CastForge = Java.loadClass("net.minecraftforge.common.MinecraftForge");
  let $CastMinecraft = Java.loadClass("net.minecraft.client.Minecraft");
  let $CastPriority = Java.loadClass("net.minecraftforge.eventbus.api.EventPriority");
  let $CastKubeJS = Java.loadClass("dev.latvian.mods.kubejs.KubeJS");
  let $CastClientTick = Java.loadClass("net.minecraftforge.event.TickEvent$ClientTickEvent");
  let $CastKeyMappings = Java.loadClass("io.redspace.ironsspellbooks.player.KeyMappings");

  if ($CastKubeJS.startupScriptManager.firstLoad) {
    // Tracks the last state so holding the key only fires once.
    let wasPressed = false;

    $CastForge.EVENT_BUS.addListener($CastPriority.HIGHEST, false, $CastClientTick, (event) => {
      let isPressed = $CastKeyMappings.SPELLBOOK_CAST_ACTIVE_KEYMAP.isDown();

      let player = $CastMinecraft.getInstance().player;
      if (!player) return;

      if (isPressed && !wasPressed) {
        player.sendData("borrowMana");
      }
      wasPressed = isPressed;
    });
  }
}
