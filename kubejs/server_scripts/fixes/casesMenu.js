// CasesMod fix (Raya, 10 Dec 2026: after a case, reloading the new gun plays the animation but the ammo never changes,
// until the gun is dropped and picked up). After the spin, CasesMod swaps its case screen for the reward screen without
// telling the server, so the server keeps the case window open forever. While it is open the server stops sending the
// player's inventory to the client: the reload happens, but the client never sees the new ammo. Once the reward is
// claimed, this closes that left-over window and sends the whole inventory again.
const $GateCasePending = Java.loadClass("com.zapadol.casesmod.network.PendingRewardManager")
const GATE_CASE_MENU = "com.zapadol.casesmod.menu.CaseMenu"
let gateCaseSpun = {}
let gateCaseTicks = 0

ServerEvents.tick((event) => {
  if (++gateCaseTicks % 5 != 0) return
  event.server.players.forEach((player) => {
    const id = String(player.uuid)
    if ($GateCasePending.hasPending(player.uuid) || $GateCasePending.hasPendingMulti(player.uuid)) {
      gateCaseSpun[id] = true
      return
    }
    if (!gateCaseSpun[id]) return
    delete gateCaseSpun[id]
    if (String(player.containerMenu.getClass().getName()) != GATE_CASE_MENU) return
    // KubeJS's name for ServerPlayer.closeContainer(): tells the client to close it and returns to the inventory menu
    player.closeMenu()
    player.inventoryMenu.sendAllDataToRemote()
  })
})
