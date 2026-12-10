// priority: 100
// Data-driven boss damage stages. Add boss profiles in profiles.js and
// mod-specific classifiers through global.GateBossCombat.registerClassifier(...).
// Rhino compatibility: use let instead of const here. Rhino can report false
// const-property redeclarations when KubeJS invokes an event callback repeatedly.

/**
 * @typedef {Object} BossDamageStage
 * @property {string} [id] Stable identifier stored on the boss.
 * @property {number} [atOrBelow] Health ratio from 0 to 1 at which this stage applies.
 * @property {number} [belowHealth] Backwards-compatible alias for atOrBelow.
 * @property {Object.<string, number>} [damage] Category-to-multiplier map.
 * @property {string} [announce] Message broadcast when the boss enters this stage.
 * @property {string} [resistMessage] Action-bar message for resisted attacks.
 * @property {Object.<string, string>} [resistMessages] Optional category-to-message map.
 * @property {function(BossStageEnterContext): void} [onEnter] Optional callback
 * run once when the boss crosses into this stage. It can create particles,
 * apply effects, summon entities, strike lightning, or run other custom logic.
 */

/**
 * @typedef {Object} BossStageEnterContext
 * @property {Internal.LivingEntity} boss Boss entity that entered the stage.
 * @property {BossProfile} profile Registered combat profile for the boss.
 * @property {BossDamageStage} stage Stage that was entered.
 * @property {Internal.ServerLevel} level Server level containing the boss.
 */

/**
 * @typedef {Object} BossProfile
 * @property {string} [entityId] Filled from the ID passed to registerProfile.
 * @property {number} [announceRadius] Stage-announcement radius in blocks.
 * @property {number} [defaultMultiplier] Fallback damage multiplier.
 * @property {boolean} [debug] Sends damage classification details when true.
 * @property {BossDamageStage[]} stages Health stages for this boss.
 */

/**
 * @typedef {Object} DamageClassificationContext
 * @property {Internal.LivingHurtEvent} event Native Forge LivingHurtEvent.
 * @property {Internal.DamageSource} source Native Minecraft DamageSource.
 * @property {Internal.LivingEntity} target Entity receiving damage.
 * @property {Internal.Entity|null} attacker Entity responsible for the damage.
 * @property {Internal.Entity|null} directEntity Immediate projectile or direct entity.
 * @property {string} damageType Exact namespaced damage-type ID.
 * @property {string[]} damageTags Namespaced tags on the damage type.
 * @property {string} directEntityType Namespaced direct-entity type ID.
 * @property {string[]} directEntityTags Namespaced tags on the direct entity type.
 * @property {string[]} categories Accumulated matching rule categories.
 * @property {function(string): void} add Adds one category without duplicates.
 */

/**
 * @typedef {Object} ClassifierDefinition
 * @property {string} name Namespaced classifier ID used in error messages.
 * @property {number} priority Higher-priority classifiers run first.
 * @property {function(DamageClassificationContext): void} classify
 */

/**
 * @typedef {Object} MultiplierResult
 * @property {string} category Matched category, exact damage ID, or default.
 * @property {number} multiplier Damage multiplier selected by the rule.
 */

/**
 * @typedef {Object} BossStageState
 * @property {BossProfile} profile
 * @property {BossDamageStage} stage
 */

/**
 * @typedef {Object} GateBossCombatApi
 * @property {Object.<string, BossProfile>} profiles Registered profiles by entity ID.
 * @property {function(string, BossProfile): void} registerProfile Registers one boss profile.
 * @property {function(string, number, function(DamageClassificationContext): void): void} registerClassifier Registers an additional damage classifier.
 * @property {function(Internal.LivingHurtEvent): DamageClassificationContext} classify Classifies a Forge hurt event.
 * @property {function(BossProfile, number): BossDamageStage} resolveStage Resolves a health ratio to a stage.
 */

(function initializeGateBossCombat() {
  let $GateBossLivingHurtEvent = Java.loadClass(
    "net.minecraftforge.event.entity.living.LivingHurtEvent",
  );
  let $GateBossForgeRegistries = Java.loadClass(
    "net.minecraftforge.registries.ForgeRegistries",
  );

  let stageDataKey = "gateBossCombatStage";
  let stageCheckScheduledKey = "gateBossCombatStageCheckScheduled";
  /** @type {Object.<string, BossProfile>} */
  let profiles = {};
  /** @type {ClassifierDefinition[]} */
  let classifiers = [];
  /** @type {Object.<string, boolean>} */
  let observedAdapters = {};
  /** @type {Object.<string, number>} */
  let feedbackTicks = {};

  /**
   * @param {Internal.Entity|null} entity
   * @returns {string}
   */
  function entityTypeId(entity) {
    if (!entity) return "";

    // KubeJS remaps Entity#getType() to EntityKJS#kjs$getType(), which already
    // returns the namespaced registry ID as a Java string.
    try {
      let kubeId = entity.getType().toString();
      if (kubeId.indexOf(":") >= 0) return kubeId;
    } catch (error) {
      // Native entities can still fall through to Forge's registry below.
    }

    try {
      let key = $GateBossForgeRegistries.ENTITY_TYPES.getKey(entity.getEntityType());
      if (key) return key.toString();
    } catch (error) {
      // Use the raw exposed value as a final fallback.
    }

    try {
      return entity.getType().toString();
    } catch (error) {
      return "";
    }
  }

  /**
   * @param {Internal.DamageSource} source
   * @returns {string}
   */
  function damageTypeId(source) {
    try {
      let key = source.typeHolder().unwrapKey();
      if (key.isPresent()) return key.get().location().toString();
    } catch (error) {
      // Fall back to the damage source's exposed type below.
    }

    try {
      return source.getType().toString();
    } catch (error) {
      return "unknown";
    }
  }

  /**
   * @param {Internal.DamageSource} source
   * @returns {string[]}
   */
  function damageTypeTags(source) {
    let result = [];

    try {
      let iterator = source.typeHolder().getTagKeys().iterator();
      while (iterator.hasNext()) {
        result.push(iterator.next().location().toString());
      }
    } catch (error) {
      // Some mod-created damage sources may not expose a registry holder.
    }

    return result;
  }

  /**
   * @param {Internal.DamageSource} source
   * @returns {Internal.Entity|null}
   */
  function directEntity(source) {
    try {
      return source.getImmediate();
    } catch (error) {
      try {
        return source.getDirectEntity();
      } catch (ignored) {
        return null;
      }
    }
  }

  /**
   * @param {Internal.DamageSource} source
   * @returns {Internal.Entity|null}
   */
  function actualEntity(source) {
    try {
      return source.getActual();
    } catch (error) {
      try {
        return source.getEntity();
      } catch (ignored) {
        return null;
      }
    }
  }

  /**
   * @param {Internal.DamageSource} source
   * @returns {Internal.Player|null}
   */
  function attackingPlayer(source) {
    try {
      let player = source.getPlayer();
      if (player) return player;
    } catch (error) {
      // Fall back to the actual source entity.
    }

    let actual = actualEntity(source);
    return actual && actual.isPlayer && actual.isPlayer() ? actual : null;
  }

  /**
   * @param {Internal.Entity|null} entity
   * @returns {string[]}
   */
  function entityTypeTags(entity) {
    let result = [];
    if (!entity) return result;

    try {
      let iterator = entity.getEntityType().getTags().iterator();
      while (iterator.hasNext()) {
        result.push(iterator.next().location().toString());
      }
    } catch (error) {
      // Entity type tags are an optional classification hint.
    }

    return result;
  }

  /**
   * @param {string[]} values
   * @param {string[]} candidates
   * @returns {boolean}
   */
  function includesAny(values, candidates) {
    return candidates.some((candidate) => values.indexOf(candidate) >= 0);
  }

  /**
   * @param {string} id
   * @param {string[]} fragments
   * @returns {boolean}
   */
  function idIncludesAny(id, fragments) {
    return fragments.some((fragment) => id.indexOf(fragment) >= 0);
  }

  /** @param {DamageClassificationContext} context */
  function builtInClassifier(context) {
    let id = context.damageType;
    let tags = context.damageTags;
    let directId = context.directEntityType;
    let directTags = context.directEntityTags;
    let add = context.add;

    let isAqua =
      id === "traveloptics:aqua_magic" ||
      tags.indexOf("traveloptics:aqua_magic") >= 0;
    let isBlood =
      id === "irons_spellbooks:blood_magic" ||
      tags.indexOf("irons_spellbooks:blood_magic") >= 0;
    let isEldritch =
      id === "irons_spellbooks:eldritch_magic" ||
      tags.indexOf("irons_spellbooks:eldritch_magic") >= 0;
    let isEnder =
      id === "irons_spellbooks:ender_magic" ||
      tags.indexOf("irons_spellbooks:ender_magic") >= 0;
    let isEvocation =
      id === "irons_spellbooks:evocation_magic" ||
      tags.indexOf("irons_spellbooks:evocation_magic") >= 0;
    let isFlame = includesAny(tags, [
      "irons_spellbooks:fire_magic",
      "cataclysm:flame_strike",
      "minecraft:is_fire",
    ]) || includesAny([id], [
      "irons_spellbooks:fire_magic",
      "cataclysm:flame_strike",
    ]);
    let isHoly =
      id === "irons_spellbooks:holy_magic" ||
      tags.indexOf("irons_spellbooks:holy_magic") >= 0;
    let isFrost = includesAny(tags, [
      "irons_spellbooks:ice_magic",
      "minecraft:is_freezing",
    ]) || id === "irons_spellbooks:ice_magic";
    let isLightning = includesAny(tags, [
      "irons_spellbooks:lightning_magic",
      "cataclysm:storm_bringer",
      "cataclysm:lightning",
      "minecraft:is_lightning",
    ]) || includesAny([id], [
      "irons_spellbooks:lightning_magic",
      "cataclysm:storm_bringer",
      "cataclysm:lightning",
    ]);
    let isNature =
      id === "irons_spellbooks:nature_magic" ||
      tags.indexOf("irons_spellbooks:nature_magic") >= 0;
    let isMagic =
      includesAny(tags, [
        "gate:magic_damage",
        "forge:is_magic",
        "neoforge:is_magic",
      ]) ||
      isAqua ||
      isBlood ||
      isEldritch ||
      isEnder ||
      isEvocation ||
      isFlame ||
      isHoly ||
      isFrost ||
      isLightning ||
      isNature;

    if (isMagic) {
      if (isAqua) add("aqua_magic");
      if (isBlood) add("blood_magic");
      if (isEldritch) add("eldritch_magic");
      if (isEnder) add("ender_magic");
      if (isEvocation) add("evocation_magic");
      if (isFlame) add("fire_magic");
      if (isHoly) add("holy_magic");
      if (isFrost) add("ice_magic");
      if (isLightning) add("lightning_magic");
      if (isNature) add("nature_magic");
    }

    if (isFlame && isMagic) add("flame_magic");
    if (isFrost && isMagic) add("frost_magic");

    if (isFlame) add("flame");
    if (isFrost) add("frost");

    if (isLightning) add("lightning");
    if (isHoly) add("holy");
    if (isBlood) add("blood");
    if (isNature) add("nature");
    if (isEnder) add("ender");
    if (isEldritch || isEvocation || idIncludesAny(id, ["ars_nouveau:spell"])) {
      add("arcane");
    }
    if (isMagic) add("magic");

    let isTaczBullet = id.startsWith("tacz:bullet");
    let isSuperbBullet = idIncludesAny(id, [
      "superbwarfare:gunfire",
      "superbwarfare:laser",
      "superbwarfare:grapeshot_hit",
    ]);
    let isSuperbProjectile = idIncludesAny(id, [
      "superbwarfare:projectile_hit",
      "superbwarfare:drone_hit",
      "superbwarfare:super_star_hit",
      "superbwarfare:super_star_slash",
    ]);
    let isLightProjectile = directTags.indexOf("gate:light_projectiles") >= 0;
    let isHeavyProjectile = directTags.indexOf("gate:heavy_projectiles") >= 0;
    let isMediumProjectile = directTags.indexOf("gate:medium_projectiles") >= 0;
    let isRocketDamage = idIncludesAny(id, [
      "projectile_explosion",
      "vehicle_explosion",
      "custom_explosion",
      "lunge_mine",
    ]);
    let rocketEntity = idIncludesAny(directId, [
      "rocket",
      "missile",
      "cannon_shell",
      "mortar_shell",
      "grenade",
      "bomb",
    ]);

    if (isHeavyProjectile || isMediumProjectile || isRocketDamage || rocketEntity) {
      add("rocket");
      add("explosion");
      add("kinetic");
      add("projectile");
      add("physical");
    } else if (isTaczBullet || isSuperbBullet || isLightProjectile) {
      add("bullet");
      add("kinetic");
      add("projectile");
      add("physical");
    } else if (isSuperbProjectile) {
      add("kinetic");
      add("projectile");
      add("physical");
    }

    let isExplosion =
      includesAny(tags, ["minecraft:is_explosion"]) ||
      idIncludesAny(id, ["explosion", ":mine"]);
    if (isExplosion) {
      add("explosion");
      add("kinetic");
      add("physical");
    }

    let vanillaProjectile = idIncludesAny(id, [
      "minecraft:arrow",
      "minecraft:trident",
      "minecraft:thrown",
      "minecraft:fireworks",
      "minecraft:fireball",
      "minecraft:unattributed_fireball",
    ]);
    let projectileEntity = idIncludesAny(directId, [
      "arrow",
      "trident",
      "projectile",
      "fireball",
      "bullet",
    ]);

    if (vanillaProjectile || projectileEntity) {
      add("projectile");
      if (!isMagic) add("physical");
    }

    if (idIncludesAny(id, ["minecraft:player_attack", "minecraft:mob_attack", "minecraft:sting"])) {
      add("melee");
      add("physical");
    }

    if (idIncludesAny(id, ["fall", "drown", "starve", "in_wall", "out_of_world", "outside_border"])) {
      add("environmental");
    }
    if (isFlame && !isMagic) {
      add("fire");
      add("environmental");
    }
  }

  classifiers.push({ name: "gate:built_in", priority: 0, classify: builtInClassifier });

  /**
   * @param {Internal.LivingHurtEvent} event Native Forge LivingHurtEvent.
   * @returns {DamageClassificationContext}
   */
  function classify(event) {
    let source = event.getSource();
    let direct = directEntity(source);
    let categories = [];

    function add(category) {
      if (category && categories.indexOf(category) < 0) categories.push(category);
    }

    let context = {
      event: event,
      source: source,
      target: event.getEntity(),
      attacker: actualEntity(source),
      directEntity: direct,
      damageType: damageTypeId(source),
      damageTags: damageTypeTags(source),
      directEntityType: entityTypeId(direct),
      directEntityTags: entityTypeTags(direct),
      categories: categories,
      add: add,
    };

    // Exact damage IDs have the highest precedence in a stage's damage map.
    add(context.damageType);

    classifiers
      .slice()
      .sort((a, b) => b.priority - a.priority)
      .forEach((classifier) => {
        try {
          classifier.classify(context);
        } catch (error) {
          console.error(`[GateBossCombat] Classifier ${classifier.name} failed: ${error}`);
        }
      });

    return context;
  }

  /**
   * @param {string} entityId
   * @param {BossProfile} profile
   * @returns {BossProfile}
   */
  function normalizeProfile(entityId, profile) {
    if (!profile || !Array.isArray(profile.stages) || profile.stages.length === 0) {
      throw new Error(`${entityId} needs at least one boss combat stage`);
    }

    profile.entityId = entityId;
    profile.announceRadius = profile.announceRadius || 96;
    profile.defaultMultiplier =
      profile.defaultMultiplier === undefined ? 1 : profile.defaultMultiplier;

    profile.stages = profile.stages.map((stage, index) => {
      let threshold =
        stage.atOrBelow === undefined ? stage.belowHealth : stage.atOrBelow;

      if (typeof threshold !== "number" || threshold <= 0 || threshold > 1) {
        throw new Error(`${entityId} stage ${index} has an invalid health threshold`);
      }

      stage.atOrBelow = threshold;
      stage.id = stage.id || `stage_${index}_${threshold}`;
      stage.damage = stage.damage || { default: profile.defaultMultiplier };
      stage.resistMessages = Object.assign({}, stage.resistMessages || {});

      if (stage.onEnter !== undefined && typeof stage.onEnter !== "function") {
        throw new Error(
          `${entityId} stage ${stage.id} has a non-function onEnter callback`,
        );
      }

      Object.keys(stage.damage).forEach((category) => {
        let multiplier = stage.damage[category];
        if (typeof multiplier !== "number" || multiplier < 0 || !Number.isFinite(multiplier)) {
          throw new Error(
            `${entityId} stage ${stage.id} has an invalid ${category} multiplier`,
          );
        }

        // Existing profiles can keep using one resistMessage. Associate it
        // with each reduced category introduced by this stage so inherited
        // resistances retain the message that actually describes them.
        if (
          multiplier < 1 &&
          stage.resistMessage &&
          stage.resistMessages[category] === undefined
        ) {
          stage.resistMessages[category] = stage.resistMessage;
        }
      });

      Object.keys(stage.resistMessages).forEach((category) => {
        if (typeof stage.resistMessages[category] !== "string") {
          throw new Error(
            `${entityId} stage ${stage.id} has an invalid ${category} resist message`,
          );
        }
      });

      return stage;
    });

    // A lower-health stage inherits all damage rules from the stages above it.
    // Rules declared on the lower stage take precedence when a category is
    // intentionally changed later in the fight.
    let accumulatedDamage = {};
    let accumulatedResistMessages = {};
    profile.stages
      .slice()
      .sort((a, b) => b.atOrBelow - a.atOrBelow)
      .forEach((stage) => {
        accumulatedDamage = Object.assign(
          {},
          accumulatedDamage,
          stage.damage,
        );
        accumulatedResistMessages = Object.assign(
          {},
          accumulatedResistMessages,
          stage.resistMessages,
        );
        stage.damage = accumulatedDamage;
        stage.resistMessages = accumulatedResistMessages;
      });

    profile.stages.sort((a, b) => a.atOrBelow - b.atOrBelow);
    return profile;
  }

  /**
   * @param {BossProfile} profile
   * @param {number} healthRatio
   * @returns {BossDamageStage}
   */
  function resolveStage(profile, healthRatio) {
    let ratio = Math.max(0, Math.min(1, healthRatio));

    for (let stage of profile.stages) {
      if (ratio <= stage.atOrBelow + 0.000001) return stage;
    }

    return profile.stages[profile.stages.length - 1];
  }

  /**
   * @param {BossProfile} profile
   * @param {BossDamageStage} stage
   * @param {string[]} categories
   * @returns {MultiplierResult}
   */
  function resolveMultiplier(profile, stage, categories) {
    for (let category of categories) {
      if (Object.prototype.hasOwnProperty.call(stage.damage, category)) {
        return { category: category, multiplier: stage.damage[category] };
      }
    }

    if (Object.prototype.hasOwnProperty.call(stage.damage, "default")) {
      return { category: "default", multiplier: stage.damage.default };
    }

    return { category: "default", multiplier: profile.defaultMultiplier };
  }

  /**
   * @param {Internal.LivingEntity} boss
   * @param {BossProfile} profile
   * @param {BossDamageStage} stage
   * @returns {void}
   */
  function handleStageEntered(boss, profile, stage) {
    let level = boss.getLevel();
    console.log(`[GateBossCombat] ${profile.entityId} entered ${stage.id}`);

    if (stage.announce) {
      let radiusSquared = profile.announceRadius * profile.announceRadius;

      level.getPlayers().forEach((player) => {
        if (player.distanceToSqr(boss) > radiusSquared) return;
        player.tell(Text.of(`[Boss Stage] ${stage.announce}`).gold().bold());
      });
    }

    if (typeof stage.onEnter === "function") {
      try {
        stage.onEnter({ boss: boss, profile: profile, stage: stage, level: level });
      } catch (error) {
        console.error(`[GateBossCombat] ${profile.entityId}/${stage.id} onEnter failed: ${error}`);
      }
    }
  }

  /**
   * @param {Internal.LivingEntity} boss
   * @param {BossProfile} profile
   * @param {BossDamageStage} stage
   * @param {boolean} announce
   * @returns {boolean}
   */
  function updateStoredStage(boss, profile, stage, announce) {
    let data = boss.persistentData;
    let previousId = data.getString(stageDataKey);

    if (previousId === stage.id) return false;

    data.putString(stageDataKey, stage.id);
    if (!previousId) {
      console.log(`[GateBossCombat] Tracking ${profile.entityId} in ${stage.id}`);
    }
    if (announce && previousId) handleStageEntered(boss, profile, stage);
    return true;
  }

  /**
   * @param {Internal.Player|null} player
   * @param {Internal.LivingEntity} boss
   * @param {BossDamageStage} stage
   * @param {MultiplierResult} result
   * @returns {void}
   */
  function showResistanceFeedback(player, boss, stage, result) {
    if (!player || result.multiplier >= 1) return;

    let now = 0;
    try {
      now = boss.getLevel().getServer().getTickCount();
    } catch (error) {
      now = boss.getLevel().server.tickCount;
    }

    let playerKey = player.uuid.toString();
    let lastTick = feedbackTicks[playerKey];
    if (
      lastTick !== undefined &&
      now >= lastTick &&
      now - lastTick < 40
    ) return;

    feedbackTicks[playerKey] = now;
    let message =
      stage.resistMessages[result.category] ||
      `That ${result.category} attack is ineffective during ${stage.id}.`;
    player.setStatusMessage(Text.of(message).red().italic());
  }

  /**
   * @param {Internal.Entity|null} entity
   * @returns {Internal.Player|null}
   */
  function playerFromEntity(entity) {
    try {
      return entity && entity.isPlayer() ? entity : null;
    } catch (error) {
      return null;
    }
  }

  /**
   * @param {Internal.LivingEntity} boss
   * @param {boolean} announce
   * @param {string} [adapterName]
   * @returns {BossStageState|null}
   */
  function bossStage(boss, announce, adapterName) {
    let bossId = entityTypeId(boss);
    let profile = profiles[bossId];
    if (!profile || boss.getLevel().isClientSide()) return null;

    if (adapterName) {
      let adapterKey = `${adapterName}:${bossId}`;
      if (!observedAdapters[adapterKey]) {
        observedAdapters[adapterKey] = true;
        console.log(`[GateBossCombat] ${adapterName} observed ${bossId}`);
      }
    }

    let maxHealth = boss.getMaxHealth();
    if (maxHealth <= 0) return null;

    let stage = resolveStage(profile, boss.getHealth() / maxHealth);
    updateStoredStage(boss, profile, stage, announce);
    return { profile: profile, stage: stage };
  }

  /**
   * @param {BossProfile} profile
   * @param {BossDamageStage} stage
   * @param {number} originalAmount
   * @param {number} finalAmount
   * @param {MultiplierResult} result
   * @param {string[]} categories
   * @param {Internal.Player|null} player
   * @returns {void}
   */
  function debugDamage(profile, stage, originalAmount, finalAmount, result, categories, player) {
    if (!profile.debug) return;

    let debugMessage =
      `[Boss Debug] ${profile.entityId}/${stage.id}: ` +
      `${originalAmount} -> ${finalAmount}, matched ${result.category}, ` +
      `types=[${categories.join(", ")}]`;
    if (player) player.tell(Text.of(debugMessage).aqua());
    console.log(debugMessage);
  }

  /** @type {GateBossCombatApi} */
  let api = {
    profiles: profiles,

    registerProfile: function registerProfile(entityId, profile) {
      profiles[entityId] = normalizeProfile(entityId, profile);
      console.log(
        `[GateBossCombat] Registered ${entityId} with ${profiles[entityId].stages.length} stages`,
      );
    },

    registerClassifier: function registerClassifier(name, priority, classifier) {
      if (typeof classifier !== "function") {
        throw new Error(`${name} classifier must be a function`);
      }
      classifiers.push({ name: name, priority: priority || 0, classify: classifier });
    },

    classify: classify,
    resolveStage: resolveStage,
  };

  global.GateBossCombat = api;

  NativeEvents.onEvent($GateBossLivingHurtEvent, (
    /** @type {Internal.LivingHurtEvent} */ event
  ) => {
    let boss = event.getEntity();
    let state = bossStage(boss, true, "Forge LivingHurtEvent");
    if (!state) return;

    let context = classify(event);

    // TaCZ exposes a pre-damage event with the unsplit base damage. Its bridge
    // below handles those hits once, before TaCZ divides damage into armored and
    // armor-piercing LivingHurtEvent calls.
    if (context.damageType.startsWith("tacz:bullet")) return;

    let result = resolveMultiplier(state.profile, state.stage, context.categories);
    let originalAmount = event.getAmount();
    let finalAmount = originalAmount * result.multiplier;

    event.setAmount(finalAmount);
    let player = attackingPlayer(event.getSource());
    showResistanceFeedback(player, boss, state.stage, result);
    debugDamage(
      state.profile,
      state.stage,
      originalAmount,
      finalAmount,
      result,
      context.categories,
      player,
    );
  });

  // TaCZ posts its own event before applying gun damage. Handling its base
  // amount here guarantees gun stages work and avoids applying a multiplier
  // separately to TaCZ's armor-piercing and non-armor-piercing damage parts.
  TimelessGunEvents.entityHurtByGunPre((
    /** @type {Internal.GunKubeJSEvents$EntityHurtByGunPreEventJS} */ event
  ) => {
    if (event.getLogicalSide().isClient()) return;

    let boss = event.getHurtEntity();
    let state = bossStage(boss, true, "TaCZ gun pre-event");
    if (!state) return;

    let categories = ["tacz:bullet", "bullet", "kinetic", "projectile", "physical"];
    let result = resolveMultiplier(state.profile, state.stage, categories);
    let originalAmount = event.getBaseAmount();
    let finalAmount = originalAmount * result.multiplier;
    let player = playerFromEntity(event.getAttacker());

    event.setBaseAmount(finalAmount);
    showResistanceFeedback(player, boss, state.stage, result);
    debugDamage(
      state.profile,
      state.stage,
      originalAmount,
      finalAmount,
      result,
      categories,
      player,
    );
  });

  // Post fires after a surviving target's health has changed, so a TaCZ hit
  // crossing a configured health threshold announces the new stage immediately.
  TimelessGunEvents.entityHurtByGunPost((
    /** @type {Internal.GunKubeJSEvents$EntityHurtByGunPostEventJS} */ event
  ) => {
    if (event.getLogicalSide().isClient()) return;
    bossStage(event.getHurtEntity(), true, "TaCZ gun post-event");
  });

  // KubeJS's hurt bridge is used only to observe the boss after damage has been
  // applied. Damage modification remains on the native Forge LivingHurtEvent.
  EntityEvents.hurt((/** @type {Internal.LivingEntityHurtEventJS} */ event) => {
    let boss = event.entity;
    let state = bossStage(boss, true, "KubeJS hurt event");
    if (!state) return;

    let data = boss.persistentData;
    if (data.getBoolean(stageCheckScheduledKey)) return;
    data.putBoolean(stageCheckScheduledKey, true);

    event.server.scheduleInTicks(1, () => {
      data.remove(stageCheckScheduledKey);
      if (!boss.isAlive()) return;

      let updatedMaxHealth = boss.getMaxHealth();
      if (updatedMaxHealth <= 0) return;

      let updatedStage = resolveStage(
        state.profile,
        boss.getHealth() / updatedMaxHealth,
      );
      updateStoredStage(boss, state.profile, updatedStage, true);
    });
  });

  // Health can also be changed directly by mods or commands without any hurt
  // event. Polling once per second keeps stage announcements independent from
  // the damage adapter used to reach that health percentage.
  ServerEvents.tick((/** @type {Internal.ServerEventJS} */ event) => {
    if (event.server.tickCount % 20 !== 0) return;

    global.gateEntitiesOfTypes(event.server, Object.keys(profiles)).forEach((entity) => {
      bossStage(entity, true, "server health observer");
    });
  });

  console.log(
    "[GateBossCombat] Framework initialized (Forge hurt + health observer + TaCZ bridge)",
  );
})();
