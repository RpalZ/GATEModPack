ServerEvents.customCommand("clearServerPersistent", (event) => {
  if (!isCustomCommandAdmin(event)) return;
  const server = event.getServer();
  server.persistentData.merge({
    golemUUIDs: [],
    hallwayGenerated: false,
    version: ""
  });
  server.tell("Server NBT Cleared");
});

ServerEvents.customCommand("logServerData", (event) => {
  if (!isCustomCommandAdmin(event)) return;
  const server = event.server;
  const data = server.persistentData;
  console.log(data);
  event.server.tell(data);
});
