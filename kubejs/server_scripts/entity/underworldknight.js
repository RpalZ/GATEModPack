EntityEvents.spawned("block_factorys_bosses:underworld_knight", event => {


    const entity = event.entity

    // this event also fires every time the world loads the boss again, so only the first time counts
    if (entity.persistentData.getBoolean("gateHealthSet")) return
    entity.persistentData.putBoolean("gateHealthSet", true)

    let hp = 12000
    entity.maxHealth = hp
    entity.health = hp



})