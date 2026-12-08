// Client only: a dedicated server has no mouse, and loading these classes there fails.
if (Platform.isClientEnvironment()) {
  let $SBWForge = Java.loadClass("net.minecraftforge.common.MinecraftForge");
  let $SBWMinecraft = Java.loadClass("net.minecraft.client.Minecraft");
  let $SBWPriority = Java.loadClass("net.minecraftforge.eventbus.api.EventPriority");
  let $SBWKubeJS = Java.loadClass("dev.latvian.mods.kubejs.KubeJS");
  let $SBWMousePre = Java.loadClass("net.minecraftforge.client.event.InputEvent$MouseButton$Pre");

  if ($SBWKubeJS.startupScriptManager.firstLoad) {
    $SBWForge.EVENT_BUS.addListener($SBWPriority.HIGH, false, $SBWMousePre, (event) => {
      //superbwarfare check
      let player = $SBWMinecraft.getInstance().player;
      if (!player) return;
      let item = player.getMainHandItem();
      let SBWtag = "superbwarfare:gun";

      if ($SBWMinecraft.getInstance().currentScreen) return;

      let hasTech = player.persistentData.getBoolean("isTech");

      if (!hasTech && item.hasTag(SBWtag)) {
        player.setStatusMessage(
          Text.of("Your hands lack the dexterity...").yellow().italic(),
        );
        event.setCanceled(true);
      }
    });
  }
}
