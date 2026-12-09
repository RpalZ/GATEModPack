// Checks the quests, leaders' dialogue and story scripts without starting Minecraft.
// Run from the minecraft folder: node --test kubejs/tests/pack.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import zlib from "node:zlib";

const ROOT = path.resolve(import.meta.dirname, "../..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
function walk(dir) {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]);
}

// ---------- readers
function parseSnbt(s) {
  let i = 0;
  const ws = () => { while (i < s.length && /[\s,]/.test(s[i])) i++; };
  function str() {
    const q = s[i++]; let o = "";
    while (s[i] !== q) { if (i >= s.length) throw Error("unclosed string"); if (s[i] === "\\") i++; o += s[i++]; }
    i++; return o;
  }
  function val() {
    ws();
    if (s[i] === "{") {
      i++; const o = {};
      for (ws(); s[i] !== "}"; ws()) {
        if (i >= s.length) throw Error("unclosed {");
        let k; if (s[i] === '"') k = str(); else { const m = /[^\s:]+/y; m.lastIndex = i; k = m.exec(s)[0]; i = m.lastIndex; }
        ws(); if (s[i++] !== ":") throw Error("expected : after " + k);
        o[k] = val();
      }
      i++; return o;
    }
    if (s[i] === "[") {
      i++; if (/[BIL];/.test(s.slice(i, i + 2))) i += 2;
      const a = []; for (ws(); s[i] !== "]"; ws()) { if (i >= s.length) throw Error("unclosed ["); a.push(val()); }
      i++; return a;
    }
    if (s[i] === '"' || s[i] === "'") return str();
    const m = /[^\s,\]}]+/y; m.lastIndex = i; const r = m.exec(s); if (!r) throw Error("bad value at " + i); i = m.lastIndex; return r[0];
  }
  const v = val(); ws(); assert.equal(i, s.length, "text after the end"); return v;
}
function parseNbt(b) {
  let i = 0;
  const u = { 1: () => b.readInt8((i += 1) - 1), 2: () => b.readInt16BE((i += 2) - 2), 3: () => b.readInt32BE((i += 4) - 4), 4: () => b.readBigInt64BE((i += 8) - 8), 5: () => b.readFloatBE((i += 4) - 4), 6: () => b.readDoubleBE((i += 8) - 8) };
  const st = () => { const n = b.readUInt16BE(i); i += 2; return b.toString("utf8", i, (i += n)); };
  function p(t) {
    if (u[t]) return u[t]();
    if (t === 7 || t === 11 || t === 12) { const n = u[3](); i += n * { 7: 1, 11: 4, 12: 8 }[t]; return null; }
    if (t === 8) return st();
    if (t === 9) { const e = u[1](), n = u[3](), a = []; for (let k = 0; k < n; k++) a.push(p(e)); return a; }
    const o = {}; for (;;) { const e = u[1](); if (!e) return o; const k = st(); o[k] = p(e); }
  }
  const t = u[1](); st(); return p(t);
}

const CH = "config/ftbquests/quests/chapters";
const chapters = fs.readdirSync(path.join(ROOT, CH)).map((f) => ({ file: f, ...parseSnbt(read(`${CH}/${f}`)) }));
const quests = chapters.flatMap((c) => c.quests.map((q) => ({ ...q, chapter: c.filename })));
const byId = new Map(quests.map((q) => [q.id, q]));
const ids = new Set(chapters.flatMap((c) => [c.id, ...c.quests.flatMap((q) => [q.id, ...(q.tasks ?? []).map((t) => t.id)])]));
const RACES = ["celestial", "dragonborne", "elves", "enderian", "merfolk", "orcs", "stormkin", "vampier", "yeti", "the_beginning"];

// ---------- quests
test("every quest, task and reward has its own ID", () => {
  const seen = new Map();
  for (const c of chapters) for (const q of c.quests) for (const o of [q, ...(q.tasks ?? []), ...(q.rewards ?? [])]) {
    assert.match(o.id, /^[0-7][0-9A-F]{15}$/, `${c.file}: bad ID ${o.id}`);
    assert.ok(!seen.has(o.id), `${o.id} is in ${c.file} and ${seen.get(o.id)}`); seen.set(o.id, c.file);
  }
});
test("every required quest exists", () => {
  for (const q of quests) for (const d of q.dependencies ?? []) assert.ok(ids.has(d), `${q.chapter} "${q.title ?? q.id}" needs missing ${d}`);
});
test("no quest ends up requiring itself", () => {
  const state = new Map();
  const visit = (id) => {
    if (state.get(id) === 2 || !byId.has(id)) return;
    assert.notEqual(state.get(id), 1, `loop through ${id}`);
    state.set(id, 1); (byId.get(id).dependencies ?? []).forEach(visit); state.set(id, 2);
  };
  quests.forEach((q) => visit(q.id));
});
test("no race needs another race's quest", () => {
  for (const q of quests.filter((q) => RACES.includes(q.chapter))) for (const d of q.dependencies ?? []) {
    const c = byId.get(d)?.chapter;
    assert.ok(!RACES.includes(c) || c === q.chapter, `${q.chapter} "${q.title ?? q.id}" needs a ${c} quest`);
  }
});
test("nine races have a Scroll Shop", () => {
  assert.equal(quests.filter((q) => q.title === "Scroll Shop" && RACES.includes(q.chapter)).length, 9);
});
test("the final Human choice allows one answer", () => {
  const last = quests.find((q) => q.title === "The Last Name");
  assert.equal(last.max_completable_dependents, "1");
  assert.deepEqual(quests.filter((q) => q.dependencies?.includes(last.id)).map((q) => q.title).sort(), ["Burn the List", "Write His Name"]);
});

// ---------- scripts
const scripts = ["server_scripts", "client_scripts", "startup_scripts"].flatMap((d) => walk(`kubejs/${d}`)).filter((f) => f.endsWith(".js"));
test("every script parses", () => { for (const f of scripts) assert.doesNotThrow(() => new vm.Script(read(f), { filename: f })); });
test("quest IDs in scripts exist", () => {
  for (const f of scripts.filter((f) => f.includes("server_scripts/ftbQuests/"))) for (const m of read(f).matchAll(/["']([0-9A-F]{16})["']/g))
    assert.ok(ids.has(m[1]), `${f} uses missing quest ID ${m[1]}`);
});

test("no script runs while land is being generated (it can freeze the game)", () => {
  for (const f of scripts) assert.doesNotMatch(read(f), /loadClass\([^)]*(MobSpawnEvent|LivingSpawnEvent)|EntityEvents\.checkSpawn\(\(/, f);
});

// ---------- Leaders' Hall
test("all ten leaders talk and every dialogue button leads somewhere", () => {
  const hall = parseNbt(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, "kubejs/data/gate/structures/story/main/leaders_hallway.nbt"))));
  const leaders = hall.entities.map((e) => e.nbt).filter((n) => n.DialogData && n.CustomName);
  assert.equal(leaders.length, 10);
  for (const n of leaders) {
    const set = n.DialogData.DialogDataSet;
    const labels = set.map((d) => d.Label || d.Name.toLowerCase().replace(/[^a-z0-9]+/g, "_"));
    for (const need of ["war", "warden"]) assert.ok(labels.includes(need), `${n.CustomName} has no ${need}`);
    for (const d of set) for (const b of d.Buttons ?? []) for (const a of b.Actions ?? [])
      if (a.Type === "OPEN_NAMED_DIALOG") assert.ok(labels.includes(a.Cmd), `${n.CustomName}: "${b.Name}" opens missing ${a.Cmd}`);
  }
});

// ---------- story scripts, run against a pretend Minecraft
function data(o = {}) {
  return { o, getBoolean: (k) => !!o[k], getInt: (k) => o[k] ?? 0, putBoolean: (k, v) => { o[k] = v; }, putInt: (k, v) => { o[k] = v; } };
}
function load(file, extra = {}) {
  const on = {};
  const hub = (n) => new Proxy({}, { get: (_, e) => (a, b) => { const k = `${n}.${e}`; (on[k] ??= []).push({ id: b ? a : null, fn: b ?? a }); } });
  class Monster {}
  const chain = new Proxy(function () {}, { get: () => chain, apply: () => chain });
  const random = { value: 0 };
  const M = { abs: Math.abs, floor: Math.floor, random: () => random.value };
  vm.runInNewContext(read(file), { Java: { loadClass: (c) => (c.endsWith("Monster") ? Monster : c) }, NativeEvents: hub("Native"), EntityEvents: hub("Entity"), ItemEvents: hub("Item"), PlayerEvents: hub("Player"),
    FTBQuestsEvents: hub("FTB"), TimelessGunEvents: hub("Gun"), Text: { of: () => chain }, Item: { of: (id, n) => ({ id, n }) }, bossStageGates: { boss: "x" }, Math: M, String, ...extra });
  return { on, Monster, random, fire: (k, e, id = null) => on[k].filter((h) => h.id === id).forEach((h) => h.fn(e)) };
}
function spawnCase(o) {
  const g = load("kubejs/server_scripts/miasma/Corrupted.js");
    const mob = o.animal ? {} : new g.Monster();
  Object.assign(mob, { type: o.type ?? "zombie", maxHealth: 20, health: 20, persistentData: data(), server: { persistentData: data({ gateMiasmaEnded: o.ended }), scheduleInTicks: (_, f) => f() },
    uuid: { hashCode: () => o.roll ?? -100 }, getSpawnType: () => o.kind ?? "NATURAL", isAlive: () => true, isRemoved: () => false, blockPosition: () => ({ y: o.y ?? 70 }), setCustomName() {}, getName: () => "", potionEffects: { add() {} },
    level: { getDimension: () => o.dim ?? "minecraft:overworld", canSeeSky: () => o.sky ?? true,
      getBiome: () => ({ tags: () => ({ anyMatch: (f) => (o.forest ? [{ location: () => "minecraft:is_forest" }] : []).some(f) }) }) } });
  g.fire("Entity.spawned", { entity: mob, level: mob.level, server: mob.server });
  if (o.reload) g.fire("Entity.spawned", { entity: mob, level: mob.level, server: mob.server });
  return mob;
}
for (const [name, o, want] of [
  ["a forest monster can be corrupted", { forest: true }, true], ["a cave monster can be corrupted", { y: 10, sky: false }, true],
  ["a plains monster is not", {}, false], ["a deep pit under open sky is not a cave", { y: 10 }, false], ["an unlucky roll is not", { forest: true, roll: 8 }, false], ["loading a corrupted monster again does not make it tougher", { forest: true, reload: true }, true],
  ["a spawner monster is not", { forest: true, kind: "SPAWNER" }, false], ["an animal is not", { forest: true, animal: true }, false], ["a boss is not", { forest: true, type: "boss" }, false],
  ["a Nether monster is not", { forest: true, dim: "minecraft:the_nether" }, false], ["nothing is after the Warden falls", { forest: true, ended: true }, false],
]) test("Miasma: " + name, () => {
  const m = spawnCase(o); assert.equal(m.persistentData.getBoolean("gateCorrupted"), want); assert.equal(m.maxHealth, want ? 30 : 20);
});
for (const [dim, want] of [["minecraft:the_end", true], ["dungeon_realm:dungeon", false]]) test(`Miasma: Warden dying in ${dim} ${want ? "ends" : "does not end"} it`, () => {
  const g = load("kubejs/server_scripts/miasma/Corrupted.js"), d = data();
  g.fire("Entity.death", { level: { getDimension: () => dim }, server: { persistentData: d, tell() {} } }, "traveloptics:the_nightwarden");
  assert.equal(d.getBoolean("gateMiasmaEnded"), want);
});
test("Miasma: extra drops only from corrupted monsters killed by a player", () => {
  const g = load("kubejs/server_scripts/miasma/Corrupted.js");
  const drops = (c, p) => { const l = []; g.fire("Entity.drops", { entity: { persistentData: data({ gateCorrupted: c }) }, source: { getPlayer: () => p }, addDrop: (x) => l.push(x) }); return l.length; };
  assert.deepEqual([drops(true, {}), drops(true, null), drops(false, {})], [2, 0, 0]);
});

// id, race, leader, kills needed, quest chapter
const STORIES = [[0, "human", "Prometheus", 25, "the_beginning"], [1, "vampire", "Vlad", 15, "vampier"], [2, "elf", "Linaeth", 15, "elves"], [3, "orc", "Or'Fal", 20, "orcs"], [4, "merfolk", "Mer'Kol", 15, "merfolk"],
  [5, "dragonborne", "Sirith", 15, "dragonborne"], [6, "angel", "Kaska", 20, "celestial"], [7, "stormkin", "Zeliot", 15, "stormkin"], [8, "yeti", "Ye'R", 15, "yeti"], [9, "enderian", "Endronuscalia", 15, "enderian"]];
const sid = (id, q, part = 0) => `4A7E0${q}0${part}6D1C9E3${id}`;
function story(done = [], race = "human", o = {}) {
  const g = load("kubejs/server_scripts/ftbQuests/raceStories.js", { getOriginRace: () => ({ toString: () => `"gate:${race}"` }), FTBQuests: { getServerDataFromPlayer: () => ({ isCompleted: (q) => done.includes(q) }) } });
  g.player = { mods: [], removed: [], y: o.y ?? 70, persistentData: data(), isPlayer: () => true, isInWater: () => !!o.water, onGround: () => !o.air, isSprinting: () => !!o.sprint, blockPosition: () => ({}),
    level: { isNight: () => !!o.night, getBiome: () => ({ value: () => ({ coldEnoughToSnow: () => !!o.snow }) }) },
    modifyAttribute(...a) { this.mods.push(a); }, removeAttribute(...a) { this.removed.push(a); } };
  g.mob = Object.assign(new g.Monster(), { isUndead: () => !!o.undead });
  g.source = { getPlayer: () => g.player, getType: () => (o.ranged ? "arrow" : "player") };
  return g;
}
for (const [id, race, leader, need, chapter] of STORIES) {
  const quest = (n) => byId.get(sid(id, n));
  test(`${race}: seven story quests, in order, in the right chapter`, () => {
    for (let n = 1; n <= 7; n++) { assert.equal(quest(n)?.chapter, chapter); if (n > 1) assert.ok(quest(n).dependencies.includes(sid(id, Math.min(n - 1, 5)))); }
    assert.ok(quest(4).dependencies.includes("3C6500736BA4FCB9"), "needs the Hero Gem");
    assert.ok(quest(5).dependencies.includes("79D58811F20E6909"), "needs the Night Warden");
    assert.equal(quest(5).max_completable_dependents, "1");
  });
  test(`${race}: the twist stays hidden until the Warden dies`, () => {
    for (let n = 1; n <= 4; n++) assert.doesNotMatch(JSON.stringify(quest(n)), /warden/i);
  });
  for (const [name, done, who, dim, want] of [["counts", [sid(id, 3)], leader, "gate:leaders_world", true], ["needs the trial first", [], leader, "gate:leaders_world", false], ["must be in the hall", [sid(id, 3)], leader, "minecraft:overworld", false], ["must be the right leader", [sid(id, 3)], "Someone", "gate:leaders_world", false]])
    test(`${race}: talking to ${leader} ${name}`, () => {
      const g = story(done, race);
      g.fire("Item.entityInteracted", { level: { isClientSide: () => false, getDimension: () => dim }, getTarget: () => ({ getName: () => ({ getString: () => who + ", Leader" }) }), getPlayer: () => g.player });
      assert.equal(g.player.persistentData.getBoolean("gateMet_" + race), want);
    });
  test(`${race}: the bonus follows the choice and the race`, () => {
    for (const q of [6, 7]) for (const ev of ["Player.loggedIn", "Player.respawned"]) {
      const same = story([sid(id, q)], race); same.fire(ev, { player: same.player }); assert.equal(same.player.mods.length, 1);
      const other = story([sid(id, q)], "someone_else"); other.fire(ev, { player: other.player }); assert.equal(other.player.mods.length, 0); assert.equal(other.player.removed.length, 1);
    }
    const none = story([], race); none.fire("Player.loggedIn", { player: none.player }); assert.equal(none.player.mods.length + none.player.removed.length, 0);
  });
}
for (const [trial, on, off, need] of [["night", { night: 1 }, {}, 15], ["ranged", { ranged: 1 }, {}, 15], ["melee", {}, { ranged: 1 }, 20], ["water", { water: 1 }, {}, 15], ["air", { air: 1 }, {}, 15], ["undead", { undead: 1 }, {}, 20], ["sprint", { sprint: 1 }, {}, 15], ["snow", { snow: 1 }, {}, 15], ["deep", { y: -5 }, {}, 15]])
  test(`trial: ${trial} counts only the right kills, up to ${need}`, () => {
    for (const [o, times, want] of [[on, 1, 1], [on, need + 5, need], [off, 3, 0]]) {
      const g = story([], "x", o);
      for (let i = 0; i < times; i++) g.fire("Entity.death", { entity: g.mob, source: g.source });
      g.fire("Entity.death", { entity: {}, source: g.source });
      g.fire("Entity.death", { entity: g.mob, source: { getPlayer: () => null } });
      assert.equal(g.player.persistentData.getInt("gateTrial_" + trial), want);
    }
  });
test("trial: gun counts monsters shot by a player, up to 25", () => {
  const g = story(), k = (who, mob, client = false) => g.fire("Gun.entityKillByGun", { getLogicalSide: () => ({ isClient: () => client }), getAttacker: () => who, getKilledEntity: () => mob });
  k(g.player, {}); k(null, g.mob); k(g.player, g.mob, true);
  assert.equal(g.player.persistentData.getInt("gateTrial_gun"), 0);
  for (let i = 0; i < 30; i++) k(g.player, g.mob);
  assert.equal(g.player.persistentData.getInt("gateTrial_gun"), 25);
});

// ---------- questbook look
test("every questbook picture made for GATE exists", () => {
  for (const c of chapters) for (const i of c.images ?? []) if (i.image.startsWith("gate:")) assert.ok(fs.existsSync(path.join(ROOT, "kubejs/assets/gate", i.image.slice(5))), i.image);
  for (const m of read("kubejs/assets/ftbquests/ftb_quests_theme.txt").matchAll(/gate:(\S+?\.png)/g)) assert.ok(fs.existsSync(path.join(ROOT, "kubejs/assets/gate", m[1])), m[1]);
});
test("no two quests overlap in the race chapters", () => {
  for (const r of RACES) { const l = quests.filter((q) => q.chapter === r);
    l.forEach((a, i) => l.slice(i + 1).forEach((b) => assert.ok(Math.hypot(parseFloat(a.x) - parseFloat(b.x), parseFloat(a.y) - parseFloat(b.y)) >= 1.75, `${r}: ${a.title ?? a.id} and ${b.title ?? b.id}`))); }
});

// ---- the GATE / GUNS / MAGIC letters in the main chapters are Raya's title art
for (const [file, block, n] of [["chapter_i_2", "cataclysm:block/frosted_stone_bricks", 51], ["chapter_ii", "create:block/palettes/stone_types/brick/crimsite_cut_brick", 58], ["chapter_iii", "cataclysm:block/enderite_block", 68]])
  test(`title art in ${file} is complete`, () => assert.equal(read(`config/ftbquests/quests/chapters/${file}.snbt`).split(`image: "${block}"`).length - 1, n));
test("every questbook picture exists", () => {
  for (const f of fs.readdirSync("config/ftbquests/quests/chapters")) for (const m of read("config/ftbquests/quests/chapters/" + f).matchAll(/image: "gate:([^"]+)"/g))
    { assert.ok(fs.existsSync("kubejs/assets/gate/" + m[1]), f + ": " + m[1]); assert.equal(m[1], m[1].toLowerCase(), "Minecraft needs lowercase file names"); }
});
// ---- Raya, 8 Dec 2026: "you remove my signature artwork, which is like the portals"
for (const [file, images] of [["chapter_i_2", ["undergarden:block/undergarden_portal", "minecraft:block/stone_bricks"]], ["chapter_ii", ["minecraft:block/nether_portal"]], ["chapter_iii", ["minecraft:textures/entity/end_portal.png", "darkdoppelganger:textures/gui/spell_icons/doppel_portal.png"]]])
  test(`Raya's portals are still in ${file}`, () => { for (const image of images) assert.ok(read(`config/ftbquests/quests/chapters/${file}.snbt`).includes(`image: "${image}"`), image); });

// ---- "spawned" also fires when a boss is loaded again; that must not heal it
for (const [file, id] of [["ashlord", "infernal_dragon"], ["underworldknight", "underworld_knight"], ["sandworm", "sandworm"]])
  test(`${file} keeps its wounds when the world is loaded again`, () => {
    const g = load(`kubejs/server_scripts/entity/${file}.js`, { ServerEvents: { tick() {} } }), d = data();
    d.merge = (o) => Object.assign(d.o, o);
    let x = 5; const entity = { maxHealth: 100, health: 100, persistentData: d, blockPosition: () => ({ x, z: 0 }) }, e = { entity, getEntity: () => entity };
    g.fire("Entity.spawned", e, "block_factorys_bosses:" + id);
    assert.equal(entity.health, entity.maxHealth); assert.ok(entity.maxHealth > 100);
    entity.health = 7; x = 50; g.fire("Entity.spawned", e, "block_factorys_bosses:" + id);
    assert.equal(entity.health, 7); if (file === "sandworm") assert.equal(d.o.oX, 5);
  });
test("every spell gun type has a buff, launchers are skipped", () => {
  for (const [type, want] of [["shotgun", 3], ["pistol", 1], ["rpg", 0]]) {
    const got = [], g = { on: null };
    vm.runInNewContext(read("kubejs/server_scripts/spellGuns/attributeBuffs.js"), { Java: { loadClass: (c) => c.endsWith("UUID") ? { randomUUID: () => 1 } : function (u, n, v) { this.v = v; } }, NativeEvents: { onEvent: (_, f) => { g.on = f; } }, ServerEvents: { customCommand() {} },
      $GunTags: { isTargetItem: () => true, containsManaTag: () => true }, TaCZJSUtils: { getGunIndex: () => ({ getType: () => type }) } });
    g.on({ getSlotType: () => "mainhand", getItemStack: () => ({ getOrCreateTag: () => ({ getString: () => "x" }) }), getModifiers() {}, addModifier: (a, m) => got.push(m.v) });
    assert.deepEqual(got, want ? [want, want] : []);
  }
});

// ---- boss last words
test("every boss has last words with a voice that exists", () => {
  const src = read("kubejs/server_scripts/ftbQuests/entityGate/bossDeathLines.js"), sounds = JSON.parse(read("kubejs/assets/gate/sounds.json"));
  const lines = JSON.parse(src.slice(src.indexOf("= [") + 2, src.indexOf("];") + 1));
  const bosses = [...read("kubejs/server_scripts/ftbQuests/entityGate/entities.js").matchAll(/"([a-z_]+:[a-z_]+)": "/g)].map((m) => m[1]);
  assert.deepEqual(lines.map((l) => l.entity).sort(), bosses.filter((b) => b !== "undergarden:forgotten_guardian").sort()); // not a boss (Raya, 9 Dec 2026)
  for (const l of lines) {
    for (const s of sounds[l.sound.replace("gate:", "")].sounds) assert.ok(fs.existsSync(path.join(ROOT, "kubejs/assets/gate/sounds", s.name.replace("gate:", "") + ".ogg")), s.name);
    for (const [, words] of l.parts) { assert.ok(words.length <= 50, "too long for the screen: " + words); if (!l.entity.includes("nightwarden")) assert.doesNotMatch(words, /human/i); }
    assert.ok(l.end > l.parts.at(-1)[0]);
  }
});
test("the main story is not too informal (Raya, 9 Dec 2026)", () => {
  for (const f of ["chapter_i_2", "chapter_ii", "chapter_iii"]) for (const [, d] of read(`config/ftbquests/quests/chapters/${f}.snbt`).matchAll(/^\t\t\tdescription: \[(.*?)\]$/gms))
    assert.doesNotMatch(d, /basically|gonna|kind of|to be honest|, right\?|\w(n't|'re|'ve|'ll)\b|\b(it|there|that)'s\b/i);
});

// ---- race powers
test("race powers load on a server", () => {
  for (const f of walk("kubejs/data/origin/powers").filter((f) => f.endsWith(".json"))) {
    const p = JSON.parse(read(f)), raw = JSON.stringify(p);
    if (/:multiple$/.test(p.type)) for (const k of Object.keys(p)) assert.match(k, /^[a-z0-9_.-]+$/, `${f}: capital letters in "${k}" stop the power on a server`);
    assert.doesNotMatch(raw, /"origins:(launch|is_raining)"|irons_spellbooks:aqua_spell_power/, f);
    for (const [c] of raw.matchAll(/\{[^{}]*"origins:in_tag"[^{}]*\}/g)) assert.ok(JSON.parse(c).tag, `${f}: in_tag needs "tag"`);
  }
});
