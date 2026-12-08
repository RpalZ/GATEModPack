// LivingDamageEvent carries the damage actually dealt, so blocked hits heal nothing.
let $LifestealDamageEvent = Java.loadClass(
  "net.minecraftforge.event.entity.living.LivingDamageEvent",
);

NativeEvents.onEvent($LifestealDamageEvent, (event) => {
  let player = event.getSource().getPlayer();
  if (!player) return;

  if (String(getOriginRace(player.nbt)) != "gate:vampire") return;

  let bloodPower = player.getAttributeValue("irons_spellbooks:blood_spell_power") - 1;
  if (bloodPower <= 0) return;

  player.heal(event.getAmount() * Math.min(1, bloodPower));
});
