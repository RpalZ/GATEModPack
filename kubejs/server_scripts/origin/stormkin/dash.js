// Dashes in progress: player UUID -> { ticks, start, best, bestTick, velocity, spear }
const activeStormkinDashes = {};
const STORMKIN_DASH_DISTANCE = 25; // blocks
const STORMKIN_DASH_SPEED = 2.5; // blocks per tick
const STORMKIN_DASH_MAX_TICKS = 50;
const STORMKIN_DASH_STUCK_TICKS = 15; // no progress for this long (a wall) ends it

function finishStormkinDash(player, id) {
  let dash = activeStormkinDashes[id];
  delete activeStormkinDashes[id];
  if (dash.spear && !dash.spear.isRemoved()) dash.spear.discard();
  player.setInvulnerable(false);
  if (player.isAlive()) {
    player.setDeltaMovement(dash.velocity.scale(0.1));
    player.hurtMarked = true;
  }
}

function tickStormkinDash(player, id) {
  let dash = activeStormkinDashes[id];
  dash.ticks++;
  let travelled = Math.sqrt(player.distanceToSqr(dash.start));
  if (travelled > dash.best + 0.2) {
    dash.best = travelled;
    dash.bestTick = dash.ticks;
  }
  if (
    !player.isAlive() ||
    travelled >= STORMKIN_DASH_DISTANCE ||
    dash.ticks > STORMKIN_DASH_MAX_TICKS ||
    dash.ticks - dash.bestTick > STORMKIN_DASH_STUCK_TICKS
  ) {
    finishStormkinDash(player, id);
    return;
  }

  // Set the speed every tick, otherwise ground friction stops the dash
  player.setDeltaMovement(dash.velocity);
  player.hurtMarked = true;

  let spear = dash.spear;
  if (spear && !spear.isRemoved()) {
    spear.setPos(
      player.x - player.lookAngle.x() * 3,
      player.y + 1,
      player.z - player.lookAngle.z() * 3,
    );
    spear.setDeltaMovement(dash.velocity);
  }
}

PlayerEvents.tick((event) => {
  const player = event.player;
  const server = event.server;
  const level = event.level;

  let dashId = String(player.uuid);
  if (activeStormkinDashes[dashId]) tickStormkinDash(player, dashId);

  // Running every 2 ticks is fine, but for fluid velocity,
  // checking every tick can make the input feel more responsive.
  if (server.tickCount % 2 != 0) return;

  let nbt = player.nbt;
  let race = getOriginRace(nbt);
  if (race != "gate:stormkin") return;

  // Correct path to Apoli powers in NBT
  let apoliPowers = nbt
    .getCompound("cardinal_components")
    .getCompound("apoli:powers");
  let powers = apoliPowers.getList("Powers", 10);

  if (!powers) return;

  let activated = false;
  for (let i = 0; i < powers.size(); i++) {
    let p = powers.get(i);
    if (
      p.getString("Type") == "gate:dashstorm_trigger" &&
      p.getInt("Data") == 1
    ) {
      activated = true;
      break;
    }
  }

  if (activated) {
    server.runCommandSilent(
      `resource set ${player.username} gate:dashstorm_trigger 0`,
    );
    if (activeStormkinDashes[dashId]) return;

    let look = player.lookAngle;

    // VFX at starting point
    level.spawnLightning(player.x, player.y, player.z, true);
    server.runCommandSilent(
      `execute at ${player.uuid} run playsound minecraft:entity.lightning_bolt.thunder ambient @a ~ ~ ~ 1 1`,
    );

    let spear = level.createEntity("cataclysm:lightning_spear");
    spear.setOwner(player);
    spear.addTag("stormkin");
    spear.setPos(player.x - look.x() * 3, player.y + 1, player.z - look.z() * 3);
    spear.spawn();

    player.setInvulnerable(true);
    activeStormkinDashes[dashId] = {
      ticks: 0,
      start: player.position(),
      best: 0,
      bestTick: 0,
      spear: spear,
      // Vertical speed is halved so they don't break orbit
      velocity: new Vec3d(
        look.x() * STORMKIN_DASH_SPEED,
        look.y() * STORMKIN_DASH_SPEED * 0.5,
        look.z() * STORMKIN_DASH_SPEED,
      ),
    };
    tickStormkinDash(player, dashId);
  }
});


EntityEvents.hurt(event => {

  const sourceEntity = event.source.immediate

  if(!sourceEntity)return
  if(!sourceEntity.tags.contains("stormkin")) return

  
  const entity = event.entity
  const player = event.source.getPlayer()
  if (!player || entity.uuid.equals(player.uuid)) return

  let baseDmg = 50

  let spellPower = player.getAttributeTotalValue("irons_spellbooks:lightning_spell_power")

  let finalDamage = baseDmg * (1 + spellPower)

  entity.attack(event.source.getActual().damageSources().playerAttack(event.source.getPlayer()), finalDamage)

})

// The dash sets the saved Invulnerable flag. Logging out mid-dash would keep it
// forever, so clear it on login (unless first-join race selection still needs it).
PlayerEvents.loggedIn((event) => {
  let player = event.player;
  delete activeStormkinDashes[String(player.uuid)];
  if (player.persistentData.getBoolean("gateAwaitingRaceSelection")) return;
  player.setInvulnerable(false);
});
