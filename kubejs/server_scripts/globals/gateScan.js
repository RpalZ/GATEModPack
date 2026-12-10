// Finding entities by type. With the GATE Core mod installed the search runs in Java, which is much cheaper
// than walking every entity in JavaScript once a second. Without GATE Core it falls back to the old way.
// global.gateEntitiesOfTypes(serverOrLevel, ["mod:entity", ...]) -> list with forEach() and size()
(function () {
  let api = null;
  try { api = Java.loadClass("gate.core.api.GateApi"); } catch (e) { api = null; }
  global.gateEntitiesOfTypes = (where, ids) => {
    if (api) return api.entitiesOfTypes(where, ids.join(","));
    return where.getEntities().filter((e) => ids.indexOf(String(e.getType())) >= 0);
  };
})();
