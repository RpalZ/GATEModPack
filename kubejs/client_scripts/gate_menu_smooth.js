// GATE start menu: FancyMenu loads its images with nearest-pixel sampling, which makes the menu text jagged
// at in-between GUI scales. While a menu is open (no world), switch smooth (linear) filtering on for every
// FancyMenu texture. FancyMenu registers them as minecraft:dynamic/fancymenu_simple_texture_<n>.
(function () {
  let Mc = Java.loadClass("net.minecraft.client.Minecraft"), RL = Java.loadClass("net.minecraft.resources.ResourceLocation"),
      Dyn = Java.loadClass("net.minecraft.client.renderer.texture.DynamicTexture");
  let done = {}, top = 0, t = 0;
  NativeEvents.onEvent(Java.loadClass("net.minecraftforge.event.TickEvent$ClientTickEvent"), (e) => {
    if (String(e.phase) != "END") return;
    let m = Mc.getInstance();
    if (m.level || !m.screen || (++t % 10) != 0) return;
    let tm = m.getTextureManager(), misses = 0;
    for (let i = 1; misses < 40; i++) {
      if (done[i]) { misses = 0; continue; }
      let tex = tm.getTexture(new RL("minecraft", "dynamic/fancymenu_simple_texture_" + i), null);
      if (!tex) { misses++; continue; }
      misses = 0;
      if (tex instanceof Dyn) { try { tex.setFilter(true, false); done[i] = true; if (i > top) top = i; } catch (x) { console.log("[GATE menu] smooth failed " + x); done[i] = true; } }
    }
    if (t % 200 == 0) console.log("[GATE menu] smoothed textures up to " + top);
  });
})();
