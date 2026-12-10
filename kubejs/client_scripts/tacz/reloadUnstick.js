// Gun reload safety net (Raya, 10 Dec 2026: "there comes a time when the gun doesn't reload and I have to drop and pick it
// up again"). Dropping and picking up a gun makes TaCZ put it away and draw it again, which resets every gun state on both
// sides. This does the same thing by itself: when R is pressed, the gun could reload (magazine not full, ammo in the
// inventory) and after one second no reload has started, the gun is drawn again and the reload is pressed once more.
// Each time it steps in, it writes one "[GATE] stuck reload" line with the gun's state to the log, so the real cause can be
// found next time it happens.
const $GateReloadKey = Java.loadClass("com.tacz.guns.client.input.ReloadKey")
const $GateKeyEvent = Java.loadClass("net.minecraftforge.client.event.InputEvent$Key")
const $GateClientOp = Java.loadClass("com.tacz.guns.api.client.gameplay.IClientPlayerGunOperator")
const $GateGunOp = Java.loadClass("com.tacz.guns.api.entity.IGunOperator")
const $GateIGun = Java.loadClass("com.tacz.guns.api.item.IGun")
const $GateInGame = Java.loadClass("com.tacz.guns.util.InputExtraCheck")

const GATE_RELOAD_WAIT = 20 // ticks after R before a reload counts as ignored
const GATE_RELOAD_COOLDOWN_MS = 3000
let gateReload = { wait: -1, retry: -1, retries: 0, slot: -1, gunId: "", ammo: 0, quietUntil: 0 }

function gateHeldGun(player) {
  const stack = player.getMainHandItem()
  const gun = $GateIGun.getIGunOrNull(stack)
  return gun ? { stack: stack, gun: gun, id: String(gun.getGunId(stack)) } : null
}

function gateReloadPressed() {
  const player = Client.player
  if (!player || player.isSpectator() || !$GateInGame.isInGame()) return
  if (Date.now() < gateReload.quietUntil || gateReload.wait > 0 || gateReload.retry > 0) return
  const held = gateHeldGun(player)
  if (!held || held.gun.useInventoryAmmo(held.stack) || !held.gun.canReload(player, held.stack)) return
  // TaCZ refuses a reload on purpose while drawing, bolting or already reloading; those are not stuck
  const op = $GateGunOp.fromLivingEntity(player)
  if (op.getSynReloadState().getStateType().isReloading() || op.getSynDrawCoolDown() > 0 || op.getSynIsBolting()) return
  gateReload.wait = GATE_RELOAD_WAIT
  gateReload.slot = player.getInventory().selected
  gateReload.gunId = held.id
  gateReload.ammo = held.gun.getCurrentAmmoCount(held.stack)
}

function gateReloadCheck() {
  const player = Client.player
  if (!player) return
  const held = gateHeldGun(player)
  if (!held || held.id != gateReload.gunId || player.getInventory().selected != gateReload.slot) return
  const op = $GateGunOp.fromLivingEntity(player)
  const state = op.getSynReloadState().getStateType()
  if (state.isReloading() || held.gun.getCurrentAmmoCount(held.stack) != gateReload.ammo) return
  if (!held.gun.canReload(player, held.stack)) return
  const client = $GateClientOp.fromLocalPlayer(player)
  const data = client.getDataHolder()
  console.info("[GATE] stuck reload on " + held.id + ": " + JSON.stringify({
    ammo: gateReload.ammo, clientLock: data.clientStateLock, lockCondition: data.lockedCondition != null,
    reload: String(state), shootCD: op.getSynShootCoolDown(), drawCD: op.getSynDrawCoolDown(),
    bolting: op.getSynIsBolting(), meleeCD: op.getSynMeleeCoolDown(), sprinting: player.isSprinting()
  }) + "; drawing the gun again")
  client.draw(held.stack)
  gateReload.retry = 5
  gateReload.retries = 0
  gateReload.quietUntil = Date.now() + GATE_RELOAD_COOLDOWN_MS
}

function gateReloadRetry() {
  const player = Client.player
  if (!player) return
  const held = gateHeldGun(player)
  if (!held || held.id != gateReload.gunId) return
  // wait for the draw to finish (at most 3 seconds), then press reload again
  if ($GateGunOp.fromLivingEntity(player).getSynDrawCoolDown() > 0 && gateReload.retries++ < 60) { gateReload.retry = 1; return }
  $GateClientOp.fromLocalPlayer(player).reload()
}

NativeEvents.onEvent($GateKeyEvent, (event) => {
  if (event.getAction() != 1) return
  if (!$GateReloadKey.RELOAD_KEY.matches(event.getKey(), event.getScanCode())) return
  gateReloadPressed()
})

ClientEvents.tick(() => {
  if (gateReload.wait > 0 && --gateReload.wait == 0) gateReloadCheck()
  if (gateReload.retry > 0 && --gateReload.retry == 0) gateReloadRetry()
})
