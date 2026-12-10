// Checks the generated vehicle research tree: every vehicle has a research quest (or is free),
// a collection quest whose custom task the script watches, and an unlock stage the lock checks.
// Run: node --test kubejs/tests/vehicleTree.test.mjs (from the minecraft folder)
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const chapters = "config/ftbquests/quests/chapters/";
const global = {};
eval(fs.readFileSync("kubejs/server_scripts/vehicleTree/data.js", "utf8"));
const vehicles = global.gateVehicles, collection = global.gateVehicleCollection;
const trees = ["vt_ground", "vt_air", "vt_heli", "vt_support"].map((f) => fs.readFileSync(chapters + f + ".snbt", "utf8")).join("\n");
const coll = fs.readFileSync(chapters + "vt_collection.snbt", "utf8");

test("over a hundred vehicles, none from the removed ashvehicle mod", () => {
  assert.ok(Object.keys(vehicles).length > 100);
  assert.ok(!Object.keys(vehicles).some((k) => k.startsWith("ashvehicle:")));
});

test("every paid vehicle has a research quest that grants its stage", () => {
  for (const [id, v] of Object.entries(vehicles)) {
    if (v.free) continue;
    assert.ok(trees.includes(`stage: "${v.stage}"`), id);
  }
});

test("every vehicle has one collection task, and it is in the collection chapter", () => {
  const types = Object.values(collection);
  assert.equal(new Set(types).size, Object.keys(vehicles).length);
  for (const task of Object.keys(collection)) assert.ok(coll.includes(`id: "${task}"`), task);
});

test("refunds only use real items or a mapped tag", () => {
  const mapped = ["#superbwarfare:storage_blocks/steel", "#superbwarfare:medium_armament_module", "#minecraft:planks", "#minecraft:boats"];
  for (const [id, v] of Object.entries(vehicles))
    for (const [n, item] of v.inputs) {
      assert.ok(n > 0, id);
      if (item.startsWith("#")) assert.ok(mapped.includes(item), `${id}: ${item}`);
    }
});

test("no quest id is used twice across all chapters", () => {
  const ids = {};
  for (const f of fs.readdirSync(chapters)) {
    for (const m of fs.readFileSync(chapters + f, "utf8").matchAll(/\bid: "([0-9A-F]{16})"/g)) {
      assert.ok(!ids[m[1]], `${m[1]} in ${f} and ${ids[m[1]]}`);
      ids[m[1]] = f;
    }
  }
});
