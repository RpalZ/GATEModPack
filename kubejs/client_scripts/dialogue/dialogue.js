// GATE dialogue and trade screen: the client half (the server half is server_scripts/dialogue/engine.js).
// Needs GATE Core 0.2.0 or newer. Without it this stays quiet, and the server keeps the old menus for this player.
(function initializeGateDialogueClient() {
  let $Screen = null;
  try {
    $Screen = Java.loadClass("gate.core.client.DialogueScreen");
    $Screen.setSender((tag) => Client.player.sendData("gate_dialogue_act", tag));
  } catch (e) { $Screen = null; }

  NetworkEvents.dataReceived("gate_dialogue_ping", (event) => {
    if ($Screen) Client.player.sendData("gate_dialogue_act", { act: "hello", v: $Screen.VERSION });
  });
  NetworkEvents.dataReceived("gate_dialogue", (event) => {
    let data = event.data;
    if ($Screen) Client.execute(() => $Screen.show(data));
  });
  NetworkEvents.dataReceived("gate_dialogue_close", (event) => {
    if ($Screen) Client.execute(() => $Screen.closeAll());
  });
})();
