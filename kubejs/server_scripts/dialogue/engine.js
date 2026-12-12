// priority: -10
// GATE dialogue and trade system (Raya, 11 Dec 2026: "we lack interactive npcs", "i want our own trading system along with it").
// Right-clicking a leader, a villager or a wandering trader opens GATE Core's dialogue screen instead of the old menus.
// Everything said and sold lives in data files: kubejs/gate/npcs/*.json (who says what) and kubejs/gate/trades/*.json
// (what they sell). How to write them: kubejs/gate/README.md. This script runs the talks: it picks the lines, checks every
// choice and every trade, and sends the screen what to show. The screen (gate.core.client.DialogueScreen) only draws.
// Loads after raceStories.js (priority -10), so its "talk to your leader" check still sees the click before this one cancels it.
// Card: Automata brain/align/2026-12-11-gate-hero-dialogue.md
(function initializeGateDialogue() {
  const NPC_DIR = "kubejs/gate/npcs", TRADE_DIR = "kubejs/gate/trades";
  const STEPS = ["umvuthi", "elder_guardian", "sandworm", "frostmaw", "catacombs", "forgotten_guardian", "wither",
    "ancient_remnant", "scylla", "the_harbinger", "maledictus", "enraged_dead_king", "fire_boss", "underworld_knight",
    "netherite_monstrosity", "ignis", "ender_dragon", "ender_guardian", "dark_doppelganger"];
  const RACES = ["human", "vampire", "elf", "orc", "merfolk", "dragonborne", "angel", "stormkin", "yeti", "enderian"];   // raceStories.js order
  const RACE_NAMES = { human: "Human", vampire: "Vampire", elf: "Elf", orc: "Orc", merfolk: "Merfolk", dragonborne: "Dragonborne",
    angel: "Celestial", stormkin: "Stormkin", yeti: "Yeti", enderian: "Enderian" };
  const WARDEN_QUEST = "79D58811F20E6909";
  const REACH = 8;
  const $CompoundTag = Java.loadClass("net.minecraft.nbt.CompoundTag");
  const $NbtUtils = Java.loadClass("net.minecraft.nbt.NbtUtils");
  const $Hand = Java.loadClass("net.minecraft.world.InteractionHand");
  const $Registries = Java.loadClass("net.minecraft.core.registries.BuiltInRegistries");
  const $Mob = Java.loadClass("net.minecraft.world.entity.Mob");

  // ---------- data

  let npcs = [], trades = {}, problems = [];
  function readDir(dir) {
    let out = [];
    try {
      FilesJS.listFiles(dir).toArray().map((f) => String(f)).filter((f) => f.endsWith(".json")).forEach((f) => {
        try { out.push(JSON.parse(String(FilesJS.readFile(f)))); }
        catch (e) { problems.push(f + ": " + e); }
      });
    } catch (e) { problems.push(dir + ": " + e); }
    return out;
  }
  function stackOf(spec) {
    let st = spec.nbt ? Item.of(spec.item, spec.count || 1, spec.nbt) : Item.of(spec.item, spec.count || 1);
    return st;
  }
  readDir(TRADE_DIR).forEach((t) => {
    t.offers = (t.offers || []).filter((o) => {
      let bad = (o.give || []).concat(o.get || []).filter((spec) => stackOf(spec).isEmpty());
      if (bad.length) problems.push(t.id + "/" + o.id + ": unknown item " + bad.map((b) => b.item).join(", "));
      return bad.length === 0;
    });
    trades[t.id] = t;
  });
  npcs = readDir(NPC_DIR);
  npcs.sort((a, b) => (b.match && b.match.name ? 1 : 0) - (a.match && a.match.name ? 1 : 0));   // named matches first
  console.info("[GATE dialogue] " + npcs.length + " speakers, " + Object.keys(trades).length + " traders" + (problems.length ? "; problems: " + problems.join(" | ") : ""));
  global.gateDialogue = { npcs: npcs, trades: trades, problems: problems };

  function findNpc(entity) {
    let type = String(entity.type), name = String(entity.getName().getString());
    // Speakers matched by name first (the Gun Dealer is a villager too), then by type alone.
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < npcs.length; i++) {
        let m = npcs[i].match || {};
        if (pass === 0 && !m.name) continue;
        if (m.type && m.type !== type) continue;
        if (m.name && name.indexOf(m.name) !== 0) continue;
        return npcs[i];
      }
    }
    return null;
  }

  // ---------- facts about the player

  function raceOf(player) {
    try { return String(getOriginRace(player.nbt)).replace(/"/g, "").replace("gate:", ""); } catch (e) { return ""; }
  }
  function stepsOf(player) { let n = 0; STEPS.forEach((s) => { if (player.stages.has(s)) n++; }); return n; }
  function nextStep(player) { for (let i = 0; i < STEPS.length; i++) if (!player.stages.has(STEPS[i])) return STEPS[i]; return ""; }
  function chapterOf(player) {
    let s = player.stages;
    return s.has("dark_doppelganger") ? "end" : s.has("ignis") ? "three" : s.has("wither") ? "two" : "one";
  }
  function questDone(player, id) {
    try { return FTBQuests.getServerDataFromPlayer(player).isCompleted(id); } catch (e) { return false; }
  }
  function raceQuestDone(player, race, quest) {
    let i = RACES.indexOf(race);
    return i >= 0 && questDone(player, "4A7E0" + quest + "006D1C9E3" + i);   // raceStories.js questId(story, quest, 0)
  }
  function dlgData(player) { return player.persistentData.getCompound("gateDlg"); }
  function setDlg(player, key, value) {
    let d = dlgData(player);
    d.putBoolean(key, value);
    player.persistentData.put("gateDlg", d);
  }
  function profession(entity) {
    try { return String($Registries.VILLAGER_PROFESSION.getKey(entity.getVillagerData().getProfession()).getPath()); } catch (e) { return ""; }
  }
  function hasVanilla(entity) {
    try { return entity.getOffers && !entity.getOffers().isEmpty(); } catch (e) { return false; }
  }

  // ---------- conditions

  function list(v) { return Array.isArray(v) ? v : [v]; }
  function key(ctx, k) { return k.indexOf(".") >= 0 ? k : ctx.npc.id + "." + k; }
  function test(c, ctx) {
    if (!c) return true;
    let p = ctx.player;
    for (let k in c) {
      let v = c[k], ok = true;
      switch (k) {
        case "stage": ok = list(v).every((s) => p.stages.has(s)); break;
        case "notStage": ok = !list(v).some((s) => p.stages.has(s)); break;
        case "chapter": ok = list(v).indexOf(chapterOf(p)) >= 0; break;
        case "step": ok = stepsOf(p) >= v; break;
        case "stepBelow": ok = stepsOf(p) < v; break;
        case "nextStep": ok = list(v).indexOf(nextStep(p)) >= 0; break;
        case "race": ok = list(v).indexOf(ctx.race) >= 0; break;
        case "notRace": ok = list(v).indexOf(ctx.race) < 0; break;
        case "ownRace": ok = (ctx.race === ctx.npc.race) === !!v; break;
        case "raceQuest": ok = raceQuestDone(p, v[0] === "@npc" ? ctx.npc.race : v[0] === "@player" ? ctx.race : v[0], v[1]); break;
        case "quest": ok = questDone(p, v); break;
        case "wardenDead": ok = questDone(p, WARDEN_QUEST) === !!v; break;
        case "seen": ok = dlgData(p).getBoolean(key(ctx, v)); break;
        case "notSeen": ok = !dlgData(p).getBoolean(key(ctx, v)); break;
        case "flag": ok = dlgData(p).getBoolean("flag." + v); break;
        case "notFlag": ok = !dlgData(p).getBoolean("flag." + v); break;
        case "time": ok = (v === "night") === !p.level.isDay(); break;
        case "weather": ok = v === "thunder" ? p.level.isThundering() : v === "rain" ? p.level.isRaining() : !p.level.isRaining(); break;
        case "profession": ok = list(v).indexOf(ctx.profession) >= 0; break;
        case "dimension": ok = String(p.level.getDimension()) === v; break;
        case "chance": ok = Math.random() < v; break;
        case "hasTrades": ok = !!ctx.tradeId === !!v; break;
        case "hasVanilla": ok = hasVanilla(ctx.entity) === !!v; break;
        case "any": ok = v.some((x) => test(x, ctx)); break;
        case "all": ok = v.every((x) => test(x, ctx)); break;
        case "not": ok = !test(v, ctx); break;
        default: ok = true;
      }
      if (!ok) return false;
    }
    return true;
  }
  function weight(c) { let n = 0; if (c) for (let k in c) if (k !== "chance") n++; return n; }

  function fill(text, ctx) {
    return String(text || "").replace(/@player/g, ctx.player.username).replace(/@npc/g, ctx.name)
      .replace(/@race/g, RACE_NAMES[ctx.race] || "traveller");
  }

  // ---------- sessions

  function far(player, entity) { let dx = player.x - entity.x, dy = player.y - entity.y, dz = player.z - entity.z; return dx * dx + dy * dy + dz * dz > (REACH + 2) * (REACH + 2); }

  let sessions = {}, ready = {};
  function ctxOf(player, s) {
    return { player: player, npc: s.npc, entity: s.entity, race: s.race, profession: s.profession, tradeId: s.tradeId, name: s.name };
  }

  function open(player, entity, npc) {
    let s = { npc: npc, entity: entity, race: raceOf(player), profession: profession(entity), mode: "talk", serial: 0, status: "" };
    s.tradeId = npc.trade === "@profession" ? (trades["villager_" + s.profession] ? "villager_" + s.profession : null) : (npc.trade && trades[npc.trade] ? npc.trade : null);
    let custom = entity.getCustomName ? entity.getCustomName() : null;
    s.name = npc.name === "@entity" ? (custom ? String(custom.getString()) : "Villager") : npc.name;
    if (npc.name === "@entity" && !custom && String(entity.type) === "minecraft:villager") s.nameKey = "entity.minecraft.villager." + (s.profession || "none");
    let h = 0, u = String(entity.uuid);
    for (let i = 0; i < u.length; i++) h = (h * 31 + u.charCodeAt(i)) | 0;
    s.pitch = (npc.blip && npc.blip.pitch || 1) * (1 + (npc.blip && npc.blip.spread || 0) * (((h >>> 0) % 1000) / 500 - 1));
    sessions[String(player.uuid)] = s;
    let ctx = ctxOf(player, s), start = null;
    (npc.start || [{ go: "hub" }]).some((e) => { if (test(e.if, ctx)) { start = e.go; return true; } return false; });
    enter(player, s, start || "hub");
  }

  function close(player, tellClient) {
    delete sessions[String(player.uuid)];
    if (tellClient) player.sendData("gate_dialogue_close", {});
  }

  function pagesOf(node, ctx) {
    let say = node.say;
    if (node.variants) { let v = node.variants.filter((x) => test(x.if, ctx))[0]; say = v ? v.say : say; }
    if (node.random) {
      let ok = node.random.filter((x) => test(x.if, ctx));
      if (ok.length) {
        let top = Math.max.apply(null, ok.map((x) => weight(x.if)));
        let pool = Math.random() < 0.7 ? ok.filter((x) => weight(x.if) === top) : ok;
        say = pool[Math.floor(Math.random() * pool.length)].say;
      }
    }
    return list(say || "...").map((t) => fill(t, ctx));
  }

  function enter(player, s, nodeId) {
    let node = s.npc.nodes[nodeId];
    if (!node) { close(player, true); return; }
    let ctx = ctxOf(player, s);
    s.node = nodeId; s.page = 0; s.mode = "talk"; s.serial++; s.status = "";
    setDlg(player, s.npc.id + "." + nodeId, true);
    if (node.do && act(player, s, node.do)) return;
    s.pages = pagesOf(node, ctx);
    s.choices = [];
    (node.choices || []).forEach((c) => {
      if (!test(c.if, ctx)) return;
      s.choices.push({ id: String(s.choices.length), c: c, locked: !!(c.need && !test(c.need, ctx)) });
    });
    if (node.backTo) s.choices.push({ id: String(s.choices.length), c: { text: node.backText || "Back.", go: node.backTo }, locked: false });
    sendTalk(player, s);
  }

  function base(player, s) {
    let npc = s.npc;
    return { entity: s.entity.id, name: s.name, nameKey: s.nameKey || "", title: fill(npc.title, ctxOf(player, s)),
      color: parseInt(npc.color || "303030", 16), blip: npc.blip ? npc.blip.sound : "", pitch: s.pitch, vary: npc.blip && npc.blip.vary || 0 };
  }

  function sendTalk(player, s) {
    let node = s.npc.nodes[s.node], last = s.page >= s.pages.length - 1;
    let d = base(player, s);
    d.mode = "talk";
    d.key = s.npc.id + ":" + s.node + ":" + s.page + ":" + s.serial;
    d.text = s.pages[s.page];
    d.more = !last || (!s.choices.length && !!node.go);
    d.status = s.status;
    d.choices = last ? s.choices.map((x) => ({ id: x.id, text: fill(x.c.text, ctxOf(player, s)), locked: x.locked, hint: x.locked ? fill(x.c.hint || "", ctxOf(player, s)) : "", leave: !!x.c.leave })) : [];
    player.sendData("gate_dialogue", d);
  }

  // Runs actions; returns true when the talk left this node (closed, trade opened, moved on).
  function act(player, s, actions) {
    let left = false;
    list(actions).forEach((a) => {
      if (left) return;
      let name = player.username, server = player.server;
      if (a.flag) setDlg(player, "flag." + a.flag, true);
      if (a.unflag) setDlg(player, "flag." + a.unflag, false);
      if (a.met) player.persistentData.putBoolean("gateMet_" + (a.met === "@npc" ? s.npc.race : a.met), true);
      if (a.command) server.runCommandSilent(fill(a.command, ctxOf(player, s)));
      if (a.sound) server.runCommandSilent("execute as " + name + " at @s run playsound " + a.sound + " neutral @s ~ ~ ~ 1 1");
      if (a.raceChange) {
        let r = a.raceChange;
        close(player, true);
        server.runCommandSilent("execute as " + name + " run originExchange " + (r.stars || 3) + " " + r.item + " " + r.race);
        left = true;
      } else if (a.vanilla) {
        close(player, false);
        s.entity.interact(player, $Hand.MAIN_HAND);   // the villager's own emerald trades; its screen replaces ours
        left = true;
      } else if (a.trade) {
        if (a.trade !== true && trades[a.trade]) s.tradeId = a.trade;
        if (!s.tradeId) return;
        s.mode = "trade"; s.status = "";
        sendTrade(player, s);
        left = true;
      } else if (a.close) {
        close(player, true);
        left = true;
      } else if (a.go) {
        enter(player, s, a.go);
        left = true;
      }
    });
    return left;
  }

  // ---------- trading

  function today(player) { return Math.floor(player.server.overworld().getDayTime() / 24000); }
  function stockRoot(player, s, tr) { return tr.stockPer === "entity" ? s.entity.persistentData : player.persistentData; }
  function stockData(player, s, tr) {
    let root = stockRoot(player, s, tr), all = root.getCompound("gateTrade"), mine = all.getCompound(tr.id);
    if (mine.getInt("day") !== today(player)) { mine = new $CompoundTag(); mine.putInt("day", today(player)); }
    return mine;
  }
  function saveStock(player, s, tr, mine) {
    let root = stockRoot(player, s, tr), all = root.getCompound("gateTrade");
    all.put(tr.id, mine);
    root.put("gateTrade", all);
  }
  function left(offer, mine) { return offer.stock ? Math.max(0, offer.stock - mine.getInt(offer.id)) : -1; }
  function discounted(tr, ctx) { return tr.discount && ctx.race === tr.discount.race; }
  function giveSpecs(tr, offer, ctx) {
    let pct = discounted(tr, ctx) ? tr.discount.percent : 0;
    return (offer.give || []).map((g) => {
      let n = g.count || 1;
      if (pct) n = Math.max(1, n - Math.round(n * pct / 100));
      return { item: g.item, count: n, nbt: g.nbt };
    });
  }
  function save(stack) { let t = new $CompoundTag(); stack.save(t); return t; }

  function sendTrade(player, s) {
    let tr = trades[s.tradeId], ctx = ctxOf(player, s), mine = stockData(player, s, tr);
    let d = base(player, s);
    d.mode = "trade";
    d.key = "trade:" + s.tradeId;
    d.status = s.status;
    let line = s.npc.tradeLine;
    if (line && line.variants) { let v = line.variants.filter((x) => test(x.if, ctx))[0]; line = v ? v.say : line.say; }
    d.subtitle = fill(line || "", ctx);
    d.offers = [];
    tr.offers.forEach((o) => {
      let locked = !test(o.if, ctx);
      if (locked && o.hide) return;
      d.offers.push({ id: o.id, give: giveSpecs(tr, o, ctx).map((g) => save(stackOf(g))), get: (o.get || []).map((g) => save(stackOf(g))),
        stock: left(o, mine), locked: locked, lock: locked ? fill(o.lock || "Locked", ctx) : "", discount: !!(discounted(tr, ctx) && !locked) });
    });
    player.sendData("gate_dialogue", d);
  }

  function matches(stack, want) {
    if (stack.isEmpty() || String(stack.id) !== String(want.id)) return false;
    let wt = want.nbt;
    return !wt || $NbtUtils.compareNbt(wt, stack.nbt, true);
  }
  function count(player, want) {
    let n = 0, inv = player.inventory;
    for (let i = 0; i < 36; i++) { let st = inv.getItem(i); if (matches(st, want)) n += st.count; }
    return n;
  }
  function take(player, want, amount) {
    let inv = player.inventory;
    for (let i = 0; i < 36 && amount > 0; i++) {
      let st = inv.getItem(i);
      if (!matches(st, want)) continue;
      let t = Math.min(amount, st.count);
      st.shrink(t);
      amount -= t;
    }
  }

  function buy(player, s, offerId, n) {
    let tr = trades[s.tradeId], ctx = ctxOf(player, s), offer = tr.offers.filter((o) => o.id === offerId)[0];
    if (!offer) return;
    if (!test(offer.if, ctx)) { s.status = fill(offer.lock || "Not yet.", ctx); sendTrade(player, s); return; }
    let mine = stockData(player, s, tr), stock = left(offer, mine);
    let times = Math.max(1, Math.min(64, n || 1));
    if (stock >= 0) times = Math.min(times, stock);
    let specs = giveSpecs(tr, offer, ctx), short = [];
    specs.forEach((g) => {
      let want = stackOf(g), can = Math.floor(count(player, want) / g.count);
      if (can < 1) short.push(String(want.getHoverName().getString()));
      times = Math.min(times, can);
    });
    if (stock === 0) s.status = "Sold out. Come back tomorrow.";
    else if (times <= 0) s.status = "You need more: " + short.join(", ");
    else {
      specs.forEach((g) => take(player, stackOf(g), g.count * times));
      for (let t = 0; t < times; t++) (offer.get || []).forEach((g) => player.give(stackOf(g)));
      if (offer.stock) { mine.putInt(offer.id, mine.getInt(offer.id) + times); saveStock(player, s, tr, mine); }
      let first = stackOf(offer.get[0]);
      s.status = "Bought " + (first.count * times) + " " + String(first.getHoverName().getString()) + ".";
      player.server.runCommandSilent("execute as " + player.username + " at @s run playsound minecraft:entity.villager.yes neutral @s ~ ~ ~ 0.6 1");
    }
    sendTrade(player, s);
  }

  // ---------- the client side says it has the screen

  function handle(player, a, id, n) {
    if (a === "hello") { ready[String(player.uuid)] = true; return; }
    let s = sessions[String(player.uuid)];
    if (!s) { if (a !== "close") player.sendData("gate_dialogue_close", {}); return; }
    if (a === "close") { close(player, false); return; }
    if (!s.entity.isAlive() || s.entity.isRemoved() || far(player, s.entity)) { close(player, true); return; }
    if (a === "next" && s.mode === "talk") {
      if (s.page < s.pages.length - 1) { s.page++; sendTalk(player, s); return; }
      let node = s.npc.nodes[s.node];
      if (s.choices.length) return;
      if (node.go) enter(player, s, node.go); else close(player, true);
    } else if (a === "choose" && s.mode === "talk" && s.page >= s.pages.length - 1) {
      let ch = s.choices.filter((x) => x.id === id)[0];
      if (!ch || ch.locked) return;
      if (ch.c.do && act(player, s, ch.c.do)) return;
      if (ch.c.go) enter(player, s, ch.c.go);
      else if (!ch.c.do) close(player, true);
    } else if (a === "buy" && s.mode === "trade") {
      buy(player, s, id, n);
    } else if (a === "back" && s.mode === "trade") {
      s.mode = "talk"; s.status = "";
      sendTalk(player, s);
    }
  }
  NetworkEvents.dataReceived("gate_dialogue_act", (event) => {
    let d = event.data;
    handle(event.player, String(d.getString("act")), String(d.getString("id")), d.getInt("n"));
  });

  function ping(player) { player.sendData("gate_dialogue_ping", {}); }
  PlayerEvents.loggedIn((event) => { let name = event.player.username; event.server.scheduleInTicks(40, () => { let p = event.server.getPlayer(name); if (p) ping(p); }); });
  PlayerEvents.loggedOut((event) => { delete ready[String(event.player.uuid)]; delete sessions[String(event.player.uuid)]; });
  let pinged = false;
  ServerEvents.tick((event) => {
    if (pinged) return;
    pinged = true;   // after a script reload: ask everyone online again
    event.server.getPlayers().forEach((p) => ping(p));
  });

  // keep the speaker still and facing you while you talk; end the talk if you walk off
  PlayerEvents.tick((event) => {
    if (event.server.tickCount % 5 !== 0) return;
    let player = event.player, s = sessions[String(player.uuid)];
    if (!s) return;
    if (!s.entity.isAlive() || s.entity.isRemoved() || far(player, s.entity)) { close(player, true); return; }
    if (s.entity instanceof $Mob) { s.entity.getNavigation().stop(); s.entity.getLookControl().setLookAt(player.x, player.getEyeY(), player.z); }
  });

  // for tests: open a talk without a click, and see the open sessions
  global.gateDialogue.open = (player, entity) => { let n = findNpc(entity); if (n) open(player, entity, n); return !!n; };
  global.gateDialogue.sessions = sessions;
  global.gateDialogue.ready = ready;
  global.gateDialogue.act = handle;

  // ---------- the click

  let lastOpen = {};
  ItemEvents.entityInteracted((event) => {
    if (event.level.isClientSide()) return;
    let player = event.player, target = event.target;
    if (!target || !target.isLiving() || target.isPlayer()) return;
    let npc = findNpc(target);
    if (!npc || !ready[String(player.uuid)]) return;
    let villagerLike = !String(target.type).startsWith("easy_npc:");
    if (player.isShiftKeyDown() && (villagerLike || player.isCreative())) return;   // sneak: the old menu (vanilla trades; Easy NPC editing)
    if (villagerLike && String(player.mainHandItem.id) === "minecraft:bundle") return;   // orcs rob villagers with a bundle
    if (target.isBaby && target.isBaby()) return;
    let k = String(player.uuid), now = event.server.tickCount;
    if (String(event.hand) === "MAIN_HAND" && lastOpen[k] !== now) {
      lastOpen[k] = now;
      try { open(player, target, npc); } catch (e) { console.error("[GATE dialogue] " + e); close(player, true); return; }
    }
    event.cancel();   // both hands, so the off hand does not open the old menu
  });
})();
